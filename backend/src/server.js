import { config } from './config/env.js';
import { createApp } from './app.js';
import { getStore } from './db/index.js';
import { logger } from './lib/logger.js';
import { seedDemo } from './seed/seed.js';

async function main() {
  if (!config.isAws && config.SEED_ON_START && (await getStore().isEmpty())) {
    logger.info('seeding_demo_data');
    await seedDemo();
  }
  const app = createApp();
  const server = app.listen(config.PORT, () => {
    logger.info('server_started', { port: config.PORT, mode: config.APP_MODE, aiProvider: config.aiProvider });
    console.log(`\n  Handover Vault API → http://localhost:${config.PORT}/api  (mode: ${config.APP_MODE}, ai: ${config.aiProvider})\n`);
  });
  const shutdown = () => {
    getStore().flush?.();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  logger.error('startup_failed', { err });
  process.exit(1);
});
