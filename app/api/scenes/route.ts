import { respond } from '@/app/api/respond';
import { addScene, listScenes } from '@/lib/db';
import { UserError } from '@/lib/errors';

const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

/** Keeps a scene, to call it again without typing it. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return respond((user) => {
    const [name, topic] = [text(body.name, 40), text(body.topic, 1500)];
    if (!topic) throw new UserError('noTopic');
    if (!name) throw new UserError('noSceneName');
    if (listScenes(user.id).length >= 30) throw new UserError('tooManyScenes');
    return { id: addScene(user.id, name, topic) };
  });
}
