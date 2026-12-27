import { cookies, headers } from 'next/headers';
import { parseLanguage } from './language.ts';
import { wordsIn } from './words/index.ts';

/** The language of the person who sends the current request. */
export const language = async () =>
  parseLanguage((await cookies()).get('language')?.value, (await headers()).get('accept-language'));

export const words = async () => wordsIn(await language());
