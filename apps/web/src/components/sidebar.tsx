'use client';

import { cn, IconButton, useToast } from '@health/ui';
import { LogIn, LogOut, PanelLeftClose, PanelLeftOpen, Plus, Settings } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BRAND } from '@/config/brand';
import { logout, useAccount } from '@/data/account';
import { updateSettings, useHealth } from '@/data/provider';
import { BrandMark } from './brand-mark';
import { isActive, MAIN_NAV, type NavItem } from './navigation';
import { SourceMark, STATUS_LABELS, StatusDot } from './source-status';

function NavLink({ item, isCollapsed }: { item: NavItem; isCollapsed: boolean }) {
  const active = isActive(usePathname(), item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      aria-label={isCollapsed ? item.label : undefined}
      title={isCollapsed ? item.label : undefined}
      className={cn(
        'flex h-10 items-center gap-3 rounded-control px-3 text-sm transition-colors',
        active
          ? 'bg-sage-soft font-semibold text-forest-deep'
          : 'text-muted hover:bg-canvas hover:text-ink',
        isCollapsed && 'justify-center px-0',
      )}
    >
      <Icon className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
      {!isCollapsed && item.label}
    </Link>
  );
}

function AccountAction({ isCollapsed }: { isCollapsed: boolean }) {
  const account = useAccount();
  const toast = useToast();
  if (!account) {
    return (
      <NavLink
        item={{ href: '/connexion', label: 'Se connecter', icon: LogIn }}
        isCollapsed={isCollapsed}
      />
    );
  }
  return (
    <button
      type="button"
      aria-label={isCollapsed ? 'Se déconnecter' : undefined}
      title={account.email}
      onClick={async () => {
        const result = await logout();
        if (!result.isOk) toast(result.message);
      }}
      className={cn(
        'flex h-10 w-full items-center gap-3 rounded-control px-3 text-sm text-muted hover:bg-canvas hover:text-ink',
        isCollapsed && 'justify-center px-0',
      )}
    >
      <LogOut className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
      {!isCollapsed && 'Se déconnecter'}
    </button>
  );
}

export function Sidebar() {
  const { health, settings, format } = useHealth();
  const isCollapsed = settings.isSidebarCollapsed;
  const ToggleIcon = isCollapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface lg:flex',
        isCollapsed ? 'w-[72px]' : 'w-64',
      )}
    >
      <div
        className={cn('flex h-16 items-center gap-2.5 px-4', isCollapsed && 'justify-center px-0')}
      >
        {!isCollapsed && (
          <>
            <BrandMark className="size-7 shrink-0 text-forest" />
            <span className="flex-1 leading-tight font-semibold">{BRAND.name}</span>
          </>
        )}
        <IconButton
          label={isCollapsed ? 'Déplier la navigation' : 'Réduire la navigation'}
          className="size-9 text-muted"
          onClick={() =>
            updateSettings((current) => ({ isSidebarCollapsed: !current.isSidebarCollapsed }))
          }
        >
          <ToggleIcon className="size-[18px]" strokeWidth={1.75} aria-hidden />
        </IconButton>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-4">
        <nav aria-label="Navigation principale" className="space-y-0.5">
          {MAIN_NAV.map((item) => (
            <NavLink key={item.href} item={item} isCollapsed={isCollapsed} />
          ))}
        </nav>

        <section aria-label="Sources de données" className="mt-4 border-t border-line pt-4">
          <div
            className={cn(
              'mb-1 flex items-center justify-between pl-3',
              isCollapsed && 'justify-center pl-0',
            )}
          >
            {!isCollapsed && (
              <Link href="/sources" className="text-sm font-semibold hover:underline">
                Sources de données
              </Link>
            )}
            <Link
              href="/sources/ajouter"
              aria-label="Ajouter une source de données"
              title="Ajouter une source de données"
              className="flex size-8 items-center justify-center rounded-control hover:bg-sage-soft"
            >
              <Plus className="size-4" aria-hidden />
            </Link>
          </div>
          <ul className="space-y-0.5">
            {health.connections.map((source) => (
              <li key={source.connectorId}>
                <Link
                  href={`/sources/${source.connectorId}`}
                  title={`${source.label} : ${STATUS_LABELS[source.status]}${source.lastSyncAt ? `, ${format.dateTime(source.lastSyncAt)}` : ''}`}
                  className={cn(
                    'flex items-center gap-2.5 rounded-control px-3 py-1.5 hover:bg-canvas',
                    isCollapsed && 'justify-center px-0',
                  )}
                >
                  <SourceMark id={source.connectorId} size="sm" />
                  {isCollapsed ? (
                    <span className="sr-only">
                      {source.label}, {STATUS_LABELS[source.status]}
                    </span>
                  ) : (
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block truncate">{source.label}</span>
                      <span className="flex items-center gap-1.5 text-xs text-muted">
                        <StatusDot status={source.status} />
                        {STATUS_LABELS[source.status]}
                      </span>
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="border-t border-line p-3">
        <NavLink
          item={{ href: '/parametres', label: 'Paramètres', icon: Settings }}
          isCollapsed={isCollapsed}
        />
        <AccountAction isCollapsed={isCollapsed} />
      </div>
    </aside>
  );
}
