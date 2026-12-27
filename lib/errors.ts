import type { Words } from './words/en.ts';

export type ErrorKey = keyof Words['errors'];

/** Carries a key of the dictionary: the language is only chosen when someone reads the message. */
export class KnownError extends Error {
  constructor(key: ErrorKey) {
    super(key);
  }
}
/** The request itself is wrong, as opposed to a failure of the server or of Codex. */
export class UserError extends KnownError {}
