import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  generateVAPIDKeys,
  type PushSubscription,
  sendNotification,
  type VapidKeys,
} from 'web-push';
import { dataDir } from './config.ts';
import {
  callOfTheDay,
  deleteReminder,
  levelOf,
  listReminders,
  markReminded,
  type Reminder,
} from './db.ts';
import { partnerOf } from './situations.ts';
import { dateIn, hourIn } from './today.ts';
import { wordsIn } from './words/index.ts';

// Browser makers ask who is sending. The project, not the address or the owner of this server.
const CONTACT = 'https://github.com/harkham/dring';

let keys: VapidKeys | undefined;
/** Created once: a reminder accepted with one pair of keys is lost with another. */
export function pushKeys() {
  if (keys) return keys;
  const file = join(dataDir(), 'push-keys.json');
  if (!existsSync(file))
    writeFileSync(file, JSON.stringify(generateVAPIDKeys()), { mode: 0o600, flag: 'wx' });
  keys = JSON.parse(readFileSync(file, 'utf8')) as VapidKeys;
  return keys;
}

const services = [
  'fcm.googleapis.com',
  'push.apple.com',
  'push.services.mozilla.com',
  'notify.windows.com',
];
/** The browser gives the address to call: only the services of browser makers are accepted, never a chosen server. */
export function isPushService(endpoint: string) {
  if (!URL.canParse(endpoint)) return false;
  const { protocol, hostname, port } = new URL(endpoint);
  return (
    protocol === 'https:' &&
    !port &&
    services.some((s) => hostname === s || hostname.endsWith(`.${s}`))
  );
}

async function remind(r: Reminder, now: number) {
  const today = callOfTheDay(r.userId, r.timeZone, now);
  const day = dateIn(r.timeZone, now);
  // Before anything else: if sending fails halfway, better no reminder than two.
  markReminded(r.endpoint, day);
  if (today.done) return;
  const w = wordsIn(r.language);
  // Before the first call, only Alex can be waiting.
  const partner = partnerOf(levelOf(r.userId) ? today.situation : 'chat');
  const message = {
    title: w.reminder.title(partner.name),
    body: today.point ? w.reminder.about(w.points[today.point.key]) : w.reminder.body,
  };
  const { publicKey, privateKey } = pushKeys();
  try {
    await sendNotification(
      JSON.parse(r.subscription) as PushSubscription,
      JSON.stringify(message),
      { vapidDetails: { subject: CONTACT, publicKey, privateKey }, TTL: 3 * 3600, timeout: 15_000 },
    );
  } catch (e) {
    const { statusCode } = e as { statusCode?: number };
    // The app was removed from the phone, or notifications were turned off.
    if (statusCode === 404 || statusCode === 410) deleteReminder(r.endpoint);
    else console.error('[reminder]', statusCode ?? (e as Error).message);
  }
}

/** Sends the reminders whose hour has come, once a day each. */
export async function sendReminders(now = Date.now()) {
  const due = listReminders().filter(
    (r) => hourIn(r.timeZone, now) === r.hour && r.lastDay !== dateIn(r.timeZone, now),
  );
  await Promise.all(due.map((r) => remind(r, now)));
}
