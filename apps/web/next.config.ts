import path from 'node:path';
import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV === 'development';

/** Aucune origine tierce : une donnée de santé ne peut pas partir vers un autre serveur. */
const contentSecurityPolicy = [
  "default-src 'self'",
  // Les pages statiques de Next.js embarquent des scripts en ligne (voir docs/technical-debt.md).
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.join(import.meta.dirname, '../..'),
  poweredByHeader: false,
  devIndicators: false,
  // Un modèle hébergé sur une petite machine met plus que les 30 s par défaut à répondre.
  experimental: { proxyTimeout: 180_000 },
  transpilePackages: [
    '@health/ui',
    '@health/analytics',
    '@health/connectors',
    '@health/evolution',
    '@health/imports',
    '@health/types',
  ],
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: contentSecurityPolicy },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    },
  ],
};

export default nextConfig;
