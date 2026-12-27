import type { Metadata, Viewport } from 'next';
import { Figtree, Gabarito } from 'next/font/google';
import { cookies } from 'next/headers';
import { currentUser } from '@/lib/auth';
import { language, words } from '@/lib/request';
import { parseTheme } from '@/lib/theme';
import './globals.css';
import { LanguageProvider } from './language';
import Nav from './nav';

const text = Figtree({ subsets: ['latin', 'latin-ext'], variable: '--text' });
const display = Gabarito({ subsets: ['latin', 'latin-ext'], variable: '--display' });

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: { default: 'Dring', template: '%s, Dring' },
    description: (await words()).description,
    appleWebApp: { title: 'Dring' },
  };
}

/** Colours the bar at the top of a phone like the page (--ground in globals.css). */
export async function generateViewport(): Promise<Viewport> {
  const [light, dark] = ['#ffffff', '#151130'];
  const theme = parseTheme((await cookies()).get('theme')?.value);
  // The page goes under the notch and the home indicator: globals.css keeps the content clear of them.
  const viewportFit = 'cover';
  if (theme !== 'auto') return { viewportFit, themeColor: theme === 'dark' ? dark : light };
  return {
    viewportFit,
    themeColor: [
      { media: '(prefers-color-scheme: light)', color: light },
      { media: '(prefers-color-scheme: dark)', color: dark },
    ],
  };
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  // In a cookie rather than in local storage: the page arrives in the right theme.
  const theme = parseTheme((await cookies()).get('theme')?.value);
  const [user, current] = await Promise.all([currentUser(), language()]);
  // Some browser extensions add a class to <html> before React.
  return (
    <html
      lang={current}
      className={`${text.variable} ${display.variable}`}
      data-theme={theme}
      suppressHydrationWarning
    >
      <body>
        <LanguageProvider value={current}>
          {user && <Nav theme={theme} user={user} />}
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
