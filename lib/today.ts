import { toWorkOn } from './points.ts';
import type { SituationId } from './situations.ts';
import type { PointKey } from './syllabus.ts';
import type { Point } from './types.ts';

/** The date somewhere, as 2026-12-27. An unknown time zone falls back on UTC. */
export function dateIn(timeZone: string | undefined, at: number) {
  const format = (zone: string) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: zone, dateStyle: 'short' }).format(at);
  try {
    return format(timeZone || 'UTC');
  } catch {
    return format('UTC');
  }
}

export const hourIn = (timeZone: string, at: number) =>
  Number(new Intl.DateTimeFormat('en', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(at));

export type Today = { situation: SituationId; point: { id: number; key: PointKey } | null };

/**
 * The one call to make today. It takes turns between the three weak points that matter most, each with the person who
 * makes it come up naturally, and keeps the same answer all day. Without a weak point: whoever was called longest ago.
 */
export function pickToday(
  date: string,
  points: Pick<Point, 'id' | 'key' | 'state' | 'situation'>[],
  oldest: SituationId,
): Today {
  const useful = points.filter(toWorkOn).slice(0, 3);
  if (!useful.length) return { situation: oldest, point: null };
  const point = useful[Math.floor(Date.parse(date) / 86_400_000) % useful.length];
  return { situation: point.situation ?? oldest, point: { id: point.id, key: point.key } };
}
