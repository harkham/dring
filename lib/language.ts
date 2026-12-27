export const languages = ['en', 'fr'] as const;
/** The language of the interface, the reports and the lessons. Calls are always in English. */
export type Language = (typeof languages)[number];

/** The language that was chosen, or else the first one the browser asks for that we have. */
export function parseLanguage(chosen: string | undefined, accepted?: string | null): Language {
  const wanted = [chosen, ...(accepted ?? '').split(',')].map((l) =>
    l?.trim().slice(0, 2).toLowerCase(),
  );
  for (const w of wanted) {
    const found = languages.find((l) => l === w);
    if (found) return found;
  }
  return 'en';
}
