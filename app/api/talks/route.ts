import { respond } from '@/app/api/respond';
import { createTalk, getBrief, getPoint, getTalk, levelOf, ownerOfPoint } from '@/lib/db';
import { UserError } from '@/lib/errors';
import { CUSTOM, findSituation, INTRO, PRACTICE } from '@/lib/situations';
import { type Correction, levels, type Mode } from '@/lib/types';

/**
 * Opens a call: the first one, a situation, a free subject, practice on a weak point ("pointId"), a situation that
 * brings a weak point up (both), the scene of an earlier call played again ("replayOf"), or the rehearsal of a real
 * conversation ("briefId"). With the mode "listen", the partner tells a story.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return respond((user) => {
    // Unless told otherwise, the partner speaks at the level observed in the latest calls.
    const level = levels.find((l) => l === body.level) ?? levelOf(user.id) ?? 'B1';
    const minutes = [5, 10, 15, 20].find((m) => m === body.minutes) ?? 10;
    const correction: Correction = body.correction === 'live' ? 'live' : 'after';
    const talk = { userId: user.id, topic: '', level, pointId: null };
    if (body.replayOf !== undefined) {
      const before = getTalk(String(body.replayOf));
      if (
        before?.userId !== user.id ||
        before.replayOf ||
        before.mode === 'listen' ||
        !before.report?.corrections.length
      )
        throw new UserError('callNotFound');
      const { situation, topic, level: spoken, pointId, briefId } = before;
      return {
        id: createTalk({
          ...talk,
          situation,
          topic,
          pointId,
          briefId,
          level: spoken,
          minutes: 2,
          correction: 'after',
          replayOf: before.id,
        }),
      };
    }
    if (body.briefId !== undefined) {
      const brief = getBrief(String(body.briefId));
      if (brief?.userId !== user.id || !brief.content) throw new UserError('briefNotFound');
      const { situation } = brief.content;
      return { id: createTalk({ ...talk, situation, briefId: brief.id, minutes, correction }) };
    }
    const mode: Mode = body.mode === 'listen' ? 'listen' : 'talk';
    if (body.pointId !== undefined) {
      const point =
        ownerOfPoint(Number(body.pointId)) === user.id ? getPoint(Number(body.pointId)) : null;
      if (!point) throw new UserError('pointNotFound');
      const scene = findSituation(String(body.situation));
      return {
        id: createTalk({
          ...talk,
          situation: scene?.id ?? PRACTICE,
          minutes: scene ? minutes : 5,
          correction: scene ? correction : 'live',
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
    return {
      id: createTalk({
        ...talk,
        situation: body.situation,
        topic,
        minutes,
        correction,
        mode,
      }),
    };
  });
}
