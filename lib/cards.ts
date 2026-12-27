import { normalizeAnswer } from './answers.ts';
import { diffWords } from './diff.ts';
import type { PointKey } from './syllabus.ts';
import type { Message, Report } from './types.ts';

const DAY = 86_400_000;
/** Days before a sentence comes back, after each time it was known. Once past the last one, it is learnt. */
export const steps = [1, 3, 7, 21];
/** A review takes about two minutes; the rest waits for the next day. */
export const PER_REVIEW = 10;

/** Known: it comes back later each time. Not known: it starts again tomorrow. */
export function nextStep(step: number, right: boolean, now: number) {
  const next = right ? step + 1 : 0;
  // An hour less, so that reviewing a little earlier than the day before still works.
  return { step: next, dueAt: next < steps.length ? now + steps[next] * DAY - 3_600_000 : null };
}

export type NewCard = { kind: 'fix' | 'phrase'; front: string; back: string; note: string };

/**
 * What is worth remembering from a call: the first corrections and phrases, which are the most useful ones. The
 * sentences that no lesson will take care of come first.
 */
export const cardsOf = (report: Report, habits: PointKey[] = []): NewCard[] => [
  ...[false, true]
    .flatMap((habit) =>
      report.corrections.filter((c) => habit === (!!c.point && habits.includes(c.point))),
    )
    .slice(0, 5)
    .map((c) => ({ kind: 'fix' as const, front: c.said, back: c.better, note: c.why })),
  ...report.phrases
    .slice(0, 3)
    .map((p) => ({ kind: 'phrase' as const, front: p.meaning, back: p.text, note: p.example })),
];

const plain = (s: string) => normalizeAnswer(s.replace(/…|\.{2,}/g, ' '));

/** Did the learner use this phrase while speaking? "I would rather…" is found inside a longer sentence. */
export const used = (phrase: string, messages: Message[]) =>
  plain(phrase) !== '' &&
  messages.some((m) => m.role === 'user' && ` ${plain(m.text)} `.includes(` ${plain(phrase)} `));

/**
 * Did the learner say what was corrected? Every piece that changed must be there, next to a word it goes with, so that
 * "for" alone is not enough. The rest of the sentence is free.
 */
export function placed(said: string, better: string, messages: Message[]) {
  const pieces = diffWords(said, better);
  const last = (s: string | undefined) => s?.split(' ').at(-1) ?? '';
  const first = (s: string | undefined) => s?.split(' ')[0] ?? '';
  const wanted = pieces.flatMap((p, i) => {
    if (p.from === p.to) return [];
    const [before, after] = [last(pieces[i - 1]?.to), first(pieces[i + 1]?.to)];
    const ways = p.to
      ? [before && `${before} ${p.to}`, after && `${p.to} ${after}`]
      : [before && after && `${before} ${after}`];
    const real = ways.filter(Boolean).map(plain);
    return [real.length ? real : [plain(better)]];
  });
  return (
    wanted.length > 0 &&
    messages.some((m) => {
      const text = ` ${plain(m.text)} `;
      return m.role === 'user' && wanted.every((ways) => ways.some((w) => text.includes(` ${w} `)));
    })
  );
}
