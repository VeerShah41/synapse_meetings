import { createApp } from './app';
import { env } from './config/env';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { startScheduler, stopScheduler } from './jobs/scheduler';

async function main(): Promise<void> {
  // Fail fast if the database is unreachable.
  await prisma.$connect();
  logger.info('database connected');

  const app = createApp();
  const server = app.listen(env.port, () => {
    logger.info(
      { port: env.port, env: env.nodeEnv, llm: env.llm.provider, channel: env.notifications.channel },
      `Hintro Meeting Intelligence Service listening on http://localhost:${env.port}`,
    );
  });

  startScheduler();

  // Graceful shutdown.
  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'shutting down');
    stopScheduler();
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

main().catch((err) => {
  logger.error({ err }, 'fatal startup error');
  process.exit(1);
});
