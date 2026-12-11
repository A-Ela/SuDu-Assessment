export const STATUS = Object.freeze({
  PENDING: 'Pending',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
});

export const STATUSES = Object.freeze(Object.values(STATUS));

const TRANSITIONS = Object.freeze({
  [STATUS.PENDING]: [STATUS.IN_PROGRESS],
  [STATUS.IN_PROGRESS]: [STATUS.PENDING, STATUS.COMPLETED],
  [STATUS.COMPLETED]: [],
});

export const allowedTransitions = (from) => [...(TRANSITIONS[from] ?? [])];

export const canTransition = (from, to) => allowedTransitions(from).includes(to);
