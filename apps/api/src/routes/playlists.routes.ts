import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { query } from '../db';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/requestContext';

const router = Router();

const createPlaylistSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(500).default(''),
  isPublic: z.boolean().default(false),
});

const addItemSchema = z.object({
  contentId: z.string().uuid(),
});

router.get('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { rows } = await query(
      `SELECT p.id, p.name, p.description, p.is_public, p.created_at, p.updated_at,
              COALESCE(
                (SELECT json_agg(json_build_object(
                  'id', c.id, 'title', c.title, 'slug', c.slug, 'type', c.type,
                  'poster_url', c.poster_url, 'release_year', c.release_year,
                  'imdb_rating', c.imdb_rating::float, 'duration_seconds', c.duration_seconds
                ) ORDER BY pi.position ASC, pi.added_at DESC)
                 FROM playlist_items pi
                 JOIN content c ON c.id = pi.content_id
                 WHERE pi.playlist_id = p.id),
                '[]'::json
              ) AS items
       FROM playlists p
       WHERE p.user_id = $1
       ORDER BY p.created_at DESC`,
      [req.user!.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = createPlaylistSchema.parse(req.body);
    const id = uuidv4();
    const { rows } = await query(
      `INSERT INTO playlists (id, user_id, name, description, is_public)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, description, is_public, created_at`,
      [id, req.user!.id, body.name.trim(), body.description.trim(), body.isPublic]
    );
    res.status(201).json({ success: true, data: { ...rows[0], items: [] } });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid playlist input', err.flatten()));
      return;
    }
    next(err);
  }
});

router.post('/:playlistId/items', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = addItemSchema.parse(req.body);
    const ownerRes = await query('SELECT id FROM playlists WHERE id = $1 AND user_id = $2', [
      req.params.playlistId,
      req.user!.id,
    ]);
    if (!ownerRes.rows[0]) {
      throw new AppError(404, 'PLAYLIST_NOT_FOUND', 'Playlist not found');
    }

    const posRes = await query<{ max_pos: number }>(
      'SELECT COALESCE(MAX(position), 0)::int AS max_pos FROM playlist_items WHERE playlist_id = $1',
      [req.params.playlistId]
    );
    const nextPos = (posRes.rows[0]?.max_pos ?? 0) + 1;

    await query(
      `INSERT INTO playlist_items (id, playlist_id, content_id, position)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (playlist_id, content_id) DO NOTHING`,
      [uuidv4(), req.params.playlistId, body.contentId, nextPos]
    );
    res.status(201).json({ success: true, data: { added: true } });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Invalid contentId'));
      return;
    }
    next(err);
  }
});

router.delete('/:playlistId/items/:contentId', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const ownerRes = await query('SELECT id FROM playlists WHERE id = $1 AND user_id = $2', [
      req.params.playlistId,
      req.user!.id,
    ]);
    if (!ownerRes.rows[0]) {
      throw new AppError(404, 'PLAYLIST_NOT_FOUND', 'Playlist not found');
    }
    await query('DELETE FROM playlist_items WHERE playlist_id = $1 AND content_id = $2', [
      req.params.playlistId,
      req.params.contentId,
    ]);
    res.json({ success: true, data: { removed: true } });
  } catch (err) {
    next(err);
  }
});

router.delete('/:playlistId', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const resDel = await query('DELETE FROM playlists WHERE id = $1 AND user_id = $2 RETURNING id', [
      req.params.playlistId,
      req.user!.id,
    ]);
    if (!resDel.rows[0]) {
      throw new AppError(404, 'PLAYLIST_NOT_FOUND', 'Playlist not found');
    }
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

export default router;
