import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { query, withTransaction } from '../db';
import { AuthenticatedRequest, requireAuth, signPlaybackToken } from '../middleware/auth';
import { AppError } from '../middleware/requestContext';
import { recordAuditLog } from '../services/auditService';
import { buildSignedStreamUrl } from '../services/integrationsService';

const router = Router();

const PLAN_RANK: Record<string, number> = { basic: 1, standard: 2, ultra: 3 };

const authorizeSchema = z.object({
  contentId: z.string().uuid(),
  deviceFingerprint: z.string().min(3).max(128).default('web-default'),
  deviceName: z.string().min(1).max(120).default('Web Browser'),
  deviceType: z.enum(['web', 'mobile', 'tv', 'tablet']).default('web'),
  osName: z.string().max(64).default('Web'),
  browserName: z.string().max(64).default('Browser'),
  requestedQuality: z.enum(['480p', '720p', '1080p', '4K']).optional(),
});

const heartbeatSchema = z.object({
  sessionId: z.string().uuid(),
});

const progressSchema = z.object({
  contentId: z.string().uuid(),
  positionSeconds: z.number().int().min(0),
  durationSeconds: z.number().int().positive(),
});

router.post('/authorize', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = authorizeSchema.parse(req.body);
    const userId = req.user!.id;

    const result = await withTransaction(async (tx) => {
      // 1. Validate content exists and is published
      const contentRes = await tx.query<{
        id: string;
        title: string;
        required_plan_code: string;
        duration_seconds: number;
      }>(
        `SELECT id, title, required_plan_code, duration_seconds FROM content WHERE id = $1 AND status = 'published'`,
        [body.contentId]
      );
      const content = contentRes.rows[0];
      if (!content) {
        throw new AppError(404, 'CONTENT_NOT_FOUND', 'Content not found or unavailable');
      }

      // 2. Validate active subscription & entitlement
      const entRes = await tx.query<{
        entitlement_id: string;
        subscription_id: string;
        max_devices: number;
        max_quality: string;
        plan_code: string;
        valid_until: string;
      }>(
        `SELECT e.id AS entitlement_id, e.subscription_id, e.max_devices, e.max_quality,
                p.code AS plan_code, e.valid_until
         FROM entitlements e
         JOIN subscriptions s ON s.id = e.subscription_id
         JOIN subscription_plans p ON p.id = s.plan_id
         WHERE e.user_id = $1
           AND e.status = 'active'
           AND e.valid_until > NOW()
           AND s.status = 'active'
         ORDER BY e.valid_until DESC
         LIMIT 1`,
        [userId]
      );

      const ent = entRes.rows[0];
      if (!ent) {
        throw new AppError(
          403,
          'SUBSCRIPTION_REQUIRED',
          'An active StreamSphere subscription is required to stream this title'
        );
      }

      if ((PLAN_RANK[ent.plan_code] ?? 0) < (PLAN_RANK[content.required_plan_code] ?? 1)) {
        throw new AppError(
          403,
          'PLAN_UPGRADE_REQUIRED',
          `This title requires the ${content.required_plan_code.toUpperCase()} plan or higher`
        );
      }

      // 3. Upsert device and verify not revoked
      const devRes = await tx.query<{ id: string; is_revoked: boolean }>(
        `INSERT INTO devices (id, user_id, device_fingerprint, device_name, device_type, os_name, browser_name, last_ip, last_seen_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
         ON CONFLICT (user_id, device_fingerprint)
         DO UPDATE SET device_name = EXCLUDED.device_name, last_ip = EXCLUDED.last_ip, last_seen_at = NOW()
         RETURNING id, is_revoked`,
        [
          uuidv4(),
          userId,
          body.deviceFingerprint,
          body.deviceName,
          body.deviceType,
          body.osName,
          body.browserName,
          req.ip ?? '127.0.0.1',
        ]
      );
      const device = devRes.rows[0];
      if (device.is_revoked) {
        throw new AppError(403, 'DEVICE_REVOKED', 'This device has been revoked from your account');
      }

      // 4. Enforce concurrent device limit (count distinct active devices with non-expired sessions)
      // Mark stale sessions as expired first
      await tx.query(
        `UPDATE playback_sessions SET status = 'expired'
         WHERE user_id = $1 AND status = 'active' AND expires_at <= NOW()`,
        [userId]
      );

      const activeDevicesRes = await tx.query<{ device_id: string }>(
        `SELECT DISTINCT device_id FROM playback_sessions
         WHERE user_id = $1 AND status = 'active' AND expires_at > NOW()`,
        [userId]
      );
      const activeDeviceIds = activeDevicesRes.rows.map((r) => r.device_id);
      const isCurrentDeviceActive = activeDeviceIds.includes(device.id);

      if (!isCurrentDeviceActive && activeDeviceIds.length >= ent.max_devices) {
        throw new AppError(
          409,
          'CONCURRENT_DEVICE_LIMIT',
          `Concurrent device limit reached (${ent.max_devices} active stream${ent.max_devices > 1 ? 's' : ''} allowed on your plan)`
        );
      }

      // 5. Resolve media rendition
      const assetRes = await tx.query<{ id: string; storage_key: string }>(
        `SELECT id, storage_key FROM media_assets WHERE content_id = $1 AND status = 'ready' ORDER BY created_at DESC LIMIT 1`,
        [body.contentId]
      );
      const storageKey = assetRes.rows[0]?.storage_key ?? 'streams/streamsphere-sample.mp4';
      const quality = body.requestedQuality ?? ent.max_quality;

      // 6. Create playback session & short-lived signed token (5 minutes TTL, refreshed via heartbeat)
      const sessionId = uuidv4();
      const tokenJti = uuidv4();
      const ttlSeconds = 300;
      const playbackToken = signPlaybackToken(
        {
          jti: tokenJti,
          sub: userId,
          contentId: body.contentId,
          deviceId: device.id,
          quality,
        },
        ttlSeconds
      );

      await tx.query(
        `INSERT INTO playback_sessions (id, user_id, content_id, device_id, token_jti, quality, status, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, 'active', NOW() + INTERVAL '5 minutes')`,
        [sessionId, userId, body.contentId, device.id, tokenJti, quality]
      );

      await tx.query('UPDATE content SET view_count = view_count + 1 WHERE id = $1', [body.contentId]);

      const streamUrl = buildSignedStreamUrl(storageKey, playbackToken);

      return {
        sessionId,
        deviceId: device.id,
        quality,
        playbackToken,
        streamUrl,
        expiresInSeconds: ttlSeconds,
      };
    });

    await recordAuditLog({
      actorId: userId,
      actorRole: req.user!.role,
      action: 'PLAYBACK_AUTHORIZED',
      entityType: 'content',
      entityId: body.contentId,
      requestId: req.requestId,
      ipAddress: req.ip,
      metadata: { sessionId: result.sessionId, quality: result.quality },
    });

    res.json({ success: true, data: result });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid playback request', err.flatten()));
      return;
    }
    next(err);
  }
});

