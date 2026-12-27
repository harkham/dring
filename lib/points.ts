import type { PointState } from './types.ts';

/** Share of right answers from which a lesson is passed. */
export const PASS = 0.8;
/** One mistake can be a slip. From this many on the same point, in one call or several, it is a habit. */
export const HABIT = 2;

export type Event = { at: number } & (
  | { kind: 'talk'; ok: true }
  | { kind: 'talk'; ok: false; times: number }
  | { kind: 'lesson'; score: number }
);

/**
 * A point is mastered only once it is used correctly in a call. Passing a lesson just makes it ready to be checked,
 * and a new mistake in a call brings it back.
 */
export function pointState(events: Event[]): PointState {
  let state: PointState = 'noticed';
  let mistakes = 0;
  for (const e of [...events].sort((a, b) => a.at - b.at)) {
    if (e.kind === 'lesson') {
      if (state === 'learning' && e.score >= PASS) state = 'to_check';
    } else if (e.ok) state = 'mastered';
    else {
      mistakes += e.times;
      state = isHabit({ times: mistakes }) ? 'learning' : 'noticed';
    }
  }
  return state;
}

/** It came up more than once, whatever happened since. */
export const isHabit = (p: { times: number }) => p.times >= HABIT;

/** Worth a lesson or a call: neither a slip nor something already sorted out. */
export const toWorkOn = (p: { state: PointState }) =>
  p.state === 'learning' || p.state === 'to_check';

const order: Record<PointState, number> = { learning: 0, to_check: 1, noticed: 2, mastered: 3 };
/** The most frequent mistakes first, then the most recent ones. */
export const byPriority = (
  a: { state: PointState; times: number; lastSeen: number },
  b: typeof a,
) => order[a.state] - order[b.state] || b.times - a.times || b.lastSeen - a.lastSeen;
