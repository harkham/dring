'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useWords } from '@/app/language';
import type { Theme } from '@/lib/theme';
import type { User } from '@/lib/types';
import LanguageChoice from './language';
import Logo from './logo';
import Icon from './pictogram';
import ReminderChoice from './reminder';
import ThemeChoice from './theme';

const links = [
  { href: '/', label: 'call', icon: 'phone', under: /^\/(calls|prepare)/ },
  { href: '/lessons', label: 'lessons', icon: 'bulb', under: /^\/lessons\// },
  { href: '/progress', label: 'progress', icon: 'chart', under: /^\/week/ },
] as const;

async function signOut() {
  await fetch('/api/auth/sign-out', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  location.assign('/sign-in');
}

/** Rarely used, so out of the way: language, theme and account. */
function Settings({ theme, user }: { theme: Theme; user: User }) {
  const w = useWords();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      const box = menu.current;
      if (!box?.open) return;
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.contains(e.target as Node))
        box.open = false;
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);
  return (
    <details className="settings" ref={menu}>
      <summary aria-label={w.nav.settings} title={w.nav.settings}>
        <Icon name="settings" />
      </summary>
      <div>
        <p>{w.nav.language}</p>
        <LanguageChoice />
        <p>{w.nav.theme}</p>
        <ThemeChoice initial={theme} />
        <ReminderChoice />
        {user.email && (
          <div className="account">
            <strong>{user.name}</strong>
            <span className="soft">{user.email}</span>
            <button type="button" className="tonal" onClick={signOut}>
              {w.nav.signOut}
            </button>
          </div>
        )}
      </div>
    </details>
  );
}

/** One bar at the top on a computer; on a phone, the links go to the bottom, under the thumb. */
export default function Nav({ theme, user }: { theme: Theme; user: User }) {
  const path = usePathname();
  const w = useWords();
  // The server needs it to know what "today" is.
  useEffect(() => {
    const zone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);
    // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is missing from older browsers
    document.cookie = `timezone=${zone}; path=/; max-age=31536000; samesite=lax`;
  }, []);
  return (
    <header className="nav">
      <Link href="/" className="brand">
        <Logo />
        Dring
      </Link>
      <nav className="tabs" aria-label={w.nav.main}>
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={path === l.href ? 'page' : l.under.test(path) ? 'true' : undefined}
          >
            <Icon name={l.icon} />
            {w.nav[l.label]}
          </Link>
        ))}
      </nav>
      <Settings theme={theme} user={user} />
    </header>
  );
}
