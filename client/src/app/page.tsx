import Link from 'next/link';
import { Bell, PieChart, ShieldCheck, Wallet } from 'lucide-react';

const FEATURES = [
  { icon: Bell, title: 'Renewal reminders', body: 'Calm, timely notice before a free trial ends or a yearly renewal hits your card.' },
  { icon: PieChart, title: 'Spending clarity', body: 'See exactly what your subscriptions cost per month and per year, by category.' },
  { icon: Wallet, title: 'Budget alerts', body: 'Set a monthly limit and get a gentle heads-up as you approach it.' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="text-xl font-bold text-primary">Trackly</span>
        <nav className="flex items-center gap-4">
          <Link href="/login" className="text-sm font-medium text-muted hover:text-text">Log in</Link>
          <Link href="/register" className="rounded-card bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90">Sign up</Link>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-20">
        <h1 className="max-w-2xl text-5xl font-bold leading-tight text-text">Know exactly what you&apos;re paying for</h1>
        <p className="mt-5 max-w-xl text-lg text-muted">
          Track every subscription, renewal date, and monthly spend in one calm dashboard. Manual tracking, no bank login required — your data stays yours.
        </p>
        <div className="mt-8 flex gap-3">
          <Link href="/register" className="rounded-card bg-primary px-6 py-3 text-sm font-medium text-white hover:bg-primary/90">Get started free</Link>
          <Link href="/login" className="rounded-card border border-border bg-surface px-6 py-3 text-sm font-medium text-text hover:bg-background">See how it works</Link>
        </div>
        <p className="mt-4 flex items-center gap-2 text-sm text-muted"><ShieldCheck className="h-4 w-4" /> No bank login required. You stay in control of your data.</p>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-6 pb-24 md:grid-cols-3">
        {FEATURES.map((f) => {
          const Icon = f.icon;
          return (
            <div key={f.title} className="rounded-card border border-border bg-surface p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-card bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>
              <h3 className="mt-4 font-semibold text-text">{f.title}</h3>
              <p className="mt-2 text-sm text-muted">{f.body}</p>
            </div>
          );
        })}
      </section>

      <footer className="border-t border-border py-8 text-center text-sm text-muted">
        © 2026 Trackly. Quiet reliability for your monthly commitments.
      </footer>
    </div>
  );
}
