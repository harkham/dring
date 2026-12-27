'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useWords } from '@/app/language';
import type { Theme } from '@/lib/theme';
import type { User } from '@/lib/types';
import LanguageChoice from './language';
import ThemeChoice from './theme';

const links = [
  { href: '/', label: 'call' as const, under: /^\/calls\// },
  { href: '/lessons', label: 'lessons' as const, under: /^\/lessons\// },
  { href: '/progress', label: 'progress' as const },
];

async function signOut() {
  await fetch('/api/auth/sign-out', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  location.assign('/sign-in');
}

export default function Nav({ theme, user }: { theme: Theme; user: User }) {
  const path = usePathname();
  const w = useWords();
  return (
    <nav className="nav" aria-label={w.nav.main}>
      <Link href="/" className="brand">
        Dring
      </Link>
      <div className="links">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={path === l.href ? 'page' : l.under?.test(path) ? 'true' : undefined}
          >
            {w.nav[l.label]}
          </Link>
        ))}
      </div>
      <LanguageChoice />
      <ThemeChoice initial={theme} />
      {user.email && (
        <details className="me">
          <summary aria-label={w.nav.account(user.name)}>
            {user.name.slice(0, 1).toUpperCase()}
          </summary>
          <div>
            <strong>{user.name}</strong>
            <span className="soft">{user.email}</span>
            <button type="button" className="secondary" onClick={signOut}>
              {w.nav.signOut}
            </button>
          </div>
        </details>
      )}
    </nav>
  );
}
