import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/api/http.js';
import { ordersApi } from '../src/api/ordersApi.js';
import { useOrdersStore } from '../src/stores/orders.js';

vi.mock('../src/api/ordersApi.js', () => ({
  ordersApi: { list: vi.fn(), create: vi.fn(), updateStatus: vi.fn() },
}));

const order = { id: 1, code: 'PO-000001', status: 'Pending', version: 1, dueDate: '2027-03-20' };

describe('orders store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
  });

  it('shows the server version after a conflict', async () => {
    const current = { ...order, status: 'In Progress', version: 2 };
    ordersApi.updateStatus.mockRejectedValue(
      new ApiError('Changed by someone else.', { status: 409, current }),
    );
    const store = useOrdersStore();
    store.orders = [order];

    await store.changeStatus(order, 'In Progress');

    expect(store.orders[0].version).toBe(2);
    expect(store.notice.type).toBe('error');
  });

  it('ignores a slow response for a filter that is no longer selected', async () => {
    let finishFirst;
    ordersApi.list
      .mockReturnValueOnce(new Promise((resolve) => (finishFirst = resolve)))
      .mockResolvedValueOnce({ data: [], nextCursor: null });
    const store = useOrdersStore();

    const first = store.load();
    await store.setFilter('Completed');
    finishFirst({ data: [order], nextCursor: null });
    await first;

    expect(store.orders).toEqual([]);
  });

  it('keeps a newer row when an older list response arrives', async () => {
    ordersApi.list.mockResolvedValue({ data: [order], nextCursor: null, today: '2027-03-10' });
    const store = useOrdersStore();
    store.orders = [{ ...order, status: 'In Progress', version: 2 }];

    await store.load();

    expect(store.orders[0].version).toBe(2);
  });

  describe('sorted by priority', () => {
    const high = { ...order, id: 1, priority: 80, priorityLevel: 'High', status: 'In Progress' };
    const low = { ...order, id: 2, priority: 20, priorityLevel: 'Low' };
    const completed = {
      ...high,
      status: 'Completed',
      priority: null,
      priorityLevel: null,
      version: 2,
    };

    it('asks the server for that sort and starts again from the first page', async () => {
      ordersApi.list.mockResolvedValue({ data: [low], nextCursor: 'next', today: '2027-03-10' });
      const store = useOrdersStore();
      store.orders = [high];

      await store.setSort('priority');

      expect(ordersApi.list).toHaveBeenCalledWith({
        status: '',
        sort: 'priority',
        cursor: undefined,
      });
      expect(store.orders).toEqual([low]);
    });

    it('moves an order to the end when completing it removes its score', async () => {
      ordersApi.updateStatus.mockResolvedValue({ data: completed });
      const store = useOrdersStore();
      store.sort = 'priority';
      store.orders = [high, low];

      await store.changeStatus(high, 'Completed');

      expect(store.orders.map((o) => o.id)).toEqual([2, 1]);
    });

    it('drops it from the loaded rows when it now belongs to a page not yet loaded', async () => {
      ordersApi.updateStatus.mockResolvedValue({ data: completed });
      const store = useOrdersStore();
      store.sort = 'priority';
      store.orders = [high, low];
      store.nextCursor = 'more';

      await store.changeStatus(high, 'Completed');

      expect(store.orders.map((o) => o.id)).toEqual([2]);
    });
  });
});
