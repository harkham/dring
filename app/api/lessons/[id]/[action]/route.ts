import { withLesson } from '@/app/api/respond';
import { addAttempt } from '@/lib/db';
import { UserError } from '@/lib/errors';
import { checkAnswer, retryLesson } from '@/lib/lessons';
import { language } from '@/lib/request';

type Ctx = { params: Promise<{ id: string; action: string }> };

export async function POST(req: Request, { params }: Ctx) {
  const { id, action } = await params;
  const body = await req.json().catch(() => ({}));
  return withLesson(id, async (lesson) => {
    if (action === 'retry') return retryLesson(id, await language());
    if (action === 'check')
      return checkAnswer(
        id,
        Number(body.index),
        String(body.answer ?? '').slice(0, 500),
        await language(),
      );
    if (action === 'attempt') {
      const total = lesson.content?.exercises.length ?? 0;
      if (!total || !Number.isInteger(body.good) || body.good < 0 || body.good > total)
        throw new UserError('badRequest');
      return addAttempt(id, body.good, total);
    }
    throw new UserError('badRequest');
  });
}
