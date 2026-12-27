import type { Category, Cefr, Level, PointState } from './types.ts';

type Entry = [level: Exclude<Level, 'A1'>, category: Category];

/**
 * The points of English that Dring follows, each at the level where it is usually expected in conversation. A fixed list,
 * so that one mistake never goes by two names, and so that it is clear what the next level takes. Names: lib/words.
 */
const entries = {
  articles: ['A2', 'grammar'],
  'much-many': ['A2', 'grammar'],
  'third-person': ['A2', 'grammar'],
  'present-forms': ['A2', 'grammar'],
  questions: ['A2', 'grammar'],
  negatives: ['A2', 'grammar'],
  'past-simple': ['A2', 'grammar'],
  'be-have': ['A2', 'grammar'],
  'time-prepositions': ['A2', 'grammar'],
  'place-prepositions': ['A2', 'grammar'],
  pronouns: ['A2', 'grammar'],
  possession: ['A2', 'grammar'],
  comparing: ['A2', 'grammar'],
  'will-going-to': ['A2', 'grammar'],
  'there-is': ['A2', 'grammar'],
  adjectives: ['A2', 'grammar'],
  'word-order': ['A2', 'grammar'],
  'some-any': ['A2', 'grammar'],

  'present-perfect': ['B1', 'grammar'],
  'for-since': ['B1', 'grammar'],
  'past-continuous': ['B1', 'grammar'],
  'if-future': ['B1', 'grammar'],
  'if-imaginary': ['B1', 'grammar'],
  modals: ['B1', 'grammar'],
  'used-to': ['B1', 'grammar'],
  'ing-or-to': ['B1', 'grammar'],
  relatives: ['B1', 'grammar'],
  uncountable: ['B1', 'grammar'],
  'verb-prepositions': ['B1', 'vocabulary'],
  'adjective-prepositions': ['B1', 'vocabulary'],
  'bored-boring': ['B1', 'vocabulary'],
  'false-friends': ['B1', 'vocabulary'],
  'do-make': ['B1', 'vocabulary'],
  'say-tell': ['B1', 'vocabulary'],
  'phrasal-verbs': ['B1', 'vocabulary'],
  'linking-ideas': ['B1', 'phrasing'],
  'polite-requests': ['B1', 'phrasing'],
  'word-for-word': ['B1', 'phrasing'],

  'perfect-continuous': ['B2', 'grammar'],
  'past-perfect': ['B2', 'grammar'],
  'if-past': ['B2', 'grammar'],
  passive: ['B2', 'grammar'],
  'reported-speech': ['B2', 'grammar'],
  'indirect-questions': ['B2', 'grammar'],
  'modals-past': ['B2', 'grammar'],
  deduction: ['B2', 'grammar'],
  'make-let-get': ['B2', 'grammar'],
  wish: ['B2', 'grammar'],
  'so-such': ['B2', 'grammar'],
  contrast: ['B2', 'phrasing'],
  'softening-opinions': ['B2', 'phrasing'],
  collocations: ['B2', 'vocabulary'],
  'precise-words': ['B2', 'vocabulary'],

  'future-perfect': ['C1', 'grammar'],
  'if-mixed': ['C1', 'grammar'],
  'participle-clauses': ['C1', 'grammar'],
  emphasis: ['C1', 'grammar'],
  idioms: ['C1', 'vocabulary'],
  register: ['C1', 'phrasing'],
  'holding-the-floor': ['C1', 'phrasing'],
} satisfies Record<string, Entry>;

export type PointKey = keyof typeof entries;
export const syllabus: Record<PointKey, Entry> = entries;
export const pointKeys = Object.keys(entries) as PointKey[];
export const isPointKey = (key: unknown): key is PointKey =>
  typeof key === 'string' && Object.hasOwn(entries, key);

export type Goal = {
  level: Level;
  /** "new": never heard in a call yet. */
  steps: { key: PointKey; id: number | null; state: 'ok' | 'work' | 'new' }[];
  /** Of the points of this level alone: how many are already used correctly, and how many there are. */
  ok: number;
  total: number;
};

/** What the next level takes, and the habits still left from the levels below. */
export function goalFrom(
  current: Cefr,
  points: { id: number; key: PointKey; state: PointState }[],
): Goal {
  const next: Record<Cefr, Level> = { A1: 'A2', A2: 'B1', B1: 'B2', B2: 'C1', C1: 'C1', C2: 'C1' };
  const level = next[current];
  const steps = pointKeys.flatMap((key) => {
    const point = points.find((p) => p.key === key);
    const state = !point ? 'new' : point.state === 'mastered' ? 'ok' : 'work';
    const left =
      syllabus[key][0] < level && (point?.state === 'learning' || point?.state === 'to_check');
    return syllabus[key][0] === level || left
      ? [{ key, id: point?.id ?? null, state } as const]
      : [];
  });
  const order = { work: 0, new: 1, ok: 2 };
  return {
    level,
    steps: steps.sort((a, b) => order[a.state] - order[b.state]),
    ok: steps.filter((s) => s.state === 'ok').length,
    total: pointKeys.filter((key) => syllabus[key][0] === level).length,
  };
}
