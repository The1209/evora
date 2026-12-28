'use client';

import { entryTitle, KINDS, THEMES, type PersonalEntry } from '@health/evolution';
import { Badge, Button, Dialog, type ButtonStyle } from '@health/ui';
import { Plus, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { formatDay } from '@/lib/format';
import { EntryForm } from './entry-form';

export const entryHref = (id: string) => `/memoire/${id}`;

export function EntryRow({
  entry,
  showsKind = false,
}: {
  entry: PersonalEntry;
  showsKind?: boolean;
}) {
  const title = entryTitle(entry);
  const spec = KINDS[entry.kind];
  const excerpt = entry.title ? entry.text : entry.text.slice(title.length);
  return (
    <li>
      <Link
        href={entryHref(entry.id)}
        className="-mx-2 block rounded-control px-2 py-3 hover:bg-canvas"
      >
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0 font-semibold break-words">{title}</span>
          {!entry.isOpen && <Badge>{spec.closedLabel}</Badge>}
        </span>
        {excerpt.trim() && (
          <span className="mt-0.5 line-clamp-2 text-sm break-words">{excerpt.trim()}</span>
        )}
        <span className="mt-1 flex items-center gap-1.5 text-xs text-muted">
          {[
            showsKind ? spec.label : null,
            formatDay.medium(entry.date),
            entry.fields.about ?? THEMES[entry.theme],
            entry.notes.length
              ? `${entry.notes.length} ${entry.notes.length > 1 ? 'ajouts' : 'ajout'}`
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          {entry.isShared && (
            <>
              <Sparkles className="size-3.5 text-forest" aria-hidden />
              <span className="sr-only">Partagé avec l’assistant</span>
            </>
          )}
        </span>
      </Link>
    </li>
  );
}

const PAGE = 8;

export function EntryList({
  entries,
  showsKind,
}: {
  entries: readonly PersonalEntry[];
  showsKind?: boolean;
}) {
  const [count, setCount] = useState(PAGE);
  return (
    <>
      <ul className="divide-y divide-line">
        {entries.slice(0, count).map((entry) => (
          <EntryRow key={entry.id} entry={entry} showsKind={showsKind} />
        ))}
      </ul>
      {entries.length > count && (
        <Button
          variant="secondary"
          className="mt-3 w-full"
          onClick={() => setCount(count + PAGE * 2)}
        >
          Afficher la suite
        </Button>
      )}
    </>
  );
}

/** Ouvre un formulaire vierge. `create` prépare l'écrit au moment du clic. */
export function NewEntryButton({
  label,
  title,
  create,
  onDone,
  variant,
  size,
}: {
  label: string;
  title: string;
  create: () => PersonalEntry;
  onDone?: (entry: PersonalEntry) => void;
} & ButtonStyle) {
  const [draft, setDraft] = useState<PersonalEntry | null>(null);
  return (
    <>
      <Button variant={variant} size={size} onClick={() => setDraft(create())}>
        <Plus className="size-4" aria-hidden />
        {label}
      </Button>
      <Dialog title={title} isOpen={draft !== null} onClose={() => setDraft(null)}>
        {draft && (
          <EntryForm
            entry={draft}
            onDone={(entry) => {
              setDraft(null);
              onDone?.(entry);
            }}
          />
        )}
      </Dialog>
    </>
  );
}
