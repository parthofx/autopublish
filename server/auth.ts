import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { store } from './store';
import type { UserRole } from '../src/shared/types';

// In-memory cryptographic signing secret fallback when SESSION_SECRET env is absent
const SESSION_SIGNING_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export interface AuthSession {
  userId: number;
  name: string;
  email: string;
  role: UserRole;
  csrfToken: string;
  exp: number;
}

const activeTokens = new Map<string, AuthSession>();

// Login rate limiter: IP -> { failures, firstFailureAt, lockedUntil }
const loginAttempts = new Map<string, { failures: number; firstFailureAt: number; lockedUntil: number }>();
const MAX_LOGIN_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function constantTimeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const record = loginAttempts.get(ip);
  if (!record) return { allowed: true };

  if (record.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((record.lockedUntil - now) / 1000),
    };
  }

  if (now - record.firstFailureAt > WINDOW_MS) {
    loginAttempts.delete(ip);
  }
  return { allowed: true };
}

export function recordLoginFailure(ip: string): void {
  const now = Date.now();
  const current = loginAttempts.get(ip);
  if (!current || now - current.firstFailureAt > WINDOW_MS) {
    loginAttempts.set(ip, { failures: 1, firstFailureAt: now, lockedUntil: 0 });
    return;
  }
  const failures = current.failures + 1;
  const lockedUntil = failures >= MAX_LOGIN_FAILURES ? now + WINDOW_MS : 0;
  loginAttempts.set(ip, { failures, firstFailureAt: current.firstFailureAt, lockedUntil });
}

export function clearLoginFailures(ip: string): void {
  loginAttempts.delete(ip);
}

export function issueSessionToken(user: {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}): { token: string; csrfToken: string; expiresAt: number } {
  const payload = crypto.randomBytes(24).toString('hex');
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_SECRET).update(payload).digest('hex');
  const token = `${payload}.${sig}`;
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12 hours

  activeTokens.set(token, {
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    csrfToken,
    exp,
  });

  return { token, csrfToken, expiresAt: exp };
}

export function revokeSessionToken(token: string): void {
  activeTokens.delete(token);
}

export function getSessionFromRequest(req: Request): AuthSession | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', SESSION_SIGNING_SECRET).update(payload).digest('hex');
  if (!constantTimeEqual(sig, expectedSig)) {
    return null;
  }

  const session = activeTokens.get(token);
  if (!session) return null;
  if (session.exp < Date.now()) {
    activeTokens.delete(token);
    return null;
  }
  return session;
}

export interface AuthedRequest extends Request {
  session?: AuthSession;
}

export function requireAuth(allowedRoles: UserRole[] = ['admin', 'editor', 'reviewer']) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const session = getSessionFromRequest(req);
    if (!session) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (!allowedRoles.includes(session.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action.' });
      return;
    }

    // Verify CSRF header on state-changing requests
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
      const csrfHeader = String(req.headers['x-csrf-token'] ?? '');
      if (!csrfHeader || !constantTimeEqual(csrfHeader, session.csrfToken)) {
        res.status(403).json({ error: 'Invalid or missing CSRF token.' });
        return;
      }
    }

    req.session = session;
    next();
  };
}

export function isEnvPasscodeConfigured(): boolean {
  const code = (process.env.ADMIN_PASSCODE ?? '').trim();
  return code.length > 0;
}

export function needsInitialSetup(): boolean {
  if (isEnvPasscodeConfigured()) return false;
  const db = store.read();
  return db.users.filter((u) => u.role === 'admin').length === 0;
}
