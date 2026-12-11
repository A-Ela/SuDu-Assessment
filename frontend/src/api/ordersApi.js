import { request } from './http.js';

export const ordersApi = {
  list({ status, sort, cursor } = {}) {
    const query = new URLSearchParams();
    if (status) query.set('status', status);
    if (sort) query.set('sort', sort);
    if (cursor) query.set('cursor', cursor);
    return request(`/api/orders?${query}`);
  },
  create: (order) => request('/api/orders', { method: 'POST', body: order }),
  updateStatus: (id, status, version) =>
    request(`/api/orders/${id}`, { method: 'PATCH', body: { status, version } }),
};
