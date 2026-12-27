import { cookies, headers } from 'next/headers';
import { parseLanguage } from './language.ts';
import { wordsIn } from './words/index.ts';

/** The language of the person who sends the current request. */
export const language = async () =>
  parseLanguage((await cookies()).get('language')?.value, (await headers()).get('accept-language'));

/** The time zone of the browser (app/nav.tsx): "today" depends on where one is. */
export const timeZone = async () => {
  const zone = (await cookies()).get('timezone')?.value;
  return zone && decodeURIComponent(zone);
};

export const words = async () => wordsIn(await language());
