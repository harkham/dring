import type { PointState } from './types.ts';

/** Share of right answers from which a lesson is passed. */
export const PASS = 0.8;

export type Event = { at: number } & (
  | { kind: 'talk'; ok: boolean }
  | { kind: 'lesson'; score: number }
);

/**
 * A point is mastered only once it is used correctly in a call. Passing a lesson just makes it ready to be checked,
 * and a new mistake in a call brings it back.
 */
export function pointState(events: Event[]): PointState {
  let state: PointState = 'learning';
  for (const e of [...events].sort((a, b) => a.at - b.at)) {
    if (e.kind === 'talk') state = e.ok ? 'mastered' : 'learning';
    else if (state === 'learning' && e.score >= PASS) state = 'to_check';
  }
  return state;
}

const order: Record<PointState, number> = { learning: 0, to_check: 1, mastered: 2 };
/** The most frequent mistakes first, then the most recent ones. */
export const byPriority = (a: { state: PointState; seen: number; lastSeen: number }, b: typeof a) =>
  order[a.state] - order[b.state] || b.seen - a.seen || b.lastSeen - a.lastSeen;
