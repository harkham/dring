import { withLesson } from '@/app/api/respond';
import { getLesson, toLessonView } from '@/lib/db';
import { recoverLesson } from '@/lib/lessons';

export const GET = async (_req: Request, { params }: { params: Promise<{ id: string }> }) =>
  withLesson((await params).id, ({ id }) => {
    recoverLesson(id);
    return toLessonView(getLesson(id)!);
  });
