export const STATUSES = Object.freeze(['Pending', 'In Progress', 'Completed']);

/** Button text for moving an order into each status. */
export const ACTION_LABELS = Object.freeze({
  Pending: 'Back to Pending',
  'In Progress': 'Start',
  Completed: 'Complete',
});

export const SORT_OPTIONS = Object.freeze({
  due: 'Due date',
  priority: 'Priority',
});
