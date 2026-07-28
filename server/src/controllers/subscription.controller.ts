import type { Request, Response } from 'express';
import { parseInput } from '../middleware/validate.middleware';
import { AppError } from '../utils/app-error';
import * as service from '../services/subscription.service';
import {
  listSubscriptionsQuerySchema,
  upcomingQuerySchema,
} from '../validators/subscription.validators';

function userId(req: Request): string {
  return req.user!.id;
}

function idParam(req: Request): string {
  const value = req.params.id;
  return Array.isArray(value) ? value[0] : value;
}

export async function list(req: Request, res: Response): Promise<void> {
  const query = parseInput(listSubscriptionsQuerySchema, req.query);
  const result = await service.listSubscriptions(userId(req), query);
  res.json({ success: true, data: result });
}

export async function upcoming(req: Request, res: Response): Promise<void> {
  const { days } = parseInput(upcomingQuerySchema, req.query);
  const items = await service.getUpcoming(userId(req), days);
  res.json({ success: true, data: { items } });
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const sub = await service.getSubscription(userId(req), idParam(req));
  res.json({ success: true, data: { subscription: sub } });
}

export async function create(req: Request, res: Response): Promise<void> {
  const sub = await service.createSubscription(userId(req), req.body);
  res.status(201).json({ success: true, data: { subscription: sub } });
}

export async function update(req: Request, res: Response): Promise<void> {
  const sub = await service.updateSubscription(userId(req), idParam(req), req.body);
  res.json({ success: true, data: { subscription: sub } });
}

export async function pause(req: Request, res: Response): Promise<void> {
  const sub = await service.setStatus(userId(req), idParam(req), 'paused');
  res.json({ success: true, data: { subscription: sub } });
}

export async function resume(req: Request, res: Response): Promise<void> {
  const sub = await service.setStatus(userId(req), idParam(req), 'active');
  res.json({ success: true, data: { subscription: sub } });
}

export async function remove(req: Request, res: Response): Promise<void> {
  const permanent = req.query.permanent === 'true';
  const result = await service.deleteSubscription(userId(req), idParam(req), permanent);
  res.json({ success: true, data: result });
}

export async function bulk(req: Request, res: Response): Promise<void> {
  const result = await service.bulkAction(userId(req), req.body);
  res.json({ success: true, data: result });
}

export async function importSubscriptions(req: Request, res: Response): Promise<void> {
  if (!req.file?.buffer) {
    throw new AppError(400, 'NO_FILE', 'A CSV file is required (field name "file").');
  }
  const result = await service.importCsv(userId(req), req.file.buffer);
  res.json({ success: true, data: result });
}

export async function exportSubscriptions(req: Request, res: Response): Promise<void> {
  const csv = await service.exportCsv(userId(req));
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="subscriptions.csv"');
  res.send(csv);
}
