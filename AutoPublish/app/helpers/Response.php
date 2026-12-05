<?php
declare(strict_types=1);

namespace App\Helpers;

/**
 * Standardized JSON API response, input parsing, and IP resolution helpers.
 */
final class Response
{
    public static function json(array $data, int $statusCode = 200): never
    {
        if (!headers_sent()) {
            http_response_code($statusCode);
            header('Content-Type: application/json; charset=utf-8');
            header('Cache-Control: no-store, no-cache, must-revalidate');
        }

        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function error(string $message, int $statusCode = 400, array $extra = []): never
    {
        self::json(array_merge(['ok' => false, 'error' => $message], $extra), $statusCode);
    }

    public static function jsonInput(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return [];
        }

        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            self::error('Malformed JSON request body.', 400);
        }

        return $decoded;
    }

    public static function clientIp(): string
    {
        $remote = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
        // Only trust proxy headers if explicitly behind a trusted reverse proxy
        if (!empty($_SERVER['HTTP_X_FORWARDED_FOR']) && in_array($remote, ['127.0.0.1', '::1'], true)) {
            $parts = explode(',', (string) $_SERVER['HTTP_X_FORWARDED_FOR']);
            $candidate = trim($parts[0]);
            if (filter_var($candidate, FILTER_VALIDATE_IP) !== false) {
                return $candidate;
            }
        }
        return filter_var($remote, FILTER_VALIDATE_IP) !== false ? (string) $remote : '0.0.0.0';
    }

    public static function requireMethod(string ...$allowedMethods): string
    {
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $normalized = array_map('strtoupper', $allowedMethods);
        if (!in_array($method, $normalized, true)) {
            if (!headers_sent()) {
                header('Allow: ' . implode(', ', $normalized));
            }
            self::error('Method not allowed.', 405);
        }
        return $method;
    }
}
