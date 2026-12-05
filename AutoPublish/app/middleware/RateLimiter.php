<?php
declare(strict_types=1);

namespace App\Middleware;

/**
 * File-locked sliding-window rate limiter compatible with PHP 8+ shared hosting.
 * Preserves the 9-table MySQL schema while protecting login and API routes.
 */
final class RateLimiter
{
    private string $storageDir;
    private int $maxAttempts;
    private int $windowSeconds;

    public function __construct(int $maxAttempts = 5, int $windowSeconds = 900, ?string $storageDir = null)
    {
        $this->maxAttempts = $maxAttempts;
        $this->windowSeconds = $windowSeconds;
        $this->storageDir = $storageDir ?? (
            defined('AUTOPUBLISH_STORAGE')
                ? AUTOPUBLISH_STORAGE . DIRECTORY_SEPARATOR . 'ratelimit'
                : dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'ratelimit'
        );

        if (!is_dir($this->storageDir)) {
            @mkdir($this->storageDir, 0750, true);
        }
    }

    /**
     * Checks whether the caller is currently allowed to attempt the action.
     *
     * @return array{allowed: bool, remaining: int, retry_after_seconds: int}
     */
    public function check(string $bucketKey): array
    {
        $file = $this->filePath($bucketKey);
        $now = time();

        $fp = @fopen($file, 'c+');
        if ($fp === false) {
            return ['allowed' => true, 'remaining' => $this->maxAttempts, 'retry_after_seconds' => 0];
        }

        flock($fp, LOCK_SH);
        $raw = stream_get_contents($fp);
        flock($fp, LOCK_UN);
        fclose($fp);

        $data = is_string($raw) && $raw !== '' ? json_decode($raw, true) : null;
        if (!is_array($data)) {
            return ['allowed' => true, 'remaining' => $this->maxAttempts, 'retry_after_seconds' => 0];
        }

        $lockedUntil = (int) ($data['locked_until'] ?? 0);
        if ($lockedUntil > $now) {
            return [
                'allowed' => false,
                'remaining' => 0,
                'retry_after_seconds' => $lockedUntil - $now,
            ];
        }

        $firstAt = (int) ($data['first_attempt_at'] ?? 0);
        $attempts = (int) ($data['attempts'] ?? 0);
        if ($now - $firstAt > $this->windowSeconds) {
            return ['allowed' => true, 'remaining' => $this->maxAttempts, 'retry_after_seconds' => 0];
        }

        return [
            'allowed' => true,
            'remaining' => max(0, $this->maxAttempts - $attempts),
            'retry_after_seconds' => 0,
        ];
    }

    public function recordFailure(string $bucketKey): int
    {
        $file = $this->filePath($bucketKey);
        $now = time();

        $fp = @fopen($file, 'c+');
        if ($fp === false) {
            return 1;
        }

        flock($fp, LOCK_EX);
        $raw = stream_get_contents($fp);
        $data = is_string($raw) && $raw !== '' ? json_decode($raw, true) : null;

        if (!is_array($data) || ($now - (int) ($data['first_attempt_at'] ?? 0)) > $this->windowSeconds) {
            $data = [
                'attempts' => 1,
                'first_attempt_at' => $now,
                'locked_until' => 0,
            ];
        } else {
            $data['attempts'] = ((int) ($data['attempts'] ?? 0)) + 1;
            if ($data['attempts'] >= $this->maxAttempts) {
                $data['locked_until'] = $now + $this->windowSeconds;
            }
        }

        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, (string) json_encode($data));
        fflush($fp);
        flock($fp, LOCK_UN);
        fclose($fp);

        return (int) $data['attempts'];
    }

    public function clear(string $bucketKey): void
    {
        $file = $this->filePath($bucketKey);
        if (is_file($file)) {
            @unlink($file);
        }
    }

    private function filePath(string $bucketKey): string
    {
        return $this->storageDir . DIRECTORY_SEPARATOR . hash('sha256', $bucketKey) . '.json';
    }
}
