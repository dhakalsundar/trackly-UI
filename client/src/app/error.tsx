'use client';

import { useEffect } from 'react';

export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-danger/10 text-2xl">⟳</div>
      <h1 className="mt-4 text-2xl font-bold text-text">Something went wrong</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">We couldn&apos;t load this page. Your data is safe — this may be a temporary connection issue.</p>
      <button onClick={reset} className="mt-6 rounded-card bg-primary px-5 py-2.5 text-sm font-medium text-white hover:bg-primary/90">
        Try again
      </button>
    </div>
  );
}
