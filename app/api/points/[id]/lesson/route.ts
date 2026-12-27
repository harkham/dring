import { withPoint } from '@/app/api/respond';
import { startLesson } from '@/lib/lessons';
import { language } from '@/lib/request';

export const POST = async (_req: Request, { params }: { params: Promise<{ id: string }> }) =>
  withPoint(Number((await params).id), async (id) => ({ id: startLesson(id, await language()) }));
