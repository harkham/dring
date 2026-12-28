import { countWords } from './score.ts';
import type { Message } from './types.ts';

/** One answer of the learner, timed on the clock of the call. "delay" is null when nobody had just spoken to them. */
export type Turn = { delay: number | null; ms: number; words: number };
/** "delay": seconds before answering. "speed": words per minute. */
export type Pace = { delay: number; speed: number };

/** Events of the voice line (OpenAI, through Codex). Times are in milliseconds since the call started. */
type Event = {
  type?: string;
  turn?: { role?: string; start_ms?: number; end_ms?: number; transcript?: string };
};

/** Follows a call and gives each answer once it is over. "cut" forgets the current silence: it was not hesitation. */
export function timer() {
  let partnerEnd: number | null = null;
  return {
    cut: () => {
      partnerEnd = null;
    },
    hear(event: Event): Turn | null {
      const { role, start_ms: start, end_ms: end, transcript = '' } = event.turn ?? {};
      if (event.type !== 'turn.done' || start === undefined || end === undefined) return null;
      if (role === 'assistant') {
        partnerEnd = end;
        return null;
      }
      const words = countWords(transcript);
      const delay = partnerEnd === null ? null : Math.max(0, start - partnerEnd);
      partnerEnd = null;
      return role === 'user' && words && end > start ? { delay, ms: end - start, words } : null;
    },
  };
}

/** What a page sends cannot be trusted: anything that no one could say is left out. */
export const cleanTurns = (value: unknown): Turn[] =>
  (Array.isArray(value) ? value.slice(0, 50) : []).flatMap((t) => {
    const [ms, words, delay] = [Number(t?.ms), Number(t?.words), t?.delay];
    const possible = ms > 0 && ms < 600_000 && words > 0 && words / (ms / 60_000) < 400;
    if (!possible) return [];
    return [{ ms, words, delay: typeof delay === 'number' && delay >= 0 ? delay : null }];
  });

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length / 2;
  return sorted.length % 2 ? sorted[Math.floor(half)] : (sorted[half - 1] + sorted[half]) / 2;
};

/** Null when there is too little to go on. Very short answers say nothing about speed. */
export function paceOf(turns: Turn[]): Pace | null {
  const delays = turns.flatMap((t) => (t.delay === null ? [] : [t.delay]));
  const long = turns.filter((t) => t.words >= 5);
  const words = long.reduce((n, t) => n + t.words, 0);
  if (delays.length < 3 || words < 40) return null;
  return {
    delay: Math.round(median(delays) / 100) / 10,
    speed: Math.round(words / (long.reduce((n, t) => n + t.ms, 0) / 60_000)),
  };
}

/** What can be counted in a call. "mistakes": per 100 words. "length": words per answer. */
export type Figures = {
  mistakes: number;
  length: number;
  delay: number | null;
  speed: number | null;
};

export function figuresOf(messages: Message[], mistakes: number, pace: Pace | null): Figures {
  const mine = messages.filter((m) => m.role === 'user').map((m) => countWords(m.text));
  const words = mine.reduce((a, b) => a + b, 0);
  return {
    mistakes: Math.round((mistakes / Math.max(words, 1)) * 1000) / 10,
    length: Math.round(words / Math.max(mine.length, 1)),
    delay: pace?.delay ?? null,
    speed: pace?.speed ?? null,
  };
}

/** The same figures over several calls, the oldest first: the first ones, up to three, against the last ones. */
export function growthOf(calls: Figures[]): { before: Figures; now: Figures } | null {
  const size = Math.min(3, Math.floor(calls.length / 2));
  if (!size) return null;
  const mean = (some: Figures[], key: keyof Figures) => {
    const values = some.flatMap((f) => f[key] ?? []);
    if (!values.length) return null;
    const value = values.reduce((a, b) => a + b, 0) / values.length;
    return key === 'mistakes' || key === 'delay' ? Math.round(value * 10) / 10 : Math.round(value);
  };
  const all = (some: Figures[]) => ({
    mistakes: mean(some, 'mistakes')!,
    length: mean(some, 'length')!,
    delay: mean(some, 'delay'),
    speed: mean(some, 'speed'),
  });
  return { before: all(calls.slice(0, size)), now: all(calls.slice(-size)) };
}
