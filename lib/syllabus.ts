import type { Category, Cefr, Level, PointState } from './types.ts';

/** "covers" settles, for the AI, what could be filed in two places. */
type Entry = [level: Exclude<Level, 'A1'>, category: Category, covers?: string];

/**
 * The points of English that Dring follows, each at the level where it is usually expected in conversation. A fixed list,
 * so that one mistake never goes by two names, and so that it is clear what the next level takes. Names: lib/words.
 */
const entries = {
  articles: ['A2', 'grammar', 'a, an, the missing, extra or wrong, also before a job'],
  'much-many': ['A2', 'grammar', 'also a few, a little'],
  'third-person': [
    'A2',
    'grammar',
    'the -s after he, she, it or one person, also does, doesn’t and has, but not is; and an -s where there should be none',
  ],
  'present-forms': [
    'A2',
    'grammar',
    'simple or continuous, and present forms built wrong such as "it is start"',
  ],
  questions: ['A2', 'grammar', 'the order of words and do, does, did in a question'],
  negatives: [
    'A2',
    'grammar',
    'didn’t, don’t with the wrong form after it, or no helper at all; but "he don’t" is third-person',
  ],
  'past-simple': [
    'A2',
    'grammar',
    'a finished event told with the present, with a wrong past form, or with have done next to yesterday or last week',
  ],
  'be-have': [
    'A2',
    'grammar',
    'be where have is needed or the opposite: age, hunger, "I am agree"',
  ],
  'time-prepositions': ['A2', 'grammar'],
  'place-prepositions': ['A2', 'grammar', 'also "go to home"'],
  pronouns: ['A2', 'grammar'],
  possession: ['A2', 'grammar'],
  comparing: ['A2', 'grammar', 'more, -er, than, the most'],
  'will-going-to': ['A2', 'grammar'],
  'there-is': ['A2', 'grammar'],
  adjectives: ['A2', 'grammar', 'an adjective after its noun or with an -s'],
  'word-order': ['A2', 'grammar', 'only when no other point explains the order'],
  'some-any': ['A2', 'grammar'],

  'present-perfect': [
    'B1',
    'grammar',
    'a past that goes on or still counts now, said with the present or the past simple',
  ],
  'for-since': ['B1', 'grammar', 'only the choice between for, since and ago'],
  'past-continuous': ['B1', 'grammar'],
  'if-future': ['B1', 'grammar', 'will after if or when'],
  'if-imaginary': ['B1', 'grammar', 'if I had, I would: about now or later'],
  modals: ['B1', 'grammar', 'also "to" after can, must, should'],
  'used-to': ['B1', 'grammar', 'also be used to and get used to'],
  'ing-or-to': [
    'B1',
    'grammar',
    'the form after another verb, also after a preposition and after "look forward to"',
  ],
  relatives: ['B1', 'grammar'],
  uncountable: ['B1', 'grammar', 'an advice, informations, a news'],
  'verb-prepositions': [
    'B1',
    'vocabulary',
    'a preposition wrong, missing or extra after a verb: "explain me", "discuss about"',
  ],
  'adjective-prepositions': ['B1', 'vocabulary'],
  'bored-boring': ['B1', 'vocabulary'],
  'false-friends': ['B1', 'vocabulary'],
  'do-make': ['B1', 'vocabulary'],
  'say-tell': ['B1', 'vocabulary'],
  'phrasal-verbs': ['B1', 'vocabulary'],
  'linking-ideas': ['B1', 'phrasing'],
  'polite-requests': ['B1', 'phrasing'],
  'word-for-word': [
    'B1',
    'phrasing',
    'a turn of phrase copied from another language, only when no other point explains it',
  ],

  'perfect-continuous': ['B2', 'grammar'],
  'past-perfect': ['B2', 'grammar'],
  'if-past': ['B2', 'grammar', 'if about the past: if I had known, I would have'],
  passive: ['B2', 'grammar'],
  'reported-speech': ['B2', 'grammar'],
  'indirect-questions': ['B2', 'grammar'],
  'modals-past': ['B2', 'grammar'],
  deduction: ['B2', 'grammar'],
  'make-let-get': ['B2', 'grammar', 'also want someone to, would like someone to'],
  wish: ['B2', 'grammar'],
  'so-such': ['B2', 'grammar'],
  contrast: ['B2', 'phrasing'],
  'softening-opinions': ['B2', 'phrasing'],
  collocations: ['B2', 'vocabulary', 'words that do not go together, such as "do a mistake"'],
  'precise-words': ['B2', 'vocabulary', 'a vague word where a common precise one exists'],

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
