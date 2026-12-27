import { KnownError } from './errors.ts';
import type { Exercise, LessonContent } from './types.ts';

const contractions: [RegExp, string][] = [
  [/\bwon't\b/g, 'will not'],
  [/\bcan't\b/g, 'can not'],
  [/\bcannot\b/g, 'can not'],
  [/n't\b/g, ' not'],
  [/'m\b/g, ' am'],
  [/'re\b/g, ' are'],
  [/'ve\b/g, ' have'],
  [/'ll\b/g, ' will'],
];

/** The base form given after a sentence: "I ___ here (be)." */
export const withoutHint = (sentence: string) => sentence.replace(/\s*[([][^)\]]*[)\]]/g, '');

/** "I've" and "I have" are the same; case, punctuation and the shape of apostrophes do not count. */
export function normalizeAnswer(s: string) {
  let out = s.toLowerCase().replace(/[’‘`]/g, "'");
  for (const [from, to] of contractions) out = out.replace(from, to);
  return out
    .replace(/[^\p{L}\p{N}' ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isRight(exercise: Exercise, answer: string) {
  const given = normalizeAnswer(answer);
  if (!given) return false;
  if (exercise.answers.some((r) => normalizeAnswer(r) === given)) return true;
  // Instead of the missing word alone, they may have written the whole sentence.
  return (
    exercise.type === 'gap' &&
    [exercise.sentence, withoutHint(exercise.sentence)].some((sentence) =>
      exercise.answers.some((r) => normalizeAnswer(sentence.replace('___', r)) === given),
    )
  );
}

function usable(e: Exercise) {
  if (!e.answers.some((r) => normalizeAnswer(r)) || !e.sentence.trim()) return false;
  if (e.type === 'choice')
    return e.options.length >= 2 && e.options.filter((o) => isRight(e, o)).length === 1;
  return e.type !== 'gap' || e.sentence.split('___').length === 2;
}

/** The second reading of a lesson: is each rule true, and what does someone else answer to each question? */
export type LessonProof = {
  rules: { verdict: 'keep' | 'rewrite' | 'drop'; text: string | null }[];
  solutions: { right: string[] }[];
};

/**
 * Drops what the second reading does not confirm: a false rule, a question with two good options, an expected answer
 * that nobody else finds. Good answers that had been forgotten are added.
 */
export function proofLesson(content: LessonContent, proof: LessonProof): LessonContent {
  const rules = content.rules.flatMap((rule, i) => {
    const { verdict = 'keep', text = null } = proof.rules[i] ?? {};
    if (verdict === 'drop') return [];
    return [verdict === 'rewrite' && text?.trim() ? { ...rule, text: text.trim() } : rule];
  });
  if (!rules.length) throw new KnownError('lessonPoor');
  const same = (a: string, b: string) => normalizeAnswer(a) === normalizeAnswer(b);
  return {
    ...content,
    rules,
    exercises: content.exercises.flatMap((e, i) => {
      const right = proof.solutions[i]?.right;
      if (!right) return [e];
      if (e.type === 'choice')
        return e.options.every((o) => right.some((r) => same(r, o)) === isRight(e, o)) ? [e] : [];
      if (e.type === 'gap') {
        const more = right.filter((r) => !isRight(e, r));
        return more.length < right.length ? [{ ...e, answers: [...e.answers, ...more] }] : [];
      }
      const answers = e.answers.filter((a) => right.some((r) => same(r, a)));
      return answers.length ? [{ ...e, answers }] : [];
    }),
  };
}

/** Drops exercises without a clear answer and shuffles the options, which the AI often puts in the same order. */
export function cleanLesson(content: LessonContent, random = Math.random): LessonContent {
  const exercises = content.exercises
    .map((e) => ({ ...e, sentence: e.sentence.replace(/_{2,}/g, '___') }))
    .filter(usable)
    .map((e) => {
      const options = [...e.options];
      for (let i = options.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [options[i], options[j]] = [options[j], options[i]];
      }
      return { ...e, options };
    });
  if (exercises.length < 5) throw new KnownError('lessonPoor');
  return { ...content, exercises };
}
