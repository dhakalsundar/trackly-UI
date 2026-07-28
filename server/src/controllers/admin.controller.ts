import type { Request, Response } from 'express';
import { parseInput } from '../middleware/validate.middleware';
import * as service from '../services/admin.service';
import { recordAudit } from '../utils/audit';
import { toCsv } from '../utils/csv';
import { toPaisa } from '../utils/money';
import {
  auditLogsQuerySchema,
  listUsersQuerySchema,
} from '../validators/admin.validators';

function idParam(req: Request): string {
  const value = req.params.id;
  return Array.isArray(value) ? value[0] : value;
}

export async function stats(_req: Request, res: Response): Promise<void> {
  res.json({ success: true, data: await service.getStats() });
}

export async function listUsers(req: Request, res: Response): Promise<void> {
  const query = parseInput(listUsersQuerySchema, req.query);
  res.json({ success: true, data: await service.listUsers(query) });
}

export async function userDetail(req: Request, res: Response): Promise<void> {
  res.json({ success: true, data: await service.getUserDetail(idParam(req)) });
}

export async function suspendUser(req: Request, res: Response): Promise<void> {
  const user = await service.suspendUser(idParam(req));
  await recordAudit(req, 'user.suspend', 'user', user.id as string, { reason: req.body.reason });
  res.json({ success: true, data: { user } });
}

export async function reactivateUser(req: Request, res: Response): Promise<void> {
  const user = await service.reactivateUser(idParam(req));
  await recordAudit(req, 'user.reactivate', 'user', user.id as string, { reason: req.body.reason });
  res.json({ success: true, data: { user } });
}

export async function changeRole(req: Request, res: Response): Promise<void> {
  const user = await service.changeRole(req.user!.id, idParam(req), req.body.role);
  await recordAudit(req, 'user.changeRole', 'user', user.id as string, { role: req.body.role });
  res.json({ success: true, data: { user } });
}

export async function deleteUser(req: Request, res: Response): Promise<void> {
  const result = await service.deleteUser(req.user!.id, idParam(req));
  await recordAudit(req, 'user.delete', 'user', idParam(req));
  res.json({ success: true, data: result });
}

export async function resetUserPassword(req: Request, res: Response): Promise<void> {
  const result = await service.sendUserResetLink(idParam(req));
  await recordAudit(req, 'user.resetPassword', 'user', idParam(req));
  res.json({ success: true, data: result });
}

// Services CRUD
function toServiceInput(body: Record<string, unknown>): Record<string, unknown> {
  const input = { ...body };
  if (typeof input.defaultPrice === 'number') input.defaultPrice = toPaisa(input.defaultPrice);
  return input;
}

export async function listServices(_req: Request, res: Response): Promise<void> {
  res.json({ success: true, data: { services: await service.listAdminServices() } });
}

export async function createService(req: Request, res: Response): Promise<void> {
  const created = await service.createService(toServiceInput(req.body) as never);
  await recordAudit(req, 'service.create', 'service', created.id as string);
  res.status(201).json({ success: true, data: { service: created } });
}

export async function updateService(req: Request, res: Response): Promise<void> {
  const updated = await service.updateService(idParam(req), toServiceInput(req.body) as never);
  await recordAudit(req, 'service.update', 'service', updated.id as string);
  res.json({ success: true, data: { service: updated } });
}

export async function deleteService(req: Request, res: Response): Promise<void> {
  const result = await service.deleteService(idParam(req));
  await recordAudit(req, 'service.delete', 'service', idParam(req));
  res.json({ success: true, data: result });
}

export async function broadcast(req: Request, res: Response): Promise<void> {
  const dryRun = req.query.dryRun === 'true';
  const result = await service.broadcast(req.body, dryRun);
  if (!dryRun) await recordAudit(req, 'broadcast.send', 'broadcast', undefined, { audience: req.body.audience, reach: result.reach });
  res.json({ success: true, data: result });
}

export async function auditLogs(req: Request, res: Response): Promise<void> {
  const query = parseInput(auditLogsQuerySchema, req.query);
  res.json({ success: true, data: await service.listAuditLogs(query) });
}

export async function auditLogsCsv(req: Request, res: Response): Promise<void> {
  const query = parseInput(auditLogsQuerySchema, req.query);
  const rows = await service.auditLogsCsvRows(query);
  const csv = toCsv(
    ['timestamp', 'adminId', 'action', 'targetType', 'targetId', 'ip'],
    rows.map((r) => [
      r.createdAt.toISOString(),
      String(r.adminId),
      r.action,
      r.targetType ?? '',
      r.targetId ?? '',
      r.ip ?? '',
    ]),
  );
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="audit-logs.csv"');
  res.send(csv);
}

export async function reports(_req: Request, res: Response): Promise<void> {
  res.json({ success: true, data: await service.getReports() });
}
