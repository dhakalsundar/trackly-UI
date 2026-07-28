import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center">
      <p className="text-7xl font-bold text-primary/20">404</p>
      <h1 className="mt-4 text-2xl font-bold text-text">Lost in the numbers?</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
      <Link href="/dashboard" className="mt-6 rounded-card bg-primary px-5 py-2.5 text-sm font-medium text-white hover:bg-primary/90">
        Back to dashboard
      </Link>
    </div>
  );
}
