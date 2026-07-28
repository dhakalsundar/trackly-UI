'use client';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <EmptyState
      title="Something went wrong"
      description="We couldn't load this section. Your data is safe — please try again."
      action={<Button onClick={reset}>Try again</Button>}
    />
  );
}
