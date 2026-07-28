import { z } from 'zod';

const email = z.string().trim().toLowerCase().email('A valid email is required.');

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .regex(/[A-Za-z]/, 'Password must contain a letter.')
  .regex(/[0-9]/, 'Password must contain a number.');

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(80),
  email,
  password,
});

export const verifyEmailSchema = z.object({
  email,
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code.'),
});

export const resendCodeSchema = z.object({ email });

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required.'),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required.'),
  password,
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required.').max(80),
    email: email.optional(),
    phoneNumber: z.string().trim().max(30).optional(),
    address: z.string().trim().max(180).optional(),
    currentPassword: z.string().optional(),
    newPassword: password.optional(),
    confirmPassword: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.newPassword && !value.currentPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['currentPassword'],
        message: 'Current password is required when changing your password.',
      });
    }
    if (value.currentPassword && !value.newPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['newPassword'],
        message: 'Enter a new password to change your password.',
      });
    }
    if (value.newPassword && value.confirmPassword !== value.newPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Passwords do not match.',
      });
    }
  });
