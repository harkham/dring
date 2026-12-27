export const themes = ['light', 'dark', 'auto'] as const;
export type Theme = (typeof themes)[number];
/** "auto" follows the device. */
export const parseTheme = (v: unknown): Theme => themes.find((t) => t === v) ?? 'auto';
