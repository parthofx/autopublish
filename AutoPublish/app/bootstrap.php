<?php
declare(strict_types=1);

/**
 * AutoPublish PHP 8+ Application Bootstrap
 * - Registers PSR-4 style autoloader for App\* classes (no Composer required on shared hosting)
 * - Loads environment variables from AutoPublish/.env
 * - Configures error logging and baseline HTTP security headers
 */

define('AUTOPUBLISH_ROOT', dirname(__DIR__));
define('AUTOPUBLISH_STORAGE', AUTOPUBLISH_ROOT . DIRECTORY_SEPARATOR . 'storage');
define('AUTOPUBLISH_LOGS', AUTOPUBLISH_STORAGE . DIRECTORY_SEPARATOR . 'logs');

if (!is_dir(AUTOPUBLISH_LOGS)) {
    @mkdir(AUTOPUBLISH_LOGS, 0750, true);
}

$rateLimitDir = AUTOPUBLISH_STORAGE . DIRECTORY_SEPARATOR . 'ratelimit';
if (!is_dir($rateLimitDir)) {
    @mkdir($rateLimitDir, 0750, true);
}

spl_autoload_register(static function (string $class): void {
    $prefix = 'App\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }

    $relative = substr($class, strlen($prefix));
    $parts = explode('\\', $relative);
    if (count($parts) < 2) {
        return;
    }

    // Map top-level namespace segment (Config -> config, Controllers -> controllers, etc.)
    $parts[0] = strtolower($parts[0]);
    $file = AUTOPUBLISH_ROOT . DIRECTORY_SEPARATOR . 'app' . DIRECTORY_SEPARATOR . implode(DIRECTORY_SEPARATOR, $parts) . '.php';

    if (is_file($file)) {
        require_once $file;
    }
});

use App\Config\Env;

Env::load(AUTOPUBLISH_ROOT . DIRECTORY_SEPARATOR . '.env');

date_default_timezone_set(Env::get('APP_TIMEZONE', 'UTC'));

$debug = Env::bool('APP_DEBUG', false);
ini_set('display_errors', $debug ? '1' : '0');
ini_set('log_errors', '1');
ini_set('error_log', AUTOPUBLISH_LOGS . DIRECTORY_SEPARATOR . 'php-errors.log');
error_reporting(E_ALL);

if (!headers_sent()) {
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
}
