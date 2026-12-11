import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const fromRoot = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const MIN_SECRET_LENGTH = 32;

/** Builds configuration from the environment and fails fast on unsafe values. */
export function loadConfig(env = process.env) {
  const isProduction = env.NODE_ENV === 'production';

  if (env.JWT_SECRET && env.JWT_SECRET.length < MIN_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters.`);
  }
  if (isProduction && !env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required in production.');
  }

  // Throws a RangeError at startup if the time zone name is wrong.
  const plantTimezone = env.PLANT_TIMEZONE || 'UTC';
  new Intl.DateTimeFormat('en', { timeZone: plantTimezone });

  return {
    isProduction,
    port: Number(env.PORT) || 3000,
    dbFile: env.DB_FILE || fromRoot('data/orders.db'),
    staticDir: fromRoot('../frontend/dist'),
    plantTimezone,
    // Without a configured secret, development sessions end when the server restarts.
    jwtSecret: env.JWT_SECRET || randomBytes(32).toString('hex'),
    tokenTtlSeconds: 8 * 60 * 60, // one shift
    // Number of reverse proxies in front of the app; needed for per-client rate limiting.
    trustProxy: Number(env.TRUST_PROXY) || 0,
    seedOnStart: env.SEED_ON_START === 'true',
    seedPassword: env.SEED_PASSWORD || (isProduction ? undefined : 'demo-password'),
  };
}
