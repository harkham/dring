import { askJson, codex, secondReading } from './codex.ts';
import {
  addMessage,
  addSpentTime,
  getBrief,
  getMessages,
  getPoint,
  getTalk,
  lessonsOf,
  listPoints,
  memoriesOf,
  phrasesToUse,
  pointFixes,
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
  proofPrompt,
  proofSchema,
  replayPrompt,
  replaySchema,
  reportPrompt,
  reportSchema,
  storySchema,
} from './prompts.ts';
import { readQuota } from './quota.ts';
import { applyProof, cleanReport, groundReport, type Proof, type RawReport } from './report.ts';
import type { Message, Replay } from './types.ts';
import { wordsIn } from './words/index.ts';
import { spaced } from './words/spaced.ts';

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

type Voice = {
  client: ReturnType<typeof codex>;
  threadId: string;
  /** The page that placed the call. */
  from: string;
  /** Last sign of life from that page. */
  seenAt: number;
  close: () => void;
};
const store = globalThis as unknown as {
  dringVoices?: Map<string, Voice>;
  dringReports?: Set<string>;
};
const voices = (store.dringVoices ??= new Map());
const jobs = (store.dringReports ??= new Set());

/** A live page gives a sign of life every 3 seconds. Beyond this silence, the phone has lost the network or gone to sleep. */
const SILENCE = 40_000;

/** The page of this call is still there. Tells it whether its line is still open: the browser can take a minute to notice. */
export function heardFrom(id: string, from: string) {
  const voice = voices.get(id);
  if (voice?.from !== from) return { open: false };
  voice.seenAt = Date.now();
  return { open: true };
}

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
  const known = listPoints(talk.userId).flatMap((p) => (p.seen ? [p.key] : []));
  jobs.add(id);
  try {
    if (talk.replayOf) return await writeReplay(id, language);
    const raw = await askJson<RawReport>(
      reportPrompt(talk, titleOf(talk, wordsIn('en')), messages, known, language),
      talk.mode === 'listen' ? storySchema : reportSchema,
      'high',
    );
    const draft = groundReport(raw, messages);
    const proof =
      draft.corrections.length || draft.used.length
        ? await secondReading<Proof>(proofPrompt(draft, messages), proofSchema)
        : null;
    const clean = cleanReport(proof ? applyProof(draft, proof) : draft, messages, known);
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

/** "again": the line dropped and the page is coming back by itself, without anyone asking for it. */
export async function startVoice(
  id: string,
  sdp: string,
  { from, again }: { from: string; again: boolean },
): Promise<string> {
  // The call goes on in another window: two pages must not keep taking it from each other.
  if (again && (voices.get(id)?.from ?? from) !== from) throw new UserError('callElsewhere');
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
    if (startedAt) {
      // When the page went silent, the call ended there and not when it was noticed.
      const end = Date.now() - voice.seenAt > SILENCE ? voice.seenAt : Date.now();
      addSpentTime(id, Math.max(0, end - startedAt));
    }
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
  const voice: Voice = { client, threadId, from, seenAt: Date.now(), close };
  voices.set(id, voice);
  timers.push(setTimeout(() => fail(new KnownError('voiceSilent')), 25_000));

  const point = talk.pointId ? getPoint(talk.pointId) : null;
  const practice = point && {
    name: wordsIn('en').points[point.key],
    latest: point.latest,
    fixes: pointFixes(point.id)
      .slice(0, 4)
      .map(({ said, better }) => ({ said, better })),
    mission: lessonsOf(point.id).find((l) => l.content)?.content?.mission ?? null,
  };
  const brief = talk.briefId ? (getBrief(talk.briefId)?.content ?? null) : null;
  const listening = talk.mode === 'listen';
  const instructions = partnerPrompt(talk, {
    practice,
    // A rehearsal must look like the real thing, and a story starts straight away.
    memories: brief || listening ? [] : memoriesOf(talk),
    phrases: listening ? [] : brief ? brief.phrases.map((p) => p.text) : phrasesToUse(talk.userId),
    brief,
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
    voice.seenAt = startedAt;
    const left = Math.max(talk.minutes * 60_000 - talk.spentMs, 60_000);
    const cue = (text: string) => void tell(id, text).catch(() => {});
    timers.push(
      // Two minutes are too short to be told that one is left.
      ...(talk.replayOf ? [] : [setTimeout(() => cue(cues.soon), Math.max(left - 60_000, 30_000))]),
      setTimeout(() => cue(cues.over), left),
      setInterval(() => {
        if (Date.now() - voice.seenAt > SILENCE) void stopVoice(id);
      }, 5000),
      // Safety net: a forgotten tab must not use up the quota.
      setTimeout(() => void stopVoice(id), left + 3 * 60_000),
    );
    return result;
  } catch (e) {
    await stopVoice(id);
    // Codex does not say it clearly.
    if ((await readQuota(true))?.minutesLeft === 0) throw new UserError('quotaEmpty');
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
