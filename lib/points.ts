import type { PointState } from './types.ts';

/** Share of right answers from which a lesson is passed. */
export const PASS = 0.8;
/** One mistake can be a slip. From this many on the same point, in one call or several, it is a habit. */
export const HABIT = 2;
/** What was right today must still be right another day. */
const LATER = 12 * 3_600_000;

/** How often a point was wrong and right in one call. */
export type Tally = { times: number; right: number };
export type Event = { at: number } & (
  | ({ kind: 'talk' } & Tally)
  | { kind: 'lesson'; score: number }
);

/** It came out right in this call, but for a single slip among many. */
export const isGood = ({ times, right }: Tally) =>
  right > 0 && (!times || (times === 1 && right >= 5));

/** It came up more than once, whatever happened since. */
export const isHabit = (p: { times: number }) => p.times >= HABIT;

/**
 * A habit is only gone once the point came out right three times, in good calls on different days. Before that, twice is
 * enough to make it ready to be confirmed, and so is a lesson passed. New mistakes in a call bring it back. A slip is
 * forgotten once the point came out right twice.
 */
export function pointState(events: Event[]): PointState {
  let state: PointState = 'noticed';
  let mistakes = 0;
  let right = 0;
  let since = 0;
  for (const e of [...events].sort((a, b) => a.at - b.at)) {
    if (e.kind === 'lesson') {
      if (state === 'learning' && e.score >= PASS) state = 'to_check';
      continue;
    }
    const habit = isHabit({ times: mistakes });
    mistakes += e.times;
    if (isGood(e)) {
      if (!right) since = e.at;
      right += e.right;
      // What never caused any trouble needs no proof.
      if (!mistakes || (habit ? right >= 3 && e.at - since >= LATER : right >= 2))
        state = 'mastered';
      else if (habit && right >= 2 && state !== 'mastered') state = 'to_check';
    } else if (e.times) {
      right = 0;
      state = isHabit({ times: mistakes }) ? 'learning' : 'noticed';
    }
  }
  return state;
}

/** Worth a lesson or a call: neither a slip nor something already sorted out. */
export const toWorkOn = (p: { state: PointState }) =>
  p.state === 'learning' || p.state === 'to_check';

const order: Record<PointState, number> = { learning: 0, to_check: 1, noticed: 2, mastered: 3 };
/** The most frequent mistakes first, then the most recent ones. */
export const byPriority = (
  a: { state: PointState; times: number; lastSeen: number },
  b: typeof a,
) => order[a.state] - order[b.state] || b.times - a.times || b.lastSeen - a.lastSeen;
