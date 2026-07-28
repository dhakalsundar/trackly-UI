import { ApiError } from './api';

const MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Incorrect email or password.',
  EMAIL_NOT_VERIFIED: 'Please verify your email before signing in.',
  ACCOUNT_SUSPENDED: 'This account has been suspended. Contact support.',
  EMAIL_IN_USE: 'An account with this email already exists.',
  INVALID_CODE: 'That verification code is not correct.',
  CODE_EXPIRED: 'That code has expired. Request a new one.',
  INVALID_RESET_TOKEN: 'This reset link is invalid or has expired.',
  RATE_LIMITED: 'Too many attempts. Please wait a moment and try again.',
  VALIDATION_ERROR: 'Please check the details and try again.',
};

/** Map an unknown error to a human-friendly message. */
export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof ApiError) {
    return MESSAGES[err.code] ?? err.message ?? fallback;
  }
  return fallback;
}
