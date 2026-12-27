import { withBrief } from '@/app/api/respond';
import { recoverBrief, retryBrief } from '@/lib/briefs';
import { deleteBrief, getBrief, toBriefView } from '@/lib/db';
import { language } from '@/lib/request';

type Ctx = { params: Promise<{ id: string }> };

export const GET = async (_req: Request, { params }: Ctx) =>
  withBrief((await params).id, ({ id }) => {
    recoverBrief(id);
    return toBriefView(getBrief(id)!);
  });

/** Tries again after a failure. */
export const POST = async (_req: Request, { params }: Ctx) =>
  withBrief((await params).id, async ({ id }) => retryBrief(id, await language()));

export const DELETE = async (_req: Request, { params }: Ctx) =>
  withBrief((await params).id, ({ id }) => void deleteBrief(id));
