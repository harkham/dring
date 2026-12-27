import { type NextRequest, NextResponse } from 'next/server';

/**
 * The app spends the ChatGPT plan of this machine: it only answers locally, or at the address given by BASE_URL.
 * Another site open in the browser cannot call it.
 */
export function proxy(req: NextRequest) {
  const host = req.headers.get('host') ?? '';
  const base = process.env.BASE_URL?.replace(/\/+$/, '');
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const expected = base && new URL(base).host === host ? base : local ? `http://${host}` : null;
  const origin = req.headers.get('origin');
  if (!expected || (origin && origin !== expected))
    return new NextResponse('Forbidden', { status: 403 });
  return NextResponse.next();
}
