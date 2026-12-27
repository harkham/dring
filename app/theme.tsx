'use client';

import { useSyncExternalStore } from 'react';
import { useWords } from '@/app/language';
import { parseTheme, type Theme, themes } from '@/lib/theme';
import Icon from './pictogram';

const subscribe = (changed: () => void) => {
  window.addEventListener('theme', changed);
  return () => window.removeEventListener('theme', changed);
};

export default function ThemeChoice({ initial }: { initial: Theme }) {
  const w = useWords();
  const theme = useSyncExternalStore(
    subscribe,
    () => parseTheme(document.documentElement.dataset.theme),
    () => initial,
  );
  const choose = (t: Theme) => {
    document.documentElement.dataset.theme = t;
    // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is missing from older browsers
    document.cookie = `theme=${t}; path=/; max-age=31536000; samesite=lax`;
    window.dispatchEvent(new Event('theme'));
  };
  return (
    <div className="choice" role="group" aria-label={w.nav.theme}>
      {themes.map((t) => (
        <button
          key={t}
          type="button"
          aria-pressed={theme === t}
          aria-label={w.nav[t]}
          title={w.nav[t]}
          onClick={() => choose(t)}
        >
          <Icon name={t} />
        </button>
      ))}
    </div>
  );
}
