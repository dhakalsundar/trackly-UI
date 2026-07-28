'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-messages';
import { AuthSplitLayout } from '@/components/auth/auth-split-layout';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

function VerifyForm() {
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get('email') ?? '';
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  async function submit(code: string) {
    setSubmitting(true);
    setError(null);
    try {
      await api.post('/api/auth/verify-email', { email, code });
      router.push('/onboarding');
    } catch (err) {
      setError(errorMessage(err));
      setDigits(Array(6).fill(''));
      inputs.current[0]?.focus();
    } finally {
      setSubmitting(false);
    }
  }

  function setDigit(index: number, value: string) {
    const next = [...digits];
    next[index] = value.slice(-1);
    setDigits(next);
    if (value && index < 5) inputs.current[index + 1]?.focus();
    if (next.every((d) => d) && next.join('').length === 6) void submit(next.join(''));
  }

  function onPaste(e: React.ClipboardEvent) {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setDigits(pasted.split(''));
      void submit(pasted);
    }
  }

  async function resend() {
    setCountdown(60);
    setError(null);
    await api.post('/api/auth/resend-code', { email }).catch(() => undefined);
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-text">Check your email</h2>
      <p className="mt-1 text-sm text-muted">We sent a 6-digit code to {email || 'your email'}.</p>

      <div className="mt-8 flex gap-2" onPaste={onPaste}>
        {digits.map((digit, i) => (
          <input
            key={i}
            ref={(el) => { inputs.current[i] = el; }}
            inputMode="numeric"
            maxLength={1}
            value={digit}
            aria-label={`Digit ${i + 1}`}
            onChange={(e) => setDigit(i, e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
            }}
            className={cn(
              'h-14 w-full rounded-card border border-border text-center text-xl font-semibold',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              error && 'border-danger',
            )}
          />
        ))}
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      {submitting && <p className="mt-3 text-sm text-muted">Verifying…</p>}

      <div className="mt-6 text-sm text-muted">
        {countdown > 0 ? (
          <span>Resend code in {countdown}s</span>
        ) : (
          <Button variant="ghost" size="sm" onClick={resend}>Resend code</Button>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthSplitLayout>
      <Suspense fallback={null}>
        <VerifyForm />
      </Suspense>
    </AuthSplitLayout>
  );
}
