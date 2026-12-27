'use client';

import { useState } from 'react';
import { useWords } from '@/app/language';

export default function ConfirmDelete({
  label,
  question,
  onConfirm,
}: {
  label: string;
  question: string;
  onConfirm: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const w = useWords();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const remove = async () => {
    setBusy(true);
    try {
      await onConfirm();
      setConfirming(false);
      setBusy(false);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <div className="actions danger">
      {confirming ? (
        <>
          <span>{question}</span>
          <button type="button" className="secondary error" onClick={remove} disabled={busy}>
            {w.report.yesDelete}
          </button>
          <button type="button" className="link" onClick={() => setConfirming(false)}>
            {w.report.cancel}
          </button>
        </>
      ) : (
        <button type="button" className="link" onClick={() => setConfirming(true)}>
          {label}
        </button>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
