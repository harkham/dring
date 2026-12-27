'use client';

import { useEffect, useState } from 'react';
import { useWords } from '@/app/language';
import { api } from '@/lib/api';
import type { Quota } from '@/lib/quota';

/** How many calls of this length the ChatGPT plan still allows. Says nothing when it cannot be known. */
export default function QuotaLeft({ minutes }: { minutes: number }) {
  const w = useWords();
  const [quota, setQuota] = useState<Quota | null>(null);
  useEffect(() => {
    const read = () =>
      api<{ quota: Quota | null }>('/quota', undefined, 'GET').then(
        (r) => setQuota(r.quota),
        () => {},
      );
    const back = () => document.hidden || void read();
    void read();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);

  // The line keeps its place while it loads, so that nothing moves under the thumb.
  if (!quota) return <p className="quota" />;
  const at = new Date(quota.resetsAt);
  const time = at.toLocaleTimeString(w.locale, { hour: 'numeric', minute: '2-digit' });
  const when =
    at.toDateString() === new Date().toDateString()
      ? w.home.atTime(time)
      : w.home.onDay(at.toLocaleDateString(w.locale, { weekday: 'long' }), time);
  const calls = Math.floor(quota.minutesLeft / minutes);
  if (calls > 0) return <p className="quota">{w.home.quota(calls, when)}</p>;
  return (
    <p className="quota low" role="status">
      {quota.minutesLeft > 0 ? w.home.quotaLow(quota.minutesLeft, when) : w.home.quotaEmpty(when)}
    </p>
  );
}
