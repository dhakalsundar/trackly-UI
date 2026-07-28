'use client';

import { Check, Lock, X } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Table, Td, Th } from '@/components/ui/table';

const MODULES = [
  { name: 'Users & Access', perms: [true, false, false, false] },
  { name: 'Service Catalog', perms: [true, false, false, true] },
  { name: 'Analytics & Reports', perms: [true, true, true, true] },
  { name: 'Broadcasts', perms: [true, false, false, false] },
  { name: 'Audit Logs', perms: [true, true, false, true] },
];
const ROLES = ['Superadmin', 'Admin', 'Finance', 'Read-only'];

export default function AdminSettingsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Roles &amp; Permissions</h1>

      <Card>
        <h2 className="mb-4 font-semibold text-white">Permission matrix</h2>
        <Table className="border-0">
          <thead>
            <tr>
              <Th>Module</Th>
              {ROLES.map((r) => (
                <Th key={r} className="text-center">
                  <span className="inline-flex items-center gap-1">{r}{r === 'Superadmin' && <Lock className="h-3 w-3" />}</span>
                </Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MODULES.map((m) => (
              <tr key={m.name}>
                <Td className="font-medium">{m.name}</Td>
                {m.perms.map((allowed, i) => (
                  <Td key={i} className="text-center">
                    {allowed ? <Check className="mx-auto h-4 w-4 text-success" /> : <X className="mx-auto h-4 w-4 text-danger" />}
                  </Td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
        <p className="mt-3 text-xs text-slate-500">The Superadmin column is locked and cannot be edited.</p>
      </Card>

      <Card className="border-danger/40 bg-danger/5">
        <p className="text-sm font-semibold text-danger">Danger zone</p>
        <p className="mt-1 text-xs text-slate-400">System-wide actions. Handle with care.</p>
      </Card>
    </div>
  );
}
