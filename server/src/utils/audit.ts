import type { Request } from 'express';
import { AuditLog } from '../models';

/** Records an immutable admin audit entry from the request context. */
export async function recordAudit(
  req: Request,
  action: string,
  targetType?: string,
  targetId?: string,
  meta?: Record<string, unknown>,
): Promise<void> {
  await AuditLog.create({
    adminId: req.user!.id,
    action,
    targetType,
    targetId,
    ip: req.ip,
    userAgent: req.headers['user-agent'],
    meta,
  });
}
