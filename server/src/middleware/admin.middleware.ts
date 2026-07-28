import type { NextFunction, Request, Response } from 'express';
import { User } from '../models';
import { AppError } from '../utils/app-error';
import { recordAudit } from '../utils/audit';

/** Requires an active admin/superadmin. Runs after requireAuth. */
export async function requireAdmin(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const user = await User.findById(req.user?.id).select('role status');
  if (!user || user.status !== 'active' || (user.role !== 'admin' && user.role !== 'superadmin')) {
    throw new AppError(403, 'FORBIDDEN', 'Admin access required.');
  }
  req.user = { id: user.id as string, role: user.role };
  next();
}

/** Requires a superadmin specifically. */
export function requireSuperadmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.user?.role !== 'superadmin') {
    throw new AppError(403, 'FORBIDDEN', 'Superadmin access required.');
  }
  next();
}

/**
 * Writes an AuditLog entry for every admin request once the response finishes.
 * Specific controllers may also record richer, action-specific entries.
 */
export function auditAdmin(req: Request, res: Response, next: NextFunction): void {
  res.on('finish', () => {
    // Only log requests that got past auth (req.user set) and did not error hard.
    if (!req.user || res.statusCode >= 500) return;
    const action = `admin.access ${req.method} ${req.baseUrl}${req.path}`;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
    // Fire-and-forget; an audit write failure must never affect the response.
    recordAudit(req, action, undefined, undefined, {
      status: res.statusCode,
      ...(reason ? { reason } : {}),
    }).catch(() => undefined);
  });
  next();
}
