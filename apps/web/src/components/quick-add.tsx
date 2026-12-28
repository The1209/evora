'use client';

import type { DayKey } from '@health/types';
import { Button, useToast } from '@health/ui';
import { Plus, Undo2 } from 'lucide-react';
import { updateEntries, useHealth } from '@/data/provider';
import { createId } from '@/data/user-store';

function QuickAdd({
  options,
  onUndo,
  undoLabel,
}: {
  options: { label: string; done: string; onAdd: () => void }[];
  onUndo: (() => void) | null;
  undoLabel: string;
}) {
  const toast = useToast();
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(({ label, done, onAdd }) => (
        <Button
          key={label}
          variant="secondary"
          size="sm"
          onClick={() => {
            onAdd();
            toast(done);
          }}
        >
          <Plus className="size-4" aria-hidden />
          {label}
        </Button>
      ))}
      {onUndo && (
        <Button
          variant="ghost"
          size="sm"
          aria-label={undoLabel}
          onClick={() => {
            onUndo();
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

export function WaterButtons({ date }: { date: DayKey }) {
  const { entries } = useHealth();
  const last = entries.water.findLast((drink) => drink.date === date);
  return (
    <QuickAdd
      undoLabel="Annuler le dernier ajout d’eau"
      options={[250, 500].map((ml) => ({
        label: `${ml} ml`,
        done: `${ml} ml ajoutés`,
        onAdd: () => {
          const drink = { id: createId(), date, ml };
          updateEntries((current) => ({ water: [...current.water, drink] }));
        },
      }))}
      onUndo={
        last
          ? () =>
              updateEntries((current) => ({
                water: current.water.filter((drink) => drink.id !== last.id),
              }))
          : null
      }
    />
  );
}

export function AlcoholButtons({ date }: { date: DayKey }) {
  const { entries } = useHealth();
  const last = entries.drinks.findLast((drink) => drink.date === date);
  const add = (units: number) => () => {
    const drink = { id: createId(), date, units };
    updateEntries((current) => ({ drinks: [...current.drinks, drink] }));
  };
  return (
    <QuickAdd
      undoLabel="Annuler le dernier ajout d’alcool"
      options={[
        // « Aucun » est une vraie mesure : sans elle, le jour reste non renseigné.
        ...(last ? [] : [{ label: 'Aucun alcool', done: 'Jour sans alcool noté', onAdd: add(0) }]),
        { label: '1 verre', done: 'Verre ajouté', onAdd: add(1) },
      ]}
      onUndo={
        last
          ? () =>
              updateEntries((current) => ({
                drinks: current.drinks.filter((drink) => drink.id !== last.id),
              }))
          : null
      }
    />
  );
}
