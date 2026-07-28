import type { Request, Response } from 'express';
import { parseInput } from '../middleware/validate.middleware';
import * as service from '../services/analytics.service';
import {
  summaryQuerySchema,
  topQuerySchema,
  trendQuerySchema,
} from '../validators/analytics.validators';

function userId(req: Request): string {
  return req.user!.id;
}

export async function summary(req: Request, res: Response): Promise<void> {
  parseInput(summaryQuerySchema, req.query); // validates range
  const data = await service.getSummary(userId(req));
  res.json({ success: true, data });
}

export async function byCategory(req: Request, res: Response): Promise<void> {
  const items = await service.getByCategory(userId(req));
  res.json({ success: true, data: { items } });
}

export async function trend(req: Request, res: Response): Promise<void> {
  const { months } = parseInput(trendQuerySchema, req.query);
  const data = await service.getTrend(userId(req), months);
  res.json({ success: true, data });
}

export async function top(req: Request, res: Response): Promise<void> {
  const { limit } = parseInput(topQuerySchema, req.query);
  const items = await service.getTop(userId(req), limit);
  res.json({ success: true, data: { items } });
}

export async function insights(req: Request, res: Response): Promise<void> {
  const items = await service.getInsights(userId(req));
  res.json({ success: true, data: { items } });
}
