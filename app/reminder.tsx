'use client';

import { useEffect, useState } from 'react';
import { useWords } from '@/app/language';
import { api } from '@/lib/api';

const SAVED = 'reminder-hour';
const hours = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];

/** Some browsers never answer when their notification service is out of reach. */
const atMost = <T,>(ms: number, work: Promise<T>) =>
  Promise.race([
    work,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);

const supported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function subscribe() {
  // The browser may still be starting the worker: "ready" waits for it.
  await navigator.serviceWorker.register('/sw.js');
  const { pushManager } = await navigator.serviceWorker.ready;
  const { key } = await api<{ key: string }>('/reminder', undefined, 'GET');
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}

/** One reminder a day on this device, sent only if no call was made that day. */
export default function ReminderChoice() {
  const w = useWords();
  const [can, setCan] = useState<boolean | null>(null);
  const [hour, setHour] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    setCan(supported());
    if (!supported()) return;
    void navigator.serviceWorker.getRegistration().then(async (worker) => {
      const active = await worker?.pushManager.getSubscription();
      if (active && Notification.permission === 'granted')
        setHour(localStorage.getItem(SAVED) ?? '');
    });
  }, []);

  const choose = async (value: string) => {
    setBusy(true);
    setProblem('');
    try {
      if (value && (await Notification.requestPermission()) !== 'granted')
        return setProblem(w.nav.reminderBlocked);
      const subscription = value
        ? await atMost(45_000, subscribe())
        : await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      if (subscription)
        await api('/reminder', {
          subscription: subscription.toJSON(),
          hour: value ? Number(value) : null,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        });
      if (!value) await subscription?.unsubscribe();
      localStorage.setItem(SAVED, value);
      setHour(value);
    } catch {
      setProblem(w.nav.reminderFailed);
    } finally {
      setBusy(false);
    }
  };

  if (can === null) return null;
  return (
    <>
      <p>{w.nav.reminder}</p>
      {can ? (
        <select
          className="plain-select"
          aria-label={w.nav.reminder}
          value={hour}
          disabled={busy}
          onChange={(e) => void choose(e.target.value)}
        >
          <option value="">{w.nav.noReminder}</option>
          {hours.map((h) => (
            <option key={h} value={h}>
              {w.nav.at(h)}
            </option>
          ))}
        </select>
      ) : (
        <span>{w.nav.reminderInstall}</span>
      )}
      {problem && (
        <span className="error" role="alert">
          {problem}
        </span>
      )}
    </>
  );
}
