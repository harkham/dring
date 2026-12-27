import { countWords, MIN_WORDS } from './score.ts';
import { findSituation } from './situations.ts';
import { criteria, type Message, type Report } from './types.ts';

export const normalize = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const same = (a: string, b: string) => normalize(a) === normalize(b);

/**
 * The report keeps only what can be checked: sentences that were really said, corrections that change something,
 * the five expected criteria. If the learner spoke too little, it gives neither a score nor weak points.
 */
export function cleanReport(report: Report, messages: Message[], known: string[]): Report {
  const mine = messages.filter((m) => m.role === 'user').map((m) => m.text);
  const spoken = mine.map((t) => ` ${normalize(t)} `);
  const said = (quote: string | null) =>
    !!quote && normalize(quote) !== '' && spoken.some((s) => s.includes(` ${normalize(quote)} `));
  const enough = countWords(mine.join(' ')) >= MIN_WORDS;

  const weak = (enough ? report.weakPoints : [])
    .map((p) => ({
      ...p,
      name: known.find((k) => same(k, p.name)) ?? p.name.trim(),
      situation: findSituation(p.situation ?? '')?.id,
    }))
    .filter((p, i, all) => p.name && all.findIndex((o) => same(o.name, p.name)) === i)
    .slice(0, 4);

  return {
    ...report,
    criteria: criteria.map((key) => {
      const c = report.criteria.find((x) => x.key === key);
      const score = enough && c?.score != null ? Math.min(10, Math.max(0, c.score)) : null;
      return { key, score, detail: c?.detail ?? '' };
    }),
    strengths: report.strengths.map((p) => ({ ...p, quote: said(p.quote) ? p.quote : null })),
    corrections: report.corrections.filter(
      (c, i, all) =>
        said(c.said) && !same(c.said, c.better) && all.findIndex((o) => same(o.said, c.said)) === i,
    ),
    weakPoints: weak,
    memory: (report.memory ?? [])
      .map((m) => m.trim())
      .filter(Boolean)
      .slice(0, 4),
    mastered: known.filter(
      (k) =>
        enough && report.mastered.some((r) => same(r, k)) && !weak.some((w) => same(w.name, k)),
    ),
  };
}
