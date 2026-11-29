import cors from 'cors';
import express from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import { env } from './config/env';
import { checkDatabaseHealth } from './db';
import { errorHandler, requestContextMiddleware } from './middleware/requestContext';
import adminRoutes from './routes/admin.routes';
import authRoutes from './routes/auth.routes';
import catalogRoutes from './routes/catalog.routes';
import cdnRoutes from './routes/cdn.routes';
import playbackRoutes from './routes/playback.routes';
import playlistsRoutes from './routes/playlists.routes';
import subscriptionsRoutes from './routes/subscriptions.routes';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(requestContextMiddleware);

  // Health & Readiness probes
  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'streamsphere-api', timestamp: new Date().toISOString() });
  });

  app.get('/ready', async (_req, res) => {
    const db = await checkDatabaseHealth();
    res.status(db.ok ? 200 : 503).json({
      ok: db.ok,
      database: db,
      timestamp: new Date().toISOString(),
    });
  });

  // Swagger / OpenAPI Docs
  const openApiPath = path.resolve(process.cwd(), '../../docs/openapi.yaml');
  if (fs.existsSync(openApiPath)) {
    const spec = YAML.parse(fs.readFileSync(openApiPath, 'utf-8'));
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(spec));
  }

  // API v1 Routes
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/catalog', catalogRoutes);
  app.use('/api/v1/playback', playbackRoutes);
  app.use('/api/v1/playlists', playlistsRoutes);
  app.use('/api/v1/subscriptions', subscriptionsRoutes);
  app.use('/api/v1/admin', adminRoutes);

  // Protected CDN / Media Delivery
  app.use('/cdn', cdnRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'API route not found' },
    });
  });

  app.use(errorHandler);
  return app;
}
