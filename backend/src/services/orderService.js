import { encodeCursor, SORT } from '../domain/cursor.js';
import { todayIn } from '../domain/dates.js';
import { conflict, notFound } from '../domain/errors.js';
import { STATUS, allowedTransitions, canTransition } from '../domain/orderStatus.js';
import { priorityLevel, priorityScore } from '../domain/priority.js';

const withoutSortKey = (row) =>
  Object.fromEntries(Object.entries(row).filter(([k]) => k !== 'sortKey'));

export function createOrderService({ repository, clock = () => new Date(), timeZone = 'UTC' }) {
  const today = () => todayIn(timeZone, clock());

  // Derived fields are added on read so they never go stale in the database.
  const present = (order) => {
    const priority = priorityScore(order, today());
    return {
      ...order,
      code: `PO-${String(order.id).padStart(6, '0')}`,
      allowedTransitions: allowedTransitions(order.status),
      priority,
      priorityLevel: priorityLevel(priority),
      overdue: order.status !== STATUS.COMPLETED && order.dueDate < today(),
    };
  };

  function getOrThrow(id) {
    const order = repository.findById(id);
    if (!order) throw notFound(`Order ${id} was not found.`);
    return order;
  }

  return {
    today,

    list({ status, after, limit, sort = SORT.DUE }) {
      // Fetch one extra row to learn whether another page exists.
      const rows = repository.list({ status, after, limit: limit + 1, sort, today: today() });
      const page = rows.slice(0, limit);
      const last = page.at(-1);
      const key = sort === SORT.PRIORITY ? last?.sortKey : last?.dueDate;
      return {
        // sortKey is a query detail (it feeds the cursor), not part of an order.
        data: page.map((row) => present(withoutSortKey(row))),
        nextCursor: rows.length > limit ? encodeCursor({ sort, key, id: last.id }) : null,
        // Lets clients apply due-date rules using the plant's calendar, not their own.
        today: today(),
      };
    },

    create(input, userId) {
      const now = clock().toISOString();
      return repository.transaction(() => {
        const id = repository.insert({ ...input, now });
        repository.addHistory({ orderId: id, from: null, to: STATUS.PENDING, now, userId });
        return present(getOrThrow(id));
      });
    },

    updateStatus(id, { status, version }, userId) {
      const now = clock().toISOString();
      return repository.transaction(() => {
        const order = getOrThrow(id);

        // Repeating a request that already succeeded is harmless.
        if (order.status === status) return present(order);

        const stale = () =>
          conflict('STALE_ORDER', 'This order was changed by someone else.', {
            current: present(getOrThrow(id)),
          });
        if (order.version !== version) throw stale();

        if (!canTransition(order.status, status)) {
          throw conflict(
            'INVALID_TRANSITION',
            `An order cannot move from ${order.status} to ${status}.`,
          );
        }
        if (!repository.updateStatus({ id, status, version, now })) throw stale();

        repository.addHistory({ orderId: id, from: order.status, to: status, now, userId });
        return present(getOrThrow(id));
      });
    },
  };
}
