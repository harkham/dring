import { respond } from '@/app/api/respond';
import { deleteReminder, listReminders, saveReminder } from '@/lib/db';
import { UserError } from '@/lib/errors';
import { isPushService, pushKeys } from '@/lib/push';
import { language } from '@/lib/request';
import { hourIn } from '@/lib/today';

/** The key the browser needs before it accepts reminders from this server. */
export const GET = () => respond(() => ({ key: pushKeys().publicKey }));

const validZone = (zone: unknown): zone is string => {
  try {
    return typeof zone === 'string' && zone !== '' && hourIn(zone, 0) >= 0;
  } catch {
    return false;
  }
};

/** One reminder a day on this device, at this hour. No hour: no more reminders. */
export async function POST(req: Request) {
  const { subscription, hour, timeZone } = await req.json().catch(() => ({}));
  return respond(async (user) => {
    const endpoint = subscription?.endpoint;
    if (typeof endpoint !== 'string' || !isPushService(endpoint)) throw new UserError('badRequest');
    if (hour === null) {
      if (listReminders().some((r) => r.endpoint === endpoint && r.userId === user.id))
        deleteReminder(endpoint);
      return;
    }
    const { p256dh, auth } = subscription.keys ?? {};
    if (
      !Number.isInteger(hour) ||
      hour < 0 ||
      hour > 23 ||
      !validZone(timeZone) ||
      typeof p256dh !== 'string' ||
      typeof auth !== 'string'
    )
      throw new UserError('badRequest');
    saveReminder({
      endpoint,
      userId: user.id,
      subscription: JSON.stringify({ endpoint, keys: { p256dh, auth } }),
      hour,
      timeZone,
      language: await language(),
    });
  });
}
