'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-messages';
import { resetSchema, type ResetValues } from '@/lib/validators';
import { AuthSplitLayout } from '@/components/auth/auth-split-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function ResetPasswordPage() {
  const params = useParams();
  const router = useRouter();
  const token = String(params.token);
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({ resolver: zodResolver(resetSchema) });

  async function onSubmit(values: ResetValues) {
    setFormError(null);
    try {
      await api.post('/api/auth/reset-password', { token, password: values.password });
      setDone(true);
      setTimeout(() => router.push('/login'), 1500);
    } catch (err) {
      setFormError(errorMessage(err));
    }
  }

  return (
    <AuthSplitLayout>
      {done ? (
        <div>
          <h2 className="text-2xl font-bold text-text">Password updated</h2>
          <p className="mt-2 text-sm text-muted">You can now sign in with your new password. Redirecting…</p>
          <Link href="/login" className="mt-6 inline-block text-sm font-medium text-primary hover:underline">Go to sign in</Link>
        </div>
      ) : (
        <div>
          <h2 className="text-2xl font-bold text-text">Set a new password</h2>
          <p className="mt-1 text-sm text-muted">Choose a strong password you don&apos;t use elsewhere.</p>
          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
            <Input label="New password" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
            {formError && <p role="alert" className="rounded-card bg-danger/10 px-3 py-2 text-sm text-danger">{formError}</p>}
            <Button type="submit" className="w-full" loading={isSubmitting}>Update password</Button>
          </form>
        </div>
      )}
    </AuthSplitLayout>
  );
}
