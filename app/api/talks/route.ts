import { respond } from '@/app/api/respond';
import { createTalk, getPoint, levelOf, ownerOfPoint } from '@/lib/db';
import { UserError } from '@/lib/errors';
import { CUSTOM, findSituation, INTRO, PRACTICE } from '@/lib/situations';
import { levels } from '@/lib/types';

/** Opens a call: the first one, a situation, a free subject, or practice on a weak point ("pointId"). */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return respond((user) => {
    // Unless told otherwise, the partner speaks at the level observed in the latest calls.
    const level = levels.find((l) => l === body.level) ?? levelOf(user.id) ?? 'B1';
    const talk = { userId: user.id, topic: '', level, pointId: null };
    if (body.pointId !== undefined) {
      const point =
        ownerOfPoint(Number(body.pointId)) === user.id ? getPoint(Number(body.pointId)) : null;
      if (!point) throw new UserError('pointNotFound');
      return {
        id: createTalk({
          ...talk,
          situation: PRACTICE,
          minutes: 5,
          correction: 'live',
          pointId: point.id,
        }),
      };
    }
    if (body.situation === INTRO)
      return { id: createTalk({ ...talk, situation: INTRO, minutes: 5, correction: 'after' }) };
    const topic =
      body.situation === CUSTOM && typeof body.topic === 'string'
        ? body.topic.trim().slice(0, 1500)
        : '';
    if (body.situation === CUSTOM && !topic) throw new UserError('noTopic');
    if (body.situation !== CUSTOM && !findSituation(body.situation))
      throw new UserError('noPartner');
    const minutes = [5, 10, 15, 20].find((m) => m === body.minutes) ?? 10;
    return {
      id: createTalk({
        ...talk,
        situation: body.situation,
        topic,
        minutes,
        correction: body.correction === 'live' ? 'live' : 'after',
      }),
    };
  });
}
