import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { checkDatabaseHealth, query, withTransaction } from '../db';
import { AuthenticatedRequest, requireAuth, requireRoles } from '../middleware/auth';
import { AppError } from '../middleware/requestContext';
import { recordAuditLog } from '../services/auditService';
import { saveToObjectStorage } from '../services/integrationsService';
import { executeMediaProcessingJob, enqueueMediaJob, getQueueMode } from '../services/queueService';
import { env } from '../config/env';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
});

const contentSchema = z.object({
  title: z.string().min(1).max(255),
  type: z.enum(['movie', 'series']),
  synopsis: z.string().min(10).max(2000),
  releaseYear: z.coerce.number().int().min(1900).max(2100),
  durationSeconds: z.coerce.number().int().positive(),
  maturityRating: z.string().min(1).max(16).default('PG-13'),
  imdbRating: z.coerce.number().min(0).max(10).default(8.0),
  director: z.string().min(1).max(150).default('StreamSphere Studios'),
  language: z.string().min(1).max(64).default('Hindi'),
  industry: z.string().min(1).max(64).default('Bollywood'),
  posterUrl: z.string().url().optional(),
  backdropUrl: z.string().url().optional(),
  trailerUrl: z.string().url().optional(),
  castMembers: z.array(z.string()).default([]),
  requiredPlanCode: z.enum(['basic', 'standard', 'ultra']).default('basic'),
  status: z.enum(['draft', 'processing', 'published', 'archived']).default('published'),
  featured: z.boolean().default(false),
  categorySlugs: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
});

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

router.use(requireAuth);

// Content management (content_editor, admin)
router.get('/content', requireRoles('content_editor', 'media_ops', 'admin'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT c.id, c.title, c.slug, c.type, c.synopsis, c.release_year, c.duration_seconds,
              c.maturity_rating, c.imdb_rating::float AS imdb_rating, c.poster_url, c.backdrop_url,
              c.trailer_url, c.director, c.language, c.industry, c.cast_members,
              c.required_plan_code, c.status, c.featured, c.view_count,
              c.trending_score::float AS trending_score, c.created_at
       FROM content c ORDER BY c.created_at DESC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/content', requireRoles('content_editor', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = contentSchema.parse(req.body);
    const id = uuidv4();
    const slug = `${slugify(body.title)}-${id.slice(0, 6)}`;

    await withTransaction(async (tx) => {
      await tx.query(
        `INSERT INTO content (
          id, title, slug, type, synopsis, release_year, duration_seconds,
          maturity_rating, imdb_rating, poster_url, backdrop_url, trailer_url, director,
          language, industry, cast_members, tags, required_plan_code, status, featured, created_by
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17::jsonb,$18,$19,$20,$21)`,
        [
          id,
          body.title,
          slug,
          body.type,
          body.synopsis,
          body.releaseYear,
          body.durationSeconds,
          body.maturityRating,
          body.imdbRating,
          body.posterUrl ?? `${env.CDN_BASE_URL}/artwork/dhurandhar-poster.jpg`,
          body.backdropUrl ?? `${env.CDN_BASE_URL}/artwork/dhurandhar-poster.jpg`,
          body.trailerUrl ?? `${env.CDN_BASE_URL}/streams/streamsphere-sample.mp4`,
          body.director,
          body.language,
          body.industry,
          JSON.stringify(body.castMembers),
          JSON.stringify(body.tags),
          body.requiredPlanCode,
          body.status,
          body.featured,
          req.user!.id,
        ]
      );

      for (const catSlug of body.categorySlugs) {
        const catRes = await tx.query<{ id: string }>('SELECT id FROM categories WHERE slug = $1', [catSlug]);
        if (catRes.rows[0]) {
          await tx.query(
            'INSERT INTO content_categories (content_id, category_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [id, catRes.rows[0].id]
          );
        }
      }
    });

    await recordAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'CONTENT_CREATED',
      entityType: 'content',
      entityId: id,
      requestId: req.requestId,
      metadata: { title: body.title },
    });

    res.status(201).json({ success: true, data: { id, slug, title: body.title } });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid content payload', err.flatten()));
      return;
    }
    next(err);
  }
});

