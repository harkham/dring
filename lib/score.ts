import { type Cefr, type Criterion, type Level, levels, type Report } from './types.ts';

/** What each score means: the same scale for every call, so that the curve makes sense. */
export const scale: [min: number, cefr: Cefr][] = [
  [0, 'A1'],
  [25, 'A2'],
  [45, 'B1'],
  [65, 'B2'],
  [85, 'C1'],
  [95, 'C2'],
];

const weights: Record<Criterion, number> = {
  grammar: 3,
  vocabulary: 3,
  fluency: 2,
  comprehension: 1,
  interaction: 1,
};

/** Below this, a score would mean nothing. */
export const MIN_WORDS = 40;

export const cefrOf = (score: number): Cefr => scale.findLast(([min]) => score >= min)![1];

/** Out of 100: the weighted mean of the criteria, computed here and not by the AI. Grammar and vocabulary are required. */
export function overallScore(report: Report | null): number | null {
  if (!report) return null;
  const known = report.criteria.filter((c) => c.score !== null);
  if (!['grammar', 'vocabulary'].every((k) => known.some((c) => c.key === k))) return null;
  const weight = known.reduce((sum, c) => sum + weights[c.key], 0);
  const total = known.reduce((sum, c) => sum + c.score! * weights[c.key], 0);
  return Math.round((total / weight) * 10);
}

export const countWords = (text: string) =>
  text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;

/**
 * The level at which partners should speak, from the last three scored reports (most recent first).
 * Understanding counts as much as all the rest: you can follow a language well before you speak it well.
 */
export function partnerLevel(reports: (Report | null)[]): Level | null {
  const marks = reports
    .flatMap((r) => {
      const score = overallScore(r);
      if (score === null) return [];
      const heard = r!.criteria.find((c) => c.key === 'comprehension')?.score;
      return [heard == null ? score : (score + heard * 10) / 2];
    })
    .slice(0, 3);
  if (!marks.length) return null;
  const cefr = cefrOf(marks.reduce((a, b) => a + b, 0) / marks.length);
  return levels.find((l) => l === cefr) ?? 'C1';
}
