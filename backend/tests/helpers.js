import request from 'supertest';
import { createApp } from '../src/app.js';
import { hashPassword } from '../src/auth/passwords.js';
import { openDatabase } from '../src/db/connection.js';
import { createUserRepository } from '../src/repositories/userRepository.js';

export const NOW = new Date('2027-03-10T12:00:00Z');
export const SECRET = 'test-secret-that-is-at-least-32-characters';
export const PASSWORD = 'correct-horse';

const passwordHash = await hashPassword(PASSWORD);

/** A fresh in-memory application with one user per role. */
export function createTestContext(options = {}) {
  const db = openDatabase(':memory:');
  const users = createUserRepository(db);
  for (const role of ['manager', 'viewer']) {
    users.insertIfMissing({ username: role, role, passwordHash });
  }
  const app = createApp({
    db,
    jwtSecret: SECRET,
    clock: () => NOW,
    timeZone: 'UTC',
    ...options,
  });
  return { app, db };
}

export async function signIn(app, username) {
  const res = await request(app).post('/api/auth/login').send({ username, password: PASSWORD });
  return `Bearer ${res.body.data.token}`;
}
