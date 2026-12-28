import { askJson, secondReading } from './codex.ts';
import type { Language } from './language.ts';
import {
  appraisalPrompt,
  appraisalSchema,
  listenedSchema,
  mistakesPrompt,
  mistakesSchema,
  proofPrompt,
  proofSchema,
  summaryPrompt,
  summarySchema,
} from './prompts.ts';
import {
  type Appraisal,
  applyProof,
  assemble,
  type Findings,
  focusOf,
  ground,
  type Mistakes,
  merge,
  type Proof,
  type Summary,
} from './report.ts';
import type { PointKey } from './syllabus.ts';
import type { Message, Point, Report, Talk } from './types.ts';

/**
 * From the transcript to the report. One question at a time gives better answers than all of them at once:
 * the mistakes, sentence by sentence, and what is worth of the whole, side by side; then a second reading by someone else;
 * then the counts, made here; and last the words, written from what was confirmed only.
 */
export async function analyse(
  talk: Talk,
  title: string,
  messages: Message[],
  points: Pick<Point, 'key' | 'seen' | 'times' | 'record'>[],
  language: Language,
): Promise<Report> {
  const known: PointKey[] = points.flatMap((p) => (p.seen ? [p.key] : []));
  const [mistakes, appraisal] = await Promise.all([
    askJson<Mistakes>(mistakesPrompt(messages, known, language), mistakesSchema, 'medium'),
    askJson<Appraisal>(
      appraisalPrompt(talk, title, messages, language),
      talk.mode === 'listen' ? listenedSchema : appraisalSchema,
      'medium',
    ),
  ]);
  const draft: Findings = ground(merge(mistakes, appraisal), messages);
  const proof =
    draft.corrections.length || draft.used.length
      ? await secondReading<Proof>(proofPrompt(draft, messages), proofSchema)
      : null;
  const report = assemble(appraisal, proof ? applyProof(draft, proof) : draft, messages, known);
  const focus = focusOf(report, points);
  const summary = await askJson<Summary>(
    summaryPrompt(talk, messages, report, points, focus, language),
    summarySchema,
    'low',
  );
  const about = (key: PointKey) => summary.points.find((p) => p.point === key)?.detail.trim() ?? '';
  return {
    ...report,
    verdict: summary.verdict,
    summary: summary.summary,
    weakPoints: report.weakPoints.map((p) => ({ ...p, detail: about(p.key) })),
    focus: focus && summary.tip.trim() ? { key: focus, tip: summary.tip.trim() } : null,
  };
}
