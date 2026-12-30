'use client';

import { Bell, ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { useMemo, type ReactNode } from 'react';
import { budgetOf } from '@/data/health';
import { useHealth } from '@/data/provider';
import type { PhotoId } from '@/config/photos';
import { buildNotifications } from '@/features/notifications';
import { PagePhoto } from './page-photo';

/** Accès aux notifications, en tête de chaque page. */
function HeaderActions() {
  const { health, entries, settings } = useHealth();
  const unread = useMemo(
    () =>
      buildNotifications(health, settings, budgetOf(entries)).filter(
        (item) => !entries.readNotifications.includes(item.id),
      ).length,
    [health, settings, entries],
  );
  return (
    <Link
      href="/notifications"
      aria-label={unread ? `Notifications, ${unread} non lues` : 'Notifications'}
      className="flex min-h-9 shrink-0 items-center gap-1.5 text-sm text-muted hover:text-ink max-md:-my-1.5 max-md:-mr-2 max-md:h-11 max-md:min-w-11 max-md:justify-center max-md:px-2"
    >
      <Bell className="size-5 md:hidden" strokeWidth={1.75} aria-hidden />
      <span className="max-md:hidden">Notifications</span>
      {unread > 0 && (
        <span>
          <span className="max-md:hidden">(</span>
          {unread}
          <span className="max-md:hidden">)</span>
        </span>
      )}
    </Link>
  );
}

/** Titre et accès aux notifications ; la description passe dessous, sur toute la largeur. */
export function PageTitle({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <h1 className="min-w-0 text-2xl font-semibold break-words">{title}</h1>
        <HeaderActions />
      </div>
      {description && <p className="mt-1 max-w-2xl text-muted">{description}</p>}
    </>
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
  return (
    <header>
      {back && (
        <Link
          href={back.href}
          className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-ink pointer-coarse:-mt-3 pointer-coarse:mb-0 pointer-coarse:min-h-11"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {back.label}
        </Link>
      )}
      <PageTitle title={title} description={description} />
      {photo && <PagePhoto photo={photo} />}
      {children && (
        <div className="mt-4 flex flex-wrap items-end gap-3 max-sm:*:w-full sm:mt-5">
          {children}
        </div>
      )}
    </header>
  );
}
