export function createUserRepository(db) {
  const findByUsername = db.prepare(`
    SELECT id, username, role, password_hash AS passwordHash FROM users WHERE username = ?`);
  const insert = db.prepare(`
    INSERT INTO users (username, password_hash, role) VALUES (@username, @passwordHash, @role)
    ON CONFLICT (username) DO NOTHING`);

  return {
    findByUsername: (username) => findByUsername.get(username),
    insertIfMissing: (user) => insert.run(user),
  };
}
