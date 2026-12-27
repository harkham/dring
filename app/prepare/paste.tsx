'use client';

import { useState } from 'react';
import { useWords } from '@/app/language';
import { useAction } from '@/app/use-action';
import { api } from '@/lib/api';

export default function Paste() {
  const w = useWords();
  const [text, setText] = useState('');
  const { busy, error, go } = useAction();
  return (
    <form
      className="paste"
      onSubmit={(e) => {
        e.preventDefault();
        void go(async () => `/prepare/${(await api<{ id: string }>('/briefs', { text })).id}`);
      }}
    >
      <label className="topic">
        {w.prepare.label}
        <textarea
          required
          rows={6}
          maxLength={12_000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={w.prepare.example}
        />
      </label>
      <p className="soft">{w.prepare.private}</p>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="go" disabled={busy || !text.trim()}>
        {busy ? w.common.oneMoment : w.prepare.start}
      </button>
    </form>
  );
}
