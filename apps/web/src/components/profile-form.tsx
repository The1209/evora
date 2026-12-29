'use client';

import { ageOn, estimateMaxHeartRate } from '@health/analytics';
import { Button, SelectField, TextField } from '@health/ui';
import { useState, type FormEvent } from 'react';
import { updateSettings } from '@/data/provider';
import type { ProfileSettings } from '@/data/settings';
import { parseNumber } from '@/lib/parse';

const today = () => new Date().toISOString().slice(0, 10);

type Errors = Partial<Record<keyof ProfileSettings, string>>;

/** Données dont dépendent métabolisme, IMC et zones cardiaques. */
export function ProfileForm({
  initial,
  submitLabel,
  onDone,
}: {
  initial: ProfileSettings | null;
  submitLabel: string;
  onDone?: () => void;
}) {
  const [errors, setErrors] = useState<Errors>({});
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (key: keyof ProfileSettings) => String(form.get(key) ?? '').trim();
    const birthDate = read('birthDate');
    const age = birthDate ? ageOn(birthDate, today()) : NaN;
    const heightCm = parseNumber(read('heightCm'));
    const sex = read('sex');
    const entered = read('maxHeartRate');
    const maxHeartRate = entered ? parseNumber(entered) : estimateMaxHeartRate(age);
    const isBetween = (value: number | null, min: number, max: number) =>
      value !== null && value >= min && value <= max;
    const next: Errors = {
      birthDate: isBetween(age, 15, 110)
        ? undefined
        : 'Indiquez une date de naissance, à partir de 15 ans.',
      sex: sex ? undefined : 'Choisissez une formule.',
      heightCm: isBetween(heightCm, 100, 230) ? undefined : 'Indiquez une taille de 100 à 230 cm.',
      maxHeartRate:
        !entered || isBetween(maxHeartRate, 120, 230)
          ? undefined
          : 'Indiquez une valeur de 120 à 230 bpm.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    updateSettings(() => ({
      profile: {
        birthDate,
        sex: sex as ProfileSettings['sex'],
        heightCm: heightCm!,
        maxHeartRate: maxHeartRate!,
      },
    }));
    onDone?.();
  };
  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="grid grid-cols-2 gap-4">
        <TextField
          label="Date de naissance"
          name="birthDate"
          type="date"
          max={today()}
          defaultValue={initial?.birthDate}
          error={errors.birthDate}
        />
        <TextField
          label="Taille (cm)"
          name="heightCm"
          inputMode="decimal"
          defaultValue={initial?.heightCm}
          error={errors.heightCm}
        />
      </div>
      <SelectField
        label="Sexe pris en compte par la formule du métabolisme"
        name="sex"
        defaultValue={initial?.sex ?? ''}
        error={errors.sex}
        options={[
          { value: '', label: 'Choisir' },
          { value: 'female', label: 'Femme' },
          { value: 'male', label: 'Homme' },
        ]}
      />
      <TextField
        label="Fréquence cardiaque maximale (facultatif)"
        name="maxHeartRate"
        inputMode="numeric"
        defaultValue={initial?.maxHeartRate}
        error={errors.maxHeartRate}
        hint="Laissez vide pour l’estimer d’après l’âge. Elle définit vos zones cardiaques."
      />
      <div className="flex justify-end max-sm:*:flex-1">
        <Button type="submit">{submitLabel}</Button>
      </div>
    </form>
  );
}
