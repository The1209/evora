'use client';

import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { useMemo, type ReactNode } from 'react';
import { useHealth } from '@/data/provider';
import type { PhotoId } from '@/config/photos';
import { buildNotifications } from '@/features/notifications';
import { PagePhoto } from './page-photo';

/** Accès aux notifications, en tête de chaque page. */
export function HeaderActions() {
  const { health, entries, settings } = useHealth();
  const unread = useMemo(
    () =>
      buildNotifications(health, settings).filter(
        (item) => !entries.readNotifications.includes(item.id),
      ).length,
    [health, settings, entries.readNotifications],
  );
  return (
    <Link
      href="/notifications"
      aria-label={unread ? `Notifications, ${unread} non lues` : undefined}
      className="flex min-h-9 shrink-0 items-center text-sm text-muted hover:text-ink"
    >
      Notifications{unread > 0 && ` (${unread})`}
    </Link>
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
        <h1 className="text-2xl font-semibold">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-muted">{description}</p>}
      </div>
      <HeaderActions />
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
      {heading}
      {photo && <PagePhoto photo={photo} />}
      {children && <div className="mt-5 flex flex-wrap items-end gap-3">{children}</div>}
    </header>
  );
}
