import { request } from './http.js';

export const authApi = {
  login: (credentials) => request('/api/auth/login', { method: 'POST', body: credentials }),
};
