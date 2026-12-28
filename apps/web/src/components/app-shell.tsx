'use client';

import { Card, Notice, Skeleton, ToastProvider } from '@health/ui';
import type { ReactNode } from 'react';
import { AccountProvider, useAccount } from '@/data/account';
import { HealthProvider, useHealth, useUserState } from '@/data/provider';
import { MobileNav } from './mobile-nav';
import { ProfileForm } from './profile-form';
import { Sidebar } from './sidebar';

function LoadingScreen() {
  return (
    <div className="flex min-h-dvh">
      <div className="hidden w-52 shrink-0 border-r border-line md:block lg:w-56" />
      <div className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-8" role="status">
        <span className="sr-only">Chargement de vos données</span>
        <Skeleton className="h-44" />
        <div className="grid grid-cols-2 gap-x-10 gap-y-8 lg:grid-cols-3">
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
    <div className="flex min-h-dvh pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <a
        href="#contenu"
        className="sr-only z-50 rounded-control bg-forest px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Aller au contenu
      </a>
      <Sidebar />
      <div className="min-w-0 flex-1">
        <main
          id="contenu"
          className="mx-auto max-w-5xl px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 md:pt-7 md:pb-16 lg:px-8"
        >
          {/* Les colonnes des pages dépendent de cette largeur (`@2xl`, `@4xl`), pas de celle de l'écran. */}
          <div className="@container space-y-7 md:space-y-9">
            {hasSaveFailed && (
              <Notice tone="danger" title="Vos dernières saisies ne sont pas enregistrées">
                Le service ne répond pas. Gardez cette page ouverte : un nouvel essai a lieu toutes
                les cinq secondes.
              </Notice>
            )}
            {children}
          </div>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}

function Welcome({ firstName }: { firstName: string }) {
  return (
    <main className="mx-auto max-w-lg px-4 py-10 sm:py-16">
      <h1 className="text-2xl font-semibold">Bienvenue {firstName}</h1>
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
