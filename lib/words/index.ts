import type { Language } from '../language.ts';
import { en, type Words } from './en.ts';
import { fr } from './fr.ts';
import { spaced } from './spaced.ts';

export type { Words };

const all: Record<Language, Words> = { en, fr: spaced(fr) };
export const wordsIn = (language: Language) => all[language];

/** Known errors travel as a key (see lib/errors.ts); others, such as those of Codex, are shown as they are. */
export const explain = (words: Words, error: string) =>
  (words.errors as Record<string, string>)[error] ?? error;
