import 'dotenv/config';
import { buildContainer } from './container';
import { loadConfig } from './config/environment.config';

async function main(): Promise<void> {
  const config = loadConfig();
  const container = await buildContainer(config);
  const { logger } = container;

  const server = container.app.listen(config.PORT, () => {
    logger.info('API listening', { port: config.PORT, env: config.NODE_ENV });
  });

  const shutdown = (signal: string) => {
    logger.info('Shutting down', { signal });
    server.close(() => {
      container
        .shutdown()
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((error) => {
  console.error('Failed to start server:', error instanceof Error ? error.message : error);
  process.exit(1);
});
