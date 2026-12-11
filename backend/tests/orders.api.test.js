import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, signIn } from './helpers.js';

const valid = { productName: 'Gear Assembly', quantity: 100, dueDate: '2027-03-20' };

let app;
let db;
let token;

beforeEach(async () => {
  ({ app, db } = createTestContext());
  token = await signIn(app, 'manager');
});

const list = (query) => request(app).get('/api/orders').set('Authorization', token).query(query);
const post = () => request(app).post('/api/orders').set('Authorization', token);
const create = (overrides = {}) => post().send({ ...valid, ...overrides });
const patch = (id, body) =>
  request(app).patch(`/api/orders/${id}`).set('Authorization', token).send(body);

describe('POST /api/orders', () => {
  it('creates a Pending order and records history', async () => {
    const res = await create({ productName: '  Gear Assembly  ' });

    expect(res.status).toBe(201);
    expect(res.headers.location).toBe('/api/orders/1');
    expect(res.body.data).toMatchObject({
      code: 'PO-000001',
      productName: 'Gear Assembly',
      status: 'Pending',
      version: 1,
      overdue: false,
    });
    expect(db.prepare('SELECT to_status, changed_by FROM order_status_history').all()).toEqual([
      { to_status: 'Pending', changed_by: 1 },
    ]);
  });

  it('accepts an order due today', async () => {
    expect((await create({ dueDate: '2027-03-10' })).status).toBe(201);
  });

  it.each([
    ['zero quantity', { quantity: 0 }, 'quantity'],
    ['negative quantity', { quantity: -5 }, 'quantity'],
    ['decimal quantity', { quantity: 1.5 }, 'quantity'],
    ['string quantity', { quantity: '10' }, 'quantity'],
    ['blank name', { productName: '   ' }, 'productName'],
    ['long name', { productName: 'x'.repeat(121) }, 'productName'],
    ['impossible date', { dueDate: '2027-02-30' }, 'dueDate'],
    ['past date', { dueDate: '2027-03-09' }, 'dueDate'],
    ['client-set status', { status: 'Completed' }, 'status'],
  ])('rejects %s', async (_label, overrides, field) => {
    const res = await create(overrides);

    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty(field);
  });

  it('handles malformed, non-object and oversized bodies', async () => {
    const send = (body) => post().set('Content-Type', 'application/json').send(body);

    expect((await send('{"bad":')).body.error.code).toBe('INVALID_JSON');
    expect((await send('[]')).status).toBe(400);
    expect((await create({ productName: 'x'.repeat(20_000) })).status).toBe(413);
  });
});

describe('GET /api/orders', () => {
  it("reports the plant's current date", async () => {
    expect((await list()).body.today).toBe('2027-03-10');
  });

  it('pages through orders by due date without gaps or repeats', async () => {
    for (const day of ['25', '15', '20', '15', '30']) await create({ dueDate: `2027-03-${day}` });

    const seen = [];
    let cursor;
    do {
      const res = await list({ limit: 2, cursor });
      seen.push(...res.body.data.map((o) => o.id));
      cursor = res.body.nextCursor ?? undefined;
    } while (cursor);

    expect(seen).toEqual([2, 4, 3, 1, 5]);
  });

  describe('sorted by priority', () => {
    const page = async (query) => {
      const seen = [];
      let cursor;
      do {
        const res = await list({ sort: 'priority', limit: 2, cursor, ...query });
        seen.push(...res.body.data.map((o) => o.id));
        cursor = res.body.nextCursor ?? undefined;
      } while (cursor);
      return seen;
    };

    beforeEach(async () => {
      // Scores on 2027-03-10: #1 68, #2 30, #3 83, #4 24, #5 68 (ties break by id).
      await create({ quantity: 100, dueDate: '2027-03-12' });
      await create({ quantity: 1000, dueDate: '2027-04-20' });
      await create({ quantity: 500, dueDate: '2027-03-11' });
      await create({ quantity: 10, dueDate: '2027-03-30' });
      await create({ quantity: 100, dueDate: '2027-03-12' });
    });

    it('pages from the highest score down without gaps or repeats', async () => {
      expect(await page()).toEqual([3, 1, 5, 2, 4]);
    });

    it('returns a score and a level, and nothing from the query internals', async () => {
      const [first] = (await list({ sort: 'priority' })).body.data;

      expect(first).toMatchObject({ id: 3, priority: 83, priorityLevel: 'High' });
      expect(first).not.toHaveProperty('sortKey');
    });

    it('puts completed orders, which have no score, last', async () => {
      await patch(3, { status: 'In Progress', version: 1 });
      await patch(3, { status: 'Completed', version: 2 });

      expect(await page()).toEqual([1, 5, 2, 4, 3]);
    });

    it('combines with the status filter', async () => {
      await patch(2, { status: 'In Progress', version: 1 });

      expect(await page({ status: 'Pending' })).toEqual([3, 1, 5, 4]);
    });

    it('rejects an unknown sort and a cursor from another sort', async () => {
      const { nextCursor } = (await list({ limit: 1 })).body;

      expect((await list({ sort: 'random' })).status).toBe(400);
      expect((await list({ sort: 'priority', cursor: nextCursor })).status).toBe(400);
    });
  });

  it('filters by status', async () => {
    await create();
    await create();
    await patch(2, { status: 'In Progress', version: 1 });

    const res = await list({ status: 'In Progress' });

    expect(res.body.data.map((o) => o.id)).toEqual([2]);
  });

  it.each([{ limit: 0 }, { limit: 101 }, { status: 'Lost' }, { cursor: 'nonsense' }])(
    'rejects query %o',
    async (query) => {
      expect((await list(query)).status).toBe(400);
    },
  );
});

describe('PATCH /api/orders/:id', () => {
  beforeEach(() => create());

  it('moves Pending to In Progress and bumps the version', async () => {
    const res = await patch(1, { status: 'In Progress', version: 1 });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'In Progress', version: 2 });
  });

  it('treats a repeated request as a no-op', async () => {
    await patch(1, { status: 'In Progress', version: 1 });
    const res = await patch(1, { status: 'In Progress', version: 1 });

    expect(res.status).toBe(200);
    expect(res.body.data.version).toBe(2);
  });

  it('refuses a stale update and returns the current order', async () => {
    await patch(1, { status: 'In Progress', version: 1 });
    const res = await patch(1, { status: 'Completed', version: 1 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('STALE_ORDER');
    expect(res.body.error.current.version).toBe(2);
  });

  it('refuses to skip straight to Completed', async () => {
    const res = await patch(1, { status: 'Completed', version: 1 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_TRANSITION');
  });

  it('returns 404 for a missing order and 400 for a bad ID or body', async () => {
    expect((await patch(999, { status: 'In Progress', version: 1 })).status).toBe(404);
    expect((await patch('abc', { status: 'In Progress', version: 1 })).status).toBe(400);
    expect((await patch(1, { status: 'Done' })).status).toBe(400);
  });
});
