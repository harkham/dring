import { askJson } from './codex.ts';
import { createBrief, getBrief, levelOf, updateBrief } from './db.ts';
import { type ErrorKey, UserError } from './errors.ts';
import type { Language } from './language.ts';
import { briefPrompt, briefSchema } from './prompts.ts';
import { CUSTOM, findSituation } from './situations.ts';
import { messageOf } from './talks.ts';
import type { BriefContent } from './types.ts';
import { spaced } from './words/spaced.ts';

/** Long enough for a job offer or a thread of emails. */
export const MAX_SOURCE = 12_000;

const store = globalThis as unknown as { dringBriefs?: Set<string> };
const jobs = (store.dringBriefs ??= new Set());

/** What is being prepared does not survive a server stop: let it be started again. */
export function recoverBrief(id: string) {
  if (getBrief(id)?.status === 'writing' && !jobs.has(id))
    updateBrief(id, { status: 'failed', error: 'interrupted' satisfies ErrorKey });
}

export function cleanBrief(content: BriefContent): BriefContent {
  return {
    ...content,
    title: content.title.trim().slice(0, 80),
    situation: findSituation(content.situation)?.id ?? CUSTOM,
    facts: content.facts.slice(0, 10),
    questions: content.questions.slice(0, 5),
    phrases: content.phrases.filter((p) => p.text.trim()).slice(0, 6),
  };
}

async function write(id: string, language: Language) {
  const { source, userId } = getBrief(id)!;
  jobs.add(id);
  updateBrief(id, { status: 'writing' });
  try {
    const content = cleanBrief(
      await askJson<BriefContent>(
        briefPrompt(source, levelOf(userId) ?? 'B1', language),
        briefSchema,
        'medium',
      ),
    );
    updateBrief(id, { status: 'ready', content: language === 'fr' ? spaced(content) : content });
  } catch (e) {
    updateBrief(id, { status: 'failed', error: messageOf(e) });
  } finally {
    jobs.delete(id);
  }
}

export function startBrief(userId: string, source: string, language: Language) {
  const id = createBrief(userId, source);
  void write(id, language);
  return id;
}

export function retryBrief(id: string, language: Language) {
  if (getBrief(id)?.status !== 'failed') throw new UserError('badRequest');
  void write(id, language);
}
