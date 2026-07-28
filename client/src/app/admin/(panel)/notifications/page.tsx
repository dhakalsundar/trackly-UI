'use client';

import { useState } from 'react';
import { Send } from 'lucide-react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';

export default function AdminNotificationsPage() {
  const { toast } = useToast();
  const [audience, setAudience] = useState('all');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [reach, setReach] = useState<number | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);

  async function estimate() {
    const res = await api.post<{ reach: number }>('/api/admin/broadcast?dryRun=true', { audience, title: title || 'Preview', body: body || 'Preview' });
    setReach(res.reach);
  }
  async function send() {
    setSending(true);
    try {
      const res = await api.post<{ queued: number }>('/api/admin/broadcast', { audience, title, body });
      toast(`Broadcast sent to ${res.queued} users`, 'success');
      setConfirmOpen(false); setTitle(''); setBody(''); setReach(null);
    } catch { toast('Broadcast failed', 'error'); } finally { setSending(false); }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Notifications</h1>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-semibold text-white">New broadcast</h2>
          <div className="space-y-4">
            <Select label="Audience" value={audience} onChange={(e) => { setAudience(e.target.value); setReach(null); }}>
              <option value="all">All active users</option>
              <option value="overBudget">Over budget</option>
              <option value="inactive30d">Inactive 30+ days</option>
            </Select>
            <Input label="Message subject" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Update on your subscriptions" />
            <div>
              <label className="mb-1.5 block text-sm font-medium text-white">Message body</label>
              <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} className="w-full rounded-card border border-admin-border bg-admin-bg p-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-admin-accent" placeholder="Type your broadcast message..." />
            </div>
            <div className="flex items-center justify-between">
              <Button variant="outline" onClick={estimate}>Estimate reach</Button>
              <Button onClick={() => setConfirmOpen(true)} disabled={!title || !body}><Send className="h-4 w-4" /> Send</Button>
            </div>
            {reach !== null && <p className="text-sm text-slate-300">Estimated reach: <span className="font-semibold text-admin-accent">{reach} users</span></p>}
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 font-semibold text-white">Live preview</h2>
          <div className="rounded-card border border-admin-border bg-admin-bg p-5">
            <p className="font-semibold text-white">{title || 'Your subject appears here'}</p>
            <p className="mt-2 text-sm text-slate-300">{body || 'Your message body appears here.'}</p>
            <p className="mt-4 text-xs text-slate-500">Sent via Trackly notifications</p>
          </div>
        </Card>
      </div>

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Confirm broadcast" className="dark bg-admin-surface">
        <p className="text-sm text-slate-400">This sends the message to the <span className="font-semibold text-white">{audience}</span> audience{reach !== null ? ` (~${reach} users)` : ''}. This cannot be undone.</p>
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setConfirmOpen(false)}>Cancel</Button>
          <Button onClick={send} loading={sending}>Send broadcast</Button>
        </div>
      </Modal>
    </div>
  );
}
