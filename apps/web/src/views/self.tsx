'use client';

import {
  entryTitle,
  INDICATORS,
  QUESTIONS,
  THEMES,
  versionsOf,
  type Theme,
} from '@health/evolution';
import {
  Button,
  Card,
  CardHeader,
  DataList,
  Dialog,
  Disclosure,
  SegmentedControl,
  SelectField,
  TextField,
} from '@health/ui';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { EntryList, entryHref, NewEntryButton } from '@/components/entry-list';
import { PageHeader } from '@/components/page-header';
import { useJournal, useSaveEntry } from '@/components/use-journal';
import { newEntry } from '@/data/journal';
import { useHealth } from '@/data/provider';
import { formatDay, formatNumber } from '@/lib/format';
import { parseNumber } from '@/lib/parse';

const TABS: { theme: Theme; label: string; intro: string }[] = [
  { theme: 'self', label: 'Moi', intro: 'Valeurs, forces, peurs, habitudes et contradictions.' },
  {
    theme: 'relations',
    label: 'Relations',
    intro: 'Votre manière d’être avec les autres. Aucune personne ni relation n’est notée.',
  },
  {
    theme: 'work',
    label: 'Travail',
    intro:
      'Votre rapport au travail, jamais votre travail lui-même : n’y inscrivez pas de données d’entreprise.',
  },
  {
    theme: 'money',
    label: 'Argent',
    intro: 'Ce que l’argent permet dans votre vie, plutôt que combien il y en a.',
  },
  { theme: 'meaning', label: 'Sens', intro: 'Ce qui compte, et ce que vous voulez transmettre.' },
];

export function QuestionList({ theme }: { theme: Theme }) {
  const { health } = useHealth();
  const entries = useJournal();
  const [showsAll, setShowsAll] = useState(false);
  const questions = QUESTIONS.filter((question) => question.theme === theme);
  // Quelques questions à la fois : celles déjà ouvertes d'abord, pour voir ses réponses évoluer.
  const isAnswered = ({ id }: { id: string }) => versionsOf(entries, 'answer', id).length > 0;
  const sorted = [
    ...questions.filter(isAnswered),
    ...questions.filter((question) => !isAnswered(question)),
  ];
  const answered = questions.filter(isAnswered).length;
  const shown = showsAll ? sorted : sorted.slice(0, Math.max(5, answered + 3));
  return (
    <>
      <ul className="divide-y divide-line">
        {shown.map((question) => {
          const answers = versionsOf(entries, 'answer', question.id);
          return (
            <li
              key={question.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0 flex-1 basis-64">
                <p>{question.text}</p>
                {answers.length > 0 && (
                  <p className="mt-1 text-sm text-muted">
                    Réponses :{' '}
                    {answers.map(({ id, date }, index) => (
                      <span key={id}>
                        {index > 0 && ', '}
                        <Link
                          href={entryHref(id)}
                          className="font-semibold text-forest hover:underline"
                        >
                          {formatDay.medium(date)}
                        </Link>
                      </span>
                    ))}
                  </p>
                )}
              </div>
              <NewEntryButton
                label={answers.length ? 'Répondre à nouveau' : 'Répondre'}
                title={question.text}
                variant="secondary"
                size="sm"
                create={() =>
                  newEntry('answer', theme, health.today, {
                    title: question.text,
                    fields: { key: question.id },
                  })
                }
              />
            </li>
          );
        })}
      </ul>
      {shown.length < sorted.length && (
        <Button variant="secondary" className="mt-3 w-full" onClick={() => setShowsAll(true)}>
          Voir les autres questions
        </Button>
      )}
    </>
  );
}

function Indicators() {
  const { health } = useHealth();
  const entries = useJournal();
  const save = useSaveEntry();
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string>();
  const known = INDICATORS.map((indicator) => ({
    ...indicator,
    values: versionsOf(entries, 'indicator', indicator.key),
  })).filter(({ values }) => values.length);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = parseNumber(String(form.get('value')));
    const indicator = INDICATORS.find(({ key }) => key === form.get('key'))!;
    if (value === null) return setError('Indiquez un nombre.');
    const isSaved = await save(
      newEntry('indicator', 'money', health.today, {
        title: indicator.label,
        fields: { key: indicator.key, value: String(value) },
      }),
    );
    if (isSaved) setIsAdding(false);
  };
  const show = (value: string | undefined, unit: string) =>
    `${formatNumber(Number(value), Number.isInteger(Number(value)) ? 0 : 1)} ${unit}`;
  return (
    <Disclosure
      title="Repères financiers"
      description="Facultatifs : quelques chiffres, saisis quand vous le voulez"
    >
      <Card>
        {known.length > 0 && (
          <DataList
            items={known.map(({ label, unit, values }) => ({
              label,
              value: (
                <Link href={entryHref(values[0]!.id)} className="hover:underline">
                  {show(values[0]!.fields.value, unit)}
                </Link>
              ),
              hint:
                values.length > 1
                  ? `${show(values[1]!.fields.value, unit)} le ${formatDay.medium(values[1]!.date)}`
                  : formatDay.medium(values[0]!.date),
            }))}
          />
        )}
        <Button
          variant="secondary"
          size="sm"
          className={known.length ? 'mt-4' : undefined}
          onClick={() => {
            setError(undefined);
            setIsAdding(true);
          }}
        >
          Ajouter un repère
        </Button>
        <Dialog title="Repère financier" isOpen={isAdding} onClose={() => setIsAdding(false)}>
          <form onSubmit={(event) => void submit(event)} className="space-y-4" noValidate>
            <SelectField
              label="Repère"
              name="key"
              options={INDICATORS.map(({ key, label, unit }) => ({
                value: key,
                label: `${label} (${unit})`,
              }))}
            />
            <TextField label="Valeur" name="value" inputMode="decimal" error={error} />
            <div className="flex justify-end max-sm:*:flex-1">
              <Button type="submit">Enregistrer</Button>
            </div>
          </form>
        </Dialog>
      </Card>
    </Disclosure>
  );
}

export function SelfView() {
  const [theme, setTheme] = useState<Theme>('self');
  const tab = TABS.find((item) => item.theme === theme)!;
  const related = useJournal().filter(
    (entry) => entry.theme === theme && ['situation', 'decision', 'journal'].includes(entry.kind),
  );
  return (
    <>
      <PageHeader
        title="Me connaître"
        description="Vos réponses évoluent, et aucune ne vous définit pour toujours."
      >
        <SegmentedControl
          label="Domaine"
          value={theme}
          options={TABS.map(({ theme: value, label }) => ({ value, label }))}
          onChange={setTheme}
        />
      </PageHeader>
      <Card>
        <CardHeader title="Questions ouvertes" description={tab.intro} />
        <QuestionList key={theme} theme={theme} />
      </Card>
      {theme === 'money' && <Indicators />}
      {related.length > 0 && (
        <Disclosure
          title={`Mes écrits : ${THEMES[theme]}`}
          description={related.slice(0, 2).map(entryTitle).join(', ')}
        >
          <Card>
            <EntryList key={theme} entries={related} showsKind />
          </Card>
        </Disclosure>
      )}
    </>
  );
}
