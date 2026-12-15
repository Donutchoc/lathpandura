import { createApp } from './app.js';
import { config } from './core/config.js';
import { db } from './core/db.js';
import { logger } from './core/logger.js';

// Development only: run on an in-memory PostgreSQL (npm run dev:memory).
if (process.env.DEV_MEMORY_DB === 'true' && config.env !== 'production') {
  const { useMemoryDatabase } = await import('./dev/memoryDb.js');
  await useMemoryDatabase();
  logger.warn('Using the IN-MEMORY database. Nothing is saved when the server stops.');
}

const app = await createApp();
const server = app.listen(config.port, () => {
  logger.info(`API ready on http://localhost:${config.port}/api/v1 (${config.env})`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    logger.fatal(`Port ${config.port} is already in use. Stop the other program or change PORT in server/.env.`);
  } else {
    logger.fatal({ err }, 'Server could not start');
  }
  process.exit(1);
});

async function shutdown(signal) {
  logger.info(`${signal} received, shutting down`);
  server.close(async () => {
    await db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