router.post('/heartbeat', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = heartbeatSchema.parse(req.body);
    const userId = req.user!.id;

    // Re-verify subscription is still active on every heartbeat
    const entRes = await query(
      `SELECT id FROM entitlements WHERE user_id = $1 AND status = 'active' AND valid_until > NOW() LIMIT 1`,
      [userId]
    );
    if (!entRes.rows[0]) {
      await query(
        `UPDATE playback_sessions SET status = 'revoked', ended_at = NOW() WHERE id = $1 AND user_id = $2`,
        [body.sessionId, userId]
      );
      throw new AppError(403, 'SUBSCRIPTION_EXPIRED', 'Subscription expired; playback session terminated');
    }

    const { rows } = await query<{ id: string; content_id: string; device_id: string; quality: string }>(
      `UPDATE playback_sessions
       SET last_heartbeat_at = NOW(), expires_at = NOW() + INTERVAL '5 minutes'
       WHERE id = $1 AND user_id = $2 AND status = 'active' AND expires_at > NOW()
       RETURNING id, content_id, device_id, quality`,
      [body.sessionId, userId]
    );

    if (!rows[0]) {
      throw new AppError(403, 'SESSION_EXPIRED', 'Playback session is no longer active');
    }

    const newJti = uuidv4();
    await query('UPDATE playback_sessions SET token_jti = $2 WHERE id = $1', [rows[0].id, newJti]);
    const refreshedToken = signPlaybackToken(
      {
        jti: newJti,
        sub: userId,
        contentId: rows[0].content_id,
        deviceId: rows[0].device_id,
        quality: rows[0].quality,
      },
      300
    );

    res.json({
      success: true,
      data: {
        sessionId: rows[0].id,
        playbackToken: refreshedToken,
        expiresInSeconds: 300,
      },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid heartbeat payload'));
      return;
    }
    next(err);
  }
});

