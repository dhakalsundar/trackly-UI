import type { Request, Response } from 'express';
import { parseInput } from '../middleware/validate.middleware';
import * as service from '../services/notification.service';
import { listNotificationsQuerySchema } from '../validators/notification.validators';

function userId(req: Request): string {
  return req.user!.id;
}

function idParam(req: Request): string {
  const value = req.params.id;
  return Array.isArray(value) ? value[0] : value;
}

export async function list(req: Request, res: Response): Promise<void> {
  const filters = parseInput(listNotificationsQuerySchema, req.query);
  const data = await service.listNotifications(userId(req), filters);
  res.json({ success: true, data });
}

export async function markRead(req: Request, res: Response): Promise<void> {
  const notification = await service.markRead(userId(req), idParam(req));
  res.json({ success: true, data: { notification } });
}

export async function readAll(req: Request, res: Response): Promise<void> {
  const result = await service.markAllRead(userId(req));
  res.json({ success: true, data: result });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await service.removeNotification(userId(req), idParam(req));
  res.json({ success: true, data: { deleted: true } });
}

export async function getPreferences(req: Request, res: Response): Promise<void> {
  const data = await service.getPreferences(userId(req));
  res.json({ success: true, data });
}

export async function updatePreferences(req: Request, res: Response): Promise<void> {
  const data = await service.updatePreferences(userId(req), req.body);
  res.json({ success: true, data });
}

export async function test(req: Request, res: Response): Promise<void> {
  const notification = await service.sendTest(userId(req));
  res.status(201).json({ success: true, data: { notification } });
}
