'use client';

import { useState } from 'react';
import { Inbox } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Drawer } from '@/components/ui/drawer';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, Td, Th } from '@/components/ui/table';
import { Toggle } from '@/components/ui/toggle';
import { useToast } from '@/components/ui/toast';
import { useTheme } from '@/components/theme-provider';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{title}</h2>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </section>
  );
}

export default function StyleguidePage() {
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [toggle, setToggle] = useState(true);
  const [seg, setSeg] = useState<'a' | 'b' | 'c'>('a');
  const [chip, setChip] = useState(true);
  const { toast } = useToast();
  const { toggle: toggleTheme, theme } = useTheme();

  return (
    <div className="mx-auto max-w-4xl space-y-10 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text dark:text-white">Trackly Styleguide</h1>
        <Button variant="outline" size="sm" onClick={toggleTheme}>
          Theme: {theme}
        </Button>
      </div>

      <Section title="Buttons">
        <Button>Solid</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Button loading>Loading</Button>
        <Button disabled>Disabled</Button>
      </Section>

      <Section title="Badges">
        <Badge tone="success">Active</Badge>
        <Badge tone="warning">Trial ends soon</Badge>
        <Badge tone="danger">Over</Badge>
        <Badge tone="primary">New</Badge>
        <Badge tone="neutral">Paused</Badge>
      </Section>

      <Section title="Chips">
        <Chip selected={chip} onClick={() => setChip((c) => !c)}>Toggleable</Chip>
        <Chip>Static</Chip>
        <Chip onRemove={() => undefined}>Removable</Chip>
      </Section>

      <Section title="Inputs">
        <div className="w-64"><Input label="Email" placeholder="you@example.com" /></div>
        <div className="w-64"><Input label="Amount" prefix="NPR" placeholder="699" /></div>
        <div className="w-64"><Input label="With error" error="This field is required." /></div>
        <div className="w-64"><Select label="Category"><option>Streaming</option><option>Music</option></Select></div>
      </Section>

      <Section title="Toggle & Segmented">
        <Toggle checked={toggle} onChange={setToggle} label="Example" />
        <SegmentedControl
          options={[{ value: 'a', label: 'Month' }, { value: 'b', label: 'Week' }, { value: 'c', label: 'List' }]}
          value={seg}
          onChange={setSeg}
        />
      </Section>

      <Section title="Overlays & Feedback">
        <Button onClick={() => setModal(true)}>Open modal</Button>
        <Button variant="outline" onClick={() => setDrawer(true)}>Open drawer</Button>
        <Button variant="ghost" onClick={() => toast('Saved successfully', 'success')}>Toast success</Button>
        <Button variant="ghost" onClick={() => toast('Something went wrong', 'error')}>Toast error</Button>
      </Section>

      <Section title="Card & Skeleton">
        <Card className="w-64"><p className="text-sm text-muted">A basic card.</p></Card>
        <div className="w-64 space-y-2"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/2" /></div>
      </Section>

      <div className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Table</h2>
        <Table>
          <thead>
            <tr><Th>Service</Th><Th>Amount</Th><Th>Status</Th></tr>
          </thead>
          <tbody>
            <tr><Td>Netflix</Td><Td>Rs 699</Td><Td><Badge tone="success">Active</Badge></Td></tr>
            <tr><Td>Spotify</Td><Td>Rs 450</Td><Td><Badge tone="neutral">Paused</Badge></Td></tr>
          </tbody>
        </Table>
      </div>

      <div className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Empty state</h2>
        <EmptyState
          icon={<Inbox className="h-10 w-10" />}
          title="No subscriptions yet"
          description="Add your first recurring expense to get started."
          action={<Button>Add subscription</Button>}
        />
      </div>

      <Modal open={modal} onClose={() => setModal(false)} title="Example modal">
        <p className="text-sm text-muted">Modal body content goes here.</p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setModal(false)}>Cancel</Button>
          <Button onClick={() => setModal(false)}>Confirm</Button>
        </div>
      </Modal>

      <Drawer open={drawer} onClose={() => setDrawer(false)} title="Example drawer">
        <p className="text-sm text-muted">Drawer content goes here.</p>
      </Drawer>
    </div>
  );
}
