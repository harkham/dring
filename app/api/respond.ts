import { currentUser } from '@/lib/auth';
import { getBrief, getLesson, getTalk, ownerOfPoint } from '@/lib/db';
import { type ErrorKey, UserError } from '@/lib/errors';
import { words } from '@/lib/request';
import type { Brief, Lesson, Talk, User } from '@/lib/types';
import { explain } from '@/lib/words';

export const missing = async (what: ErrorKey) =>
  Response.json({ error: (await words()).errors[what] }, { status: 404 });

/** Runs the action for the signed-in person. A mistake in the request is a 400; the rest almost always comes from Codex. */
export async function respond(action: (user: User) => unknown): Promise<Response> {
  const user = await currentUser();
  if (!user)
    return Response.json({ error: (await words()).errors.sessionExpired }, { status: 401 });
  try {
    const result = await action(user);
    return result instanceof Response ? result : Response.json(result ?? { ok: true });
  } catch (e) {
    return Response.json(
      { error: explain(await words(), e instanceof Error ? e.message : 'unknown') },
      { status: e instanceof UserError ? 400 : 502 },
    );
  }
}

/* What belongs to someone else is "not found": its existence is not revealed. */

export const withTalk = (id: string, action: (talk: Talk) => unknown) =>
  respond((user) => {
    const talk = getTalk(id);
    return talk?.userId === user.id ? action(talk) : missing('callNotFound');
  });

export const withBrief = (id: string, action: (brief: Brief) => unknown) =>
  respond((user) => {
    const brief = getBrief(id);
    return brief?.userId === user.id ? action(brief) : missing('briefNotFound');
  });

export const withPoint = (id: number, action: (id: number) => unknown) =>
  respond((user) => (ownerOfPoint(id) === user.id ? action(id) : missing('pointNotFound')));

export const withLesson = (id: string, action: (lesson: Lesson) => unknown) =>
  respond((user) => {
    const lesson = getLesson(id);
    return lesson && ownerOfPoint(lesson.pointId) === user.id
      ? action(lesson)
      : missing('lessonNotFound');
  });
