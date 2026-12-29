'use client';

import { addDays } from '@health/analytics';
import type { DayKey } from '@health/types';
import { Button, IconButton } from '@health/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useHealth } from '@/data/provider';

/** Jour choisi, initialisé par le paramètre `date` de l'adresse s'il est valide. */
export function useDay(): [DayKey, (day: DayKey) => void] {
  const { health } = useHealth();
  const requested = useSearchParams().get('date');
  const initial = health.days.some((day) => day.date === requested) ? requested! : health.today;
  return useState(initial);
}

/** Les flèches encadrent la date ; sur téléphone, l'ensemble occupe toute la largeur. */
export function DaySwitcher({ date, onChange }: { date: DayKey; onChange: (day: DayKey) => void }) {
  const { health } = useHealth();
  const first = health.days[0]!.date;
  const go = (day: DayKey) => day >= first && day <= health.today && onChange(day);
  return (
    <div className="flex items-center gap-2">
      <IconButton
        label="Jour précédent"
        variant="secondary"
        disabled={date <= first}
        onClick={() => go(addDays(date, -1))}
      >
        <ChevronLeft className="size-5" aria-hidden />
      </IconButton>
      <input
        type="date"
        aria-label="Jour affiché"
        value={date}
        min={first}
        max={health.today}
        onChange={(event) => go(event.target.value)}
        className="h-10 min-w-0 rounded-control border border-control bg-surface px-3 text-base max-sm:flex-1 sm:text-sm pointer-coarse:min-h-11 pointer-coarse:text-base"
      />
      <IconButton
        label="Jour suivant"
        variant="secondary"
        disabled={date >= health.today}
        onClick={() => go(addDays(date, 1))}
      >
        <ChevronRight className="size-5" aria-hidden />
      </IconButton>
      {date !== health.today && (
        <Button variant="ghost" onClick={() => go(health.today)}>
          Aujourd’hui
        </Button>
      )}
    </div>
  );
}
