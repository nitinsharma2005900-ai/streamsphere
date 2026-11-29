import bcrypt from 'bcryptjs';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { env } from '../config/env';
import { query } from '../db';
import {
  AuthenticatedRequest,
  hashToken,
  requireAuth,
  signAccessToken,
  signRefreshToken,
  UserRole,
} from '../middleware/auth';
import { AppError } from '../middleware/requestContext';
import { recordAuditLog } from '../services/auditService';

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().min(2).max(120),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  avatarUrl: z.string().url().optional().nullable(),
});

router.post('/register', async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const email = body.email.toLowerCase().trim();

    const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows[0]) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
    }

    const userId = uuidv4();
    const passwordHash = await bcrypt.hash(body.password, 10);
    // Security: self-registration ALWAYS creates 'viewer' role
    await query(
      `INSERT INTO users (id, email, password_hash, full_name, role) VALUES ($1, $2, $3, $4, 'viewer')`,
      [userId, email, passwordHash, body.fullName.trim()]
    );

    const user = { id: userId, email, fullName: body.fullName.trim(), role: 'viewer' as UserRole };
    const accessToken = signAccessToken(user);
    const refreshId = uuidv4();
    const refreshToken = signRefreshToken(userId, refreshId);

    await query(
      `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at)
       VALUES ($1, $2, $3, NOW() + INTERVAL '7 days')`,
      [refreshId, userId, hashToken(refreshToken)]
    );

    await recordAuditLog({
      actorId: userId,
      actorRole: 'viewer',
      action: 'USER_REGISTERED',
      entityType: 'user',
      entityId: userId,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      data: { user, accessToken, refreshToken },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid registration input', err.flatten()));
      return;
    }
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const email = body.email.toLowerCase().trim();

    const { rows } = await query<{
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      role: UserRole;
      is_active: boolean;
    }>('SELECT id, email, password_hash, full_name, role, is_active FROM users WHERE email = $1', [
      email,
    ]);

    const record = rows[0];
    if (!record || !(await bcrypt.compare(body.password, record.password_hash))) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }
    if (!record.is_active) {
      throw new AppError(403, 'ACCOUNT_DISABLED', 'Your account has been suspended');
    }

    const user = {
      id: record.id,
      email: record.email,
      fullName: record.full_name,
      role: record.role,
    };
    const accessToken = signAccessToken(user);
    const refreshId = uuidv4();
    const refreshToken = signRefreshToken(record.id, refreshId);

    await query(
      `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at)
       VALUES ($1, $2, $3, NOW() + INTERVAL '7 days')`,
      [refreshId, record.id, hashToken(refreshToken)]
    );

    await recordAuditLog({
      actorId: record.id,
      actorRole: record.role,
      action: 'USER_LOGIN',
      entityType: 'user',
      entityId: record.id,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      data: { user, accessToken, refreshToken },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid login input', err.flatten()));
      return;
    }
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const body = refreshSchema.parse(req.body);
    const decoded = jwt.verify(body.refreshToken, env.JWT_REFRESH_SECRET) as {
      sub: string;
      jti: string;
      type: string;
    };
    if (decoded.type !== 'refresh') {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Invalid refresh token');
    }

    const tokenHash = hashToken(body.refreshToken);
    const { rows } = await query<{ id: string; revoked_at: string | null; expires_at: string }>(
      'SELECT id, revoked_at, expires_at FROM refresh_tokens WHERE token_hash = $1 AND user_id = $2',
      [tokenHash, decoded.sub]
    );

    const tokenRow = rows[0];
    if (!tokenRow || tokenRow.revoked_at || new Date(tokenRow.expires_at) <= new Date()) {
      throw new AppError(401, 'TOKEN_REVOKED', 'Refresh token has been revoked or expired');
    }

    const userRes = await query<{ id: string; email: string; full_name: string; role: UserRole; is_active: boolean }>(
      'SELECT id, email, full_name, role, is_active FROM users WHERE id = $1',
      [decoded.sub]
    );
    const u = userRes.rows[0];
    if (!u || !u.is_active) {
      throw new AppError(401, 'ACCOUNT_DISABLED', 'User account is inactive');
    }

    // Rotate refresh token
    await query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1', [tokenRow.id]);
    const newRefreshId = uuidv4();
    const newRefreshToken = signRefreshToken(u.id, newRefreshId);
    await query(
      `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at)
       VALUES ($1, $2, $3, NOW() + INTERVAL '7 days')`,
      [newRefreshId, u.id, hashToken(newRefreshToken)]
    );

    const user = { id: u.id, email: u.email, fullName: u.full_name, role: u.role };
    const accessToken = signAccessToken(user);

    res.json({
      success: true,
      data: { user, accessToken, refreshToken: newRefreshToken },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Refresh token is required'));
      return;
    }
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError(401, 'INVALID_REFRESH_TOKEN', 'Invalid or expired refresh token'));
  }
});

router.post('/logout', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const refreshToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : null;
    if (refreshToken) {
      await query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND user_id = $2', [
        hashToken(refreshToken),
        req.user!.id,
      ]);
    }
    res.json({ success: true, data: { loggedOut: true } });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { rows } = await query<{
      id: string;
      email: string;
      full_name: string;
      role: UserRole;
      avatar_url: string | null;
      created_at: string;
    }>('SELECT id, email, full_name, role, avatar_url, created_at FROM users WHERE id = $1', [
      req.user!.id,
    ]);

    const subRes = await query<{
      status: string;
      current_period_end: string;
      cancel_at_period_end: boolean;
      plan_code: string;
      plan_name: string;
      max_concurrent_devices: number;
      max_quality: string;
    }>(
      `SELECT s.status, s.current_period_end, s.cancel_at_period_end,
              p.code AS plan_code, p.name AS plan_name, p.max_concurrent_devices, p.max_quality
       FROM subscriptions s
       JOIN subscription_plans p ON p.id = s.plan_id
       WHERE s.user_id = $1
       ORDER BY s.created_at DESC
       LIMIT 1`,
      [req.user!.id]
    );

    res.json({
      success: true,
      data: {
        user: {
          id: rows[0].id,
          email: rows[0].email,
          fullName: rows[0].full_name,
          role: rows[0].role,
          avatarUrl: rows[0].avatar_url,
          createdAt: rows[0].created_at,
        },
        subscription: subRes.rows[0] ?? null,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/profile', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = updateProfileSchema.parse(req.body);
    const { rows } = await query<{ id: string; email: string; full_name: string; role: UserRole; avatar_url: string | null }>(
      `UPDATE users
       SET full_name = COALESCE($2, full_name),
           avatar_url = COALESCE($3, avatar_url),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, email, full_name, role, avatar_url`,
      [req.user!.id, body.fullName ?? null, body.avatarUrl ?? null]
    );

    res.json({
      success: true,
      data: {
        user: {
          id: rows[0].id,
          email: rows[0].email,
          fullName: rows[0].full_name,
          role: rows[0].role,
          avatarUrl: rows[0].avatar_url,
        },
      },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid profile update payload', err.flatten()));
      return;
    }
    next(err);
  }
});

export default router;
