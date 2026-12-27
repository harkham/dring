import { respond } from '@/app/api/respond';
import { MAX_SOURCE, startBrief } from '@/lib/briefs';
import { UserError } from '@/lib/errors';
import { language } from '@/lib/request';

/** Prepares a real conversation from what was pasted: a job offer, an email, a few notes. */
export async function POST(req: Request) {
  const { text } = await req.json().catch(() => ({}));
  return respond(async (user) => {
    const source = typeof text === 'string' ? text.trim().slice(0, MAX_SOURCE) : '';
    if (!source) throw new UserError('nothingPasted');
    return { id: startBrief(user.id, source, await language()) };
  });
}
