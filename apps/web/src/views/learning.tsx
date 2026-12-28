'use client';

import {
  DOMAINS,
  dueEntries,
  matchesSearch,
  REASONING,
  reviewCard,
  type PersonalEntry,
  type QuizQuestion,
} from '@health/evolution';
import {
  Button,
  Card,
  CardHeader,
  Dialog,
  Disclosure,
  EmptyState,
  Notice,
  SearchField,
  SelectField,
  TextArea,
  TextField,
} from '@health/ui';
import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { EntryList, NewEntryButton } from '@/components/entry-list';
import { PageHeader } from '@/components/page-header';
import { useJournal, useSaveEntry } from '@/components/use-journal';
import { newEntry } from '@/data/journal';
import { useHealth } from '@/data/provider';

function Review({ due }: { due: PersonalEntry[] }) {
  const { health } = useHealth();
  const save = useSaveEntry();
  const [shownId, setShownId] = useState<string | null>(null);
  const card = due[0];
  if (!card) return null;
  const grade = (isKnown: boolean) =>
    void save(reviewCard(card, isKnown, health.today), isKnown ? 'Bien vu' : 'À revoir demain');
  return (
    <Card>
      <CardHeader
        title="À réviser"
        description={`${due.length} ${due.length > 1 ? 'fiches' : 'fiche'} aujourd’hui`}
      />
      <p className="text-lg font-semibold break-words">{card.title}</p>
      {shownId === card.id ? (
        <>
          <p className="mt-3 break-words whitespace-pre-line">{card.text}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={() => grade(true)}>Je savais</Button>
            <Button variant="secondary" onClick={() => grade(false)}>
              À revoir
            </Button>
          </div>
        </>
      ) : (
        <Button variant="secondary" className="mt-4" onClick={() => setShownId(card.id)}>
          Voir la réponse
        </Button>
      )}
    </Card>
  );
}

function Quiz({ questions }: { questions: QuizQuestion[] }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const { question, choices, answer, explanation } = questions[index]!;
  return (
    <div>
      <p className="mb-1 text-sm text-muted">
        Question {index + 1} sur {questions.length}
      </p>
      <p className="mb-4 max-w-prose font-semibold">{question}</p>
      <ul className="max-w-prose space-y-2">
        {choices.map((choice, position) => (
          <li key={choice}>
            <Button
              variant="secondary"
              className="h-auto min-h-10 w-full justify-start py-2 text-left whitespace-normal"
              aria-pressed={picked === position}
              disabled={picked !== null}
              onClick={() => setPicked(position)}
            >
              {choice}
            </Button>
          </li>
        ))}
      </ul>
      <div role="status">
        {picked !== null && (
          <Notice
            className="mt-4"
            tone={picked === answer ? 'positive' : 'neutral'}
            title={picked === answer ? 'C’est juste' : `La réponse était : ${choices[answer]}`}
          >
            {explanation}
          </Notice>
        )}
      </div>
      {picked !== null && (
        <Button
          className="mt-4"
          onClick={() => {
            setIndex((index + 1) % questions.length);
            setPicked(null);
          }}
        >
          {index + 1 < questions.length ? 'Question suivante' : 'Recommencer'}
        </Button>
      )}
    </div>
  );
}

function CardForm({ onDone }: { onDone: () => void }) {
  const { health } = useHealth();
  const save = useSaveEntry();
  const [error, setError] = useState<string>();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key)).trim();
    if (!read('title') || !read('text')) return setError('Écrivez la question et sa réponse.');
    const source = read('source');
    const card = newEntry('card', 'learning', health.today, {
      title: read('title'),
      text: read('text'),
      fields: { domain: read('domain'), ...(source && { source }) },
      reviewOn: health.today,
    });
    if (await save(card, 'Fiche ajoutée')) onDone();
  };
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4" noValidate>
      <TextField label="Question ou notion" name="title" maxLength={200} />
      <TextArea label="Réponse, avec vos mots" name="text" rows={4} error={error} />
      <SelectField
        label="Domaine"
        name="domain"
        options={DOMAINS.map((value) => ({ value, label: value }))}
      />
      <TextField label="Source (facultatif)" name="source" maxLength={500} />
      <div className="flex justify-end">
        <Button type="submit">Ajouter la fiche</Button>
      </div>
    </form>
  );
}

export function LearningView() {
  const { health } = useHealth();
  const entries = useJournal();
  const [isAdding, setIsAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [domain, setDomain] = useState('');
  const cards = entries.filter(({ kind }) => kind === 'card');
  const due = dueEntries(cards, health.today);
  const paths = entries.filter(({ kind, theme }) => kind === 'capacity' && theme === 'learning');
  const found = cards.filter(
    (card) => (!domain || card.fields.domain === domain) && matchesSearch(card, query),
  );
  const weak = cards.filter(({ fields }) => Number(fields.missed ?? 0) >= 2);
  return (
    <>
      <PageHeader title="Apprentissage" photo="auth">
        <Button onClick={() => setIsAdding(true)}>
          <Plus className="size-4" aria-hidden />
          Nouvelle fiche
        </Button>
        <NewEntryButton
          label="Nouvel apprentissage"
          title="Ce que je veux apprendre"
          variant="secondary"
          create={() => newEntry('capacity', 'learning', health.today)}
        />
      </PageHeader>
      <Review due={due} />
      <Card>
        <CardHeader title="Exercer son raisonnement" description="Logique et esprit critique" />
        <Quiz questions={REASONING} />
      </Card>
      {paths.length > 0 && (
        <Card>
          <CardHeader title="Mes apprentissages" />
          <EntryList entries={paths} />
        </Card>
      )}
      <Card>
        <CardHeader
          title="Ma bibliothèque"
          description={cards.length ? undefined : 'Vos fiches reviennent au bon moment pour durer'}
        />
        {cards.length ? (
          <>
            <div className="mb-3 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
              <SearchField
                label="Rechercher une fiche"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <SelectField
                label="Domaine"
                value={domain}
                onChange={(event) => setDomain(event.target.value)}
                options={[
                  { value: '', label: 'Tous' },
                  ...DOMAINS.map((value) => ({ value, label: value })),
                ]}
              />
            </div>
            {found.length ? (
              <EntryList entries={found} />
            ) : (
              <EmptyState title="Aucune fiche trouvée" />
            )}
          </>
        ) : (
          <EmptyState title="Aucune fiche">
            Notez une idée apprise aujourd’hui sous forme de question.
          </EmptyState>
        )}
      </Card>
      {weak.length > 0 && (
        <Disclosure title="À consolider" description="Fiches oubliées au moins deux fois">
          <Card>
            <EntryList entries={weak} />
          </Card>
        </Disclosure>
      )}
      <Dialog title="Nouvelle fiche" isOpen={isAdding} onClose={() => setIsAdding(false)}>
        <CardForm onDone={() => setIsAdding(false)} />
      </Dialog>
    </>
  );
}
