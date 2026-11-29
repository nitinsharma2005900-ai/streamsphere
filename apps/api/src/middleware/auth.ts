import crypto from 'crypto';
import { NextFunction, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { query } from '../db';
import { AppError, RequestWithContext } from './requestContext';

export type UserRole =
  | 'viewer'
  | 'content_editor'
  | 'media_ops'
  | 'subscription_support'
  | 'admin';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends RequestWithContext {
  user?: AuthUser;
}

export interface PlaybackTokenPayload {
  jti: string;
  sub: string;
  contentId: string;
  deviceId: string;
  quality: string;
  type: 'playback';
}

export function signAccessToken(user: AuthUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      type: 'access',
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '30m' }
  );
}

export function signRefreshToken(userId: string, tokenId: string): string {
  return jwt.sign({ sub: userId, jti: tokenId, type: 'refresh' }, env.JWT_REFRESH_SECRET, {
    expiresIn: '7d',
  });
}

export function signPlaybackToken(payload: Omit<PlaybackTokenPayload, 'type'>, ttlSeconds = 300): string {
  return jwt.sign({ ...payload, type: 'playback' }, env.PLAYBACK_SIGNING_SECRET, {
    expiresIn: ttlSeconds,
  });
}

export function verifyPlaybackToken(token: string): PlaybackTokenPayload {
  const decoded = jwt.verify(token, env.PLAYBACK_SIGNING_SECRET) as PlaybackTokenPayload;
  if (decoded.type !== 'playback' || !decoded.jti || !decoded.sub || !decoded.contentId) {
    throw new AppError(403, 'INVALID_PLAYBACK_TOKEN', 'Invalid playback token');
  }
  return decoded;
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.header('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required');
    }
    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as {
      sub: string;
      email: string;
      fullName: string;
      role: UserRole;
      type: string;
    };

    if (decoded.type !== 'access') {
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid access token');
    }

    const { rows } = await query<{ id: string; email: string; full_name: string; role: UserRole; is_active: boolean }>(
      'SELECT id, email, full_name, role, is_active FROM users WHERE id = $1',
      [decoded.sub]
    );
    if (!rows[0] || !rows[0].is_active) {
      throw new AppError(401, 'ACCOUNT_DISABLED', 'User account is inactive or not found');
    }

    req.user = {
      id: rows[0].id,
      email: rows[0].email,
      fullName: rows[0].full_name,
      role: rows[0].role,
    };
    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token'));
  }
}

export function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.header('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  requireAuth(req, _res, (err) => {
    if (err) {
      req.user = undefined;
    }
    next();
  });
}

export function requireRoles(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          `Role '${req.user.role}' is not authorized to perform this action`
        )
      );
      return;
    }
    next();
  };
}
