import { askJson, codex } from './codex.ts';
import {
  addMessage,
  addSpentTime,
  getMessages,
  getPoint,
  getTalk,
  lessonsOf,
  listPoints,
  memoriesOf,
  phrasesToUse,
  saveReplay,
  saveReport,
  setTalkStatus,
  targetsOf,
  titleOf,
} from './db.ts';
import { type ErrorKey, KnownError, UserError } from './errors.ts';
import type { Language } from './language.ts';
import {
  cues,
  partnerPrompt,
  replayPrompt,
  replaySchema,
  reportPrompt,
  reportSchema,
} from './prompts.ts';
import { cleanReport } from './report.ts';
import type { Message, Replay, Report } from './types.ts';
import { wordsIn } from './words/index.ts';
import { spaced } from './words/spaced.ts';

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

type Voice = { client: ReturnType<typeof codex>; threadId: string; close: () => void };
const store = globalThis as unknown as {
  dringVoices?: Map<string, Voice>;
  dringReports?: Set<string>;
};
const voices = (store.dringVoices ??= new Map());
const jobs = (store.dringReports ??= new Set());

/** A report being written does not survive a server stop: let it be started again. */
export function recoverReport(id: string) {
  if (getTalk(id)?.status === 'reporting' && !jobs.has(id))
    setTalkStatus(id, 'report_failed', 'interrupted' satisfies ErrorKey);
}

/** A scene played again: only its sentences are checked. It gives no score, since they were known in advance. */
async function writeReplay(id: string, language: Language) {
  const targets = targetsOf(getTalk(id)!);
  const messages = getMessages(id);
  const { verdict, items } = await askJson<Replay>(
    replayPrompt(targets, messages, language),
    replaySchema,
    'low',
  );
  const replay = {
    verdict,
    items: targets.map(({ said, better }, i) => ({
      said,
      better,
      ok: items[i]?.ok ?? false,
      now: items[i]?.now ?? null,
      note: items[i]?.note ?? '',
    })),
  };
  saveReplay(id, language === 'fr' ? spaced(replay) : replay);
}

async function writeReport(id: string, language: Language) {
  const talk = getTalk(id)!;
  const messages = getMessages(id);
  const known = listPoints(talk.userId)
    .map((p) => p.name)
    .slice(0, 60);
  jobs.add(id);
  try {
    if (talk.replayOf) return await writeReplay(id, language);
    const report = await askJson<Report>(
      reportPrompt(talk, titleOf(talk, wordsIn('en')), messages, known, language),
      reportSchema,
      'high',
    );
    const clean = cleanReport(report, messages, known);
    saveReport(id, language === 'fr' ? spaced(clean) : clean);
  } catch (e) {
    setTalkStatus(id, 'report_failed', messageOf(e));
  } finally {
    jobs.delete(id);
  }
}

/** Ends the call and starts the report in the background. */
export async function finish(id: string, language: Language) {
  await stopVoice(id);
  const status = getTalk(id)?.status;
  if (status !== 'ready' && status !== 'report_failed') throw new UserError('reportStarted');
  if (!getMessages(id).some((m) => m.role === 'user')) throw new UserError('nothingSaid');
  setTalkStatus(id, 'reporting');
  void writeReport(id, language);
}

