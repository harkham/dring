'use client';

import { useEffect, useState } from 'react';
import { useWords } from '@/app/language';

/** Reads a sentence with the voice of the device, without Codex. */
export default function Say({ text }: { text: string }) {
  const [ready, setReady] = useState(false);
  const w = useWords();
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    // The list of voices often arrives after the page has loaded.
    const look = () => setReady(speechSynthesis.getVoices().some((v) => v.lang.startsWith('en')));
    look();
    speechSynthesis.addEventListener('voiceschanged', look);
    return () => speechSynthesis.removeEventListener('voiceschanged', look);
  }, []);
  if (!ready) return null;

  const speak = () => {
    const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'));
    const wanted = ['Google UK English Female', 'Samantha', 'Daniel', 'Google US English'];
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice =
      wanted.map((n) => voices.find((v) => v.name.startsWith(n))).find(Boolean) ?? voices[0];
    utterance.lang = utterance.voice.lang;
    utterance.rate = 0.92;
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  };
  return (
    <button
      type="button"
      className="say"
      onClick={speak}
      aria-label={w.report.listenTo(text)}
      title={w.report.listen}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5ZM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />
      </svg>
    </button>
  );
}
