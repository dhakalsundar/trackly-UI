import { z } from 'zod';

export const updateBudgetSchema = z.object({
  monthlyLimit: z.number().nonnegative().optional(),
  currency: z.string().trim().optional(),
  thresholds: z.array(z.number().min(0).max(100)).min(1).optional(),
  categoryBudgets: z
    .array(
      z.object({
        category: z.string().trim().min(1),
        limit: z.number().nonnegative(),
      }),
    )
    .optional(),
});

export type UpdateBudgetInput = z.infer<typeof updateBudgetSchema>;
