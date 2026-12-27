'use client';

import { useState } from 'react';
import { useWords } from '@/app/language';

export default function GoogleButton() {
  const [busy, setBusy] = useState(false);
  const w = useWords();
  const [error, setError] = useState('');
  const signIn = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/sign-in/social', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          provider: 'google',
          callbackURL: '/',
          errorCallbackURL: '/sign-in',
        }),
      });
      const { url } = await res.json();
      if (!res.ok || !url) throw new Error();
      location.assign(url);
    } catch {
      setError(w.signIn.noAnswer);
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" className="google" onClick={signIn} disabled={busy}>
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8a10.1 10.1 0 0 1-4.4 6.6v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.1Z"
          />
          <path
            fill="#34A853"
            d="M24 46c6 0 11-2 14.6-5.4l-7.1-5.5a13.2 13.2 0 0 1-19.7-7H4.500v5.700A22 22 0 0 0 24 46Z"
          />
          <path
            fill="#FBBC05"
            d="M11.800 28.100a13.200 13.200 0 0 1 0-8.400V14H4.500a22 22 0 0 0 0 19.800Z"
          />
          <path
            fill="#EA4335"
            d="M24 10.800c3.200 0 6.100 1.100 8.400 3.300l6.300-6.300A22 22 0 0 0 4.500 14l7.300 5.700c1.700-5.200 6.500-8.900 12.200-8.900Z"
          />
        </svg>
        {busy ? w.signIn.opening : w.signIn.google}
      </button>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
