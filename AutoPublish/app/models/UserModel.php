<?php
declare(strict_types=1);

namespace App\Models;

use App\Config\Database;
use PDO;

/**
 * PDO data access model for the `users` table.
 */
final class UserModel
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::connection();
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at
             FROM users
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        return $row !== false ? $row : null;
    }

    public function findByEmailWithPassword(string $email): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, name, email, password_hash, role, is_active, last_login_at, created_at
             FROM users
             WHERE LOWER(email) = LOWER(:email)
             LIMIT 1'
        );
        $stmt->execute([':email' => trim($email)]);
        $row = $stmt->fetch();
        return $row !== false ? $row : null;
    }

    public function countAdmins(): int
    {
        $stmt = $this->pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin'");
        return (int) $stmt->fetchColumn();
    }

    public function createUser(string $name, string $email, string $plainPassword, string $role = 'editor'): array
    {
        $allowedRoles = ['admin', 'editor', 'reviewer'];
        if (!in_array($role, $allowedRoles, true)) {
            $role = 'editor';
        }

        $hash = password_hash($plainPassword, PASSWORD_DEFAULT);
        $normalizedEmail = strtolower(trim($email));
        $cleanName = trim($name);

        $stmt = $this->pdo->prepare(
            'INSERT INTO users (name, email, password_hash, role, is_active)
             VALUES (:name, :email, :password_hash, :role, 1)'
        );
        $stmt->execute([
            ':name'          => $cleanName,
            ':email'         => $normalizedEmail,
            ':password_hash' => $hash,
            ':role'          => $role,
        ]);

        $id = (int) $this->pdo->lastInsertId();
        return $this->findById($id) ?? [
            'id'    => $id,
            'name'  => $cleanName,
            'email' => $normalizedEmail,
            'role'  => $role,
        ];
    }

    /**
     * Atomically creates the very first administrator account when none exist.
     */
    public function createInitialAdminAtomic(string $name, string $email, string $plainPassword): ?array
    {
        $this->pdo->beginTransaction();
        try {
            $countStmt = $this->pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin' FOR UPDATE");
            if ((int) $countStmt->fetchColumn() > 0) {
                $this->pdo->rollBack();
                return null;
            }

            $user = $this->createUser($name, $email, $plainPassword, 'admin');
            $this->pdo->commit();
            return $user;
        } catch (\Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $e;
        }
    }

    public function updatePasswordHash(int $userId, string $newPlainPassword): void
    {
        $hash = password_hash($newPlainPassword, PASSWORD_DEFAULT);
        $stmt = $this->pdo->prepare('UPDATE users SET password_hash = :hash WHERE id = :id');
        $stmt->execute([
            ':hash' => $hash,
            ':id'   => $userId,
        ]);
    }

    public function recordLastLogin(int $userId): void
    {
        $stmt = $this->pdo->prepare('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = :id');
        $stmt->execute([':id' => $userId]);
    }
}
