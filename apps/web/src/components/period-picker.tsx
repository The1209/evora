'use client';

import { addDays, type Aggregation, diffDays } from '@health/analytics';
import type { DayKey } from '@health/types';
import { SegmentedControl, TextField } from '@health/ui';
import { useState } from 'react';
import { useHealth } from '@/data/provider';

const PRESETS = [
  { value: '7', label: '7 j' },
  { value: '30', label: '30 j' },
  { value: '90', label: '3 mois' },
  { value: '180', label: '6 mois' },
  { value: '365', label: '1 an' },
  { value: 'all', label: 'Tout' },
  { value: 'custom', label: 'Dates' },
] as const;

export type Preset = (typeof PRESETS)[number]['value'];

export interface Period {
  preset: Preset;
  from: DayKey;
  to: DayKey;
  setPreset: (preset: Preset) => void;
  setCustom: (from: DayKey, to: DayKey) => void;
}

export function usePeriod(initial: Preset = '30'): Period {
  const { health } = useHealth();
  const { today } = health;
  const first = health.days[0]!.date;
  const [preset, setPreset] = useState<Preset>(initial);
  const [custom, setCustom] = useState({ from: addDays(today, -29), to: today });
  const from =
    preset === 'custom'
      ? custom.from
      : preset === 'all'
        ? first
        : addDays(today, 1 - Number(preset));
  return {
    preset,
    from,
    to: preset === 'custom' ? custom.to : today,
    setPreset,
    setCustom: (nextFrom, nextTo) => setCustom({ from: nextFrom, to: nextTo }),
  };
}

/** Un point par jour jusqu'à trois mois, puis par semaine : la courbe reste lisible et fluide. */
export function aggregationFor(from: DayKey, to: DayKey): Aggregation {
  return diffDays(from, to) <= 92 ? 'day' : 'week';
}

export function PeriodPicker({ period }: { period: Period }) {
  const { health } = useHealth();
  const first = health.days[0]!.date;
  return (
    <div className="flex max-w-full flex-wrap items-end gap-3">
      <SegmentedControl
        label="Période"
        value={period.preset}
        options={[...PRESETS]}
        onChange={period.setPreset}
      />
      {period.preset === 'custom' && (
        <div className="flex gap-3">
          <TextField
            label="Du"
            type="date"
            min={first}
            max={period.to}
            value={period.from}
            onChange={(event) => {
              const { value } = event.target;
              if (value >= first && value <= period.to) period.setCustom(value, period.to);
            }}
          />
          <TextField
            label="Au"
            type="date"
            min={period.from}
            max={health.today}
            value={period.to}
            onChange={(event) => {
              const { value } = event.target;
              if (value >= period.from && value <= health.today)
                period.setCustom(period.from, value);
            }}
          />
        </div>
      )}
    </div>
  );
}
