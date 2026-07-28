'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Info } from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import type { ServiceCatalogItem } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Toggle } from '@/components/ui/toggle';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';

const DEFAULT_CATEGORIES = ['Streaming', 'Music', 'Software', 'Cloud', 'Productivity', 'Utilities', 'Design', 'Health & Fitness'];
const REMINDER_OPTIONS = [1, 3, 7, 15];
const STORAGE_KEY = 'trackly-onboarding';

interface WizardState {
  step: number;
  currency: string;
  categories: string[];
  sub: { name: string; amount: string; billingCycle: string; nextBillingDate: string; category: string };
  reminderDays: number[];
  channels: { email: boolean; push: boolean };
  budget: string;
}

const INITIAL: WizardState = {
  step: 0,
  currency: 'NPR',
  categories: ['Streaming', 'Music'],
  sub: { name: '', amount: '', billingCycle: 'monthly', nextBillingDate: '', category: 'Streaming' },
  reminderDays: [7, 1],
  channels: { email: true, push: true },
  budget: '',
};

export default function OnboardingPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [state, setState] = useState<WizardState>(INITIAL);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) setState(JSON.parse(stored) as WizardState);
  }, []);
  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const { data: services } = useQuery({
    queryKey: queryKeys.services(),
    queryFn: () => api.get<{ services: ServiceCatalogItem[] }>('/api/services').then((d) => d.services),
  });

  const steps = ['Base Currency', 'Categories', 'First Subscription', 'Reminder Timing', 'Budget'];
  const update = (patch: Partial<WizardState>) => setState((s) => ({ ...s, ...patch }));
  const go = (delta: number) => update({ step: Math.max(0, Math.min(4, state.step + delta)) });

  async function finish() {
    setFinishing(true);
    try {
      await api.patch('/api/notifications/preferences', {
        reminderDays: state.reminderDays,
        channels: { ...state.channels, sms: false },
      });
      if (state.sub.name && state.sub.amount && state.sub.nextBillingDate) {
        await api.post('/api/subscriptions', {
          name: state.sub.name,
          amount: Number(state.sub.amount),
          billingCycle: state.sub.billingCycle,
          nextBillingDate: new Date(state.sub.nextBillingDate).toISOString(),
          category: state.sub.category,
        });
      }
      if (state.budget) {
        await api.put('/api/budget', { monthlyLimit: Number(state.budget) });
      }
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.setItem('trackly-onboarded', '1');
      router.push('/dashboard');
    } catch {
      toast('Could not save. Please try again.', 'error');
    } finally {
      setFinishing(false);
    }
  }

  function skip() {
    window.localStorage.removeItem(STORAGE_KEY);
    router.push('/dashboard');
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-xl rounded-card border border-border bg-surface p-8 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="font-bold text-primary">Trackly</span>
          <button onClick={skip} className="text-sm text-muted hover:text-text">Skip for now</button>
        </div>
        <div className="mt-4 h-1 w-full rounded-full bg-border">
          <div className="h-1 rounded-full bg-primary transition-all" style={{ width: `${((state.step + 1) / 5) * 100}%` }} />
        </div>
        <p className="mt-3 text-xs font-medium uppercase tracking-wide text-muted">Step {state.step + 1} of 5</p>
        <h1 className="mt-2 text-2xl font-bold text-text">{steps[state.step]}</h1>

        <div className="mt-6 min-h-[220px]">
          {state.step === 0 && (
            <div className="space-y-4">
              <p className="text-sm text-muted">Choose the currency for tracking all your subscriptions and spending.</p>
              <Select value={state.currency} onChange={(e) => update({ currency: e.target.value })}>
                <option value="NPR">NPR — Nepalese Rupee</option>
                <option value="USD">USD — US Dollar</option>
                <option value="INR">INR — Indian Rupee</option>
              </Select>
              <p className="flex items-center gap-2 rounded-card bg-primary/5 px-3 py-2 text-sm text-primary">
                <Info className="h-4 w-4" /> You can change your base currency anytime in settings.
              </p>
            </div>
          )}

          {state.step === 1 && (
            <div className="space-y-4">
              <p className="text-sm text-muted">Pick the categories you care about. You can adjust these later.</p>
              <div className="flex flex-wrap gap-2">
                {DEFAULT_CATEGORIES.map((c) => (
                  <Chip
                    key={c}
                    selected={state.categories.includes(c)}
                    onClick={() =>
                      update({
                        categories: state.categories.includes(c)
                          ? state.categories.filter((x) => x !== c)
                          : [...state.categories, c],
                      })
                    }
                  >
                    {c}
                  </Chip>
                ))}
              </div>
            </div>
          )}

          {state.step === 2 && (
            <div className="space-y-4">
              <p className="text-sm text-muted">Add your first subscription — or skip and add it later.</p>
              <div className="grid grid-cols-4 gap-2">
                {(services ?? []).slice(0, 8).map((s) => (
                  <button
                    key={s.id}
                    onClick={() => update({ sub: { ...state.sub, name: s.name, amount: String(Math.round(s.defaultPrice / 100)), category: s.category } })}
                    className={cn(
                      'rounded-card border p-2 text-center text-xs',
                      state.sub.name === s.name ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted hover:text-text',
                    )}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Service name" value={state.sub.name} onChange={(e) => update({ sub: { ...state.sub, name: e.target.value } })} />
                <Input label="Amount" prefix="NPR" value={state.sub.amount} onChange={(e) => update({ sub: { ...state.sub, amount: e.target.value } })} />
                <Select label="Cycle" value={state.sub.billingCycle} onChange={(e) => update({ sub: { ...state.sub, billingCycle: e.target.value } })}>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                </Select>
                <Input label="Next billing date" type="date" value={state.sub.nextBillingDate} onChange={(e) => update({ sub: { ...state.sub, nextBillingDate: e.target.value } })} />
              </div>
            </div>
          )}

          {state.step === 3 && (
            <div className="space-y-6">
              <div>
                <p className="text-sm font-medium text-text">How many days before a renewal should we remind you?</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {REMINDER_OPTIONS.map((d) => (
                    <Chip
                      key={d}
                      selected={state.reminderDays.includes(d)}
                      onClick={() =>
                        update({
                          reminderDays: state.reminderDays.includes(d)
                            ? state.reminderDays.filter((x) => x !== d)
                            : [...state.reminderDays, d],
                        })
                      }
                    >
                      {d} {d === 1 ? 'day' : 'days'}
                    </Chip>
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-text">Email notifications</span>
                  <Toggle checked={state.channels.email} onChange={(v) => update({ channels: { ...state.channels, email: v } })} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-text">Push notifications</span>
                  <Toggle checked={state.channels.push} onChange={(v) => update({ channels: { ...state.channels, push: v } })} />
                </div>
                <div className="flex items-center justify-between opacity-60">
                  <span className="text-sm text-text">SMS notifications</span>
                  <Toggle checked={false} onChange={() => undefined} disabled />
                </div>
              </div>
            </div>
          )}

          {state.step === 4 && (
            <div className="space-y-4">
              <p className="text-sm text-muted">Set an optional monthly budget to stay on top of spend.</p>
              <Input label="Monthly budget" prefix="NPR" type="number" value={state.budget} onChange={(e) => update({ budget: e.target.value })} placeholder="6000" />
            </div>
          )}
        </div>

        <div className="mt-8 flex items-center justify-between border-t border-border pt-6">
          <Button variant="ghost" onClick={() => go(-1)} disabled={state.step === 0}>Back</Button>
          {state.step < 4 ? (
            <Button onClick={() => go(1)}>Continue <ArrowRight className="h-4 w-4" /></Button>
          ) : (
            <Button onClick={finish} loading={finishing}>Finish</Button>
          )}
        </div>
      </div>
    </div>
  );
}
