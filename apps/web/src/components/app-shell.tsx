'use client';

import { Card, Notice, Skeleton, ToastProvider } from '@health/ui';
import type { ReactNode } from 'react';
import { AccountProvider, useAccount } from '@/data/account';
import { HealthProvider, useHealth, useUserState } from '@/data/provider';
import { BrandMark } from './brand-mark';
import { MobileNav } from './mobile-nav';
import { ProfileForm } from './profile-form';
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
  const { hasSaveFailed } = useHealth();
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
        <main id="contenu" className="mx-auto max-w-7xl space-y-6 px-4 pt-6 pb-28 sm:px-8 lg:pb-12">
          {hasSaveFailed && (
            <Notice tone="danger" title="Vos dernières saisies ne sont pas enregistrées">
              Le service ne répond pas. Gardez cette page ouverte : un nouvel essai a lieu toutes
              les cinq secondes.
            </Notice>
          )}
          {children}
        </main>
      </div>
      <MobileNav />
    </div>
  );
}

function Welcome({ firstName }: { firstName: string }) {
  return (
    <main className="mx-auto max-w-lg px-4 py-10 sm:py-16">
      <BrandMark className="mb-6 h-16 w-auto text-forest" />
      <h1 className="text-3xl font-semibold tracking-tight">Bienvenue {firstName}</h1>
      <p className="mt-2 mb-7 text-muted">
        Quelques informations pour vos calculs. Elles restent dans votre compte et se modifient dans
        les paramètres.
      </p>
      <Card>
        <ProfileForm initial={null} submitLabel="Continuer" />
      </Card>
    </main>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { firstName } = useAccount();
  const { profile } = useUserState().settings;
  if (!profile) return <Welcome firstName={firstName} />;
  return (
    <HealthProvider accountName={firstName} profile={profile}>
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
