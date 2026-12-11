export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR', fields, current } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.current = current;
  }
}

// Injected at startup so this module does not depend on any store.
let auth = { getToken: () => null, onUnauthorized: () => {} };

export function configureHttp(handlers) {
  auth = { ...auth, ...handlers };
}

export async function request(path, { method = 'GET', body } = {}) {
  const token = auth.getToken();
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.');
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) {
    if (response.status === 401 && token) auth.onUnauthorized(token);
    const error = payload?.error ?? {};
    throw new ApiError(error.message ?? 'The server returned an unexpected response.', {
      ...error,
      status: response.status,
    });
  }
  return payload;
}
