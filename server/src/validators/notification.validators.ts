import { z } from 'zod';
import { NOTIFICATION_TYPES } from '../models/notification.model';

export const listNotificationsQuerySchema = z.object({
  type: z.enum(NOTIFICATION_TYPES).optional(),
  unread: z
    .union([z.literal('true'), z.literal('false')])
    .optional()
    .transform((v) => v === 'true'),
});

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:MM.');

export const updatePreferencesSchema = z.object({
  reminderDays: z.array(z.number().int().min(0).max(90)).min(1).optional(),
  channels: z
    .object({
      email: z.boolean().optional(),
      push: z.boolean().optional(),
      sms: z.boolean().optional(),
    })
    .optional(),
  quietHours: z
    .object({
      enabled: z.boolean().optional(),
      start: hhmm.optional(),
      end: hhmm.optional(),
    })
    .optional(),
  notifyOn: z
    .object({
      renewal: z.boolean().optional(),
      trialEnding: z.boolean().optional(),
      priceIncrease: z.boolean().optional(),
      budget: z.boolean().optional(),
      weeklySummary: z.boolean().optional(),
      productUpdates: z.boolean().optional(),
    })
    .optional(),
});

export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;
