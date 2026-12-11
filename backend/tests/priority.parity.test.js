import { describe, expect, it } from 'vitest';
import { openDatabase } from '../src/db/connection.js';
import { addDays } from '../src/domain/dates.js';
import { priorityScore } from '../src/domain/priority.js';
import { createOrderRepository } from '../src/repositories/orderRepository.js';

const TODAY = '2027-03-10';
const QUANTITIES = [1, 7, 10, 250, 333, 500, 667, 999, 1000, 5000, 1_000_000];
const STATUSES = ['Pending', 'In Progress', 'Completed'];

/**
 * The score exists twice: in JavaScript (what clients see) and in SQL (what the list is sorted
 * by). If they ever disagree, pages would be ordered differently from the numbers shown.
 */
describe('priority score: SQL matches JavaScript', () => {
  it('agrees for every combination of due date, quantity and status in a wide grid', () => {
    const db = openDatabase(':memory:');
    const repository = createOrderRepository(db);
    for (let offset = -10; offset <= 45; offset += 1) {
      for (const quantity of QUANTITIES) {
        for (const status of STATUSES) {
          const id = repository.insert({
            productName: 'Part',
            quantity,
            dueDate: addDays(TODAY, offset),
            now: '2027-03-10T00:00:00.000Z',
          });
          db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
        }
      }
    }

    const rows = repository.list({ sort: 'priority', today: TODAY, limit: 100_000 });

    expect(rows).toHaveLength(56 * QUANTITIES.length * STATUSES.length);
    for (const row of rows) {
      expect(row.sortKey).toBe(priorityScore(row, TODAY) ?? -1);
    }
  });
});
