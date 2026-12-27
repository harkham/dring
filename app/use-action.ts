'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';

/** Prepares a call. "?ring" makes it ring on arrival: one click is enough. */
export const place = async (call: Record<string, unknown>) =>
  `/calls/${(await api<{ id: string }>('/talks', call)).id}?ring`;

/** Runs an action that leads to another page, with its waiting state and its error. */
export function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = async (action: () => Promise<string>) => {
    setBusy(true);
    setError('');
    try {
      router.push(await action());
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return { busy, error, go };
}
