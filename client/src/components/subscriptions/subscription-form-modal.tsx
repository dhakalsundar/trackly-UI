'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-messages';
import { queryKeys } from '@/lib/query';
import { formatMoney } from '@/lib/format';
import type { ServiceCatalogItem, Subscription } from '@/lib/types';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Toggle } from '@/components/ui/toggle';
import { ServiceLogo } from './service-logo';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';

const CATEGORIES = ['Streaming', 'Music', 'Software', 'Cloud', 'Productivity', 'Utilities', 'Design', 'Health & Fitness', 'Entertainment', 'News & Media'];

interface Props {
  open: boolean;
  onClose: () => void;
  existing?: Subscription | null;
}

export function SubscriptionFormModal({ open, onClose, existing }: Props) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [tab, setTab] = useState<'service' | 'manual'>('service');
  const [name, setName] = useState('');
  const [planName, setPlanName] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Streaming');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'quarterly' | 'yearly' | 'custom'>('monthly');
  const [nextBillingDate, setNextBillingDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [isTrial, setIsTrial] = useState(false);
  const [trialEndsAt, setTrialEndsAt] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: services } = useQuery({
    queryKey: queryKeys.services(),
    queryFn: () => api.get<{ services: ServiceCatalogItem[] }>('/api/services').then((d) => d.services),
    enabled: open,
  });

  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setPlanName(existing.planName ?? '');
      setAmount(String(Math.round(existing.amount / 100)));
      setCategory(existing.category ?? 'Streaming');
      setBillingCycle(existing.billingCycle);
      setNextBillingDate(existing.nextBillingDate.slice(0, 10));
      setPaymentMethod(existing.paymentMethod ?? '');
      setIsTrial(existing.isTrial);
      setTab('manual');
    }
  }, [existing]);

  const monthly = amount ? Math.round(Number(amount) * (billingCycle === 'yearly' ? 1 / 12 : billingCycle === 'quarterly' ? 1 / 3 : 1)) : 0;
  const yearly = monthly * 12;

  function pickService(s: ServiceCatalogItem) {
    setName(s.name);
    setAmount(String(Math.round(s.defaultPrice / 100)));
    setCategory(s.category);
  }

  async function save() {
    setError(null);
    if (!name || !amount || (!isTrial && !nextBillingDate)) {
      setError('Please fill in the name, amount, and next billing date.');
      return;
    }
    setSaving(true);
    const payload = {
      name, planName: planName || undefined, amount: Number(amount), category, billingCycle,
      nextBillingDate: new Date(nextBillingDate || Date.now()).toISOString(),
      paymentMethod: paymentMethod || undefined, isTrial,
      trialEndsAt: isTrial && trialEndsAt ? new Date(trialEndsAt).toISOString() : undefined,
    };
    try {
      if (existing) await api.patch(`/api/subscriptions/${existing.id}`, payload);
      else await api.post('/api/subscriptions', payload);
      await queryClient.invalidateQueries();
      toast(existing ? 'Subscription updated' : 'Subscription added', 'success');
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={existing ? 'Edit subscription' : 'Add subscription'} className="max-w-2xl">
      {!existing && (
        <div className="mb-4 flex border-b border-border">
          {(['service', 'manual'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={cn('px-4 py-2 text-sm font-medium', tab === t ? 'border-b-2 border-primary text-primary' : 'text-muted')}>
              {t === 'service' ? 'Choose a service' : 'Add manually'}
            </button>
          ))}
        </div>
      )}

      {tab === 'service' && !existing && (
        <div className="mb-4 grid grid-cols-4 gap-2">
          {(services ?? []).slice(0, 8).map((s) => (
            <button key={s.id} onClick={() => pickService(s)} className={cn('flex flex-col items-center gap-2 rounded-card border p-3 text-xs', name === s.name ? 'border-primary bg-primary/5' : 'border-border hover:bg-background')}>
              <ServiceLogo name={s.name} size={32} />
              <span className="truncate">{s.name}</span>
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Input label="Service name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input label="Plan name" value={planName} onChange={(e) => setPlanName(e.target.value)} placeholder="e.g. Premium" />
        <Input label="Amount" prefix="NPR" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
      </div>

      <div className="mt-3">
        <p className="mb-1.5 text-sm font-medium text-text">Billing cycle</p>
        <SegmentedControl
          options={[{ value: 'monthly', label: 'Monthly' }, { value: 'quarterly', label: 'Quarterly' }, { value: 'yearly', label: 'Yearly' }, { value: 'custom', label: 'Custom' }]}
          value={billingCycle}
          onChange={(v) => setBillingCycle(v)}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <Input label="Next billing date" type="date" value={nextBillingDate} onChange={(e) => setNextBillingDate(e.target.value)} />
        <Input label="Payment method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} placeholder="e.g. Visa •••• 4242" />
      </div>

      <div className="mt-3 flex items-center justify-between rounded-card border border-border p-3">
        <span className="text-sm text-text">This is a free trial</span>
        <Toggle checked={isTrial} onChange={setIsTrial} label="Trial" />
      </div>
      {isTrial && <div className="mt-3"><Input label="Trial ends on" type="date" value={trialEndsAt} onChange={(e) => setTrialEndsAt(e.target.value)} /></div>}

      {error && <p role="alert" className="mt-3 rounded-card bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
        <div className="text-sm">
          <span className="font-semibold text-text">{formatMoney(monthly * 100)}/month</span>
          <span className="text-muted"> · {formatMoney(yearly * 100)}/year</span>
        </div>
        <div className="flex gap-3">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={save} loading={saving}>{existing ? 'Save changes' : 'Add subscription'}</Button>
        </div>
      </div>
    </Modal>
  );
}
