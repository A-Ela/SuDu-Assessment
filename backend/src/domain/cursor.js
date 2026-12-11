import { isIsoDate } from './dates.js';

export const SORT = Object.freeze({ DUE: 'due', PRIORITY: 'priority' });
export const SORTS = Object.freeze(Object.values(SORT));

const validKey = {
  [SORT.DUE]: isIsoDate,
  // -1 is the key of a completed order, which has no score and sorts last.
  [SORT.PRIORITY]: (key) => Number.isInteger(key) && key >= -1 && key <= 100,
};

/**
 * Opaque pagination cursor: the sort key and id of the last row a client has seen.
 * It records which sort produced it, so it cannot be replayed against another sort.
 */
export const encodeCursor = ({ sort, key, id }) =>
  Buffer.from(JSON.stringify([sort, key, id])).toString('base64url');

/** Returns null when the cursor was not produced by encodeCursor for this sort. */
export function decodeCursor(raw, sort) {
  try {
    const [cursorSort, key, id] = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    const valid = cursorSort === sort && validKey[sort](key) && Number.isSafeInteger(id) && id > 0;
    return valid ? { key, id } : null;
  } catch {
    return null;
  }
}
