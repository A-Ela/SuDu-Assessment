import { pathToFileURL } from 'node:url';
import { hashPassword } from '../auth/passwords.js';
import { loadConfig } from '../config/index.js';
import { addDays, todayIn } from '../domain/dates.js';
import { STATUS } from '../domain/orderStatus.js';
import { ROLE } from '../domain/roles.js';
import { createOrderRepository } from '../repositories/orderRepository.js';
import { createUserRepository } from '../repositories/userRepository.js';
import { openDatabase } from './connection.js';

const USERS = [
  { username: 'manager', role: ROLE.MANAGER },
  { username: 'viewer', role: ROLE.VIEWER },
];

// [product, quantity, status, due date as an offset from today]
const ORDERS = [
  ['Hydraulic Pump Housing', 250, STATUS.IN_PROGRESS, 3],
  ['Steel Bracket M8', 5000, STATUS.PENDING, 10],
  ['Control Board v2', 120, STATUS.PENDING, 1],
  ['Gear Assembly', 75, STATUS.COMPLETED, -4],
  ['Aluminium Enclosure', 600, STATUS.PENDING, 28],
  ['Conveyor Roller', 340, STATUS.IN_PROGRESS, -1],
];

/** Safe to run repeatedly: existing users and orders are left alone. */
export async function seed(db, { password, timeZone }) {
  if (!password) throw new Error('SEED_PASSWORD is required to create users in production.');

  const users = createUserRepository(db);
  for (const user of USERS) {
    users.insertIfMissing({ ...user, passwordHash: await hashPassword(password) });
  }

  const orders = createOrderRepository(db);
  if (orders.list({ limit: 1 }).length > 0) return;

  const today = todayIn(timeZone);
  orders.transaction(() => {
    for (const [productName, quantity, status, offset] of ORDERS) {
      const now = new Date().toISOString();
      const id = orders.insert({ productName, quantity, dueDate: addDays(today, offset), now });
      orders.addHistory({ orderId: id, from: null, to: STATUS.PENDING, now });
      if (status !== STATUS.PENDING) {
        orders.updateStatus({ id, status, version: 1, now });
        orders.addHistory({ orderId: id, from: STATUS.PENDING, to: status, now });
      }
    }
  });
}

// Run directly with `npm run seed`.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = loadConfig();
  const db = openDatabase(config.dbFile);
  await seed(db, { password: config.seedPassword, timeZone: config.plantTimezone });
  db.close();
  console.log('Seed complete. Users: manager, viewer.');
}
