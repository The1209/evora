'use client';

import { ChevronDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';

/**
 * Section repliée : la page montre l'essentiel, le détail s'ouvre à la demande. Le contenu n'est
 * construit qu'à la première ouverture, car un graphique se mesure une fois visible.
 */
export function Disclosure({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const [hasOpened, setHasOpened] = useState(false);
  return (
    <details
      className="group min-w-0"
      onToggle={(event) => event.currentTarget.open && setHasOpened(true)}
    >
      <summary className="flex cursor-pointer list-none items-center gap-4 rounded-card border border-line bg-surface px-5 py-4 hover:border-sage [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <h2 className="text-base font-semibold">{title}</h2>
          {description && <span className="block text-sm text-muted">{description}</span>}
        </span>
        <ChevronDown
          className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      {hasOpened && <div className="space-y-4 pt-4">{children}</div>}
    </details>
  );
}

/** Version discrète, à l'intérieur d'une carte. */
export function MoreDetails({ title, children }: { title: string; children: ReactNode }) {
  const [hasOpened, setHasOpened] = useState(false);
  return (
    <details
      className="group mt-4 border-t border-line pt-3"
      onToggle={(event) => event.currentTarget.open && setHasOpened(true)}
    >
      <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-forest [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          className="size-4 shrink-0 transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      {hasOpened && <div className="pt-3">{children}</div>}
    </details>
  );
}
