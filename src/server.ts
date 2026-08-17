import { buildApp } from './app.js';
import { config } from './config/env.js';
import { runMigrations } from './db/migrate.js';
import { db } from './db/client.js';

async function start(): Promise<void> {
  try {
    await runMigrations();

    const app = buildApp();

    await app.listen({
      port: config.server.port,
      host: config.server.host,
    });

    console.log(`Server listening on http://${config.server.host}:${config.server.port}`);
    console.log(`Swagger documentation available at http://${config.server.host}:${config.server.port}/docs`);
    console.log(`Environment: ${config.env}`);

    const signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM'];
    for (const signal of signals) {
      process.on(signal, async () => {
        console.log(`Received ${signal}, shutting down gracefully...`);
        try {
          await app.close();
          await db.close();
          console.log('Database pool and HTTP server closed.');
          process.exit(0);
        } catch (err) {
          console.error('Error during shutdown:', err);
          process.exit(1);
        }
      });
    }
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
