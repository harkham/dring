import { codex } from './codex.ts';

/** What is left of the ChatGPT plan, in minutes of call, and when it fills up again. An estimate. */
export type Quota = { minutesLeft: number; resetsAt: number };

type Window = { usedPercent: number; windowDurationMins: number | null; resetsAt: number | null };
type Limits = {
  ordinaryUsageAllowed?: boolean;
  rateLimits?: {
    primary?: Window | null;
    secondary?: Window | null;
    credits?: { unlimited?: boolean } | null;
  };
};

/** Percent used by one minute of call, its report included. Measured in December 2026 on a Plus plan. */
const SHORT = 0.5;
/** The weekly limit moves about six times slower than the 5-hour one. */
const WEEKLY = SHORT / 6;

/** The window that runs out first decides. Null when the plan has no such limit. */
export function quotaFrom({ rateLimits, ordinaryUsageAllowed }: Limits, now: number): Quota | null {
  if (!rateLimits || rateLimits.credits?.unlimited) return null;
  const windows = [rateLimits.primary, rateLimits.secondary].flatMap((w) => {
    if (!w?.resetsAt) return [];
    const resetsAt = w.resetsAt * 1000;
    const left = resetsAt <= now ? 100 : Math.max(0, 100 - w.usedPercent);
    const cost = (w.windowDurationMins ?? 300) > 1440 ? WEEKLY : SHORT;
    return [{ minutesLeft: Math.floor(left / cost), resetsAt }];
  });
  if (!windows.length) return null;
  const tightest = windows.reduce((a, b) => (b.minutesLeft < a.minutesLeft ? b : a));
  return ordinaryUsageAllowed === false ? { ...tightest, minutesLeft: 0 } : tightest;
}

const store = globalThis as unknown as { dringQuota?: { at: number; quota: Quota | null } };

/** Null when it cannot be known: never a reason to refuse a call. */
export async function readQuota(fresh = false): Promise<Quota | null> {
  const now = Date.now();
  if (!fresh && store.dringQuota && now - store.dringQuota.at < 30_000)
    return store.dringQuota.quota;
  try {
    const limits: Limits = await Promise.race([
      codex().call('account/rateLimits/read', {}),
      new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), 10_000)),
    ]);
    const quota = quotaFrom(limits, now);
    store.dringQuota = { at: now, quota };
    return quota;
  } catch (e) {
    console.error('[quota]', (e as Error).message);
    return null;
  }
}
