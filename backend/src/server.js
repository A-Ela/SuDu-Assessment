import { createApp } from './app.js';
import { loadConfig } from './config/index.js';
import { openDatabase } from './db/connection.js';
import { seed } from './db/seed.js';
import { createLogger } from './logging/logger.js';

const config = loadConfig();
const logger = createLogger();
const db = openDatabase(config.dbFile);

if (config.seedOnStart) {
  await seed(db, { password: config.seedPassword, timeZone: config.plantTimezone });
}

const app = createApp({
  db,
  logger,
  jwtSecret: config.jwtSecret,
  tokenTtlSeconds: config.tokenTtlSeconds,
  timeZone: config.plantTimezone,
  staticDir: config.staticDir,
  trustProxy: config.trustProxy,
});

const server = app.listen(config.port, (error) => {
  if (error) throw error;
  logger.info('listening', { port: config.port });
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
}