export async function startVoice(id: string, sdp: string): Promise<string> {
  await stopVoice(id);
  const talk = getTalk(id);
  if (talk?.status !== 'ready') throw new UserError('callOver');

  const client = codex();
  const history = getMessages(id);
  const partial: Record<Message['role'], string> = { user: '', assistant: '' };
  const timers: NodeJS.Timeout[] = [];
  let startedAt = 0;
  let closed = false;
  const { promise: answered, resolve: answer, reject: fail } = Promise.withResolvers<string>();
  answered.catch(() => {});

  const close = () => {
    if (closed) return;
    closed = true;
    timers.forEach(clearTimeout);
    // The last sentence may not have received its final transcript.
    for (const role of ['assistant', 'user'] as const)
      if (partial[role].trim()) addMessage(id, role, partial[role].trim());
    if (startedAt) addSpentTime(id, Date.now() - startedAt);
    if (voices.get(id)?.threadId === threadId) voices.delete(id);
    client.endThread(threadId);
    fail(new KnownError('voiceClosed'));
  };

  const threadId: string = await client.startThread('voice', (method, p) => {
    if (method === 'thread/realtime/sdp') answer(p.sdp);
    else if (method === 'thread/realtime/transcript/delta' && p.role in partial)
      partial[p.role as Message['role']] += p.delta;
    else if (method === 'thread/realtime/transcript/done' && p.role in partial) {
      partial[p.role as Message['role']] = '';
      if (p.text.trim()) addMessage(id, p.role, p.text.trim());
    } else if (method === 'thread/realtime/error' || method === 'codex/exit') {
      console.error('[voice]', p.message);
      fail(new Error(p.message));
      close();
    } else if (method === 'thread/realtime/closed') close();
  });
  voices.set(id, { client, threadId, close });
  timers.push(setTimeout(() => fail(new KnownError('voiceSilent')), 25_000));

  const point = talk.pointId ? getPoint(talk.pointId) : null;
  const practice = point && {
    name: point.name,
    latest: point.latest,
    mission: lessonsOf(point.id).find((l) => l.content)?.content?.mission ?? null,
  };
  const instructions = partnerPrompt(talk, {
    practice,
    memories: memoriesOf(talk),
    phrases: phrasesToUse(talk.userId),
    targets: targetsOf(talk),
    resumed: history.length > 0,
  });
  try {
    await client.call('thread/realtime/start', {
      threadId,
      // The only version open to ChatGPT plans. Codex passes no choice of voice with it (checked with 0.179).
      version: 'v3',
      outputModality: 'audio',
      includeStartupContext: false,
      clientManagedHandoffs: true,
      transport: { type: 'webrtc', sdp },
      prompt: instructions,
      // v3 ignores "prompt" on its own: without this first message, it introduces itself as ChatGPT.
      // Codex limits the whole to about 8,000 tokens.
      initialItems: [{ role: 'developer', text: instructions }, ...recent(history, 12_000)],
    });
    const result = await answered;
    startedAt = Date.now();
    const left = Math.max(talk.minutes * 60_000 - talk.spentMs, 60_000);
    const cue = (text: string) => void tell(id, text).catch(() => {});
    timers.push(
      // Two minutes are too short to be told that one is left.
      ...(talk.replayOf ? [] : [setTimeout(() => cue(cues.soon), Math.max(left - 60_000, 30_000))]),
      setTimeout(() => cue(cues.over), left),
      // Safety net: a forgotten tab must not use up the quota.
      setTimeout(() => void stopVoice(id), left + 3 * 60_000),
    );
    return result;
  } catch (e) {
    await stopVoice(id);
    throw e;
  }
}

function recent(messages: Message[], maxChars: number) {
  const kept: Message[] = [];
  let size = 0;
  for (const m of messages.slice(-60).reverse()) {
    size += m.text.length;
    if (size > maxChars) break;
    kept.unshift(m);
  }
  return kept;
}

/** Slips an instruction to the partner. Does nothing if the voice is not open. */
export async function tell(id: string, text: string) {
  const voice = voices.get(id);
  if (voice)
    await voice.client.call('thread/realtime/appendText', {
      threadId: voice.threadId,
      role: 'developer',
      text,
    });
}

export async function stopVoice(id: string) {
  const voice = voices.get(id);
  if (!voice) return;
  await Promise.race([
    voice.client.call('thread/realtime/stop', { threadId: voice.threadId }).catch(() => {}),
    new Promise((r) => setTimeout(r, 3000)),
  ]);
  // Lets the last transcripts arrive before closing.
  await new Promise((r) => setTimeout(r, 300));
  voice.close();
}
