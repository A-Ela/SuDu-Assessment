import { validationError } from '../domain/errors.js';

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** Rejects non-objects and any field that is not on the allow-list. */
export function requireObject(body, allowed) {
  if (!isPlainObject(body)) {
    throw validationError({ body: 'Send a JSON object with Content-Type: application/json.' });
  }
  const unknown = Object.keys(body).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    throw validationError(Object.fromEntries(unknown.map((key) => [key, 'Unknown field.'])));
  }
}

export function throwIfAny(errors) {
  if (Object.keys(errors).length > 0) throw validationError(errors);
}
