'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import { formatDate } from '@/lib/format';
import type { Paged, User } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, Td, Th } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<User | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [suspendOpen, setSuspendOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.adminUsers({ search }),
    queryFn: () => api.get<Paged<User>>(`/api/admin/users${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  });

  async function suspend() {
    if (!selected) return;
    try {
      await api.patch(`/api/admin/users/${selected.id}/suspend`, { reason: suspendReason });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      toast('User suspended', 'success');
      setSuspendOpen(false); setSelected(null); setSuspendReason('');
    } catch { toast('Could not suspend', 'error'); }
  }
  async function reactivate(u: User) {
    await api.patch(`/api/admin/users/${u.id}/reactivate`, { reason: 'Reactivated by admin' }).catch(() => undefined);
    await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    toast('User reactivated', 'success');
    setSelected(null);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">User Management</h1>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search users..." className="h-10 w-full rounded-card border border-admin-border bg-admin-surface pl-9 pr-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-admin-accent" />
      </div>

      {isLoading ? <Skeleton className="h-96" /> : (
        <Card className="p-0">
          <Table className="border-0">
            <thead><tr><Th>Name / Email</Th><Th>Role</Th><Th>Status</Th><Th>Joined</Th><Th /></tr></thead>
            <tbody>
              {(data?.items ?? []).map((u) => (
                <tr key={u.id} className="hover:bg-admin-bg/40">
                  <Td><div><p className="font-medium text-white">{u.name}</p><p className="text-xs text-slate-400">{u.email}</p></div></Td>
                  <Td><span className="capitalize text-slate-300">{u.role}</span></Td>
                  <Td><Badge tone={u.status === 'active' ? 'success' : u.status === 'suspended' ? 'danger' : 'neutral'}>{u.status}</Badge></Td>
                  <Td><span className="text-slate-400">{formatDate(u.createdAt)}</span></Td>
                  <Td><Button variant="ghost" size="sm" onClick={() => setSelected(u)}>View</Button></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <Drawer open={selected !== null} onClose={() => setSelected(null)} title={selected?.name} dark width="max-w-xl">
        {selected && (
          <div className="space-y-6">
            <div className="rounded-card border border-admin-border p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400">Contact</p>
              <p className="mt-2 text-sm text-white">{selected.email}</p>
              <p className="text-xs text-slate-400">Joined {formatDate(selected.createdAt)} · {selected.role}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-400">Security</p>
              <p className={selected.status === 'active' ? 'mt-2 text-sm text-success' : 'mt-2 text-sm text-danger'}>{selected.status === 'active' ? 'Account is active.' : `Account is ${selected.status}.`}</p>
            </div>
            <div className="rounded-card border border-danger/40 bg-danger/5 p-4">
              <p className="text-sm font-semibold text-danger">Danger zone</p>
              <p className="mt-1 text-xs text-slate-400">These actions are logged for audit purposes.</p>
              <div className="mt-3 flex gap-3">
                {selected.status === 'active' ? (
                  <Button variant="danger" size="sm" onClick={() => setSuspendOpen(true)}>Suspend user</Button>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => reactivate(selected)}>Reactivate</Button>
                )}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <Modal open={suspendOpen} onClose={() => setSuspendOpen(false)} title={`Suspend ${selected?.name ?? 'user'}`} className="dark bg-admin-surface">
        <p className="text-sm text-slate-400">A reason is required and will be recorded in the audit log.</p>
        <div className="mt-4"><Input value={suspendReason} onChange={(e) => setSuspendReason(e.target.value)} placeholder="Reason for suspension" /></div>
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setSuspendOpen(false)}>Cancel</Button>
          <Button variant="danger" disabled={!suspendReason} onClick={suspend}>Suspend</Button>
        </div>
      </Modal>
    </div>
  );
}
