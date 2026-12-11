import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/db';
import { env } from './config/env';
import { startBackgroundJobWorker, stopBackgroundJobWorker } from './services/jobs.service';
import { ensureSystemSeedData } from './services/seed.service';
import { logger } from './utils/logger';

async function bootstrap() {
  await connectDatabase();
  await ensureSystemSeedData();
  startBackgroundJobWorker();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info('FINORA backend listening', { port: env.PORT, env: env.NODE_ENV });
  });

  const shutdown = async () => {
    logger.info('Shutting down FINORA backend');
    stopBackgroundJobWorker();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  logger.error('Failed to start FINORA backend', {
    reason: err instanceof Error ? err.message : String(err)
  });
  process.exit(1);
});
