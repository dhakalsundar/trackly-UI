/**
 * Operational error carrying an HTTP status code and a stable machine-readable
 * `code`. Thrown from services/controllers and formatted by the central error
 * middleware into `{ success: false, error: { code, message } }`.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly isOperational: boolean;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Object.setPrototypeOf(this, AppError.prototype);
    Error.captureStackTrace?.(this, AppError);
  }
}
