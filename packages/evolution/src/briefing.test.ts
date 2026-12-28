import { describe, expect, it } from 'vitest';
import {
  briefingDigest,
  briefingNews,
  briefingSentences,
  isFaithful,
  momentAt,
  type Briefing,
  type BriefingFact,
} from './index';

const fact = (key: string, values: Partial<BriefingFact> = {}): BriefingFact => ({
  key,
  label: key,
  value: '1',
  comment: null,
  tone: 'neutral',
  sentence: `Constat ${key}.`,
  isShared: true,
  ...values,
});

it('suit l’heure, et rattache le début de nuit à la veille', () => {
  expect([1, 7, 12, 18, 23].map((hour) => momentAt(hour).moment)).toEqual([
    'evening',
    'morning',
    'day',
    'evening',
    'evening',
  ]);
  expect(momentAt(1).isPreviousDay).toBe(true);
  expect(momentAt(23).isPreviousDay).toBe(false);
});

it('raconte d’abord ce qui mérite attention et tait ce qui n’a rien à dire', () => {
  const facts = [fact('a'), fact('b', { tone: 'watch' }), fact('c', { sentence: null })];
  expect(briefingSentences(facts)).toEqual(['Constat b.', 'Constat a.']);
});

it('signale ce qui est nouveau depuis la visite précédente du même moment', () => {
  const previous: Briefing = {
    date: '2026-12-28',
    moment: 'day',
    digest: briefingDigest([fact('pas'), fact('eau')]),
    model: null,
    text: '',
    news: [],
  };
  const facts = [fact('pas', { value: '2' }), fact('eau'), fact('sport')];
  expect(briefingNews(previous, '2026-12-28', 'day', facts)).toEqual(['pas', 'sport']);
  expect(briefingNews(previous, '2026-12-28', 'evening', facts)).toEqual([]);
  expect(briefingNews(undefined, '2026-12-28', 'day', facts)).toEqual([]);
});

describe('fidélité du texte', () => {
  const facts = ['Vous avez moins dormi que d’habitude.', 'Vous avez peu bu pour l’instant.'];
  it('accepte une reformulation', () => {
    expect(isFaithful('Votre nuit a été plus courte, et vous avez peu bu.', facts)).toBe(true);
  });
  it('refuse un sujet absent ou un sens inversé', () => {
    for (const text of [
      'Vous avez aussi fait du sport.',
      'Votre stress est élevé.',
      'Vous avez bien dormi.',
      'Vous avez suffisamment bu.',
      'Vous avez peu bu, avec des repas sains.',
      'Vous avez peu bu. }',
    ]) {
      expect(isFaithful(text, facts), text).toBe(false);
    }
  });
});
