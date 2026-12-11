import { SORT } from '../domain/cursor.js';
import { PRIORITY } from '../domain/priority.js';

/** All SQL for orders lives here. Values are always bound, never concatenated. */
const COLUMNS = `
  id, product_name AS productName, quantity, status, due_date AS dueDate,
  version, created_at AS createdAt, updated_at AS updatedAt`;

/**
 * SQL twin of domain/priority.js (-1 for completed orders, so they sort last). The only values
 * interpolated are the numeric constants of PRIORITY; the date is bound as @today.
 */
const PRIORITY_KEY = `
  CASE WHEN status = 'Completed' THEN -1 ELSE CAST(ROUND(100 * (
    ${PRIORITY.URGENCY_WEIGHT} * MAX(0, MIN(1,
      1 - (julianday(due_date) - julianday(@today)) / ${PRIORITY.URGENCY_WINDOW_DAYS}))
    + ${PRIORITY.SIZE_WEIGHT} * MIN(1, quantity * 1.0 / ${PRIORITY.LARGE_ORDER_QUANTITY})
  )) AS INTEGER) END`;

/**
 * Builds the list query. By due date it is keyset pagination over (due_date, id), which both
 * indexes cover. By priority the score depends on today's date, so no index can serve it: every
 * matching row is scored and sorted on each page (see docs/ARCHITECTURE.md for the measured cost).
 */
export function buildListQuery({ status, after, limit, sort = SORT.DUE, today }) {
  const params = { limit };
  const filters = [];
  if (status) {
    filters.push('status = @status');
    params.status = status;
  }
  if (after) {
    params.afterKey = after.key;
    params.afterId = after.id;
  }

  if (sort === SORT.PRIORITY) {
    params.today = today;
    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
    const seek = after
      ? 'WHERE sortKey < @afterKey OR (sortKey = @afterKey AND id > @afterId)'
      : '';
    return {
      sql: `SELECT * FROM (SELECT ${COLUMNS}, ${PRIORITY_KEY} AS sortKey FROM orders ${where})
            ${seek} ORDER BY sortKey DESC, id LIMIT @limit`,
      params,
    };
  }

  if (after) filters.push('(due_date, id) > (@afterKey, @afterId)');
  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  return {
    sql: `SELECT ${COLUMNS} FROM orders ${where} ORDER BY due_date, id LIMIT @limit`,
    params,
  };
}

export function createOrderRepository(db) {
  const findById = db.prepare(`SELECT ${COLUMNS} FROM orders WHERE id = ?`);
  const insert = db.prepare(`
    INSERT INTO orders (product_name, quantity, due_date, created_at, updated_at)
    VALUES (@productName, @quantity, @dueDate, @now, @now)`);
  const updateStatus = db.prepare(`
    UPDATE orders SET status = @status, version = version + 1, updated_at = @now
    WHERE id = @id AND version = @version`);
  const addHistory = db.prepare(`
    INSERT INTO order_status_history (order_id, from_status, to_status, changed_at, changed_by)
    VALUES (@orderId, @from, @to, @now, @userId)`);

  return {
    findById: (id) => findById.get(id),

    list(query) {
      const { sql, params } = buildListQuery(query);
      return db.prepare(sql).all(params);
    },

    insert: (order) => Number(insert.run(order).lastInsertRowid),
    updateStatus: (change) => updateStatus.run(change).changes === 1,
    addHistory: ({ userId = null, ...entry }) => addHistory.run({ ...entry, userId }),
    transaction: (work) => db.transaction(work).immediate(),
  };
}
