import { createApp } from './app';
import { env } from './config/env';
import { closeDatabase } from './db';
import { runSeed } from './db/seed';
import { closeQueue, initQueue } from './services/queueService';

async function bootstrap() {
  await runSeed();
  await initQueue();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`StreamSphere API listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await closeQueue();
      await closeDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Failed to start StreamSphere API:', err);
  process.exit(1);
});
