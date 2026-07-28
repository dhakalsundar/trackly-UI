'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-messages';
import { passwordStrength, registerSchema, type RegisterValues } from '@/lib/validators';
import { AuthSplitLayout } from '@/components/auth/auth-split-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/cn';

export default function RegisterPage() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  const password = watch('password') ?? '';
  const strength = passwordStrength(password);

  async function onSubmit(values: RegisterValues) {
    setFormError(null);
    try {
      await api.post('/api/auth/register', values);
      router.push('/onboarding');
    } catch (err) {
      setFormError(errorMessage(err));
    }
  }

  return (
    <AuthSplitLayout>
      <div>
        <h2 className="text-2xl font-bold text-text dark:text-white">Create your account</h2>
        <p className="mt-1 text-sm text-muted dark:text-slate-300">Start tracking your subscriptions today.</p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
          <Input label="Full name" autoComplete="name" error={errors.name?.message} {...register('name')} />
          <Input label="Email address" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <div>
            <Input label="Password" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
            {password && (
              <div className="mt-2">
                <div className="flex gap-1">
                  {[0, 1, 2, 3].map((i) => (
                    <span
                      key={i}
                      className={cn(
                        'h-1.5 flex-1 rounded-full',
                        i < strength.score ? 'bg-primary' : 'bg-border dark:bg-admin-border',
                      )}
                    />
                  ))}
                </div>
                <p className="mt-1 text-xs text-muted dark:text-slate-300">Strength: {strength.label}</p>
              </div>
            )}
          </div>
          {formError && <p role="alert" className="rounded-card bg-danger/10 px-3 py-2 text-sm text-danger">{formError}</p>}
          <Button type="submit" className="w-full" loading={isSubmitting}>Create account</Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted dark:text-slate-300">
          Already have an account? <Link href="/login" className="font-medium text-primary hover:underline">Log in</Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
