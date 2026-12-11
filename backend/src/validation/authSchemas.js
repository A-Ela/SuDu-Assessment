import { requireObject, throwIfAny } from './common.js';

// Caps the work an anonymous caller can force the password hash to do.
const MAX_LENGTH = 128;

const isFilled = (value) =>
  typeof value === 'string' && value.length > 0 && value.length <= MAX_LENGTH;

export function parseLogin(body) {
  requireObject(body, ['username', 'password']);
  const { username, password } = body;
  const errors = {};

  if (!isFilled(username)) errors.username = 'Enter your username.';
  if (!isFilled(password)) errors.password = 'Enter your password.';

  throwIfAny(errors);
  return { username: username.trim(), password };
}
