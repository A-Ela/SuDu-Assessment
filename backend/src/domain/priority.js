import { daysBetween } from './dates.js';
import { STATUS } from './orderStatus.js';

/** The rule's tuning knobs. The SQL used for sorting is built from the same values. */
export const PRIORITY = Object.freeze({
  URGENCY_WINDOW_DAYS: 30,
  LARGE_ORDER_QUANTITY: 1000,
  URGENCY_WEIGHT: 0.7,
  SIZE_WEIGHT: 0.3,
  HIGH_FROM: 70,
  MEDIUM_FROM: 40,
});

const clamp = (value) => Math.min(1, Math.max(0, value));

/**
 * Rule-based mock of an "AI" priority score (0-100). It is not a trained model.
 * Closer due dates and larger quantities score higher. Completed orders have none.
 * To use a real model later, replace this function; callers only see the number.
 *
 * The same rule exists as SQL in repositories/orderRepository.js so the list can be sorted
 * and paged by score. tests/priority.parity.test.js keeps the two identical.
 */
export function priorityScore({ quantity, dueDate, status }, today) {
  if (status === STATUS.COMPLETED) return null;
  const urgency = clamp(1 - daysBetween(today, dueDate) / PRIORITY.URGENCY_WINDOW_DAYS);
  const size = clamp(quantity / PRIORITY.LARGE_ORDER_QUANTITY);
  return Math.round(100 * (PRIORITY.URGENCY_WEIGHT * urgency + PRIORITY.SIZE_WEIGHT * size));
}

/** A label for people who do not want to read a number. */
export function priorityLevel(score) {
  if (score === null) return null;
  if (score >= PRIORITY.HIGH_FROM) return 'High';
  return score >= PRIORITY.MEDIUM_FROM ? 'Medium' : 'Low';
}
