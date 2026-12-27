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
      const exercises = lesson.content?.exercises ?? [];
      const missed: { index: number; answer: string }[] = Array.isArray(body.missed)
        ? body.missed
        : [];
      const indexes = new Set(missed.map((m) => m?.index));
      if (
        !exercises.length ||
        indexes.size < missed.length ||
        [...indexes].some((i) => !exercises[i])
      )
        throw new UserError('badRequest');
      return addAttempt(
        id,
        exercises.length,
        missed.map(({ index, answer }) => ({
          sentence: exercises[index].sentence,
          answer: String(answer ?? '').slice(0, 500),
          expected: exercises[index].answers[0],
        })),
      );
    }
    throw new UserError('badRequest');
  });
}
