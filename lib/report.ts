import { countWords, MIN_WORDS } from './score.ts';
import { findSituation } from './situations.ts';
import { isPointKey, type PointKey } from './syllabus.ts';
import { criteria, type Fix, type Message, type Report } from './types.ts';

/** What the AI answers, before anything is checked. A point outside the list is written "none". */
export type RawReport = Omit<Report, 'corrections' | 'weakPoints' | 'used'> & {
  corrections: (Omit<Fix, 'point'> & { point: string })[];
  weakPoints: { point: string; detail: string; situation: string }[];
  used: { point: string; quotes: string[] }[];
};
/** The second reading: one line per correction and per point used well, in the same order. */
export type Proof = {
  corrections: { ok: boolean; point: string }[];
  used: { ok: boolean }[];
};

export const normalize = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const same = (a: string, b: string) => normalize(a) === normalize(b);

/** Keeps only what the learner really said, and the corrections that change something. */
export function groundReport(report: RawReport, messages: Message[]): RawReport {
  const spoken = messages.filter((m) => m.role === 'user').map((m) => ` ${normalize(m.text)} `);
  const said = (quote: string | null) =>
    !!quote && normalize(quote) !== '' && spoken.some((s) => s.includes(` ${normalize(quote)} `));
  return {
    ...report,
    strengths: report.strengths.map((p) => ({ ...p, quote: said(p.quote) ? p.quote : null })),
    corrections: report.corrections.filter(
      (c, i, all) =>
        said(c.said) && !same(c.said, c.better) && all.findIndex((o) => same(o.said, c.said)) === i,
    ),
    used: report.used
      .map((u) => ({
        ...u,
        quotes: u.quotes.filter(
          (q, i, all) => said(q) && all.findIndex((other) => same(other, q)) === i,
        ),
      }))
      .filter((u) => u.quotes.length),
  };
}

/** Drops what the second reading does not confirm, and files a correction under the point it names. */
export const applyProof = (report: RawReport, proof: Proof): RawReport => ({
  ...report,
  corrections: report.corrections.flatMap((c, i) => {
    const line = proof.corrections[i];
    return !line ? [c] : line.ok ? [{ ...c, point: line.point }] : [];
  }),
  used: report.used.filter((_, i) => proof.used[i]?.ok ?? true),
});

/**
 * The weak points are counted here from the corrections, never taken from the AI: each one has its sentences. If the
 * learner spoke too little, the report gives neither a score nor any point.
 */
export function cleanReport(
  raw: RawReport,
  messages: Message[],
  /** The points on which this person has already made a mistake. */
  known: PointKey[],
): Report {
  const report = groundReport(raw, messages);
  const enough =
    countWords(
      messages
        .filter((m) => m.role === 'user')
        .map((m) => m.text)
        .join(' '),
    ) >= MIN_WORDS;
  const corrections = report.corrections.map(({ point, ...c }) => ({
    ...c,
    ...(isPointKey(point) && { point }),
  }));
  const missed = [...new Set(corrections.flatMap((c) => (c.point ? [c.point] : [])))];
  const times = (key: PointKey) => corrections.filter((c) => c.point === key).length;

  return {
    ...report,
    criteria: criteria.map((key) => {
      const c = report.criteria.find((x) => x.key === key);
      const score = enough && c?.score != null ? Math.min(10, Math.max(0, c.score)) : null;
      return { key, score, detail: c?.detail ?? '' };
    }),
    corrections,
    weakPoints: (enough ? missed : [])
      .map((key) => {
        const about = report.weakPoints.find((p) => p.point === key);
        return {
          key,
          times: times(key),
          detail: about?.detail.trim() ?? '',
          situation: findSituation(about?.situation ?? '')?.id,
        };
      })
      .sort((a, b) => b.times - a.times),
    memory: (report.memory ?? [])
      .map((m) => m.trim())
      .filter(Boolean)
      .slice(0, 4),
    used: (enough ? report.used : []).flatMap(({ point: key, quotes }, i, all) =>
      isPointKey(key) &&
      !missed.includes(key) &&
      all.findIndex((u) => u.point === key) === i &&
      // Once can be luck: a point that caused trouble has to come out right twice.
      quotes.length >= (known.includes(key) ? 2 : 1)
        ? [{ key, quotes: quotes.slice(0, 3) }]
        : [],
    ),
  };
}
