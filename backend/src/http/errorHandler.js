import { AppError, ERROR_KIND } from '../domain/errors.js';

const STATUS_BY_KIND = {
  [ERROR_KIND.VALIDATION]: 400,
  [ERROR_KIND.UNAUTHENTICATED]: 401,
  [ERROR_KIND.FORBIDDEN]: 403,
  [ERROR_KIND.NOT_FOUND]: 404,
  [ERROR_KIND.CONFLICT]: 409,
};

const BODY_ERRORS = {
  'entity.parse.failed': [400, 'INVALID_JSON', 'The request body is not valid JSON.'],
  'entity.too.large': [413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.'],
};

const send = (res, status, code, message, details) =>
  res.status(status).json({ error: { code, message, ...details } });

export const createErrorHandler =
  (logger) =>
  // Express recognises error middleware by its four parameters.
  // eslint-disable-next-line no-unused-vars
  (error, req, res, next) => {
    if (error instanceof AppError) {
      return send(res, STATUS_BY_KIND[error.kind], error.code, error.message, error.details);
    }
    if (BODY_ERRORS[error.type]) return send(res, ...BODY_ERRORS[error.type]);
    if (error.status >= 400 && error.status < 500) {
      return send(res, error.status, 'BAD_REQUEST', 'The request could not be processed.');
    }

    logger.error('unhandled_error', { requestId: req.id, error: error.stack });
    return send(res, 500, 'INTERNAL_ERROR', 'Something went wrong.', { requestId: req.id });
  };
