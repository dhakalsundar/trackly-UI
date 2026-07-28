import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

const POINTS = [
  'Every subscription in one place.',
  'Calm reminders before you get charged.',
  'Clear monthly and yearly spend — your data stays yours.',
];

export function AuthSplitLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <div className="hidden w-1/2 flex-col justify-between bg-primary p-12 text-white lg:flex">
        <span className="text-2xl font-bold">Trackly</span>
        <div>
          <h1 className="max-w-md text-4xl font-bold leading-tight">Every subscription in one place</h1>
          <ul className="mt-8 space-y-4">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-white/90">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20">
                  <Check className="h-4 w-4" />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-white/60">© 2026 Trackly. Made for people who value clarity.</p>
      </div>
      <div className="flex w-full items-center justify-center p-6 lg:w-1/2">
        <div className="w-full max-w-[400px]">{children}</div>
      </div>
    </div>
  );
}
