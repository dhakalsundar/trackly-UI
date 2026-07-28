'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import type { Paged } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, Td, Th } from '@/components/ui/table';

interface AuditLog {
  id: string;
  createdAt: string;
  adminId: string;
  action: string;
  targetType?: string;
  targetId?: string;
  ip?: string;
}

export default function AdminAuditLogsPage() {
  const [action, setAction] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.adminAuditLogs({ action }),
    queryFn: () => api.get<Paged<AuditLog>>(`/api/admin/audit-logs${action ? `?action=${encodeURIComponent(action)}` : ''}`),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Audit Logs</h1>
        <a href={`${api.apiUrl}/api/admin/audit-logs/export`} className="rounded-card border border-admin-border px-4 py-2 text-sm font-medium text-white hover:bg-admin-surface">Export CSV</a>
      </div>

      <input value={action} onChange={(e) => setAction(e.target.value)} placeholder="Filter by action..." className="h-10 max-w-sm rounded-card border border-admin-border bg-admin-surface px-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-admin-accent" />

      <p className="text-xs text-slate-500">Immutable record of administrative actions. Retained for 90 days.</p>

      {isLoading ? <Skeleton className="h-96" /> : (
        <Card className="p-0">
          <Table className="border-0">
            <thead><tr><Th>Timestamp</Th><Th>Action</Th><Th>Target</Th><Th>IP</Th></tr></thead>
            <tbody>
              {(data?.items ?? []).map((l) => (
                <tr key={l.id}>
                  <Td><span className="font-mono text-xs text-slate-400">{new Date(l.createdAt).toISOString().slice(0, 19).replace('T', ' ')}</span></Td>
                  <Td><span className="font-mono text-xs text-admin-accent">{l.action}</span></Td>
                  <Td><span className="text-slate-300">{l.targetType ? `${l.targetType}:${l.targetId ?? ''}` : '—'}</span></Td>
                  <Td><span className="font-mono text-xs text-slate-400">{l.ip ?? '—'}</span></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}
