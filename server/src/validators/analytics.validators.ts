import { z } from 'zod';

export const summaryQuerySchema = z.object({
  range: z.enum(['month', 'year', 'all']).default('month'),
});

export const trendQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(24).default(12),
});

export const topQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(5),
});
