'use client';

import { addDays } from '@health/analytics';
import type { DayKey } from '@health/types';
import { IconButton, TextField } from '@health/ui';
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

export function DaySwitcher({ date, onChange }: { date: DayKey; onChange: (day: DayKey) => void }) {
  const { health } = useHealth();
  const first = health.days[0]!.date;
  return (
    <div className="flex items-end gap-1">
      <IconButton
        label="Jour précédent"
        disabled={date <= first}
        onClick={() => onChange(addDays(date, -1))}
      >
        <ChevronLeft className="size-5" aria-hidden />
      </IconButton>
      <TextField
        label="Jour"
        type="date"
        value={date}
        min={first}
        max={health.today}
        onChange={(event) => {
          const { value } = event.target;
          if (value >= first && value <= health.today) onChange(value);
        }}
      />
      <IconButton
        label="Jour suivant"
        disabled={date >= health.today}
        onClick={() => onChange(addDays(date, 1))}
      >
        <ChevronRight className="size-5" aria-hidden />
      </IconButton>
    </div>
  );
}
