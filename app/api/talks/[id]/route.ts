import { withTalk } from '@/app/api/respond';
import { deleteTalk, getTalk, toView } from '@/lib/db';
import { words } from '@/lib/request';
import { recoverReport, stopVoice } from '@/lib/talks';

type Ctx = { params: Promise<{ id: string }> };

export const GET = async (_req: Request, { params }: Ctx) =>
  withTalk((await params).id, async ({ id }) => {
    recoverReport(id);
    return toView(getTalk(id)!, await words());
  });

export const DELETE = async (_req: Request, { params }: Ctx) =>
  withTalk((await params).id, async ({ id }) => {
    await stopVoice(id);
    deleteTalk(id);
  });
