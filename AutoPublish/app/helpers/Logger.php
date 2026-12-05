<?php
declare(strict_types=1);

namespace App\Helpers;

use App\Config\Database;
use Throwable;

/**
 * Structured application file logger and MySQL automation_logs writer.
 */
final class Logger
{
    public static function error(string $channel, string $message, array $context = []): void
    {
        self::writeFile('ERROR', $channel, $message, $context);
    }

    public static function warning(string $channel, string $message, array $context = []): void
    {
        self::writeFile('WARNING', $channel, $message, $context);
    }

    public static function info(string $channel, string $message, array $context = []): void
    {
        self::writeFile('INFO', $channel, $message, $context);
    }

    /**
     * Records an audit or workflow event in the automation_logs MySQL table.
     * Failures to log never crash the primary request.
     */
    public static function auditDb(
        string $workflowName,
        string $eventType,
        string $status,
        string $message,
        ?int $articleId = null,
        ?array $payload = null
    ): void {
        if (!in_array($status, ['success', 'warning', 'error'], true)) {
            $status = 'info' === $status ? 'success' : 'warning';
        }

        try {
            $pdo = Database::connection();
            $stmt = $pdo->prepare(
                'INSERT INTO automation_logs (workflow_name, event_type, status, article_id, message, payload_json)
                 VALUES (:workflow_name, :event_type, :status, :article_id, :message, :payload_json)'
            );
            $stmt->execute([
                ':workflow_name' => mb_substr($workflowName, 0, 120),
                ':event_type'    => mb_substr($eventType, 0, 80),
                ':status'        => $status,
                ':article_id'    => $articleId,
                ':message'       => $message,
                ':payload_json'  => $payload !== null ? json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
            ]);
        } catch (Throwable $e) {
            self::writeFile('ERROR', 'Logger::auditDb', $e->getMessage());
        }
    }

    private static function writeFile(string $level, string $channel, string $message, array $context = []): void
    {
        $logDir = defined('AUTOPUBLISH_LOGS')
            ? AUTOPUBLISH_LOGS
            : dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'logs';

        if (!is_dir($logDir)) {
            @mkdir($logDir, 0750, true);
        }

        $line = sprintf(
            "[%s] [%s] [%s] %s%s\n",
            gmdate('Y-m-d\TH:i:s\Z'),
            $level,
            $channel,
            $message,
            $context !== [] ? ' ' . json_encode($context, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : ''
        );

        $file = $logDir . DIRECTORY_SEPARATOR . 'app-' . gmdate('Y-m-d') . '.log';
        @file_put_contents($file, $line, FILE_APPEND | LOCK_EX);
    }
}
