import type { Request, Response } from 'express';
import * as service from '../services/budget.service';

export async function get(req: Request, res: Response): Promise<void> {
  const data = await service.getBudget(req.user!.id);
  res.json({ success: true, data });
}

export async function update(req: Request, res: Response): Promise<void> {
  const data = await service.updateBudget(req.user!.id, req.body);
  res.json({ success: true, data });
}
