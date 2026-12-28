'use client';

import { cn } from '@health/ui';
import { Bell, Database, Menu, Settings, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { isActive, MOBILE_NAV, NAV_SECTIONS, type NavSection } from './navigation';

const isElsewhere = ({ href }: { href: string }) => !MOBILE_NAV.some((main) => main.href === href);
const SECTIONS: NavSection[] = [
  ...NAV_SECTIONS.map(({ title, items }) => ({ title, items: items.filter(isElsewhere) })),
  {
    title: 'Mon compte',
    items: [
      { href: '/sources', label: 'Sources de données', icon: Database },
      { href: '/notifications', label: 'Notifications', icon: Bell },
      { href: '/parametres', label: 'Paramètres', icon: Settings },
    ],
  },
];
const MORE = SECTIONS.flatMap(({ items }) => items);

/** Navigation tactile : quatre destinations quotidiennes, le reste dans un panneau plein écran. */
export function MobileNav() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const isMoreActive = MORE.some((item) => isActive(pathname, item.href));
  const itemClass = (active: boolean) =>
    cn(
      'flex flex-1 flex-col items-center gap-1 pt-2.5 pb-2 text-xs',
      active ? 'font-semibold text-forest' : 'text-muted',
    );
  return (
    <div className="lg:hidden" onKeyDown={(event) => event.key === 'Escape' && setIsOpen(false)}>
      {isOpen && (
        <nav
          id="menu-complementaire"
          aria-label="Autres rubriques"
          className="fixed inset-0 z-30 overflow-y-auto bg-canvas px-4 pt-6 pb-28"
        >
          {SECTIONS.map(({ title, items }) => (
            <section key={title} className="mb-7">
              {title && <h2 className="mb-3 font-semibold">{title}</h2>}
              <ul className="grid grid-cols-2 gap-3">
                {items.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setIsOpen(false)}
                      aria-current={isActive(pathname, item.href) ? 'page' : undefined}
                      className="flex h-20 flex-col justify-between rounded-card border border-line bg-surface p-3 text-sm font-semibold aria-[current]:border-forest"
                    >
                      <item.icon className="size-5 text-forest" strokeWidth={1.75} aria-hidden />
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
      )}
      <nav
        aria-label="Navigation mobile"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]"
      >
        {MOBILE_NAV.map((item) => {
          const active = !isOpen && isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setIsOpen(false)}
              aria-current={active ? 'page' : undefined}
              className={itemClass(active)}
            >
              <item.icon className="size-5" strokeWidth={1.75} aria-hidden />
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls="menu-complementaire"
          onClick={() => setIsOpen((value) => !value)}
          className={itemClass(isOpen || isMoreActive)}
        >
          {isOpen ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          {isOpen ? 'Fermer' : 'Plus'}
        </button>
      </nav>
    </div>
  );
}
