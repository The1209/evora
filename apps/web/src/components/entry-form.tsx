'use client';

import { KINDS, LIMITS, THEMES, type PersonalEntry, type Theme } from '@health/evolution';
import { Button, MoreDetails, SelectField, TextArea, TextField } from '@health/ui';
import { useState, type FormEvent } from 'react';
import { useHealth } from '@/data/provider';
import { useSaveEntry } from './use-journal';

/** Un champ libre suffit. Les questions d'approfondissement restent repliées et facultatives. */
export function EntryForm({
  entry,
  onDone,
  submitLabel = 'Enregistrer',
}: {
  entry: PersonalEntry;
  onDone: (entry: PersonalEntry) => void;
  submitLabel?: string;
}) {
  const { health } = useHealth();
  const save = useSaveEntry();
  const [error, setError] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);
  const spec = KINDS[entry.kind];
  const hasFixedTitle = ['answer', 'vision', 'indicator', 'memory'].includes(entry.kind);
  const hasTheme = ['journal', 'situation', 'decision', 'dialogue'].includes(entry.kind);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (key: string, fallback: string) =>
      form.has(key) ? String(form.get(key)).trim() : fallback;
    const next: PersonalEntry = {
      ...entry,
      title: read('title', entry.title),
      text: read('text', entry.text),
      date: read('date', entry.date) || entry.date,
      theme: read('theme', entry.theme) as Theme,
      fields: { ...entry.fields },
    };
    for (const { key } of spec.fields) {
      const value = read(`field-${key}`, entry.fields[key] ?? '');
      if (value) next.fields[key] = value;
      else delete next.fields[key];
    }
    if (!next.text && !(next.title && !hasFixedTitle)) {
      setError('Écrivez au moins quelques mots.');
      return;
    }
    setError(undefined);
    setIsSaving(true);
    const isSaved = await save(next);
    setIsSaving(false);
    if (isSaved) onDone(next);
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4" noValidate>
      {!hasFixedTitle && (
        <TextField
          label={spec.titleLabel}
          name="title"
          maxLength={LIMITS.title}
          defaultValue={entry.title}
        />
      )}
      <TextArea
        label={spec.textLabel}
        name="text"
        rows={7}
        className="max-sm:h-36"
        maxLength={LIMITS.text}
        defaultValue={entry.text}
        error={error}
      />
      <div className="grid grid-cols-2 gap-4">
        <TextField
          label="Date"
          name="date"
          type="date"
          max={health.today}
          defaultValue={entry.date}
        />
        {hasTheme && (
          <SelectField
            label="Domaine"
            name="theme"
            defaultValue={entry.theme}
            options={Object.entries(THEMES).map(([value, label]) => ({ value, label }))}
          />
        )}
      </div>
      {spec.fields.length > 0 && (
        <MoreDetails title="Approfondir (facultatif)">
          <div className="space-y-4">
            {spec.fields.map(({ key, label }) => (
              <TextArea
                key={key}
                label={label}
                name={`field-${key}`}
                className="min-h-16"
                rows={2}
                maxLength={LIMITS.field}
                defaultValue={entry.fields[key]}
              />
            ))}
          </div>
        </MoreDetails>
      )}
      <div className="flex justify-end max-sm:*:flex-1">
        <Button type="submit" disabled={isSaving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
