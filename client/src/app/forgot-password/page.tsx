'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { forgotSchema, type ForgotValues } from '@/lib/validators';
import { AuthSplitLayout } from '@/components/auth/auth-split-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({ resolver: zodResolver(forgotSchema) });

  async function onSubmit(values: ForgotValues) {
    await api.post('/api/auth/forgot-password', values).catch(() => undefined);
    setSent(true);
  }

  return (
    <AuthSplitLayout>
      {sent ? (
        <div>
          <h2 className="text-2xl font-bold text-text">Check your inbox</h2>
          <p className="mt-2 text-sm text-muted">
            If an account exists for that email, we&apos;ve sent a link to reset your password. It expires in 30 minutes.
          </p>
          <Link href="/login" className="mt-6 inline-block text-sm font-medium text-primary hover:underline">Back to sign in</Link>
        </div>
      ) : (
        <div>
          <h2 className="text-2xl font-bold text-text">Reset your password</h2>
          <p className="mt-1 text-sm text-muted">Enter your email and we&apos;ll send you a reset link.</p>
          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
            <Input label="Email address" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
            <Button type="submit" className="w-full" loading={isSubmitting}>Send reset link</Button>
          </form>
          <Link href="/login" className="mt-6 inline-block text-sm text-primary hover:underline">Back to sign in</Link>
        </div>
      )}
    </AuthSplitLayout>
  );
}
