import { respond } from '@/app/api/respond';
import { setLevel } from '@/lib/db';
import { UserError } from '@/lib/errors';
import { levels } from '@/lib/types';

/** Lets someone who knows their level skip the first call. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return respond((user) => {
    const level = levels.find((l) => l === body.level);
    if (!level) throw new UserError('noLevel');
    setLevel(user.id, level);
  });
}
