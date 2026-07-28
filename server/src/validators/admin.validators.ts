import { z } from 'zod';
import { BILLING_CYCLES } from '../utils/billing';
import { USER_ROLES, USER_STATUSES } from '../models/user.model';

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  status: z.enum(USER_STATUSES).optional(),
  role: z.enum(USER_ROLES).optional(),
  verified: z
    .union([z.literal('true'), z.literal('false')])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  sort: z.enum(['created', 'lastActive', 'name']).default('created'),
});

export const suspendSchema = z.object({
  reason: z.string().trim().min(1, 'A reason is required.').max(500),
});

export const roleSchema = z.object({
  role: z.enum(USER_ROLES),
});

export const serviceCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z
    .string()
    .trim()
    .min(1)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and hyphens.'),
  category: z.string().trim().min(1),
  logoUrl: z.string().url().optional(),
  website: z.string().trim().optional(),
  defaultPrice: z.number().nonnegative().default(0),
  defaultCurrency: z.string().trim().default('NPR'),
  defaultCycle: z.enum(BILLING_CYCLES).default('monthly'),
  cancellationSteps: z.array(z.string()).optional(),
  cancellationUrl: z.string().trim().optional(),
  isActive: z.boolean().optional(),
});

export const serviceUpdateSchema = serviceCreateSchema.partial();

export const broadcastSchema = z.object({
  audience: z.enum(['all', 'overBudget', 'inactive30d']),
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(1000),
});

export const auditLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  action: z.string().trim().optional(),
  actorId: z.string().trim().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type ServiceCreateInput = z.infer<typeof serviceCreateSchema>;
export type ServiceUpdateInput = z.infer<typeof serviceUpdateSchema>;
export type BroadcastInput = z.infer<typeof broadcastSchema>;
export type AuditLogsQuery = z.infer<typeof auditLogsQuerySchema>;
