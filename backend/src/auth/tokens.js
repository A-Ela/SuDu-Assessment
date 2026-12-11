import jwt from 'jsonwebtoken';

const ALGORITHM = 'HS256';

export function createTokenService({ secret, ttlSeconds }) {
  return {
    issue: ({ id, username, role }) =>
      jwt.sign({ username, role }, secret, {
        algorithm: ALGORITHM,
        expiresIn: ttlSeconds,
        subject: String(id),
      }),

    /** Returns the user in a valid token, or null. The algorithm is pinned. */
    verify(token) {
      try {
        const claims = jwt.verify(token, secret, { algorithms: [ALGORITHM] });
        return { id: Number(claims.sub), username: claims.username, role: claims.role };
      } catch {
        return null;
      }
    },
  };
}
