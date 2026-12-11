import { existsSync } from 'node:fs';
import express from 'express';
import helmet from 'helmet';
import { createTokenService } from './auth/tokens.js';
import { notFound } from './domain/errors.js';
import { authenticate } from './http/auth.js';
import { createAuthRoutes } from './http/authRoutes.js';
import { createErrorHandler } from './http/errorHandler.js';
import { createOrderRoutes } from './http/orderRoutes.js';
import { requestLog } from './http/requestLog.js';
import { silentLogger } from './logging/logger.js';
import { createOrderRepository } from './repositories/orderRepository.js';
import { createUserRepository } from './repositories/userRepository.js';
import { createAuthService } from './services/authService.js';
import { createOrderService } from './services/orderService.js';

/** Composition root. Everything with side effects is injected so tests can control it. */
export function createApp({
  db,
  jwtSecret,
  tokenTtlSeconds = 3600,
  clock,
  timeZone,
  staticDir,
  trustProxy = 0,
  loginLimit,
  logger = silentLogger,
}) {
  const tokens = createTokenService({ secret: jwtSecret, ttlSeconds: tokenTtlSeconds });
  const auth = createAuthService({ repository: createUserRepository(db), tokens });
  const orders = createOrderService({
    repository: createOrderRepository(db),
    clock,
    timeZone,
  });

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy);
  app.use(requestLog(logger));
  // upgrade-insecure-requests is off so the app also works over plain HTTP on a LAN.
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));

  app.get('/health', (req, res) => {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok' });
  });

  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', express.json({ limit: '10kb' }));
  app.use('/api/auth', createAuthRoutes(auth, { limit: loginLimit }));
  app.use('/api/orders', authenticate(tokens), createOrderRoutes(orders));
  app.use('/api', (req, res, next) => next(notFound('Unknown API route.')));

  // In production the built frontend is served from the same origin (no CORS needed).
  if (staticDir && existsSync(staticDir)) app.use(express.static(staticDir));

  app.use(createErrorHandler(logger));
  return app;
}
