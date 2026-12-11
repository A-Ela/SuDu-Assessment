import { describe, expect, it } from 'vitest';
import { isIsoDate, todayIn } from '../src/domain/dates.js';
import { decodeCursor, encodeCursor } from '../src/domain/cursor.js';
import { priorityLevel, priorityScore } from '../src/domain/priority.js';

const today = '2027-03-10';
const score = (quantity, dueDate, status = 'Pending') =>
  priorityScore({ quantity, dueDate, status }, today);

describe('priorityScore', () => {
  it('ranks closer and larger orders higher', () => {
    expect(score(100, '2027-03-11')).toBeGreaterThan(score(100, '2027-03-30'));
    expect(score(900, '2027-03-20')).toBeGreaterThan(score(10, '2027-03-20'));
  });

  it('stays within 0-100 and skips completed orders', () => {
    expect(score(1_000_000, '2027-01-01')).toBe(100);
    expect(score(1, '2028-01-01')).toBe(0);
    expect(score(100, today, 'Completed')).toBeNull();
  });
});

describe('priorityLevel', () => {
  it.each([
    [100, 'High'],
    [70, 'High'],
    [69, 'Medium'],
    [40, 'Medium'],
    [39, 'Low'],
    [0, 'Low'],
    [null, null],
  ])('labels score %s as %s', (value, level) => {
    expect(priorityLevel(value)).toBe(level);
  });
});

describe('cursors', () => {
  it('round-trips for the sort that produced them', () => {
    const cursor = encodeCursor({ sort: 'priority', key: 42, id: 9 });
    expect(decodeCursor(cursor, 'priority')).toEqual({ key: 42, id: 9 });
  });

  it('cannot be replayed against another sort or forged', () => {
    const due = encodeCursor({ sort: 'due', key: '2027-03-20', id: 3 });
    expect(decodeCursor(due, 'priority')).toBeNull();
    expect(
      decodeCursor(encodeCursor({ sort: 'priority', key: 500, id: 1 }), 'priority'),
    ).toBeNull();
    expect(decodeCursor('nonsense', 'due')).toBeNull();
  });
});

describe('dates', () => {
  it('knows leap years', () => {
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2027-02-29')).toBe(false);
  });

  it('uses the plant time zone to decide what today is', () => {
    const instant = new Date('2027-03-10T22:00:00Z');
    expect(todayIn('UTC', instant)).toBe('2027-03-10');
    expect(todayIn('Asia/Dubai', instant)).toBe('2027-03-11');
  });
});
