'use client';

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-admin-border bg-admin-surface p-12 text-center">
      <h1 className="text-lg font-semibold text-white">Something went wrong</h1>
      <p className="mt-1 text-sm text-slate-400">This admin view failed to load. Please try again.</p>
      <button onClick={reset} className="mt-5 rounded-card bg-admin-accent px-4 py-2 text-sm font-medium text-white">Try again</button>
    </div>
  );
}
