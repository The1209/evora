'use client';

import { cn, useToast } from '@health/ui';
import { ChevronDown, Database, LogOut, PanelLeftOpen, Settings } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { logout, useAccount } from '@/data/account';
import { updateSettings, useHealth } from '@/data/provider';
import { isActive, NAV_SECTIONS, type NavItem, type NavSection } from './navigation';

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
        'flex h-9 items-center rounded-control px-3 text-sm',
        active ? 'font-semibold text-ink' : 'text-muted hover:text-ink',
        isCollapsed && 'justify-center px-0',
      )}
    >
      {isCollapsed ? <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden /> : item.label}
    </Link>
  );
}

/** La rubrique de la page ouverte est dépliée d'office ; un clic change l'état, page par page. */
function Section({ section, isCollapsed }: { section: NavSection; isCollapsed: boolean }) {
  const pathname = usePathname();
  const isCurrent = section.items.some((item) => isActive(pathname, item.href));
  const isHome = !NAV_SECTIONS.some(
    ({ title, items }) => title && items.some((item) => isActive(pathname, item.href)),
  );
  const [choice, setChoice] = useState<{ pathname: string; isOpen: boolean } | null>(null);
  const isOpen =
    choice?.pathname === pathname
      ? choice.isOpen
      : isCurrent || (isHome && section === NAV_SECTIONS[1]);
  const links = section.items.map((item) => (
    <NavLink key={item.href} item={item} isCollapsed={isCollapsed} />
  ));
  if (!section.title) return links;
  if (isCollapsed) return <div className="mt-5">{links}</div>;
  return (
    <div className="mt-5">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setChoice({ pathname, isOpen: !isOpen })}
        className="flex h-9 w-full items-center justify-between rounded-control px-3 text-sm font-semibold"
      >
        {section.title}
        <ChevronDown
          className={cn('size-4 text-muted transition-transform', isOpen && 'rotate-180')}
          aria-hidden
        />
      </button>
      {isOpen && links}
    </div>
  );
}

function AccountAction({ isCollapsed }: { isCollapsed: boolean }) {
  const account = useAccount();
  const toast = useToast();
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
        'flex h-9 w-full items-center rounded-control px-3 text-sm text-muted hover:text-ink',
        isCollapsed && 'justify-center px-0',
      )}
    >
      {isCollapsed ? (
        <LogOut className="size-[18px]" strokeWidth={1.75} aria-hidden />
      ) : (
        'Se déconnecter'
      )}
    </button>
  );
}

export function Sidebar() {
  const { settings } = useHealth();
  const isCollapsed = settings.isSidebarCollapsed;
  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface md:flex',
        isCollapsed ? 'w-[72px]' : 'w-52 lg:w-56',
      )}
    >
      <div className="flex-1 overflow-y-auto px-3 pt-6 pb-4">
        <nav aria-label="Navigation principale" className="space-y-0.5">
          {NAV_SECTIONS.map((section) => (
            <Section key={section.title} section={section} isCollapsed={isCollapsed} />
          ))}
        </nav>
      </div>

      <div className="border-t border-line p-3">
        <NavLink
          item={{ href: '/sources', label: 'Sources de données', icon: Database }}
          isCollapsed={isCollapsed}
        />
        <NavLink
          item={{ href: '/parametres', label: 'Paramètres', icon: Settings }}
          isCollapsed={isCollapsed}
        />
        <AccountAction isCollapsed={isCollapsed} />
        <button
          type="button"
          aria-label={isCollapsed ? 'Déplier le menu' : undefined}
          onClick={() =>
            updateSettings((current) => ({ isSidebarCollapsed: !current.isSidebarCollapsed }))
          }
          className={cn(
            'flex h-9 w-full items-center rounded-control px-3 text-sm text-muted hover:text-ink',
            isCollapsed && 'justify-center px-0',
          )}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="size-[18px]" strokeWidth={1.75} aria-hidden />
          ) : (
            'Réduire le menu'
          )}
        </button>
      </div>
    </aside>
  );
}
