'use client';

import {
  SPORT_GOALS,
  SPORT_LEVELS,
  SPORTS,
  type CoachSport,
  type SportGoal,
  type SportLevel,
  type SportProfile,
} from '@health/evolution';
import { Button, IconButton, SelectField, TextArea } from '@health/ui';
import { Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { updateSettings } from '@/data/provider';

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const MAX_SPORTS = 6;
const options = <T extends string>(labels: Record<T, string>) =>
  (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }));

/** Vos sports, votre rythme et votre objectif : le coach n'a pas les mêmes conseils pour tous. */
export function SportProfileForm({
  initial,
  onDone,
}: {
  initial: SportProfile | null;
  onDone?: () => void;
}) {
  const [sports, setSports] = useState<SportProfile['sports']>(
    initial?.sports ?? [{ sport: 'run', perWeek: 2 }],
  );
  const [days, setDays] = useState(initial?.days ?? [0, 1, 2, 3, 4, 5, 6]);
  const [error, setError] = useState<string>();
  const change = (index: number, value: Partial<SportProfile['sports'][number]>) =>
    setSports(sports.map((item, position) => (position === index ? { ...item, ...value } : item)));
  const free = (Object.keys(SPORTS) as CoachSport[]).filter(
    (sport) => !sports.some((item) => item.sport === sport),
  );
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!days.length) return setError('Choisissez au moins un jour possible.');
    const form = new FormData(event.currentTarget);
    updateSettings(() => ({
      sport: {
        sports,
        days,
        level: form.get('level') as SportLevel,
        goal: form.get('goal') as SportGoal,
        notes: String(form.get('notes')).trim(),
      },
    }));
    onDone?.();
  };
  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <fieldset className="space-y-3">
        <legend className="mb-2 font-semibold">Vos sports</legend>
        {sports.map(({ sport, perWeek }, index) => (
          <div key={sport} className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <SelectField
                label={`Sport ${index + 1}`}
                value={sport}
                onChange={(event) => change(index, { sport: event.target.value as CoachSport })}
                options={[sport, ...free].map((value) => ({ value, label: SPORTS[value].label }))}
              />
            </div>
            <div className="w-28 shrink-0">
              <SelectField
                label="Par semaine"
                value={String(perWeek)}
                onChange={(event) => change(index, { perWeek: Number(event.target.value) })}
                options={[1, 2, 3, 4, 5, 6, 7].map((value) => ({
                  value: String(value),
                  label: `${value} fois`,
                }))}
              />
            </div>
            {sports.length > 1 && (
              <IconButton
                label={`Retirer ${SPORTS[sport].label}`}
                onClick={() => setSports(sports.filter((item) => item.sport !== sport))}
              >
                <X className="size-4" aria-hidden />
              </IconButton>
            )}
          </div>
        ))}
        {sports.length < MAX_SPORTS && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setSports([...sports, { sport: free[0]!, perWeek: 1 }])}
          >
            <Plus className="size-4" aria-hidden />
            Ajouter un sport
          </Button>
        )}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Niveau"
          name="level"
          defaultValue={initial?.level ?? 'regular'}
          options={options(SPORT_LEVELS)}
        />
        <SelectField
          label="Objectif"
          name="goal"
          defaultValue={initial?.goal ?? 'health'}
          options={options(SPORT_GOALS)}
        />
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Jours possibles</legend>
        <div className="flex flex-wrap gap-2">
          {DAYS.map((label, day) => (
            <Button
              key={label}
              variant={days.includes(day) ? 'primary' : 'secondary'}
              size="sm"
              aria-pressed={days.includes(day)}
              onClick={() =>
                setDays(
                  days.includes(day)
                    ? days.filter((item) => item !== day)
                    : [...days, day].sort((a, b) => a - b),
                )
              }
            >
              {label}
            </Button>
          ))}
        </div>
        {error && <p className="mt-2 text-sm text-danger-ink">{error}</p>}
      </fieldset>
      <TextArea
        label="Précisions pour l’assistant (facultatif)"
        name="notes"
        rows={2}
        className="min-h-16"
        maxLength={500}
        defaultValue={initial?.notes}
        hint="Un match samedi, une piscine fermée le lundi…"
      />
      <div className="flex justify-end">
        <Button type="submit">Enregistrer mes sports</Button>
      </div>
    </form>
  );
}
