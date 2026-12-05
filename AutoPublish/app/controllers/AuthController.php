<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Helpers\Logger;
use App\Helpers\Response;
use App\Helpers\Security;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimiter;
use App\Models\UserModel;
use Throwable;

/**
 * Handles initial administrator claim, credential verification, rate-limited login,
 * CSRF token issuance, and session termination.
 */
final class AuthController
{
    private UserModel $users;
    private RateLimiter $limiter;

    public function __construct(?UserModel $users = null, ?RateLimiter $limiter = null)
    {
        $this->users = $users ?? new UserModel();
        $this->limiter = $limiter ?? new RateLimiter(5, 900);
    }

    /**
     * GET /api/auth.php?action=status
     * Returns authentication state, CSRF token, and whether initial admin setup is needed.
     */
    public function status(): never
    {
        $csrfToken = Security::csrfToken();
        $user = AuthMiddleware::currentSessionUser();

        try {
            $needsSetup = $this->users->countAdmins() === 0;
        } catch (Throwable $e) {
            Logger::error('AuthController::status', $e->getMessage());
            Response::error('Unable to verify database state.', 500);
        }

        Response::json([
            'ok'            => true,
            'authenticated' => $user !== null,
            'user'          => $user,
            'csrf_token'    => $csrfToken,
            'needs_setup'   => $needsSetup,
        ]);
    }

    /**
     * POST /api/auth.php?action=setup
     * One-time atomic bootstrap for creating the first admin user.
     */
    public function setupInitialAdmin(): never
    {
        $body = Response::jsonInput();
        AuthMiddleware::requireCsrf($body);

        $name = trim((string) ($body['name'] ?? ''));
        $email = trim((string) ($body['email'] ?? ''));
        $password = (string) ($body['password'] ?? '');

        if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
            Response::error('Administrator name must be between 2 and 120 characters.', 422);
        }
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            Response::error('Enter a valid administrator email address.', 422);
        }
        if (mb_strlen($password) < 8) {
            Response::error('Password must be at least 8 characters long.', 422);
        }

        try {
            $created = $this->users->createInitialAdminAtomic($name, $email, $password);
            if ($created === null) {
                Response::error('Administrator account is already configured.', 409);
            }

            $csrfToken = AuthMiddleware::establishSession($created);
            $this->users->recordLastLogin((int) $created['id']);

            Logger::auditDb(
                'Authentication',
                'admin_setup',
                'success',
                sprintf('Initial administrator "%s" claimed the console.', (string) $created['email'])
            );

            Response::json([
                'ok'         => true,
                'user'       => [
                    'id'    => (int) $created['id'],
                    'name'  => (string) $created['name'],
                    'email' => (string) $created['email'],
                    'role'  => (string) $created['role'],
                ],
                'csrf_token' => $csrfToken,
            ], 201);
        } catch (Throwable $e) {
            Logger::error('AuthController::setupInitialAdmin', $e->getMessage());
            Response::error('Failed to create initial administrator account.', 500);
        }
    }

    /**
     * POST /api/auth.php?action=login
     */
    public function login(): never
    {
        $body = Response::jsonInput();
        AuthMiddleware::requireCsrf($body);

        $ip = Response::clientIp();
        $bucket = 'login:' . $ip;
        $limit = $this->limiter->check($bucket);

        if (!$limit['allowed']) {
            Logger::warning('AuthController::login', 'Rate limit triggered', ['ip' => $ip]);
            Response::error(
                sprintf('Too many failed sign-in attempts. Retry in %d seconds.', $limit['retry_after_seconds']),
                429,
                ['retry_after_seconds' => $limit['retry_after_seconds']]
            );
        }

        $email = trim((string) ($body['email'] ?? ''));
        $password = (string) ($body['password'] ?? '');

        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false || $password === '') {
            Response::error('Valid email and password are required.', 422);
        }

        try {
            $user = $this->users->findByEmailWithPassword($email);

            if ($user === null || !password_verify($password, (string) $user['password_hash'])) {
                $attempts = $this->limiter->recordFailure($bucket);
                Logger::auditDb(
                    'Authentication',
                    'login_failed',
                    'warning',
                    sprintf('Failed login attempt #%d for email "%s" from %s.', $attempts, $email, $ip)
                );
                Response::error('Invalid email or password.', 401);
            }

            if ((int) $user['is_active'] !== 1) {
                Response::error('This account has been deactivated.', 403);
            }

            // Transparently upgrade password hash algorithm if PHP default parameters evolved
            if (password_needs_rehash((string) $user['password_hash'], PASSWORD_DEFAULT)) {
                $this->users->updatePasswordHash((int) $user['id'], $password);
            }

            $this->limiter->clear($bucket);
            $csrfToken = AuthMiddleware::establishSession($user);
            $this->users->recordLastLogin((int) $user['id']);

            Logger::auditDb(
                'Authentication',
                'login_success',
                'success',
                sprintf('User "%s" (%s) signed in.', (string) $user['email'], (string) $user['role'])
            );

            Response::json([
                'ok'         => true,
                'user'       => [
                    'id'    => (int) $user['id'],
                    'name'  => (string) $user['name'],
                    'email' => (string) $user['email'],
                    'role'  => (string) $user['role'],
                ],
                'csrf_token' => $csrfToken,
            ]);
        } catch (Throwable $e) {
            Logger::error('AuthController::login', $e->getMessage());
            Response::error('Authentication service unavailable.', 500);
        }
    }

    /**
     * POST /api/auth.php?action=logout
     */
    public function logout(): never
    {
        $body = Response::jsonInput();
        AuthMiddleware::requireCsrf($body);

        $user = AuthMiddleware::currentSessionUser();
        AuthMiddleware::clearSessionData();

        if ($user !== null) {
            Logger::info('AuthController::logout', 'User signed out', ['user_id' => $user['id']]);
        }

        Response::json([
            'ok'         => true,
            'csrf_token' => Security::csrfToken(),
        ]);
    }
}
