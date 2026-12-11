import { randomUUID } from 'node:crypto';

/** Tags each request with an ID and logs the outcome. Bodies and headers are never logged. */
export const requestLog = (logger) => (req, res, next) => {
  const startedAt = performance.now();
  req.id = randomUUID();
  res.set('X-Request-Id', req.id);

  res.on('finish', () => {
    logger.info('request', {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status: res.statusCode,
      durationMs: Math.round(performance.now() - startedAt),
      userId: req.user?.id,
    });
  });
  next();
};
