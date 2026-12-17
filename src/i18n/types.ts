import type en from './locales/en';

export type Key = keyof (typeof en)['strings'];
/** App strings of one language plus number words 0..9 (the parental gate writes its question in words). */
export type Locale = { strings: Record<string, string>; numbers: string[] };
