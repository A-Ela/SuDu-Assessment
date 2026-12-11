import { hashPassword, verifyPassword } from '../auth/passwords.js';
import { unauthenticated } from '../domain/errors.js';

export function createAuthService({ repository, tokens }) {
  // Compared against when the user does not exist, so response time reveals nothing.
  const decoy = hashPassword('decoy-password');

  return {
    async login({ username, password }) {
      const user = repository.findByUsername(username);
      const matches = await verifyPassword(password, user?.passwordHash ?? (await decoy));
      if (!user || !matches) throw unauthenticated('Wrong username or password.');

      const profile = { id: user.id, username: user.username, role: user.role };
      return { token: tokens.issue(profile), user: profile };
    },
  };
}
