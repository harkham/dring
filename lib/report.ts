import { isHabit } from './points.ts';
import { countWords, MIN_WORDS } from './score.ts';
import { isPointKey, type PointKey, syllabus } from './syllabus.ts';
import { criteria, type Fix, type Message, type Point, type Report } from './types.ts';

/* What the AI answers, before anything is checked. A point outside the list is written "none". */

type RawFix = Omit<Fix, 'point'> & { point: string };
type RawUse = { point: string; quotes: string[] };
/** One entry per answer of the learner, so that none is skipped. */
export type Mistakes = { answers: { number: number; corrections: RawFix[] }[]; right: RawUse[] };
export type Appraisal = Pick<Report, 'criteria' | 'strengths' | 'phrases' | 'story'> & {
  used: RawUse[];
  memory: string[];
};
export type Findings = { corrections: RawFix[]; used: RawUse[]; strengths: Report['strengths'] };
/** The second reading: one line per correction and per point, in the same order. */
export type Proof = {
  corrections: { ok: boolean; better: string; point: string }[];
  used: { wrong: string[] }[];
};
export type Summary = {
  verdict: string;
  summary: string;
  points: { point: string; detail: string }[];
  tip: string;
};

export const normalize = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    // "it is... is late": a word said twice in a row is a hesitation.
    .replace(/(?<!\S)(\S+)(?: \1)+(?!\S)/gu, '$1');
const same = (a: string, b: string) => normalize(a) === normalize(b);
const within = (part: string, whole: string) =>
  ` ${normalize(whole)} `.includes(` ${normalize(part)} `);

/** Puts both answers together, with one entry per point. */
export function merge(mistakes: Mistakes, appraisal: Appraisal): Findings {
  const uses = [...mistakes.right, ...appraisal.used];
  return {
    corrections: mistakes.answers.flatMap((a) => a.corrections),
    used: [...new Set(uses.map((u) => u.point))].map((point) => ({
      point,
      quotes: uses.filter((u) => u.point === point).flatMap((u) => u.quotes),
    })),
    strengths: appraisal.strengths,
  };
}

/** Keeps only what the learner really said, and the corrections that change something. */
export function ground(findings: Findings, messages: Message[]): Findings {
  const mine = messages.filter((m) => m.role === 'user').map((m) => m.text);
  const said = (quote: string | null) =>
    !!quote && normalize(quote) !== '' && mine.some((text) => within(quote, text));
  const times = (quote: string) =>
    mine.reduce(
      (n, text) => n + ` ${normalize(text)} `.split(` ${normalize(quote)} `).length - 1,
      0,
    );
  const corrections = findings.corrections.filter(
    (c, i, all) =>
      said(c.said) &&
      !same(c.said, c.better) &&
      // The same words can be wrong twice, but no more often than they were said.
      all.slice(0, i).filter((o) => same(o.said, c.said) && same(o.better, c.better)).length <
        times(c.said),
  );
  return {
    corrections,
    strengths: findings.strengths.map((p) => ({ ...p, quote: said(p.quote) ? p.quote : null })),
    used: findings.used
      .map(({ point, quotes }) => ({
        point,
        quotes: quotes
          .filter(
            (q) =>
              said(q) &&
              // Not a sentence that was corrected on this very point.
              !corrections.some(
                (c) => c.point === point && (within(c.said, q) || within(q, c.said)),
              ),
          )
          // Neither twice the same extract, nor one inside the other.
          .filter(
            (q, i, all) => !all.some((o, j) => j !== i && within(q, o) && (!same(q, o) || j < i)),
          ),
      }))
      .filter((u) => u.quotes.length),
  };
}

/** Drops what the second reading does not confirm, repairs the wording it repairs, and files a correction under the point it names. */
export const applyProof = (findings: Findings, proof: Proof): Findings => ({
  ...findings,
  corrections: findings.corrections.flatMap((c, i) => {
    const line = proof.corrections[i];
    if (!line) return [c];
    const better = line.better.trim() || c.better;
    return line.ok && !same(c.said, better) ? [{ ...c, better, point: line.point }] : [];
  }),
  used: findings.used
    .map((u, i) => ({
      ...u,
      quotes: u.quotes.filter((q) => !proof.used[i]?.wrong.some((x) => same(x, q))),
    }))
    .filter((u) => u.quotes.length),
});

/** The most useful first: what comes back most, then the most basic, with a sentence of each point before the second one. */
export function byUse(corrections: Fix[]): Fix[] {
  const times = (c: Fix) => (c.point ? corrections.filter((o) => o.point === c.point).length : 0);
  const level = (c: Fix) => (c.point ? syllabus[c.point][0] : 'Z');
  const turn = (c: Fix) =>
    c.point ? corrections.filter((o) => o.point === c.point).indexOf(c) : 0;
  return [...corrections].sort(
    (a, b) =>
      Math.min(turn(a), 1) - Math.min(turn(b), 1) ||
      times(b) - times(a) ||
      level(a).localeCompare(level(b)),
  );
}

/**
 * Everything that can be counted is counted here, never taken from the AI. If the learner spoke too little, the report
 * gives neither a score nor any point.
 */
export function assemble(
  appraisal: Appraisal,
  findings: Findings,
  messages: Message[],
  /** The points on which this person has already made a mistake. */
  known: PointKey[],
): Report {
  const mine = messages.filter((m) => m.role === 'user').map((m) => m.text);
  const enough = countWords(mine.join(' ')) >= MIN_WORDS;
  const corrections = byUse(
    findings.corrections.map(({ point, ...c }) => ({ ...c, ...(isPointKey(point) && { point }) })),
  );
  const missed = [...new Set(corrections.flatMap((c) => (c.point ? [c.point] : [])))];
  const quotesOf = (key: PointKey) => findings.used.find((u) => u.point === key)?.quotes ?? [];

  return {
    verdict: '',
    summary: '',
    criteria: criteria.map((key) => {
      const c = appraisal.criteria.find((x) => x.key === key);
      const score = enough && c?.score != null ? Math.min(10, Math.max(0, c.score)) : null;
      return { key, score, detail: c?.detail ?? '' };
    }),
    strengths: findings.strengths,
    corrections,
    weakPoints: (enough ? missed : []).map((key) => ({
      key,
      times: corrections.filter((c) => c.point === key).length,
      quotes: quotesOf(key),
      detail: '',
    })),
    used: (enough ? findings.used : [])
      .flatMap(({ point: key, quotes }) =>
        isPointKey(key) && !missed.includes(key) ? [{ key, quotes }] : [],
      )
      // What used to cause trouble is the best news.
      .sort((a, b) => Number(known.includes(b.key)) - Number(known.includes(a.key))),
    focus: null,
    phrases: appraisal.phrases,
    ...(appraisal.story && { story: appraisal.story }),
    memory: appraisal.memory
      .map((m) => m.trim())
      .filter(Boolean)
      .slice(0, 4),
  };
}

/** The one thing to work on after this call: a habit if there is one, the most frequent, then the most basic. */
export function focusOf(report: Report, points: Pick<Point, 'key' | 'times'>[]): PointKey | null {
  const before = (key: PointKey) => points.find((p) => p.key === key)?.times ?? 0;
  return (
    report.weakPoints
      .filter((p) => isHabit({ times: p.times + before(p.key) }))
      .sort(
        (a, b) =>
          b.times - a.times ||
          before(b.key) - before(a.key) ||
          syllabus[a.key][0].localeCompare(syllabus[b.key][0]),
      )[0]?.key ?? null
  );
}
