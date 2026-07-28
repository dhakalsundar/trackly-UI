import { z } from 'zod';
import { BILLING_CYCLES } from '../utils/billing';
import { SUBSCRIPTION_STATUSES } from '../models/subscription.model';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id.');

const baseSubscription = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(120),
  planName: z.string().trim().max(120).optional(),
  serviceId: objectId.optional(),
  amount: z.number().positive('Amount must be greater than 0.'),
  currency: z.string().trim().default('NPR'),
  billingCycle: z.enum(BILLING_CYCLES),
  customIntervalDays: z.number().int().positive().optional(),
  nextBillingDate: z.coerce.date(),
  startedAt: z.coerce.date().optional(),
  category: z.string().trim().optional(),
  paymentMethod: z.string().trim().optional(),
  isTrial: z.boolean().optional(),
  trialEndsAt: z.coerce.date().optional(),
  reminderDaysOverride: z.array(z.number().int().nonnegative()).optional(),
  notes: z.string().trim().max(1000).optional(),
  isShared: z.boolean().optional(),
  splitCount: z.number().int().min(1).optional(),
});

const requireCustomInterval = <T extends { billingCycle: string; customIntervalDays?: number }>(
  data: T,
  ctx: z.RefinementCtx,
): void => {
  if (data.billingCycle === 'custom' && !data.customIntervalDays) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['customIntervalDays'],
      message: 'customIntervalDays is required for a custom billing cycle.',
    });
  }
};

export const createSubscriptionSchema = baseSubscription.superRefine(requireCustomInterval);

export const updateSubscriptionSchema = baseSubscription.partial().superRefine((data, ctx) => {
  if (data.billingCycle) requireCustomInterval(data as { billingCycle: string }, ctx);
});

export const listSubscriptionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  category: z.string().trim().optional(),
  status: z.enum(SUBSCRIPTION_STATUSES).optional(),
  billingCycle: z.enum(BILLING_CYCLES).optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  sort: z.enum(['nextRenewal', 'amount', 'name', 'created']).default('nextRenewal'),
});

export const upcomingQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
});

export const bulkActionSchema = z
  .object({
    action: z.enum(['pause', 'resume', 'delete', 'changeCategory']),
    ids: z.array(objectId).min(1, 'At least one id is required.'),
    category: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.action === 'changeCategory' && !data.category) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['category'],
        message: 'category is required for changeCategory.',
      });
    }
  });

export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;
export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;
export type ListSubscriptionsQuery = z.infer<typeof listSubscriptionsQuerySchema>;
export type BulkActionInput = z.infer<typeof bulkActionSchema>;
