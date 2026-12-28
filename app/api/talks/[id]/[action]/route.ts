import { withTalk } from '@/app/api/respond';
import { addTurns, forget } from '@/lib/db';
import { UserError } from '@/lib/errors';
import { cues } from '@/lib/prompts';
import { language } from '@/lib/request';
import { finish, heardFrom, startVoice, stopVoice, tell } from '@/lib/talks';

type Ctx = { params: Promise<{ id: string; action: string }> };

/** Instructions that the page may send to the partner; the others are kept for the server. */
const fromPage = ['greet', 'back', 'muted', 'unmuted', 'slower', 'words'] as const;

export async function POST(req: Request, { params }: Ctx) {
  const { id, action } = await params;
  const body = await req.json().catch(() => ({}));
  const from = String(body.from ?? '').slice(0, 40);
  return withTalk(id, async (talk) => {
    if (action === 'voice') {
      if (typeof body.sdp !== 'string') throw new UserError('badRequest');
      return { sdp: await startVoice(id, body.sdp, { from, again: body.again === true }) };
    }
    if (action === 'cue') {
      const cue = fromPage.find((c) => c === body.cue);
      if (!cue) throw new UserError('badRequest');
      return tell(id, cues[cue]);
    }
    if (action === 'alive' || action === 'pause') {
      addTurns(id, body.turns);
      return action === 'alive' ? heardFrom(id, from) : stopVoice(id);
    }
    if (action === 'forget') {
      if (typeof body.text !== 'string') throw new UserError('badRequest');
      return forget(talk, body.text);
    }
    if (action === 'finish') return finish(id, await language());
    throw new UserError('badRequest');
  });
}
