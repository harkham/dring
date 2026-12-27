import { missing, respond } from '@/app/api/respond';
import { gradeCard, ownerOfCard } from '@/lib/db';
import { UserError } from '@/lib/errors';

type Ctx = { params: Promise<{ id: string }> };

/** "right": the sentence was known. It comes back later, or tomorrow if it was not. */
export async function POST(req: Request, { params }: Ctx) {
  const id = Number((await params).id);
  const body = await req.json().catch(() => ({}));
  return respond((user) => {
    if (ownerOfCard(id) !== user.id) return missing('cardNotFound');
    if (typeof body.right !== 'boolean') throw new UserError('badRequest');
    gradeCard(id, body.right);
  });
}
