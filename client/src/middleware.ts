import { NextResponse, type NextRequest } from 'next/server';

const PROTECTED = [
  '/dashboard',
  '/subscriptions',
  '/calendar',
  '/analytics',
  '/budget',
  '/notifications',
  '/settings',
  '/onboarding',
  '/admin',
];

const PUBLIC = ['/admin/login'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.includes(pathname)) return NextResponse.next();

  const needsAuth = PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (!needsAuth) return NextResponse.next();

  const hasSession = req.cookies.has('accessToken') || req.cookies.has('refreshToken');
  if (hasSession) return NextResponse.next();

  const isAdmin = pathname.startsWith('/admin');
  const loginUrl = new URL(isAdmin ? '/admin/login' : '/login', req.url);
  loginUrl.searchParams.set('next', pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/subscriptions/:path*',
    '/calendar/:path*',
    '/analytics/:path*',
    '/budget/:path*',
    '/notifications/:path*',
    '/settings/:path*',
    '/onboarding/:path*',
    '/admin/:path*',
  ],
};
