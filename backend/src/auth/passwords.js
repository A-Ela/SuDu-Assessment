import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const KEY_LENGTH = 64;

/** Stored as "salt:key", both hex. scrypt is built in and deliberately slow. */
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt, KEY_LENGTH);
  return `${salt}:${key.toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  const [salt, key] = stored.split(':');
  const candidate = await derive(password, salt, KEY_LENGTH);
  return timingSafeEqual(candidate, Buffer.from(key, 'hex'));
}