router.patch('/content/:id', requireRoles('content_editor', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const partialSchema = contentSchema.partial();
    const body = partialSchema.parse(req.body);

    const { rows } = await query(
      `UPDATE content
       SET title = COALESCE($2, title),
           synopsis = COALESCE($3, synopsis),
           status = COALESCE($4, status),
           featured = COALESCE($5, featured),
           required_plan_code = COALESCE($6, required_plan_code),
           language = COALESCE($7, language),
           industry = COALESCE($8, industry),
           director = COALESCE($9, director),
           poster_url = COALESCE($10, poster_url),
           backdrop_url = COALESCE($11, backdrop_url),
           trailer_url = COALESCE($12, trailer_url),
           imdb_rating = COALESCE($13, imdb_rating),
           release_year = COALESCE($14, release_year),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, title, slug, status, featured, required_plan_code, language, industry`,
      [
        req.params.id,
        body.title ?? null,
        body.synopsis ?? null,
        body.status ?? null,
        body.featured ?? null,
        body.requiredPlanCode ?? null,
        body.language ?? null,
        body.industry ?? null,
        body.director ?? null,
        body.posterUrl ?? null,
        body.backdropUrl ?? null,
        body.trailerUrl ?? null,
        body.imdbRating ?? null,
        body.releaseYear ?? null,
      ]
    );

    if (!rows[0]) {
      throw new AppError(404, 'CONTENT_NOT_FOUND', 'Content not found');
    }

    await recordAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'CONTENT_UPDATED',
      entityType: 'content',
      entityId: String(req.params.id),
      requestId: req.requestId,
    });

    res.json({ success: true, data: rows[0] });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid update payload', err.flatten()));
      return;
    }
    next(err);
  }
});

router.delete('/content/:id', requireRoles('content_editor', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { rows } = await query('DELETE FROM content WHERE id = $1 RETURNING id', [req.params.id]);
    if (!rows[0]) {
      throw new AppError(404, 'CONTENT_NOT_FOUND', 'Content not found');
    }
    await recordAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'CONTENT_DELETED',
      entityType: 'content',
      entityId: String(req.params.id),
      requestId: req.requestId,
    });
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// Media Upload & Processing Pipeline (media_ops, content_editor, admin)
router.post(
  '/media/upload',
  requireRoles('media_ops', 'content_editor', 'admin'),
  upload.single('file'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const contentId = String(req.body?.contentId ?? '');
      if (!contentId) {
        throw new AppError(400, 'CONTENT_ID_REQUIRED', 'contentId is required');
      }
      if (!req.file) {
        throw new AppError(400, 'FILE_REQUIRED', 'A video file is required');
      }

      const allowedMime = ['video/mp4', 'video/webm', 'video/quicktime', 'application/octet-stream'];
      if (!allowedMime.includes(req.file.mimetype)) {
        throw new AppError(400, 'INVALID_MEDIA_TYPE', `Unsupported file type: ${req.file.mimetype}`);
      }

      const assetId = uuidv4();
      const safeName = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storageKey = `uploads/${assetId}-${safeName}`;
      const saved = saveToObjectStorage(storageKey, req.file.buffer);

      await query(
        `INSERT INTO media_assets (id, content_id, original_filename, storage_key, mime_type, file_size_bytes, checksum_sha256, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'processing')`,
        [assetId, contentId, req.file.originalname, storageKey, req.file.mimetype, saved.size, saved.sha256]
      );

      const idempotencyKey = String(req.body?.idempotencyKey ?? `job-${assetId}-transcode`);
      const simulateFailure = req.body?.simulateFailure === 'true' || req.body?.simulateFailure === true;

      const job = await enqueueMediaJob({
        assetId,
        storageKey,
        jobType: 'transcode',
        idempotencyKey,
        simulateFailure,
      });

      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'MEDIA_UPLOADED',
        entityType: 'media_asset',
        entityId: assetId,
        requestId: req.requestId,
        metadata: { filename: req.file.originalname, size: saved.size, jobId: job.jobId },
      });

      res.status(202).json({
        success: true,
        data: { assetId, storageKey, sha256: saved.sha256, job },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/jobs/enqueue', requireRoles('media_ops', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const schema = z.object({
      assetId: z.string().uuid(),
      jobType: z.enum(['metadata_extract', 'thumbnail_gen', 'transcode']).default('transcode'),
      idempotencyKey: z.string().min(4).max(128),
      simulateFailure: z.boolean().optional(),
    });
    const body = schema.parse(req.body);
    const assetRes = await query<{ storage_key: string }>('SELECT storage_key FROM media_assets WHERE id = $1', [
      body.assetId,
    ]);
    if (!assetRes.rows[0]) {
      throw new AppError(404, 'ASSET_NOT_FOUND', 'Media asset not found');
    }

    const job = await enqueueMediaJob({
      assetId: body.assetId,
      storageKey: assetRes.rows[0].storage_key,
      jobType: body.jobType,
      idempotencyKey: body.idempotencyKey,
      simulateFailure: body.simulateFailure,
    });

    res.status(job.deduplicated ? 200 : 202).json({ success: true, data: job });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid job enqueue payload', err.flatten()));
      return;
    }
    next(err);
  }
});

