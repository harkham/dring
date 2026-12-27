import { respond } from '@/app/api/respond';
import { deleteScene } from '@/lib/db';

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = async (_req: Request, { params }: Ctx) => {
  const id = Number((await params).id);
  return respond((user) => void deleteScene(user.id, id));
};
