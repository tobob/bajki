import { Platform } from 'react-native';

/**
 * Pastelki brand tokens (pastelki docs/BRAND.md; values copied from pastelki frontend/src/brand/tokens.ts: change
 * them there first, never invent new ones). The reader's own colours are the site's bajki.css ones (READER below).
 */
export const INK = { DEFAULT: '#4B4453', soft: '#6E6677', faint: '#6F6879', deep: '#3F3946' } as const;
export const CREAM = { DEFAULT: '#FFF8EC', 50: '#FFFCF6', 200: '#FDEFD7', 300: '#F8E2BE' } as const;

export const ACCENTS = {
  berry: { DEFAULT: '#E5534B', deep: '#C23A33', soft: '#F7B7B1', tint: '#FDE7E4' },
  sun: { DEFAULT: '#F6C945', deep: '#8A6400', soft: '#FBE59E', tint: '#FEF6D8' },
  sky: { DEFAULT: '#4A90D9', deep: '#2F6DB3', soft: '#A9CDF1', tint: '#E3F0FC' },
  leaf: { DEFAULT: '#5BB36A', deep: '#367842', soft: '#AEDDB5', tint: '#E3F4E5' },
  peach: { DEFAULT: '#F28C38', deep: '#A8560F', soft: '#F9C79A', tint: '#FDEBDB' },
  plum: { DEFAULT: '#9B6BC9', deep: '#7E52B3', soft: '#D2BDE8', tint: '#F0E8F8' },
  rose: { DEFAULT: '#F29BB8', deep: '#B5446D', soft: '#F8CADA', tint: '#FDEBF1' },
} as const;

/** The grown-ups' screens and the gate: the brand inverted (ink backgrounds, cream text), as in Dobranoc. */
export const NIGHT = {
  bg: INK.deep,
  card: INK.DEFAULT,
  raised: INK.soft,
  text: CREAM[50],
  soft: CREAM[300],
  faint: '#C9BFD3',
  line: 'rgba(255, 252, 246, 0.14)',
} as const;

/** The reader, day and night (pastelki bajki.css: the night page #1d1934, the card at 85 % with a faint ring). */
export const READER = {
  day: { bg: CREAM.DEFAULT, card: '#FFFFFF', ring: 'rgba(75, 68, 83, 0.10)', text: INK.DEFAULT, soft: INK.soft, button: INK.DEFAULT, buttonText: '#FFFFFF', chip: CREAM[200] },
  night: { bg: '#141127', card: 'rgba(29, 25, 52, 0.85)', ring: 'rgba(255, 255, 255, 0.10)', text: '#F3EEFB', soft: '#C9BFD3', button: ACCENTS.sun.DEFAULT, buttonText: INK.deep, chip: 'rgba(255, 255, 255, 0.10)' },
} as const;
export type ReaderLook = { [K in keyof (typeof READER)['day']]: string };

/** focus ring (tokens.ts `focus.ring` = sky-deep on light, `adminDark.focus` on dark): TV remote and keyboard focus */
export const FOCUS = { day: ACCENTS.sky.deep, night: '#9CC8F5' } as const;

export const RADIUS = { card: 28, tile: 24, pill: 999 } as const;

export const FONT = Platform.select({ ios: 'ui-rounded', default: undefined });
