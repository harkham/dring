'use client';

import { useSyncExternalStore } from 'react';
import { useWords } from '@/app/language';
import { parseTheme, type Theme, themes } from '@/lib/theme';

const icons: Record<Theme, string> = {
  light:
    'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4',
  dark: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
  auto: 'M4 5h16v11H4zM9 20h6M12 16v4',
};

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
    <div className="theme" role="group" aria-label={w.nav.theme}>
      {themes.map((t) => (
        <button
          key={t}
          type="button"
          aria-pressed={theme === t}
          aria-label={w.nav[t]}
          title={w.nav[t]}
          onClick={() => choose(t)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={icons[t]} />
          </svg>
        </button>
      ))}
    </div>
  );
}
