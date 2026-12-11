/**
 * Errors describe what went wrong in business terms.
 * The HTTP layer decides which status code each kind becomes.
 */
export const ERROR_KIND = Object.freeze({
  VALIDATION: 'validation',
  UNAUTHENTICATED: 'unauthenticated',
  FORBIDDEN: 'forbidden',
  NOT_FOUND: 'not_found',
  CONFLICT: 'conflict',
});

export class AppError extends Error {
  constructor(kind, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.kind = kind;
    this.code = code;
    this.details = details;
  }
}

export const validationError = (fields) =>
  new AppError(ERROR_KIND.VALIDATION, 'VALIDATION_ERROR', 'The request is invalid.', { fields });

export const unauthenticated = (message = 'Sign in to continue.') =>
  new AppError(ERROR_KIND.UNAUTHENTICATED, 'UNAUTHENTICATED', message);

export const forbidden = () =>
  new AppError(ERROR_KIND.FORBIDDEN, 'FORBIDDEN', 'Your role does not allow this action.');

export const notFound = (message) => new AppError(ERROR_KIND.NOT_FOUND, 'NOT_FOUND', message);

export const conflict = (code, message, details) =>
  new AppError(ERROR_KIND.CONFLICT, code, message, details);
