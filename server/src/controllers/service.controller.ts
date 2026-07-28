import type { Request, Response } from 'express';
import { listServices } from '../services/catalog.service';

export async function list(req: Request, res: Response): Promise<void> {
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const services = await listServices(search);
  res.json({ success: true, data: { services } });
}
