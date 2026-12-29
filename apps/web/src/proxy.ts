import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE } from '@/config/cookies';

const PUBLIC_PAGES = ['/connexion', '/inscription'];

/**
 * Relaie les comptes et leurs données vers l'API, pour que le navigateur ne parle qu'à une seule
 * origine, et mène les visiteurs à la connexion. La validité de la session est toujours vérifiée par l'API.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);
  if (
    pathname.startsWith('/api/auth/') ||
    /^\/api\/(data|connections|entries|assistant|foods)(\/|$)/.test(pathname)
  ) {
    const api = process.env.API_URL ?? 'http://127.0.0.1:4000';
    return NextResponse.rewrite(
      new URL(pathname.slice('/api'.length) + request.nextUrl.search, api),
    );
  }
  if (PUBLIC_PAGES.includes(pathname) || hasSession) {
    return NextResponse.next();
  }
  const url = request.nextUrl.clone();
  url.pathname = '/connexion';
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    {
      source: '/((?!_next/|icon.svg).*)',
      // Rediriger un préchargement donnerait un 404. Les pages préchargées ne contiennent aucune donnée.
      missing: [{ type: 'header', key: 'next-router-prefetch' }],
    },
  ],
};
