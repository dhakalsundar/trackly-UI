import type { NextFunction, Request, Response } from 'express';
import { ACCESS_COOKIE } from '../utils/cookies';
import { AppError } from '../utils/app-error';
import { verifyAccessToken } from '../utils/token';
import type { UserRole } from '../models/user.model';

/** Requires a valid access-token cookie; populates `req.user`. */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = req.cookies?.[ACCESS_COOKIE] as string | undefined;
  if (!token) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required.');
  }
  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    throw new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired session.');
  }
}

/** Requires the authenticated user to hold one of the given roles. Use after requireAuth. */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action.');
    }
    next();
  };
}
