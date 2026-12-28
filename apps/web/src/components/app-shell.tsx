'use client';

import { Notice, Skeleton, ToastProvider } from '@health/ui';
import type { ReactNode } from 'react';
import { AccountProvider, useAccount } from '@/data/account';
import { HealthProvider, useHealth } from '@/data/provider';
import { MobileNav } from './mobile-nav';
import { Sidebar } from './sidebar';

function LoadingScreen() {
  return (
    <div className="flex min-h-dvh">
      <div className="hidden w-64 shrink-0 border-r border-line bg-surface lg:block" />
      <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-8" role="status">
        <span className="sr-only">Chargement de vos données</span>
        <Skeleton className="h-44" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-32" />
          ))}
        </div>
      </div>
    </div>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { health, hasStorageFailed } = useHealth();
  return (
    <div className="flex min-h-dvh">
      <a
        href="#contenu"
        className="sr-only z-50 rounded-control bg-forest px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Aller au contenu
      </a>
      <Sidebar />
      <div className="min-w-0 flex-1">
        {health.isDemo && (
          <p className="bg-caution-soft px-4 py-2 text-center text-sm text-caution-ink">
            <strong className="font-semibold">Démonstration.</strong> Toutes les mesures sont
            fictives. Vos saisies restent dans ce navigateur.
          </p>
        )}
        <main id="contenu" className="mx-auto max-w-7xl space-y-6 px-4 pt-6 pb-28 sm:px-8 lg:pb-12">
          {hasStorageFailed && (
            <Notice tone="danger" title="Vos dernières saisies ne sont pas enregistrées">
              Le navigateur refuse le stockage local. Elles seront perdues à la fermeture de cette
              page.
            </Notice>
          )}
          {children}
        </main>
      </div>
      <MobileNav />
    </div>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const account = useAccount();
  return (
    <HealthProvider fallback={<LoadingScreen />} accountName={account?.firstName ?? null}>
      <Frame>{children}</Frame>
    </HealthProvider>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <AccountProvider fallback={<LoadingScreen />}>
        <Shell>{children}</Shell>
      </AccountProvider>
    </ToastProvider>
  );
}
