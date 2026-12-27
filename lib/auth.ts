import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { getMigrations } from 'better-auth/db/migration';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { authSecret, mayEnter, readConfig } from './config.ts';
import { adoptLocalData, db } from './db.ts';
import type { User } from './types.ts';

/** Without Google sign-in, everything belongs to this single person. */
const local: User = { id: 'local', name: '', email: null };

async function create() {
  const { baseUrl, google, allowed } = readConfig();
  if (!google) return null;
  // Tokens would allow calling Google on someone's behalf: all we need is to know who they are.
  const noTokens = {
    accessToken: null,
    refreshToken: null,
    idToken: null,
    accessTokenExpiresAt: null,
    refreshTokenExpiresAt: null,
  };
  const auth = betterAuth({
    appName: 'Dring',
    baseURL: baseUrl,
    basePath: '/api/auth',
    secret: authSecret(),
    database: db(),
    trustedOrigins: [baseUrl],
    telemetry: { enabled: false },
    socialProviders: {
      google: {
        ...google,
        prompt: 'select_account',
        includeGrantedScopes: false,
        mapProfileToUser: (p: { given_name?: string; name?: string }) => ({
          name: (p.given_name || p.name || '?').slice(0, 40),
          image: null as unknown as string,
        }),
      },
    },
    session: { expiresIn: 90 * 86_400, updateAge: 86_400 },
    account: { accountLinking: { enabled: false } },
    onAPIError: { errorURL: `${baseUrl}/sign-in` },
    advanced: { useSecureCookies: baseUrl.startsWith('https:'), cookiePrefix: 'dring' },
    disabledPaths: [
      '/sign-up/email',
      '/sign-in/email',
      '/update-user',
      '/change-email',
      '/delete-user',
      '/link-social',
      '/unlink-account',
      '/get-access-token',
      '/refresh-token',
      '/request-password-reset',
      '/reset-password',
      '/change-password',
      '/set-password',
      '/send-verification-email',
      '/verify-email',
    ],
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (!mayEnter(allowed, user.email, user.emailVerified))
              throw new APIError('FORBIDDEN', { code: 'NOT_INVITED', message: 'not_invited' });
            return { data: user };
          },
          // What was done before accounts existed goes to the first person who signs in.
          after: async (user) => adoptLocalData(user.id),
        },
      },
      account: {
        create: { before: async (account) => ({ data: { ...account, ...noTokens } }) },
        update: { before: async (account) => ({ data: { ...account, ...noTokens } }) },
      },
      session: {
        create: {
          before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }),
        },
      },
    },
  });
  await (await getMigrations(auth.options)).runMigrations();
  return { auth, allowed };
}

// Kept on globalThis to survive hot reloading.
const store = globalThis as unknown as { dringAuth?: ReturnType<typeof create> };
export function auth() {
  if (!store.dringAuth) {
    store.dringAuth = create();
    // A rejected configuration must not stay in memory.
    store.dringAuth.catch(() => (store.dringAuth = undefined));
  }
  return store.dringAuth;
}

/** The signed-in person, or null. An address removed from the list loses access at once. */
export async function currentUser(): Promise<User | null> {
  const service = await auth();
  if (!service) return local;
  const session = await service.auth.api.getSession({ headers: await headers() });
  if (!session || !mayEnter(service.allowed, session.user.email, session.user.emailVerified))
    return null;
  return { id: session.user.id, name: session.user.name, email: session.user.email };
}

/** For pages: redirects to the sign-in page if needed. */
export async function requireUser() {
  return (await currentUser()) ?? redirect('/sign-in');
}
