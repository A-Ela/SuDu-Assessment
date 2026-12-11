/** Instant feedback only. The server validates again and has the final say. */
export function localToday(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function validateOrder({ productName, quantity, dueDate }, today = localToday()) {
  const errors = {};
  const name = productName.trim();

  if (!name) errors.productName = 'Enter a product name.';
  else if (name.length > 120) errors.productName = 'Use 120 characters or fewer.';

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1_000_000) {
    errors.quantity = 'Enter a whole number from 1 to 1,000,000.';
  }

  if (!dueDate) errors.dueDate = 'Choose a due date.';
  else if (dueDate < today) errors.dueDate = 'Choose today or a later date.';

  return errors;
}
