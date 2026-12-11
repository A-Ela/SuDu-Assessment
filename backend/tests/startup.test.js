import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/index.js';
import { openDatabase } from '../src/db/connection.js';
import { seed } from '../src/db/seed.js';
import { createLogger } from '../src/logging/logger.js';

describe('configuration', () => {
  it('refuses unsafe settings', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow('JWT_SECRET is required');
    expect(() => loadConfig({ JWT_SECRET: 'short' })).toThrow('at least 32');
    expect(() => loadConfig({ PLANT_TIMEZONE: 'Nope/Zone' })).toThrow(RangeError);
  });

  it('has no default password in production', () => {
    const config = loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(32) });
    expect(config.seedPassword).toBeUndefined();
  });
});

describe('seed', () => {
  it('can run twice without duplicating data', async () => {
    const db = openDatabase(':memory:');
    const options = { password: 'a-password', timeZone: 'UTC' };
    await seed(db, options);
    await seed(db, options);

    const count = (table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
    expect(count('users')).toBe(2);
    expect(count('orders')).toBe(6);
  });

  it('needs a password', async () => {
    await expect(seed(openDatabase(':memory:'), {})).rejects.toThrow('SEED_PASSWORD');
  });
});

describe('logger', () => {
  it('writes one JSON object per line', () => {
    const lines = [];
    createLogger((line) => lines.push(line)).info('listening', { port: 3000 });

    expect(JSON.parse(lines[0])).toMatchObject({ level: 'info', event: 'listening', port: 3000 });
  });
});
