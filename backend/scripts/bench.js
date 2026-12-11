/**
 * Measures list queries against a large table, so the scalability claims in the docs are
 * evidence rather than opinion.
 *
 *   npm run bench -w backend            # 50,000 orders
 *   npm run bench -w backend -- 200000  # any other size
 *
 * Uses a throwaway database file and a fixed random seed, so runs are comparable.
 */
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { openDatabase } from '../src/db/connection.js';
import { SORT } from '../src/domain/cursor.js';
import { addDays, todayIn } from '../src/domain/dates.js';
import { buildListQuery } from '../src/repositories/orderRepository.js';

const ORDERS = Number(process.argv[2]) || 50_000;
const PAGE = 50;
const RUNS = 200;
const today = todayIn('UTC');

// Small deterministic generator (mulberry32).
let state = 20_270_310;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (items) => items[Math.floor(random() * items.length)];

const directory = mkdtempSync(join(tmpdir(), 'orders-bench-'));
const file = join(directory, 'bench.db');
const db = openDatabase(file);

try {
  const insert = db.prepare(`
    INSERT INTO orders (product_name, quantity, status, due_date, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)`);
  const now = new Date().toISOString();
  const statuses = ['Pending', 'Pending', 'In Progress', 'In Progress', 'Completed'];
  const seedStarted = performance.now();
  db.transaction(() => {
    for (let i = 0; i < ORDERS; i += 1) {
      const dueDate = addDays(today, Math.floor(random() * 150) - 20);
      const quantity = 1 + Math.floor(random() ** 2 * 5000);
      insert.run(`Part ${i}`, quantity, pick(statuses), dueDate, now, now);
    }
  })();
  const seedSeconds = (performance.now() - seedStarted) / 1000;
  db.exec('ANALYZE');

  const run = (query) => db.prepare(query.sql).all(query.params);
  const middle = Math.floor(ORDERS / 2);

  // Cursors that point to the middle of the data, which is the expensive case for OFFSET paging.
  const dueRow = db.prepare(
    'SELECT due_date, id FROM orders ORDER BY due_date, id LIMIT 1 OFFSET ?',
  );
  const [dueDate, dueId] = Object.values(dueRow.get(middle));
  const dueMiddle = { key: dueDate, id: dueId };
  const byScore = run(buildListQuery({ sort: SORT.PRIORITY, today, limit: middle + 1 })).at(-1);
  const priorityMiddle = { key: byScore.sortKey, id: byScore.id };

  const cases = [
    ['Due date, first page', { limit: PAGE }],
    ['Due date, page from the middle', { limit: PAGE, after: dueMiddle }],
    ['Due date, In Progress only', { limit: PAGE, status: 'In Progress' }],
    ['Priority, first page', { limit: PAGE, sort: SORT.PRIORITY, today }],
    [
      'Priority, page from the middle',
      { limit: PAGE, sort: SORT.PRIORITY, today, after: priorityMiddle },
    ],
  ];

  const percentile = (sorted, p) =>
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
  const results = cases.map(([label, options]) => {
    const query = buildListQuery(options);
    for (let i = 0; i < 20; i += 1) run(query); // warm-up
    const times = [];
    for (let i = 0; i < RUNS; i += 1) {
      const started = performance.now();
      run(query);
      times.push(performance.now() - started);
    }
    times.sort((a, b) => a - b);
    return { label, median: percentile(times, 0.5), p95: percentile(times, 0.95) };
  });

  console.log(`\n${ORDERS.toLocaleString()} orders, page size ${PAGE}, ${RUNS} runs each`);
  console.log(
    `Database file: ${(statSync(file).size / 1_048_576).toFixed(1)} MB; seeded in ${seedSeconds.toFixed(1)} s`,
  );
  console.log(`Node ${process.version}, ${process.platform} ${process.arch}\n`);
  console.log('| Query | Median | 95th percentile |');
  console.log('|---|---|---|');
  for (const { label, median, p95 } of results) {
    console.log(`| ${label} | ${median.toFixed(2)} ms | ${p95.toFixed(2)} ms |`);
  }

  console.log('\nQuery plans:');
  for (const [label, options] of cases) {
    const { sql, params } = buildListQuery(options);
    const plan = db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(params);
    console.log(`\n${label}`);
    for (const step of plan) console.log(`  ${step.detail}`);
  }
} finally {
  db.close();
  rmSync(directory, { recursive: true, force: true });
}
