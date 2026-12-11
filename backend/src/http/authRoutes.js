import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { parseLogin } from '../validation/authSchemas.js';

export function createAuthRoutes(service, { windowMs = 15 * 60 * 1000, limit = 10 } = {}) {
  const router = Router();

  // Slows password guessing. Only failed attempts count.
  const loginLimiter = rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts. Try later.' } },
  });

  router.post('/login', loginLimiter, async (req, res) => {
    res.json({ data: await service.login(parseLogin(req.body)) });
  });

  return router;
}
