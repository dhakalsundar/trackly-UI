import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(8, 'At least 8 characters.')
  .regex(/[A-Za-z]/, 'Include a letter.')
  .regex(/[0-9]/, 'Include a number.');

export const registerSchema = z.object({
  name: z.string().min(1, 'Your name is required.'),
  email: z.string().email('Enter a valid email.'),
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email.'),
  password: z.string().min(1, 'Password is required.'),
});

export const forgotSchema = z.object({
  email: z.string().email('Enter a valid email.'),
});

export const resetSchema = z.object({
  password: passwordSchema,
});

export const profileSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required.').max(80),
    email: z.string().trim().email('Enter a valid email.').optional().or(z.literal('')),
    phoneNumber: z.string().trim().max(30).optional().or(z.literal('')),
    address: z.string().trim().max(180).optional().or(z.literal('')),
    currentPassword: z.string().optional(),
    newPassword: passwordSchema.optional(),
    confirmPassword: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.newPassword && !value.currentPassword) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['currentPassword'], message: 'Current password is required when changing your password.' });
    }
    if (value.currentPassword && !value.newPassword) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['newPassword'], message: 'Enter a new password to change your password.' });
    }
    if (value.newPassword && value.confirmPassword !== value.newPassword) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['confirmPassword'], message: 'Passwords do not match.' });
    }
  });

export type RegisterValues = z.infer<typeof registerSchema>;
export type LoginValues = z.infer<typeof loginSchema>;
export type ForgotValues = z.infer<typeof forgotSchema>;
export type ResetValues = z.infer<typeof resetSchema>;
export type ProfileValues = z.infer<typeof profileSchema>;

/** 0–4 strength score for the password meter. */
export function passwordStrength(pw: string): { score: number; label: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score++;
  const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];
  return { score, label: labels[score] };
}
