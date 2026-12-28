'use client';

import { Button, Card, cn, EmptyState } from '@health/ui';
import { CheckCheck } from 'lucide-react';
import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { updateEntries, useHealth } from '@/data/provider';
import { buildNotifications } from '@/features/notifications';
import { formatDay } from '@/lib/format';

export function NotificationsView() {
  const { health, entries, settings, format } = useHealth();
  const items = buildNotifications(health, settings, format);
  const read = new Set(entries.readNotifications);
  const unread = items.filter((item) => !read.has(item.id));
  // Seules les notifications encore affichées sont mémorisées : la liste ne grossit pas sans fin.
  const markRead = (ids: string[]) =>
    updateEntries((current) => ({
      readNotifications: items
        .map((item) => item.id)
        .filter((id) => ids.includes(id) || current.readNotifications.includes(id)),
    }));
  return (
    <>
      <PageHeader title="Notifications">
        <Button
          variant="secondary"
          disabled={unread.length === 0}
          onClick={() => markRead(items.map((item) => item.id))}
        >
          <CheckCheck className="size-4" aria-hidden />
          Tout marquer comme lu
        </Button>
        <Link
          href="/parametres#notifications"
          className="flex h-10 items-center text-sm font-semibold text-forest hover:underline"
        >
          Choisir les catégories
        </Link>
      </PageHeader>
      <Card>
        {items.length ? (
          <ul className="divide-y divide-line">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  onClick={() => markRead([item.id])}
                  className="-mx-2 flex items-center gap-3 rounded-control px-2 py-3 text-sm hover:bg-canvas"
                >
                  <span
                    aria-hidden
                    className={cn(
                      'size-2 shrink-0 rounded-full',
                      !read.has(item.id) && 'bg-forest',
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className={cn('block', !read.has(item.id) && 'font-semibold')}>
                      {item.title}
                      {!read.has(item.id) && <span className="sr-only">, non lue</span>}
                    </span>
                    <span className="block text-muted">{item.detail}</span>
                  </span>
                  <span className="whitespace-nowrap text-muted">{formatDay.short(item.date)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Aucune notification">
            Les catégories actives se règlent dans les paramètres.
          </EmptyState>
        )}
      </Card>
    </>
  );
}
