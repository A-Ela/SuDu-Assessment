/**
 * Ordered, append-only migrations. Never edit a released entry; add a new one.
 * The applied count is tracked in SQLite's `user_version`.
 */
export const migrations = [
  `
  CREATE TABLE orders (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    product_name TEXT    NOT NULL CHECK (length(trim(product_name)) BETWEEN 1 AND 120),
    quantity     INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity BETWEEN 1 AND 1000000),
    status       TEXT    NOT NULL DEFAULT 'Pending'
                         CHECK (status IN ('Pending', 'In Progress', 'Completed')),
    due_date     TEXT    NOT NULL CHECK (due_date IS date(due_date)),
    version      INTEGER NOT NULL DEFAULT 1,
    created_at   TEXT    NOT NULL,
    updated_at   TEXT    NOT NULL
  );

  CREATE INDEX idx_orders_due        ON orders (due_date, id);
  CREATE INDEX idx_orders_status_due ON orders (status, due_date, id);

  CREATE TABLE order_status_history (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id    INTEGER NOT NULL REFERENCES orders (id),
    from_status TEXT,
    to_status   TEXT    NOT NULL,
    changed_at  TEXT    NOT NULL
  );

  CREATE INDEX idx_history_order ON order_status_history (order_id);
  `,
  `
  CREATE TABLE users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('manager', 'viewer'))
  );

  -- Nullable: changes made before authentication existed have no author.
  ALTER TABLE order_status_history ADD COLUMN changed_by INTEGER REFERENCES users (id);
  `,
];
