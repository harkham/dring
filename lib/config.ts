import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const dataDir = () => {
  const dir = process.env.DRING_DATA_DIR ?? join(process.cwd(), 'data');
  mkdirSync(dir, { recursive: true });
  return dir;
};

export const isLocal = (url: string) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url);

/** Created once and kept out of the database: a stolen backup opens no session. */
function ownSecret() {
  const file = join(dataDir(), 'secret');
  if (!existsSync(file))
    writeFileSync(file, randomBytes(32).toString('base64url'), { mode: 0o600, flag: 'wx' });
  return readFileSync(file, 'utf8').trim();
}

export function readConfig(env: Record<string, string | undefined> = process.env) {
  const baseUrl = (env.BASE_URL?.trim() || 'http://localhost:3220').replace(/\/+$/, '');
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  const google = clientId && clientSecret ? { clientId, clientSecret } : null;
  const allowed = (env.ALLOWED_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  // Online, every visitor would spend the ChatGPT plan of this machine: say who may come in,
  // unless the reverse proxy asks for a login before anyone reaches the app.
  const guarded = env.BEHIND_LOGIN?.trim() === '1';
  if (!isLocal(baseUrl) && !guarded && (!google || !allowed.length))
    throw new Error(
      'Online, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and ALLOWED_EMAILS are required, or BEHIND_LOGIN=1 if a login already protects this address.',
    );
  return { baseUrl, google, allowed };
}

export const authSecret = () => process.env.AUTH_SECRET?.trim() || ownSecret();
export const mayEnter = (allowed: string[], email: string, verified: boolean) =>
  verified && (!allowed.length || allowed.includes(email.toLowerCase()));
