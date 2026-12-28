import { describe, expect, it } from 'vitest';
import {
  describeEntry,
  dueEntries,
  entryTitle,
  evolutionReport,
  hasNumber,
  isAcceptable,
  isInDanger,
  matchesSearch,
  newestFirst,
  notYetRemembered,
  questionOfTheDay,
  QUESTIONS,
  REASONING,
  recallMemories,
  reviewCard,
  selectMemory,
  versionsOf,
  type PersonalEntry,
} from './index';

let count = 0;
const entry = (values: Partial<PersonalEntry> = {}): PersonalEntry => ({
  id: `id-${(count += 1)}`,
  kind: 'journal',
  theme: 'self',
  title: '',
  text: 'Une page',
  date: '2026-12-01',
  fields: {},
  notes: [],
  isOpen: true,
  isShared: false,
  reviewOn: null,
  ...values,
});
const note = (author: 'me' | 'assistant', text: string) => ({
  id: text,
  at: '2026-12-10T10:00:00Z',
  author,
  text,
});

describe('mémoire', () => {
  const conflict = entry({
    text: 'J’ai peur des conflits en réunion',
    isShared: true,
    date: '2026-01-05',
  });
  const secret = entry({ text: 'Un conflit en réunion, pour moi seul', date: '2026-12-20' });
  const trip = entry({ text: 'Voyage en montagne', isShared: true, date: '2026-12-15' });

  it('ne transmet jamais un écrit non partagé', () => {
    const found = selectMemory([conflict, secret, trip], 'conflits en réunion');
    expect(found).not.toContain(secret);
    expect(found).toHaveLength(2);
  });

  it('préfère le même sujet, puis la date', () => {
    const about = 'Encore un problème de conflits en réunion';
    expect(selectMemory([trip, conflict], about, { limit: 1 })).toEqual([conflict]);
    expect(selectMemory([trip, conflict], 'rien', { limit: 1 })).toEqual([trip]);
    expect(selectMemory([conflict], about, { excludeId: conflict.id })).toEqual([]);
  });

  it('ne présente pas une réponse de l’assistant comme un fait', () => {
    const described = describeEntry(
      entry({
        title: 'Titre',
        fields: { lessons: 'Écouter' },
        kind: 'situation',
        notes: [note('me', 'Mieux'), note('assistant', 'Hypothèse')],
      }),
      1000,
    );
    expect(described).toContain('Ce que j’en retiens : Écouter');
    expect(described).toContain('Ajout du 2026-12-10 : Mieux');
    expect(described).not.toContain('Hypothèse');
    expect(describeEntry(trip, 10)).toHaveLength(11);
  });

  it('ressort un souvenir proche, sauf dépassé ou dont l’échange n’est plus partagé', () => {
    const source = entry({ kind: 'dialogue', text: 'Mon projet de restaurant', isShared: true });
    const memory = entry({
      kind: 'memory',
      text: 'Je veux ouvrir un restaurant',
      isShared: true,
      fields: { from: source.id },
    });
    const about = 'Faut-il garder mes projets de restaurants ?';
    expect(recallMemories([source, memory], about, 'autre')).toEqual([memory]);
    expect(recallMemories([source, memory], 'La météo du jour', 'autre')).toEqual([]);
    expect(recallMemories([source, memory], about, source.id)).toEqual([]);
    expect(recallMemories([source, { ...memory, isOpen: false }], about, 'autre')).toEqual([]);
    expect(recallMemories([{ ...source, isShared: false }, memory], about, 'autre')).toEqual([]);
    expect(notYetRemembered([memory], ['je veux ouvrir un RESTAURANT', 'Autre', 'Autre'])).toEqual([
      'Autre',
    ]);
  });

  it('cherche sans accents ni casse, ajouts compris', () => {
    const item = entry({ text: 'Écouter mieux', notes: [note('me', 'Réunion apaisée')] });
    expect(matchesSearch(item, 'ecouter REUNION')).toBe(true);
    expect(matchesSearch(item, 'voyage')).toBe(false);
  });
});

