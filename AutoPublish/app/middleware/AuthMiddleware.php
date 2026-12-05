<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Helpers\Response;
use App\Helpers\Security;
use App\Models\UserModel;

/**
 * Enforces authenticated sessions, active user checks, role-based access control, and CSRF tokens.
 */
final class AuthMiddleware
{
    public static function currentSessionUser(): ?array
    {
        Security::startSession();
        if (empty($_SESSION['user_id'])) {
            return null;
        }

        return [
            'id'    => (int) $_SESSION['user_id'],
            'name'  => (string) ($_SESSION['user_name'] ?? ''),
            'email' => (string) ($_SESSION['user_email'] ?? ''),
            'role'  => (string) ($_SESSION['user_role'] ?? 'editor'),
        ];
    }

    /**
     * Requires an authenticated, active database user matching one of the allowed roles.
     *
     * @return array{id: int, name: string, email: string, role: string}
     */
    public static function requireRole(string ...$allowedRoles): array
    {
        $sessionUser = self::currentSessionUser();
        if ($sessionUser === null) {
            Response::error('Authentication required.', 401);
        }

        // Verify user still exists and remains active in MySQL
        $dbUser = (new UserModel())->findById($sessionUser['id']);
        if ($dbUser === null || (int) $dbUser['is_active'] !== 1) {
            self::clearSessionData();
            Response::error('Account is inactive or unavailable.', 401);
        }

        if ($allowedRoles !== [] && !in_array((string) $dbUser['role'], $allowedRoles, true)) {
            Response::error('You do not have permission to perform this action.', 403);
        }

        return [
            'id'    => (int) $dbUser['id'],
            'name'  => (string) $dbUser['name'],
            'email' => (string) $dbUser['email'],
            'role'  => (string) $dbUser['role'],
        ];
    }

    public static function requireCsrf(?array $jsonBody = null): void
    {
        $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null;
        $bodyToken = $jsonBody['csrf_token'] ?? ($_POST['csrf_token'] ?? null);
        $token = is_string($headerToken) && $headerToken !== '' ? $headerToken : (is_string($bodyToken) ? $bodyToken : null);

        if (!Security::verifyCsrf($token)) {
            Response::error('Invalid or missing CSRF token.', 403);
        }
    }

    public static function establishSession(array $user): string
    {
        Security::startSession();
        session_regenerate_id(true);

        $_SESSION['user_id'] = (int) $user['id'];
        $_SESSION['user_name'] = (string) $user['name'];
        $_SESSION['user_email'] = (string) $user['email'];
        $_SESSION['user_role'] = (string) $user['role'];
        $_SESSION['authenticated_at'] = time();

        // Rotate CSRF token upon privilege change
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        return (string) $_SESSION['csrf_token'];
    }

    public static function clearSessionData(): void
    {
        Security::startSession();
        $_SESSION = [];

        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(
                session_name(),
                '',
                [
                    'expires'  => time() - 42000,
                    'path'     => $params['path'] ?? '/',
                    'domain'   => $params['domain'] ?? '',
                    'secure'   => (bool) ($params['secure'] ?? false),
                    'httponly' => (bool) ($params['httponly'] ?? true),
                    'samesite' => $params['samesite'] ?? 'Lax',
                ]
            );
        }

        if (session_status() === PHP_SESSION_ACTIVE) {
            session_destroy();
        }
    }
}