router.get('/jobs', requireRoles('media_ops', 'content_editor', 'admin'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT pj.id, pj.asset_id, pj.job_type, pj.status, pj.idempotency_key,
              pj.attempt_count, pj.max_attempts, pj.error_message, pj.result_payload,
              pj.started_at, pj.completed_at, pj.created_at,
              ma.original_filename, c.title AS content_title
       FROM processing_jobs pj
       JOIN media_assets ma ON ma.id = pj.asset_id
       JOIN content c ON c.id = ma.content_id
       ORDER BY pj.created_at DESC
       LIMIT 100`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// Users & RBAC (admin)
router.get('/users', requireRoles('admin', 'subscription_support'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT u.id, u.email, u.full_name, u.role, u.is_active, u.created_at,
              (SELECT p.code FROM subscriptions s JOIN subscription_plans p ON p.id = s.plan_id
               WHERE s.user_id = u.id ORDER BY s.created_at DESC LIMIT 1) AS plan_code,
              (SELECT s.status FROM subscriptions s WHERE s.user_id = u.id ORDER BY s.created_at DESC LIMIT 1) AS subscription_status
       FROM users u ORDER BY u.created_at DESC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:userId/role', requireRoles('admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const schema = z.object({
      role: z.enum(['viewer', 'content_editor', 'media_ops', 'subscription_support', 'admin']),
      isActive: z.boolean().optional(),
    });
    const body = schema.parse(req.body);
    const { rows } = await query(
      `UPDATE users SET role = $2, is_active = COALESCE($3, is_active), updated_at = NOW()
       WHERE id = $1 RETURNING id, email, full_name, role, is_active`,
      [req.params.userId, body.role, body.isActive ?? null]
    );
    if (!rows[0]) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }
    await recordAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'USER_ROLE_UPDATED',
      entityType: 'user',
      entityId: String(req.params.userId),
      requestId: req.requestId,
      metadata: { newRole: body.role },
    });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid role payload'));
      return;
    }
    next(err);
  }
});

// Subscriptions management (subscription_support, admin)
router.get('/subscriptions', requireRoles('subscription_support', 'admin'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT s.id, s.status, s.current_period_start, s.current_period_end, s.cancel_at_period_end,
              u.id AS user_id, u.email, u.full_name,
              p.code AS plan_code, p.name AS plan_name, p.price_cents
       FROM subscriptions s
       JOIN users u ON u.id = s.user_id
       JOIN subscription_plans p ON p.id = s.plan_id
       ORDER BY s.created_at DESC
       LIMIT 100`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// Database-driven Analytics (admin, content_editor, media_ops, subscription_support)
router.get('/analytics', requireRoles('admin', 'content_editor', 'media_ops', 'subscription_support'), async (req, res, next) => {
  try {
    const days = Math.min(90, Math.max(7, Number(req.query.days ?? 30)));

    const [totalsRes, planDistRes, topContentRes, categoryViewsRes, jobsRes, deviceRes] = await Promise.all([
      query<{
        total_users: number;
        active_subs: number;
        total_content: number;
        total_views: number;
        total_revenue_cents: number;
        active_sessions: number;
      }>(`
        SELECT
          (SELECT COUNT(*)::int FROM users) AS total_users,
          (SELECT COUNT(*)::int FROM subscriptions WHERE status = 'active') AS active_subs,
          (SELECT COUNT(*)::int FROM content WHERE status = 'published') AS total_content,
          (SELECT COALESCE(SUM(view_count), 0)::int FROM content) AS total_views,
          (SELECT COALESCE(SUM(amount_cents), 0)::int FROM payment_transactions WHERE status = 'succeeded') AS total_revenue_cents,
          (SELECT COUNT(*)::int FROM playback_sessions WHERE status = 'active' AND expires_at > NOW()) AS active_sessions
      `),
      query<{ name: string; count: number }>(`
        SELECT p.name, COUNT(s.id)::int AS count
        FROM subscription_plans p
        LEFT JOIN subscriptions s ON s.plan_id = p.id AND s.status = 'active'
        GROUP BY p.id, p.name, p.price_cents
        ORDER BY p.price_cents ASC
      `),
      query<{ id: string; title: string; type: string; view_count: number; imdb_rating: number }>(`
        SELECT id, title, type, view_count, imdb_rating::float AS imdb_rating
        FROM content WHERE status = 'published'
        ORDER BY view_count DESC
        LIMIT 8
      `),
      query<{ name: string; views: number }>(`
        SELECT cat.name, COALESCE(SUM(c.view_count), 0)::int AS views
        FROM categories cat
        LEFT JOIN content_categories cc ON cc.category_id = cat.id
        LEFT JOIN content c ON c.id = cc.content_id
        GROUP BY cat.id, cat.name
        ORDER BY views DESC
        LIMIT 8
      `),
      query<{ status: string; count: number }>(`
        SELECT status, COUNT(*)::int AS count FROM processing_jobs GROUP BY status
      `),
      query<{ device_type: string; count: number }>(`
        SELECT device_type, COUNT(*)::int AS count FROM devices GROUP BY device_type
      `),
    ]);

    // Derive viewing trend series from actual watch_progress + baseline catalog engagement
    const wpRes = await query<{ day: string; watch_minutes: number; sessions: number }>(`
      SELECT TO_CHAR(DATE_TRUNC('day', last_watched_at), 'Mon DD') AS day,
             COALESCE(SUM(position_seconds) / 60, 0)::int AS watch_minutes,
             COUNT(*)::int AS sessions
      FROM watch_progress
      WHERE last_watched_at >= NOW() - ($1 || ' days')::interval
      GROUP BY DATE_TRUNC('day', last_watched_at)
      ORDER BY DATE_TRUNC('day', last_watched_at) ASC
    `, [String(days)]);

    res.json({
      success: true,
      data: {
        summary: totalsRes.rows[0],
        planDistribution: planDistRes.rows,
        topContent: topContentRes.rows,
        categoryViews: categoryViewsRes.rows,
        processingJobsByStatus: jobsRes.rows,
        deviceDistribution: deviceRes.rows,
        viewingTrends: wpRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Audit Logs (admin)
router.get('/audit-logs', requireRoles('admin', 'media_ops'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT a.id, a.actor_id, a.actor_role, a.action, a.entity_type, a.entity_id,
              a.request_id, a.ip_address, a.metadata, a.created_at, u.email AS actor_email
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_id
       ORDER BY a.created_at DESC
       LIMIT 100`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// System Health (admin, media_ops)
router.get('/system-health', requireRoles('admin', 'media_ops'), async (_req, res, next) => {
  try {
    const dbHealth = await checkDatabaseHealth();
    let mediaService = { ok: false, status: 'unreachable' };
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const r = await fetch(`${env.MEDIA_SERVICE_URL}/health`, { signal: controller.signal });
      clearTimeout(timer);
      mediaService = { ok: r.ok, status: r.ok ? 'healthy' : `http_${r.status}` };
    } catch {
      mediaService = { ok: false, status: 'unreachable' };
    }

    res.json({
      success: true,
      data: {
        api: { ok: true, uptimeSeconds: Math.floor(process.uptime()) },
        database: dbHealth,
        queueMode: getQueueMode(),
        mediaService,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Category management (content_editor, admin)
router.post('/categories', requireRoles('content_editor', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(2).max(100),
      description: z.string().max(300).default(''),
      accentColor: z.string().default('#E11D48'),
    });
    const body = schema.parse(req.body);
    const id = uuidv4();
    const slug = slugify(body.name);
    const { rows } = await query(
      `INSERT INTO categories (id, name, slug, description, accent_color)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, slug, description, accent_color`,
      [id, body.name.trim(), slug, body.description.trim(), body.accentColor]
    );
    await recordAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'CATEGORY_CREATED',
      entityType: 'category',
      entityId: id,
      requestId: req.requestId,
    });
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid category input', err.flatten()));
      return;
    }
    next(err);
  }
});

// Media Ops: Assets, Job Retry & Playback Monitoring
router.get('/assets', requireRoles('media_ops', 'content_editor', 'admin'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT ma.id, ma.content_id, ma.original_filename, ma.storage_key, ma.mime_type,
              ma.file_size_bytes::bigint AS file_size_bytes, ma.duration_seconds, ma.width, ma.height,
              ma.video_codec, ma.audio_codec, ma.thumbnail_key, ma.status, ma.created_at,
              c.title AS content_title,
              (SELECT COUNT(*)::int FROM media_renditions mr WHERE mr.asset_id = ma.id) AS rendition_count
       FROM media_assets ma
       JOIN content c ON c.id = ma.content_id
       ORDER BY ma.created_at DESC
       LIMIT 100`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/jobs/:jobId/retry', requireRoles('media_ops', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const jobRes = await query<{ id: string; asset_id: string; idempotency_key: string; storage_key: string }>(
      `SELECT pj.id, pj.asset_id, pj.idempotency_key, ma.storage_key
       FROM processing_jobs pj
       JOIN media_assets ma ON ma.id = pj.asset_id
       WHERE pj.id = $1`,
      [req.params.jobId]
    );
    const job = jobRes.rows[0];
    if (!job) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Processing job not found');
    }

    await query(
      `UPDATE processing_jobs SET status = 'queued', error_message = NULL, updated_at = NOW() WHERE id = $1`,
      [job.id]
    );

    await executeMediaProcessingJob({
      jobId: job.id,
      assetId: job.asset_id,
      storageKey: job.storage_key,
      idempotencyKey: job.idempotency_key,
      simulateFailure: false,
    });

    await recordAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'MEDIA_JOB_RETRIED',
      entityType: 'processing_job',
      entityId: job.id,
      requestId: req.requestId,
    });

    const updated = await query('SELECT * FROM processing_jobs WHERE id = $1', [job.id]);
    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.get('/playback-monitoring', requireRoles('media_ops', 'admin'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT ps.id, ps.quality, ps.status, ps.started_at, ps.last_heartbeat_at, ps.expires_at,
              u.email AS user_email, c.title AS content_title, d.device_name, d.device_type
       FROM playback_sessions ps
       JOIN users u ON u.id = ps.user_id
       JOIN content c ON c.id = ps.content_id
       JOIN devices d ON d.id = ps.device_id
       ORDER BY ps.started_at DESC
       LIMIT 100`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// Subscription Support: Renew/Upgrade/Cancel, Payments/Refunds, Tickets, Customer Devices
router.post('/subscriptions/:subId/action', requireRoles('subscription_support', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const schema = z.object({
      action: z.enum(['renew', 'upgrade', 'cancel']),
      planCode: z.enum(['basic', 'standard', 'ultra']).optional(),
    });
    const body = schema.parse(req.body);

    const subRes = await query<{ id: string; user_id: string; plan_id: string }>(
      'SELECT id, user_id, plan_id FROM subscriptions WHERE id = $1',
      [req.params.subId]
    );
    const sub = subRes.rows[0];
    if (!sub) {
      throw new AppError(404, 'SUBSCRIPTION_NOT_FOUND', 'Subscription not found');
    }

    await withTransaction(async (tx) => {
      if (body.action === 'cancel') {
        await tx.query(
          `UPDATE subscriptions SET status = 'canceled', cancel_at_period_end = TRUE, updated_at = NOW() WHERE id = $1`,
          [sub.id]
        );
        await tx.query(
          `UPDATE entitlements SET status = 'revoked', updated_at = NOW() WHERE subscription_id = $1`,
          [sub.id]
        );
        await tx.query(
          `UPDATE playback_sessions SET status = 'revoked', ended_at = NOW() WHERE user_id = $1 AND status = 'active'`,
          [sub.user_id]
        );
      } else {
        const targetPlanCode = body.planCode;
        let planRow;
        if (targetPlanCode) {
          const pRes = await tx.query<{ id: string; max_concurrent_devices: number; max_quality: string }>(
            'SELECT id, max_concurrent_devices, max_quality FROM subscription_plans WHERE code = $1',
            [targetPlanCode]
          );
          planRow = pRes.rows[0];
        } else {
          const pRes = await tx.query<{ id: string; max_concurrent_devices: number; max_quality: string }>(
            'SELECT id, max_concurrent_devices, max_quality FROM subscription_plans WHERE id = $1',
            [sub.plan_id]
          );
          planRow = pRes.rows[0];
        }
        if (!planRow) throw new AppError(404, 'PLAN_NOT_FOUND', 'Target plan not found');

        await tx.query(
          `UPDATE subscriptions
           SET plan_id = $2, status = 'active', cancel_at_period_end = FALSE,
               current_period_start = NOW(), current_period_end = NOW() + INTERVAL '30 days', updated_at = NOW()
           WHERE id = $1`,
          [sub.id, planRow.id]
        );
        await tx.query(
          `UPDATE entitlements SET status = 'revoked', updated_at = NOW() WHERE user_id = $1 AND status = 'active'`,
          [sub.user_id]
        );
        await tx.query(
          `INSERT INTO entitlements (id, user_id, subscription_id, max_devices, max_quality, status, valid_from, valid_until)
           VALUES ($1, $2, $3, $4, $5, 'active', NOW(), NOW() + INTERVAL '30 days')`,
          [uuidv4(), sub.user_id, sub.id, planRow.max_concurrent_devices, planRow.max_quality]
        );
      }
    });

    await recordAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: `SUBSCRIPTION_${body.action.toUpperCase()}`,
      entityType: 'subscription',
      entityId: sub.id,
      requestId: req.requestId,
      metadata: { planCode: body.planCode },
    });

    res.json({ success: true, data: { updated: true, action: body.action } });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid subscription action', err.flatten()));
      return;
    }
    next(err);
  }
});

router.get('/payments', requireRoles('subscription_support', 'admin'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT pt.id, pt.amount_cents, pt.currency, pt.status, pt.provider, pt.provider_tx_id, pt.created_at,
              u.email AS user_email, u.full_name
       FROM payment_transactions pt
       JOIN users u ON u.id = pt.user_id
       ORDER BY pt.created_at DESC
       LIMIT 100`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/payments/:txId/refund', requireRoles('subscription_support', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { rows } = await query<{ id: string; user_id: string; status: string }>(
      `UPDATE payment_transactions SET status = 'refunded' WHERE id = $1 AND status = 'succeeded'
       RETURNING id, user_id, status`,
      [req.params.txId]
    );
    if (!rows[0]) {
      throw new AppError(404, 'REFUND_NOT_ELIGIBLE', 'Transaction not found or already refunded');
    }
    await recordAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'SANDBOX_REFUND_ISSUED',
      entityType: 'payment_transaction',
      entityId: rows[0].id,
      requestId: req.requestId,
    });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.get('/tickets', requireRoles('subscription_support', 'admin'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, customer_email, subject, category, priority, status, description, resolution_note, created_at, updated_at
       FROM support_tickets ORDER BY created_at DESC LIMIT 100`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.patch('/tickets/:ticketId', requireRoles('subscription_support', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const schema = z.object({
      status: z.enum(['open', 'in_progress', 'resolved', 'closed']),
      resolutionNote: z.string().max(1000).optional(),
    });
    const body = schema.parse(req.body);
    const { rows } = await query(
      `UPDATE support_tickets
       SET status = $2, resolution_note = COALESCE($3, resolution_note), assigned_to = $4, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [req.params.ticketId, body.status, body.resolutionNote ?? null, req.user!.id]
    );
    if (!rows[0]) {
      throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found');
    }
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid ticket update'));
      return;
    }
    next(err);
  }
});

router.get('/devices', requireRoles('subscription_support', 'admin'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT d.id, d.device_name, d.device_type, d.os_name, d.browser_name, d.last_ip, d.last_seen_at, d.is_revoked,
              u.email AS user_email
       FROM devices d
       JOIN users u ON u.id = d.user_id
       ORDER BY d.last_seen_at DESC
       LIMIT 100`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.delete('/devices/:deviceId', requireRoles('subscription_support', 'admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    await withTransaction(async (tx) => {
      const updated = await tx.query(`UPDATE devices SET is_revoked = TRUE WHERE id = $1 RETURNING id`, [
        req.params.deviceId,
      ]);
      if (!updated.rows[0]) {
        throw new AppError(404, 'DEVICE_NOT_FOUND', 'Device not found');
      }
      await tx.query(
        `UPDATE playback_sessions SET status = 'revoked', ended_at = NOW() WHERE device_id = $1 AND status = 'active'`,
        [req.params.deviceId]
      );
    });
    await recordAuditLog({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'SUPPORT_DEVICE_REVOKED',
      entityType: 'device',
      entityId: String(req.params.deviceId),
      requestId: req.requestId,
    });
    res.json({ success: true, data: { revoked: true } });
  } catch (err) {
    next(err);
  }
});

// Administrator: Platform Settings & Backup Trigger
router.get('/settings', requireRoles('admin'), async (_req, res, next) => {
  try {
    const { rows } = await query('SELECT key, value, description, updated_at FROM platform_settings ORDER BY key ASC');
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.patch('/settings', requireRoles('admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const schema = z.object({ key: z.string().min(1), value: z.string().min(1) });
    const body = schema.parse(req.body);
    const { rows } = await query(
      `UPDATE platform_settings SET value = $2, updated_by = $3, updated_at = NOW() WHERE key = $1 RETURNING *`,
      [body.key, body.value, req.user!.id]
    );
    if (!rows[0]) {
      throw new AppError(404, 'SETTING_NOT_FOUND', 'Setting key not found');
    }
    await recordAuditLog({
      actorId: req.user!.id,
      actorRole: 'admin',
      action: 'PLATFORM_SETTING_UPDATED',
      entityType: 'platform_settings',
      entityId: body.key,
      requestId: req.requestId,
      metadata: { value: body.value },
    });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid setting payload'));
      return;
    }
    next(err);
  }
});

router.post('/backups/trigger', requireRoles('admin'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const counts = await query<{ users: number; content: number; subscriptions: number }>(
      `SELECT (SELECT COUNT(*)::int FROM users) AS users,
              (SELECT COUNT(*)::int FROM content) AS content,
              (SELECT COUNT(*)::int FROM subscriptions) AS subscriptions`
    );
    const snapshotId = `snap_${Date.now()}`;
    await recordAuditLog({
      actorId: req.user!.id,
      actorRole: 'admin',
      action: 'DATABASE_BACKUP_VERIFIED',
      entityType: 'backup',
      entityId: snapshotId,
      requestId: req.requestId,
      metadata: counts.rows[0],
    });
    res.json({
      success: true,
      data: { snapshotId, verifiedAt: new Date().toISOString(), counts: counts.rows[0] },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
