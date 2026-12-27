import type { PointKey } from './syllabus.ts';

const DAY = 86_400_000;

/** Dates are plain days, as 2026-12-27: no hour, no time zone. */
export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

/** Weeks start on Monday. */
export const mondayOf = (date: string) => addDays(date, -((new Date(date).getUTCDay() + 6) % 7));

/** The Monday asked for in the address, never later than the current one. */
export function weekAsked(asked: unknown, today: string) {
  const current = mondayOf(today);
  if (typeof asked !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(asked) || !Date.parse(asked))
    return current;
  const monday = mondayOf(asked);
  return [monday, current].sort()[0];
}

export type Week = {
  /** Monday to Sunday. */
  days: { date: string; minutes: number }[];
  minutes: number;
  /** Minutes of the week before. */
  before: number;
  calls: number;
  /** Sentences remembered in a review or used in a call. */
  learnt: string[];
  /** Weak points used correctly in a call, and still so. */
  solved: PointKey[];
  /** The mistake that came back most. */
  returning: { id: number; key: PointKey; times: number } | null;
};
