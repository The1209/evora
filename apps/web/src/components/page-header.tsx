'use client';

import { cn } from '@health/ui';
import { Bell, ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { useMemo, type ReactNode } from 'react';
import { useHealth } from '@/data/provider';
import type { PhotoId } from '@/config/photos';
import { buildNotifications } from '@/features/notifications';
import { PhotoBanner } from './photo-banner';

/** Notifications et profil, présents en tête de chaque page. */
export function HeaderActions({ isOnDark = false }: { isOnDark?: boolean }) {
  const { health, entries, settings, format } = useHealth();
  const unread = useMemo(
    () =>
      buildNotifications(health, settings, format).filter(
        (item) => !entries.readNotifications.includes(item.id),
      ).length,
    [health, settings, format, entries.readNotifications],
  );
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Link
        href="/notifications"
        aria-label={unread ? `Notifications, ${unread} non lues` : 'Notifications'}
        className={cn(
          'relative flex size-10 items-center justify-center rounded-control',
          isOnDark ? 'hover:bg-forest' : 'hover:bg-sage-soft',
        )}
      >
        <Bell className="size-5" strokeWidth={1.75} aria-hidden />
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-caution px-1 text-[10px] font-semibold text-ink"
          >
            {unread}
          </span>
        )}
      </Link>
      <Link
        href="/parametres"
        aria-label="Profil et paramètres"
        className="flex size-9 items-center justify-center rounded-full bg-sage text-sm font-semibold text-forest-deep"
      >
        {health.profile.firstName.charAt(0).toUpperCase()}
      </Link>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  back,
  photo,
  children,
}: {
  title: string;
  description?: ReactNode;
  back?: { href: string; label: string };
  photo?: PhotoId;
  children?: ReactNode;
}) {
  const heading = (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-muted">{description}</p>}
      </div>
      <HeaderActions isOnDark={photo !== undefined} />
    </div>
  );
  return (
    <header>
      {back && (
        <Link
          href={back.href}
          className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {back.label}
        </Link>
      )}
      {photo ? (
        <PhotoBanner photo={photo} className="min-h-32 sm:min-h-40">
          {heading}
        </PhotoBanner>
      ) : (
        heading
      )}
      {children && <div className="mt-5 flex flex-wrap items-end gap-3">{children}</div>}
    </header>
  );
}
