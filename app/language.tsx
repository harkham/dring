'use client';

import { useRouter } from 'next/navigation';
import { createContext, type ReactNode, useContext } from 'react';
import { type Language, languages } from '@/lib/language';
import { wordsIn } from '@/lib/words';

const Current = createContext<Language>('en');

export const LanguageProvider = ({ value, children }: { value: Language; children: ReactNode }) => (
  <Current value={value}>{children}</Current>
);
export const useWords = () => wordsIn(useContext(Current));

const names: Record<Language, string> = { en: 'English', fr: 'Français' };

export default function LanguageChoice() {
  const router = useRouter();
  const current = useContext(Current);
  const choose = (l: Language) => {
    // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is missing from older browsers
    document.cookie = `language=${l}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };
  return (
    <div className="choice" role="group" aria-label={wordsIn(current).nav.language}>
      {languages.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={l === current}
          onClick={() => choose(l)}
        >
          {names[l]}
        </button>
      ))}
    </div>
  );
}
