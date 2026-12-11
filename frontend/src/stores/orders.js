import { defineStore } from 'pinia';
import { ref } from 'vue';
import { ordersApi } from '../api/ordersApi.js';

// Mirror the server's two orderings, so a row that changes lands where a reload would put it.
const byDueDate = (a, b) => a.dueDate.localeCompare(b.dueDate) || a.id - b.id;
// Completed orders have no score and sort last.
const byPriority = (a, b) => (b.priority ?? -1) - (a.priority ?? -1) || a.id - b.id;

export const useOrdersStore = defineStore('orders', () => {
  const orders = ref([]);
  const statusFilter = ref('');
  const sort = ref('due');
  const nextCursor = ref(null);
  const plantToday = ref('');
  const loading = ref(false);
  const loadError = ref('');
  const pendingIds = ref(new Set());
  const notice = ref({ type: 'info', text: '' });
  // Responses that arrive after a newer request, or after sign-out, are ignored.
  let latestRequest = 0;
  let session = 0;

  const announce = (text, type = 'info') => (notice.value = { type, text });
  const matchesFilter = (order) => !statusFilter.value || order.status === statusFilter.value;
  const compare = (a, b) => (sort.value === 'priority' ? byPriority(a, b) : byDueDate(a, b));

  async function load({ append = false } = {}) {
    const requestId = ++latestRequest;
    loading.value = true;
    loadError.value = '';
    try {
      const page = await ordersApi.list({
        status: statusFilter.value,
        sort: sort.value,
        cursor: append ? nextCursor.value : undefined,
      });
      if (requestId !== latestRequest) return;

      // A slow list response must not overwrite a row updated while it was in flight.
      const current = new Map(orders.value.map((o) => [o.id, o]));
      const incoming = page.data
        .map((o) => (current.get(o.id)?.version > o.version ? current.get(o.id) : o))
        .filter(matchesFilter);
      const kept = append ? orders.value : [];
      const known = new Set(kept.map((o) => o.id));

      orders.value = [...kept, ...incoming.filter((o) => !known.has(o.id))];
      nextCursor.value = page.nextCursor;
      plantToday.value = page.today;
    } catch (error) {
      if (requestId === latestRequest) loadError.value = error.message;
    } finally {
      if (requestId === latestRequest) loading.value = false;
    }
  }

  function restart() {
    orders.value = [];
    nextCursor.value = null;
    return load();
  }

  const setFilter = (status) => {
    statusFilter.value = status;
    return restart();
  };

  const setSort = (value) => {
    sort.value = value;
    return restart();
  };

  /**
   * Puts an order where it belongs among the pages already loaded: inserts a new one, moves one
   * whose position changed, and drops one that no longer matches the filter or now belongs to a
   * page that has not been loaded yet.
   */
  function place(order) {
    const rest = orders.value.filter((o) => o.id !== order.id);
    const last = orders.value.at(-1);
    const beyondLoaded =
      nextCursor.value && last && last.id !== order.id && compare(order, last) > 0;
    orders.value = matchesFilter(order) && !beyondLoaded ? [...rest, order].sort(compare) : rest;
  }

  /** Throws on failure so the form can show field errors. */
  async function create(input) {
    const startedIn = session;
    const { data } = await ordersApi.create(input);
    if (startedIn !== session) return data;

    place(data);
    announce(`Order ${data.code} created.`);
    return data;
  }

  async function changeStatus(order, status) {
    if (pendingIds.value.has(order.id)) return;
    const startedIn = session;
    pendingIds.value.add(order.id);
    try {
      const { data } = await ordersApi.updateStatus(order.id, status, order.version);
      if (startedIn !== session) return;
      place(data);
      announce(`${data.code} is now ${data.status}.`);
    } catch (error) {
      if (startedIn !== session) return;
      if (error.current) {
        place(error.current);
        announce(`${error.message} The latest version is shown.`, 'error');
      } else {
        announce(error.message, 'error');
      }
    } finally {
      pendingIds.value.delete(order.id);
    }
  }

  /** Clears everything so the next user never sees the previous user's screen. */
  function reset() {
    session += 1;
    latestRequest += 1;
    orders.value = [];
    statusFilter.value = '';
    sort.value = 'due';
    nextCursor.value = null;
    loading.value = false;
    loadError.value = '';
    pendingIds.value = new Set();
    announce('');
  }

  return {
    orders,
    statusFilter,
    sort,
    nextCursor,
    plantToday,
    loading,
    loadError,
    pendingIds,
    notice,
    load,
    setFilter,
    setSort,
    create,
    changeStatus,
    reset,
  };
});
