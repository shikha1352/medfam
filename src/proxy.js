// Runs before every page (Next.js 16 "proxy", called "middleware" in older versions).
// No session cookie -> go to /login. This is only a quick first gate:
// the REAL check (is the session valid? which family? which role?) happens on the server
// in getContext() for every page and every action.
import { NextResponse } from 'next/server';

export function proxy(request) {
  if (request.cookies.get('medfam_session')) return NextResponse.next();
  const url = new URL('/login', request.url);
  if (request.nextUrl.pathname !== '/') url.searchParams.set('next', request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

// Pages that do NOT need login: login, signup, the cron URL (has its own secret),
// the service worker, app manifest, icons and Next.js's own files.
export const config = {
  matcher: ['/((?!login|signup|api/cron|sw\\.js|manifest\\.webmanifest|icon-|badge-|apple-touch-icon|favicon|_next/).*)'],
};
