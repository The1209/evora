import { NextResponse, type NextRequest } from 'next/server';
import { DEMO_COOKIE, SESSION_COOKIE } from '@/config/cookies';

const PUBLIC_PAGES = ['/connexion', '/inscription'];

/**
 * Relaie les comptes vers l'API, pour que le navigateur ne parle qu'à une seule origine, et mène les
 * visiteurs à la connexion. La validité de la session est toujours vérifiée par l'API.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);
  if (pathname.startsWith('/api/auth/')) {
    // La démonstration reste utilisable sans API.
    if (pathname === '/api/auth/me' && !hasSession) return NextResponse.json({ user: null });
    const api = process.env.API_URL ?? 'http://127.0.0.1:4000';
    return NextResponse.rewrite(new URL(pathname.slice('/api'.length), api));
  }
  if (PUBLIC_PAGES.includes(pathname) || hasSession || request.cookies.has(DEMO_COOKIE)) {
    return NextResponse.next();
  }
  const url = request.nextUrl.clone();
  url.pathname = '/connexion';
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/((?!_next/|icon.svg).*)'] };
