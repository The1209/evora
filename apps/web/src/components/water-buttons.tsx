'use client';

import type { DayKey } from '@health/types';
import { Button, useToast } from '@health/ui';
import { Plus, Undo2 } from 'lucide-react';
import { updateEntries, useHealth } from '@/data/provider';
import { createId } from '@/data/user-store';

export function WaterButtons({ date }: { date: DayKey }) {
  const { entries } = useHealth();
  const toast = useToast();
  const last = entries.water.findLast((drink) => drink.date === date);
  return (
    <div className="flex flex-wrap gap-2">
      {[250, 500].map((ml) => (
        <Button
          key={ml}
          variant="secondary"
          size="sm"
          onClick={() => {
            updateEntries((current) => ({
              water: [...current.water, { id: createId(), date, ml }],
            }));
            toast(`${ml} ml ajoutés`);
          }}
        >
          <Plus className="size-4" aria-hidden />
          {ml} ml
        </Button>
      ))}
      {last && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            updateEntries((current) => ({
              water: current.water.filter((drink) => drink.id !== last.id),
            }));
            toast('Dernier ajout annulé');
          }}
        >
          <Undo2 className="size-4" aria-hidden />
          Annuler
        </Button>
      )}
    </div>
  );
}
