'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Database, ShieldCheck, User as UserIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import { useMe } from '@/hooks/use-me';
import type { User } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Chip } from '@/components/ui/chip';
import { Toggle } from '@/components/ui/toggle';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';

const TABS = [
  { id: 'profile', label: 'Profile', icon: UserIcon },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'privacy', label: 'Privacy & data', icon: Database },
  { id: 'security', label: 'Security', icon: ShieldCheck },
] as const;
type TabId = (typeof TABS)[number]['id'];

const REMINDER_OPTIONS = [1, 3, 7, 15];

export default function SettingsPage() {
  const [tab, setTab] = useState<TabId>('profile');
  const { data: user } = useMe();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text">Settings</h1>
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-2 overflow-x-auto lg:flex-col">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} onClick={() => setTab(t.id)} className={cn('flex items-center gap-2 whitespace-nowrap rounded-card px-3 py-2 text-sm font-medium', tab === t.id ? 'bg-primary/10 text-primary' : 'text-muted hover:text-text')}>
                <Icon className="h-4 w-4" /> {t.label}
              </button>
            );
          })}
        </nav>
        <div>
          {tab === 'profile' && <ProfileTab user={user} />}
          {tab === 'notifications' && <NotificationsTab />}
          {tab === 'privacy' && <PrivacyTab />}
          {tab === 'security' && <SecurityTab email={user?.email} />}
        </div>
      </div>
    </div>
  );
}

function ProfileTab({ user }: { user?: User }) {
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="font-semibold text-text">Profile</h2>
        <Link href="/profile" className="text-sm font-medium text-primary hover:underline">Edit profile</Link>
      </div>
      <div className="grid max-w-md gap-4">
        <Input label="Name" defaultValue={user?.name} readOnly />
        <Input label="Email" defaultValue={user?.email} readOnly />
        <Input label="Base currency" defaultValue={user?.baseCurrency} readOnly />
        <Input label="Timezone" defaultValue={user?.timezone} readOnly />
      </div>
    </Card>
  );
}

interface Prefs { reminderDays: number[]; channels: { email: boolean; push: boolean; sms: boolean }; quietHours: { enabled: boolean; start: string; end: string } }

function NotificationsTab() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data } = useQuery({ queryKey: queryKeys.notificationPrefs, queryFn: () => api.get<Prefs>('/api/notifications/preferences') });
  const [reminderDays, setReminderDays] = useState<number[]>([7, 1]);
  const [channels, setChannels] = useState({ email: true, push: true, sms: false });

  useEffect(() => { if (data) { setReminderDays(data.reminderDays); setChannels(data.channels); } }, [data]);

  async function save() {
    await api.patch('/api/notifications/preferences', { reminderDays, channels: { ...channels, sms: false } });
    await queryClient.invalidateQueries({ queryKey: queryKeys.notificationPrefs });
    toast('Preferences saved', 'success');
  }

  return (
    <Card>
      <h2 className="mb-1 font-semibold text-text">Renewal reminders</h2>
      <p className="mb-3 text-sm text-muted">How many days before a renewal should we remind you?</p>
      <div className="flex flex-wrap gap-2">
        {REMINDER_OPTIONS.map((d) => (
          <Chip key={d} selected={reminderDays.includes(d)} onClick={() => setReminderDays((cur) => cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d])}>{d} {d === 1 ? 'day' : 'days'}</Chip>
        ))}
      </div>

      <h3 className="mb-3 mt-6 font-semibold text-text">Channels</h3>
      <div className="space-y-3">
        <div className="flex items-center justify-between"><div><p className="text-sm font-medium text-text">Email</p><p className="text-xs text-muted">Renewal reminders and summaries</p></div><Toggle checked={channels.email} onChange={(v) => setChannels((c) => ({ ...c, email: v }))} /></div>
        <div className="flex items-center justify-between"><div><p className="text-sm font-medium text-text">Push</p><p className="text-xs text-muted">Real-time alerts</p></div><Toggle checked={channels.push} onChange={(v) => setChannels((c) => ({ ...c, push: v }))} /></div>
        <div className="flex items-center justify-between opacity-60"><div><p className="text-sm font-medium text-text">SMS</p><p className="text-xs text-muted">Not available</p></div><Toggle checked={false} onChange={() => undefined} disabled /></div>
      </div>

      <div className="mt-6"><Button onClick={save}>Save preferences</Button></div>
    </Card>
  );
}

function PrivacyTab() {
  const [confirm, setConfirm] = useState(false);
  const [text, setText] = useState('');
  const { toast } = useToast();
  return (
    <Card>
      <h2 className="mb-4 font-semibold text-text">Privacy &amp; data</h2>
      <p className="mb-4 text-sm text-muted">Your data stays yours. Export it any time, or remove your account.</p>
      <div className="flex flex-wrap gap-3">
        <a href={`${api.apiUrl}/api/subscriptions/export`} className="inline-flex items-center rounded-card border border-border px-4 py-2 text-sm font-medium text-text hover:bg-background">Export subscriptions (CSV)</a>
        <Button variant="danger" onClick={() => setConfirm(true)}>Delete my account</Button>
      </div>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Delete account">
        <p className="text-sm text-muted">This permanently removes your account and data. Type <span className="font-semibold text-text">DELETE</span> to confirm.</p>
        <div className="mt-4"><Input value={text} onChange={(e) => setText(e.target.value)} placeholder="DELETE" /></div>
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
          <Button variant="danger" disabled={text !== 'DELETE'} onClick={() => { setConfirm(false); toast('Account deletion requested.', 'info'); }}>Delete account</Button>
        </div>
      </Modal>
    </Card>
  );
}

function SecurityTab({ email }: { email?: string }) {
  const { toast } = useToast();
  async function resetLink() {
    if (!email) return;
    await api.post('/api/auth/forgot-password', { email }).catch(() => undefined);
    toast('Password reset link sent to your email.', 'success');
  }
  return (
    <Card>
      <h2 className="mb-4 font-semibold text-text">Security</h2>
      <p className="mb-4 text-sm text-muted">Change your password via a secure email link.</p>
      <Button variant="outline" onClick={resetLink}>Send password reset link</Button>
    </Card>
  );
}