describe('sécurité', () => {
  it('reconnaît une détresse sans confondre avec une expression courante', () => {
    for (const text of ['J’ai envie de mourir', 'Je pense au suicide', 'en finir avec ma vie']) {
      expect(isInDanger(text), text).toBe(true);
    }
    expect(isInDanger('Je meurs de faim et je veux en finir avec ce dossier')).toBe(false);
  });

  it('écarte un diagnostic, un médicament ou un chiffre', () => {
    expect(isAcceptable('Vous souffrez d’un trouble anxieux')).toBe(false);
    expect(isAcceptable('Un médicament aiderait')).toBe(false);
    expect(isAcceptable('Vous semblez inquiet de cette réunion')).toBe(true);
    expect(hasNumber('Récupération de 60')).toBe(true);
    expect(hasNumber('Une bonne récupération')).toBe(false);
  });
});

describe('dans le temps', () => {
  it('espace les révisions et revient au lendemain après un oubli', () => {
    let card = entry({ kind: 'card', reviewOn: '2026-12-01' });
    const gaps = [];
    for (let i = 0; i < 4; i += 1) {
      card = reviewCard(card, true, '2026-12-01');
      gaps.push(card.fields.interval);
    }
    expect(gaps).toEqual(['1', '2', '5', '12']);
    const missed = reviewCard(card, false, '2026-12-01');
    expect(missed).toMatchObject({
      reviewOn: '2026-12-02',
      fields: { interval: '0', missed: '1' },
    });
    expect(
      reviewCard({ ...card, fields: { interval: '300' } }, true, '2026-12-01').fields.interval,
    ).toBe('365');
  });

  it('rappelle ce qui est échu, sauf une fiche archivée', () => {
    const late = entry({ kind: 'decision', isOpen: false, reviewOn: '2026-12-02' });
    const archived = entry({ kind: 'card', isOpen: false, reviewOn: '2026-12-01' });
    const later = entry({ reviewOn: '2027-01-01' });
    const first = entry({ kind: 'card', reviewOn: '2026-12-01' });
    expect(dueEntries([late, archived, later, first, entry()], '2026-12-28')).toEqual([
      first,
      late,
    ]);
  });

  it('conserve les réponses successives et propose une question stable dans la journée', () => {
    const answers = [
      entry({ kind: 'answer', fields: { key: 'self.values' } }),
      entry({ kind: 'answer', fields: { key: 'self.fears' } }),
    ];
    expect(versionsOf(answers, 'answer', 'self.values')).toEqual([answers[0]]);
    expect(questionOfTheDay('2026-12-28')).toBe(questionOfTheDay('2026-12-28'));
    expect(questionOfTheDay('2026-12-28')).not.toBe(questionOfTheDay('2026-12-29'));
    expect(new Set(QUESTIONS.map(({ id }) => id)).size).toBe(QUESTIONS.length);
  });

  it('relit une période sans la noter', () => {
    const decision = entry({
      kind: 'decision',
      isOpen: false,
      fields: { choice: 'Oui', actual: 'Bien' },
    });
    const lived = entry({ kind: 'experience', isOpen: false, fields: { learned: 'Oser' } });
    const calm = entry({ kind: 'situation', isOpen: false });
    const capacity = entry({
      kind: 'capacity',
      date: '2026-01-01',
      notes: [note('me', 'J’ai tenu'), note('assistant', 'Bravo')],
    });
    const old = entry({ date: '2025-01-01' });
    const report = evolutionReport(
      [decision, lived, calm, capacity, old],
      '2026-12-01',
      '2026-12-31',
    );
    expect(report.counts).toEqual({ decision: 1, experience: 1, situation: 1 });
    expect(report.lessons.map(({ text }) => text)).toEqual(['Bien', 'Oser']);
    expect(report.observations.map(({ text }) => text)).toEqual(['J’ai tenu']);
    expect([report.decisions, report.experiences, report.closed]).toEqual([
      [decision],
      [lived],
      [calm],
    ]);
  });

  it('trie et nomme les écrits', () => {
    const [older, newer] = [entry({ date: '2026-01-01' }), entry({ date: '2026-02-01', text: '' })];
    expect([older, newer].sort(newestFirst)).toEqual([newer, older]);
    expect(entryTitle(older)).toBe('Une page');
    expect(entryTitle(newer)).toBe('Journal');
  });
});

it('chaque exercice de raisonnement a une bonne réponse parmi ses choix', () => {
  for (const { choices, answer } of REASONING) expect(choices[answer]).toBeTruthy();
});
