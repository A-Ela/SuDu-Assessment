import { forbidden, unauthenticated } from '../domain/errors.js';

export const authenticate = (tokens) => (req, res, next) => {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ');
  const user = scheme === 'Bearer' && token ? tokens.verify(token) : null;
  if (!user) return next(unauthenticated());

  req.user = user;
  return next();
};

export const requireRole = (role) => (req, res, next) =>
  next(req.user.role === role ? undefined : forbidden());