router.post('/progress', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = progressSchema.parse(req.body);
    const pct = Math.min(100, Number(((body.positionSeconds / body.durationSeconds) * 100).toFixed(2)));
    const completed = pct >= 90;

    const { rows } = await query(
      `INSERT INTO watch_progress (id, user_id, content_id, position_seconds, duration_seconds, progress_percent, completed, last_watched_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
       ON CONFLICT (user_id, content_id)
       DO UPDATE SET position_seconds = EXCLUDED.position_seconds,
                     duration_seconds = EXCLUDED.duration_seconds,
                     progress_percent = EXCLUDED.progress_percent,
                     completed = EXCLUDED.completed,
                     last_watched_at = NOW()
       RETURNING id, content_id, position_seconds, duration_seconds, progress_percent::float AS progress_percent, completed, last_watched_at`,
      [uuidv4(), req.user!.id, body.contentId, body.positionSeconds, body.durationSeconds, pct, completed]
    );

    res.json({ success: true, data: rows[0] });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid watch progress payload', err.flatten()));
      return;
    }
    next(err);
  }
});

router.post('/end', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = heartbeatSchema.parse(req.body);
    await query(
      `UPDATE playback_sessions SET status = 'ended', ended_at = NOW()
       WHERE id = $1 AND user_id = $2`,
      [body.sessionId, req.user!.id]
    );
    res.json({ success: true, data: { ended: true } });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid sessionId'));
      return;
    }
    next(err);
  }
});

router.get('/continue-watching', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { rows } = await query(
      `SELECT wp.position_seconds, wp.duration_seconds, wp.progress_percent::float AS progress_percent,
              wp.completed, wp.last_watched_at,
              c.id, c.title, c.slug, c.type, c.poster_url, c.backdrop_url, c.release_year,
              c.maturity_rating, c.imdb_rating::float AS imdb_rating, c.required_plan_code
       FROM watch_progress wp
       JOIN content c ON c.id = wp.content_id
       WHERE wp.user_id = $1 AND wp.completed = FALSE
       ORDER BY wp.last_watched_at DESC
       LIMIT 20`,
      [req.user!.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/history', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { rows } = await query(
      `SELECT wp.position_seconds, wp.duration_seconds, wp.progress_percent::float AS progress_percent,
              wp.completed, wp.last_watched_at,
              c.id, c.title, c.slug, c.type, c.poster_url, c.backdrop_url, c.release_year,
              c.maturity_rating, c.imdb_rating::float AS imdb_rating
       FROM watch_progress wp
       JOIN content c ON c.id = wp.content_id
       WHERE wp.user_id = $1
       ORDER BY wp.last_watched_at DESC
       LIMIT 50`,
      [req.user!.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

export default router;
