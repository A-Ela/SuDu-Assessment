import { decodeCursor, SORT, SORTS } from '../domain/cursor.js';
import { isIsoDate } from '../domain/dates.js';
import { validationError } from '../domain/errors.js';
import { STATUSES } from '../domain/orderStatus.js';
import { requireObject, throwIfAny } from './common.js';

export const LIMITS = Object.freeze({
  nameMax: 120,
  quantityMax: 1_000_000,
  pageDefault: 50,
  pageMax: 100,
});

export function parseCreateOrder(body, today) {
  requireObject(body, ['productName', 'quantity', 'dueDate']);
  const { quantity, dueDate } = body;
  const productName = typeof body.productName === 'string' ? body.productName.trim() : '';
  const errors = {};

  if (!productName || productName.length > LIMITS.nameMax) {
    errors.productName = `Product name is required (up to ${LIMITS.nameMax} characters).`;
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > LIMITS.quantityMax) {
    errors.quantity = `Quantity must be a whole number from 1 to ${LIMITS.quantityMax}.`;
  }
  if (!isIsoDate(dueDate)) {
    errors.dueDate = 'Due date must be a valid date (YYYY-MM-DD).';
  } else if (dueDate < today) {
    errors.dueDate = 'Due date cannot be in the past.';
  }

  throwIfAny(errors);
  return { productName, quantity, dueDate };
}

export function parseStatusUpdate(body) {
  requireObject(body, ['status', 'version']);
  const { status, version } = body;
  const errors = {};

  if (!STATUSES.includes(status)) errors.status = `Status must be one of: ${STATUSES.join(', ')}.`;
  if (!Number.isInteger(version) || version < 1) {
    errors.version = 'Send the version of the order you are updating.';
  }

  throwIfAny(errors);
  return { status, version };
}

export function parseOrderId(raw) {
  const id = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id < 1) {
    throw validationError({ id: 'Order ID must be a positive integer.' });
  }
  return id;
}

export function parseListQuery(query) {
  const { status, cursor, limit, sort = SORT.DUE } = query;
  const errors = {};

  if (status !== undefined && !STATUSES.includes(status)) errors.status = 'Unknown status.';
  if (!SORTS.includes(sort)) errors.sort = `Sort must be one of: ${SORTS.join(', ')}.`;

  const size = limit === undefined ? LIMITS.pageDefault : Number(limit);
  if (!Number.isInteger(size) || size < 1 || size > LIMITS.pageMax) {
    errors.limit = `Limit must be from 1 to ${LIMITS.pageMax}.`;
  }
  let after;
  if (cursor !== undefined) {
    after = typeof cursor === 'string' ? decodeCursor(cursor, sort) : null;
    if (!after) errors.cursor = 'Invalid cursor.';
  }

  throwIfAny(errors);
  return { status, limit: size, sort, after };
}
