/**
 * The bundled books (content/, written by tools/sync-stories.mjs from pastelki.club: published books only, every
 * picture they draw, the site's reader texts and list sections). Everything is in the app: no network, ever.
 */
import type { Book, Pic } from '@/vendor/pastelki/bajki/book';
import type { FilmFile } from '@/vendor/pastelki/bajki/film';

import { BOOK_JSON, FILM_JSON, GROUP_JSON, PICTURE_JSON, UI_JSON } from './generated';

/** a bundled book: the site's format plus the languages it carries completely */
export type AppBook = Book & { langs: string[] };
export interface Picture { v: number; category: string; svg: string }
export type UiTexts = {
  [K in 'kicker' | 'h' | 'lead' | 'homeLead' | 'howT' | 'minutes' | 'pages' | 'age' | 'read' | 'start' | 'prev' | 'next' | 'page' | 'cover' | 'fromStart'
    | 'night' | 'day' | 'back' | 'goodnight' | 'again' | 'more' | 'facts' | 'musicOn' | 'musicOff' | 'musicCredit' | 'hideBar' | 'hideBarLabel'
    | 'showBar' | 'offline' | 'privacy']: string } & { how: string[] };

/**
 * A fact is shown to the grown-ups only with a web source (a link out, behind the gate). The site's books also carry
 * editorial notes in `facts_checked` (a source like "personas/personas.json", Polish only): those are for the authors,
 * not facts, and their "source" could not open; the app leaves them out.
 */
const isWebFact = (f: { source?: string }) => /^https?:\/\/[^\s]+$/.test(f.source ?? '');
export const BOOKS: Record<string, AppBook> = Object.fromEntries(
  Object.entries(BOOK_JSON as Record<string, AppBook>).map(([k, b]) => [k, { ...b, facts_checked: b.facts_checked?.filter(isWebFact) }]),
);
export const PICTURES: Record<string, Picture> = PICTURE_JSON as Record<string, Picture>;
export const FILMS: Record<string, FilmFile> = FILM_JSON as Record<string, FilmFile>;
export const UI: Record<string, UiTexts> = UI_JSON as Record<string, UiTexts>;
const G = GROUP_JSON as { order: string[]; groups: { id: string; episodes: string[] }[]; names: Record<string, Record<string, string>> };

/** the books in the site's list order */
export const BOOK_LIST: AppBook[] = [...G.order.filter((s) => BOOKS[s]), ...Object.keys(BOOKS).filter((s) => !G.order.includes(s))].map((s) => BOOKS[s]!);

/** The list's sections as on the site (BooksSection.tsx): series groups by the book's episode, then the rest. */
export function sections(lang: string): { id: string; title: string | null; books: AppBook[] }[] {
  const out: { id: string; title: string | null; books: AppBook[] }[] = [];
  for (const g of G.groups) {
    const books = BOOK_LIST.filter((b) => b.episode && g.episodes.includes(b.episode));
    if (books.length) out.push({ id: g.id, title: G.names[lang]?.[g.id] ?? G.names.en?.[g.id] ?? null, books });
  }
  const rest = BOOK_LIST.filter((b) => !G.groups.some((g) => b.episode && g.episodes.includes(b.episode)));
  if (rest.length) out.push({ id: 'rest', title: null, books: rest });
  return out;
}

/** A book text in this language (the site's textOf: a missing language reads the English one). */
export const textOf = (t: Record<string, string | undefined>, lang: string) => t[lang] ?? (lang === 'pl' ? t.pl : t.en) ?? '';
export const claimOf = (f: { claim: string; claims?: Record<string, string> }, lang: string) => f.claims?.[lang] ?? f.claim;

/** The engine's picture tables for a book: slug -> `pic:<slug>`, `pic:<slug>` -> markup. */
export function bookArt(slug: string): { pics: Record<string, Pic>; svgs: Map<string, string>; film: FilmFile | null } {
  const pics: Record<string, Pic> = {};
  const svgs = new Map<string, string>();
  for (const [s, p] of Object.entries(PICTURES)) {
    pics[s] = { svg: `pic:${s}`, category: p.category };
    svgs.set(`pic:${s}`, p.svg);
  }
  return { pics, svgs, film: FILMS[slug] ?? null };
}
