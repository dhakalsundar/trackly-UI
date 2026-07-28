import type { Server } from 'node:http';
import { createServer } from 'node:http';
import { createApp } from './app';
import { connectDb, disconnectDb } from './config/db';
import { env } from './config/env';
import { startScheduler, stopScheduler } from './jobs/scheduler';
import { closeRealtime, initRealtime } from './utils/realtime';

async function bootstrap(): Promise<void> {
  await connectDb();

  const app = createApp();
  const server: Server = createServer(app);
  initRealtime(server);
  server.listen(env.PORT, () => {
    console.log(`✓ Trackly API listening on http://localhost:${env.PORT}`);
    console.log(`  Environment: ${env.NODE_ENV}`);
  });

  startScheduler();

  const shutdown = (signal: string): void => {
    console.log(`\n${signal} received — shutting down gracefully…`);
    stopScheduler();
    closeRealtime();
    server.close(() => {
      void disconnectDb().then(() => {
        console.log('✓ Closed HTTP server and DB connection');
        process.exit(0);
      });
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

void bootstrap();
