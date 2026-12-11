import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestContext, PASSWORD, SECRET, signIn } from './helpers.js';

const login = (app, body) => request(app).post('/api/auth/login').send(body);
const listWith = (app, header) => request(app).get('/api/orders').set('Authorization', header);
const order = { productName: 'Gear', quantity: 1, dueDate: '2027-03-20' };

describe('POST /api/auth/login', () => {
  it('returns a token and the profile, never the password hash', async () => {
    const { app } = createTestContext();
    const res = await login(app, { username: 'manager', password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.data.user).toEqual({ id: 1, username: 'manager', role: 'manager' });
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  it('answers the same way for a wrong password and an unknown user', async () => {
    const { app } = createTestContext();
    const wrong = await login(app, { username: 'manager', password: 'nope' });
    const unknown = await login(app, { username: 'ghost', password: 'nope' });

    expect(wrong.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('rejects missing credentials', async () => {
    const { app } = createTestContext();
    expect((await login(app, { username: 'manager' })).status).toBe(400);
  });

  it('blocks repeated failures', async () => {
    const { app } = createTestContext({ loginLimit: 2 });
    const attempt = () => login(app, { username: 'manager', password: 'nope' });
    await attempt();
    await attempt();

    expect((await attempt()).status).toBe(429);
  });
});

describe('protected routes', () => {
  const forged = jwt.sign({ role: 'manager' }, 'another-secret-another-secret-another');
  const expired = jwt.sign({ role: 'manager', exp: 1 }, SECRET);
  const unsigned = jwt.sign({ role: 'manager' }, null, { algorithm: 'none' });

  it.each([
    ['no header', ''],
    ['a forged token', `Bearer ${forged}`],
    ['an expired token', `Bearer ${expired}`],
    ['an unsigned token', `Bearer ${unsigned}`],
  ])('rejects %s', async (_label, header) => {
    const { app } = createTestContext();
    expect((await listWith(app, header)).status).toBe(401);
  });

  it('lets a viewer read but not write', async () => {
    const { app } = createTestContext();
    const token = await signIn(app, 'viewer');
    const write = (method, path, body) =>
      request(app)[method](path).set('Authorization', token).send(body);

    expect((await listWith(app, token)).status).toBe(200);
    expect((await write('post', '/api/orders', order)).status).toBe(403);
    expect((await write('patch', '/api/orders/1', {})).status).toBe(403);
  });
});

describe('platform behaviour', () => {
  it('exposes health without signing in and sets security headers', async () => {
    const { app } = createTestContext();
    const res = await request(app).get('/health');

    expect(res.body).toEqual({ status: 'ok' });
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-request-id']).toEqual(expect.any(String));
  });

  it('hides internal details when something breaks', async () => {
    const logged = [];
    const logger = { info: () => {}, error: (event, fields) => logged.push(fields) };
    const { app, db } = createTestContext({ logger });
    const token = await signIn(app, 'manager');
    db.exec('DROP TABLE order_status_history; DROP TABLE orders;');

    const res = await listWith(app, token);

    expect(res.status).toBe(500);
    expect(res.body.error).toMatchObject({ code: 'INTERNAL_ERROR' });
    expect(JSON.stringify(res.body)).not.toContain('orders');
    expect(logged[0].requestId).toBe(res.body.error.requestId);
  });
});
