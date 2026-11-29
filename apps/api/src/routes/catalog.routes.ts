import { Router } from 'express';
import { query } from '../db';
import { AuthenticatedRequest, optionalAuth } from '../middleware/auth';
import { AppError } from '../middleware/requestContext';
import { callPythonRecommendations } from '../services/integrationsService';

const router = Router();

router.get('/categories', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT c.id, c.name, c.slug, c.description, c.accent_color, c.display_order,
              COUNT(cc.content_id)::int AS content_count
       FROM categories c
       LEFT JOIN content_categories cc ON cc.category_id = c.id
       GROUP BY c.id
       ORDER BY c.display_order ASC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/content', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(60, Math.max(1, Number(req.query.limit ?? 24)));
    const offset = (page - 1) * limit;
    const type = typeof req.query.type === 'string' && ['movie', 'series'].includes(req.query.type) ? req.query.type : null;
    const category = typeof req.query.category === 'string' && req.query.category.trim() ? req.query.category.trim() : null;
    const industry = typeof req.query.industry === 'string' && req.query.industry.trim() ? req.query.industry.trim() : null;
    const language = typeof req.query.language === 'string' && req.query.language.trim() ? req.query.language.trim() : null;
    const search = typeof req.query.q === 'string' && req.query.q.trim() ? req.query.q.trim() : null;
    const featured = req.query.featured === 'true' ? true : null;
    const sort = req.query.sort === 'rating' ? 'imdb_rating DESC' : req.query.sort === 'newest' ? 'release_year DESC, created_at DESC' : 'trending_score DESC';

    const where: string[] = [`c.status = 'published'`];
    const params: unknown[] = [];

    if (type) {
      params.push(type);
      where.push(`c.type = $${params.length}`);
    }
    if (industry) {
      params.push(industry);
      where.push(`c.industry = $${params.length}`);
    }
    if (language) {
      params.push(language);
      where.push(`c.language = $${params.length}`);
    }
    if (featured !== null) {
      params.push(featured);
      where.push(`c.featured = $${params.length}`);
    }
    if (search) {
      params.push(`%${search.toLowerCase()}%`);
      where.push(`(LOWER(c.title) LIKE $${params.length} OR LOWER(c.synopsis) LIKE $${params.length} OR LOWER(c.director) LIKE $${params.length} OR LOWER(c.language) LIKE $${params.length})`);
    }
    if (category) {
      params.push(category);
      where.push(`EXISTS (
        SELECT 1 FROM content_categories cc2
        JOIN categories cat2 ON cat2.id = cc2.category_id
        WHERE cc2.content_id = c.id AND cat2.slug = $${params.length}
      )`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const countRes = await query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM content c ${whereSql}`,
      params
    );
    const total = Number(countRes.rows[0]?.total ?? 0);

    const listParams = [...params, limit, offset];
    const { rows } = await query(
      `SELECT c.id, c.title, c.slug, c.type, c.synopsis, c.release_year, c.duration_seconds,
              c.maturity_rating, c.imdb_rating::float AS imdb_rating, c.poster_url, c.backdrop_url,
              c.trailer_url, c.director, c.language, c.industry, c.cast_members, c.tags,
              c.required_plan_code, c.featured, c.trending_score::float AS trending_score, c.view_count,
              COALESCE(
                (SELECT json_agg(json_build_object('id', cat.id, 'name', cat.name, 'slug', cat.slug, 'accent_color', cat.accent_color))
                 FROM content_categories cc
                 JOIN categories cat ON cat.id = cc.category_id
                 WHERE cc.content_id = c.id),
                '[]'::json
              ) AS categories
       FROM content c
       ${whereSql}
       ORDER BY ${sort}
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    res.json({
      success: true,
      data: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/content/:idOrSlug', async (req, res, next) => {
  try {
    const val = req.params.idOrSlug;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val);
    const { rows } = await query<{
      id: string;
      industry: string;
    }>(
      `SELECT c.id, c.title, c.slug, c.type, c.synopsis, c.release_year, c.duration_seconds,
              c.maturity_rating, c.imdb_rating::float AS imdb_rating, c.poster_url, c.backdrop_url,
              c.trailer_url, c.director, c.language, c.industry, c.cast_members, c.tags,
              c.required_plan_code, c.status, c.featured, c.trending_score::float AS trending_score, c.view_count,
              COALESCE(
                (SELECT json_agg(json_build_object('id', cat.id, 'name', cat.name, 'slug', cat.slug, 'accent_color', cat.accent_color))
                 FROM content_categories cc
                 JOIN categories cat ON cat.id = cc.category_id
                 WHERE cc.content_id = c.id),
                '[]'::json
              ) AS categories,
              COALESCE(
                (SELECT json_agg(json_build_object('quality', mr.quality, 'bitrate_kbps', mr.bitrate_kbps, 'status', mr.status))
                 FROM media_assets ma
                 JOIN media_renditions mr ON mr.asset_id = ma.id
                 WHERE ma.content_id = c.id),
                '[]'::json
              ) AS renditions
       FROM content c
       WHERE ${isUuid ? 'c.id = $1' : 'c.slug = $1'}`,
      [val]
    );

    if (!rows[0]) {
      throw new AppError(404, 'CONTENT_NOT_FOUND', 'Requested title was not found');
    }

    const relatedRes = await query(
      `SELECT id, title, slug, type, release_year, duration_seconds, maturity_rating,
              imdb_rating::float AS imdb_rating, poster_url, language, industry, required_plan_code
       FROM content
       WHERE id <> $1 AND status = 'published' AND industry = $2
       ORDER BY trending_score DESC
       LIMIT 6`,
      [rows[0].id, rows[0].industry]
    );

    res.json({ success: true, data: { ...rows[0], related: relatedRes.rows } });
  } catch (err) {
    next(err);
  }
});

router.get('/recommendations', optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const limit = Math.min(20, Math.max(1, Number(req.query.limit ?? 10)));
    const userId = req.user?.id ?? 'anonymous';

    let watchedContentIds: string[] = [];
    let watchedCategories: string[] = [];

    if (req.user) {
      const wpRes = await query<{ content_id: string }>(
        'SELECT content_id FROM watch_progress WHERE user_id = $1 ORDER BY last_watched_at DESC LIMIT 15',
        [req.user.id]
      );
      watchedContentIds = wpRes.rows.map((r) => r.content_id);

      if (watchedContentIds.length > 0) {
        const catRes = await query<{ slug: string }>(
          `SELECT DISTINCT cat.slug
           FROM content_categories cc
           JOIN categories cat ON cat.id = cc.category_id
           WHERE cc.content_id = ANY($1::uuid[])`,
          [watchedContentIds]
        );
        watchedCategories = catRes.rows.map((r) => r.slug);
      }
    }

    const catalogRes = await query<{
      id: string;
      title: string;
      slug: string;
      type: string;
      poster_url: string;
      backdrop_url: string;
      release_year: number;
      duration_seconds: number;
      maturity_rating: string;
      imdb_rating: number;
      trending_score: number;
      required_plan_code: string;
      cat_slugs: string[];
    }>(
      `SELECT c.id, c.title, c.slug, c.type, c.poster_url, c.backdrop_url, c.release_year,
              c.duration_seconds, c.maturity_rating, c.imdb_rating::float AS imdb_rating,
              c.trending_score::float AS trending_score, c.required_plan_code,
              c.language, c.industry,
              COALESCE(ARRAY_AGG(cat.slug) FILTER (WHERE cat.slug IS NOT NULL), '{}') AS cat_slugs
       FROM content c
       LEFT JOIN content_categories cc ON cc.content_id = c.id
       LEFT JOIN categories cat ON cat.id = cc.category_id
       WHERE c.status = 'published'
       GROUP BY c.id`
    );

    const ranked = await callPythonRecommendations({
      userId,
      watchedContentIds,
      watchedCategories,
      catalog: catalogRes.rows.map((c) => ({
        id: c.id,
        title: c.title,
        categories: c.cat_slugs,
        trending_score: c.trending_score,
        imdb_rating: c.imdb_rating,
      })),
      limit,
    });

    const byId = new Map(catalogRes.rows.map((c) => [c.id, c]));
    const items = ranked.items
      .map((r) => {
        const content = byId.get(r.content_id);
        if (!content) return null;
        return {
          ...content,
          recommendationScore: r.score,
          recommendationReason: r.reason,
        };
      })
      .filter(Boolean);

    res.json({
      success: true,
      data: items,
      meta: { source: ranked.source, personalized: watchedContentIds.length > 0 },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
