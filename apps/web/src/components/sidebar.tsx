'use client';

import { cn, IconButton, useToast } from '@health/ui';
import {
  ChevronDown,
  Database,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { BRAND } from '@/config/brand';
import { logout, useAccount } from '@/data/account';
import { updateSettings, useHealth } from '@/data/provider';
import { BrandMark } from './brand-mark';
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
  if (isCollapsed) return <div className="mt-3 border-t border-line pt-3">{links}</div>;
  return (
    <div className="mt-3 border-t border-line pt-3">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setChoice({ pathname, isOpen: !isOpen })}
        className="flex h-9 w-full items-center justify-between rounded-control px-3 text-sm font-semibold hover:bg-canvas"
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
  const { settings } = useHealth();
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
            <BrandMark className="h-9 w-auto shrink-0 text-forest" />
            <span className="flex-1 text-lg font-semibold tracking-[0.18em]">{BRAND.name}</span>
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
      </div>
    </aside>
  );
}
