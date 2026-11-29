import fs from 'fs';
import { Router } from 'express';
import { query } from '../db';
import { verifyPlaybackToken } from '../middleware/auth';
import { AppError } from '../middleware/requestContext';
import { resolveStoragePath } from '../services/integrationsService';

const router = Router();

/**
 * Public artwork assets (posters & backdrops)
 */
router.get('/artwork/:filename', (req, res, next) => {
  try {
    const safeName = req.params.filename.replace(/[^a-zA-Z0-9._-]/g, '');
    const filePath = resolveStoragePath(`artwork/${safeName}`);
    if (!fs.existsSync(filePath)) {
      throw new AppError(404, 'ARTWORK_NOT_FOUND', 'Artwork not found');
    }
    if (safeName.endsWith('.svg')) {
      res.setHeader('Content-Type', 'image/svg+xml');
    } else if (safeName.endsWith('.jpg') || safeName.endsWith('.jpeg')) {
      res.setHeader('Content-Type', 'image/jpeg');
    } else if (safeName.endsWith('.png')) {
      res.setHeader('Content-Type', 'image/png');
    }
    res.setHeader('Cache-Control', 'public, max-age=3600');
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    next(err);
  }
});

/**
 * Protected video stream delivery with HTTP 206 Range support.
 * Domain-specific capstone security requirement:
 * Expired subscribers MUST NOT access protected content by replaying old playback links.
 * Every stream request verifies:
 *   1. Valid short-lived signed playback token (?token=...)
 *   2. Active playback_sessions row matching token_jti and not expired/revoked
 *   3. Active entitlement AND active subscription in PostgreSQL
 */
router.get('/streams/:filename', async (req, res, next) => {
  try {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    if (!token) {
      throw new AppError(401, 'PLAYBACK_TOKEN_REQUIRED', 'Signed playback token is required');
    }

    let decoded;
    try {
      decoded = verifyPlaybackToken(token);
    } catch {
      throw new AppError(403, 'INVALID_OR_EXPIRED_TOKEN', 'Playback token is invalid or expired');
    }

    // Verify playback session is active and not revoked/expired
    const sessionRes = await query<{ status: string; expires_at: string }>(
      `SELECT status, expires_at FROM playback_sessions
       WHERE token_jti = $1 AND user_id = $2 AND content_id = $3`,
      [decoded.jti, decoded.sub, decoded.contentId]
    );
    const session = sessionRes.rows[0];
    if (!session || session.status !== 'active' || new Date(session.expires_at) <= new Date()) {
      throw new AppError(403, 'PLAYBACK_SESSION_INVALID', 'Playback session has expired or been revoked');
    }

    // Server-side entitlement check (blocks expired subscribers replaying old links!)
    const entRes = await query(
      `SELECT e.id FROM entitlements e
       JOIN subscriptions s ON s.id = e.subscription_id
       WHERE e.user_id = $1 AND e.status = 'active' AND e.valid_until > NOW() AND s.status = 'active'
       LIMIT 1`,
      [decoded.sub]
    );
    if (!entRes.rows[0]) {
      throw new AppError(
        403,
        'ENTITLEMENT_EXPIRED',
        'Your subscription has expired. Old playback links cannot be replayed.'
      );
    }

    const safeName = req.params.filename.replace(/[^a-zA-Z0-9._-]/g, '');
    const filePath = resolveStoragePath(`streams/${safeName}`);
    if (!fs.existsSync(filePath)) {
      throw new AppError(404, 'MEDIA_FILE_NOT_FOUND', 'Media stream file not found');
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      if (Number.isNaN(start) || start >= fileSize || end >= fileSize) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': 'video/mp4',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': 'video/mp4',
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(filePath).pipe(res);
    }
  } catch (err) {
    next(err);
  }
});

export default router;
