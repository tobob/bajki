// Copied from the Pastelki repo (frontend/src/bajki/book.ts) by tools/sync-stories.mjs. Do not edit here: change it in
// Pastelki and run `npm run sync`. The app draws book pages with this very logic, so they move like on the site.
/* eslint-disable */
/**
 * Bajki do czytania (docs/BAJKI.md): the book format and its vocabulary. A book is plain JSON
 * (`frontend/src/bajki/books/<slug>.json`); the API (`backend/app/bajki.py`) serves it with the library pictures
 * resolved to their latest approved files. Unknown animations, backgrounds and sparkles never break a page:
 * the reader skips an unknown animation and draws a fallback scene (`backgroundOf`, `sparklesOf`).
 */

import type { FilmSpec } from './film'

export type Text = { pl: string; en: string } & Partial<Record<string, string>>

export interface BookLayer {
  /** library slug (the latest approved version is drawn) */
  picture: string
  /** centre of the picture in the 16:10 frame, 0…1 */
  x: number
  y: number
  /** size relative to the standard (1 = a character the size of Bob) */
  k: number
  anim?: string[]
  /** -1 = mirrored */
  face?: -1 | 1
  /** draw only the picture's lower part, from `front` (0…100 of its height) down: the front rim of a nest drawn
   *  again over a character, so it sits IN the nest (layers: nest, character, the same nest with front: 60) */
  front?: number
  /** pollen balls stuck to a bee (0…14; the count grows page by page as she visits flowers): small round balls in
   *  pollen colours on her body; a flying bee with pollen leaves a soft trail of golden pollen sparkles */
  pollen?: number
  /** a winter cluster of this many bees (CLUSTER_MIN…CLUSTER_MAX) packed round (x, y) in an oval about k standard boxes
   *  wide: every bee is its own library picture that blinks, shivers and shuffles a little on its own — never one
   *  wobbling ball (Bob 2026-12-09). The queen is a separate layer on top, in the middle. */
  cluster?: number
}

export interface BookScene {
  background: string
  /** "window": the picture is seen through a round window (the channel's series look; nice for hive-inside) */
  frame?: 'window'
  /** "warm-cold": a schematic overlay on the page's cluster — warm (red/orange) in the middle, cold (blue) at the
   *  edge, with slow arrows of bees going in and out (pszczolki-zima) */
  schema?: 'warm-cold'
  /** false: the background leaves out its own moon (or sun), because the page draws the character `moon`/`sun`
   *  picture instead — there is always exactly ONE moon on a page (Bob 2026-12-09) */
  sky_light?: false
  /** "barn": the page is inside the sheepfold (scenery.tsx `Barn` + straw over the animals' legs) instead of the
   *  outdoor `background`, which stays as the page's time of day */
  indoors?: 'barn'
  layers: BookLayer[]
  sparkles?: string
  /** the page shows a real shot of the book's film (film.ts) instead of `background` + `layers` */
  film?: FilmSpec
}

export interface BookPage extends BookScene {
  text: Text
  note?: string
}

export interface MissingArt {
  slug: string
  what: string
  pages?: number[]
  fallback?: string
}

export interface Book {
  slug: string
  episode?: string
  status: 'draft' | 'published'
  title: Text
  blurb: Text
  age?: string
  minutes?: number
  cover: BookScene
  pages: BookPage[]
  /** the „Dobranoc” screen, when the story ends somewhere other than under the night sky with the cover's characters
   *  (its pictures must also be used on a page, so the reader has them) */
  sleep?: BookScene
  end: Text
  facts_checked?: { claim: string; claims?: Record<string, string>; source: string }[]
  missing_art?: MissingArt[]
}

/** One picture the API resolved for a book: the file to draw and its library category (characters come alive). */
export interface Pic {
  svg: string
  category: string
}

/** What `/api/bajki/<slug>` returns: the book plus its pictures (slug → file) and what the library still lacks. */
export interface BookData extends Book {
  pictures: Record<string, Pic>
  /** slugs drawn by a stand-in (missing_art.fallback) */
  standins?: Record<string, string>
  /** slugs that could not be drawn at all (left out of the page) */
  missing?: string[]
}

/** A card of `/api/bajki` (the list). */
export interface BookCard {
  slug: string
  status: 'draft' | 'published'
  title: Text
  blurb: Text
  minutes?: number
  age?: string
  pages: number
  cover: BookScene
  pictures: Record<string, Pic>
}

// ── vocabulary (docs/BAJKI.md) ───────────────────────────────────────────────────────────────

export const ANIMS = ['breathe', 'blink', 'look:left', 'look:right', 'look:up', 'look:down', 'walk', 'walk:from-left', 'walk:from-right',
  'walk:to-right', 'walk:to-left', 'hop', 'fly:loop', 'fly:path', 'sway', 'flap', 'sleepy', 'sleep', 'joy', 'talk', 'bow', 'waggle', 'tremble', 'emerge', 'sweep',
  'swap:out', 'swap:in', 'handoff'] as const
export const SCHEMAS = ['warm-cold'] as const
/** the light every background draws in its sky by itself (scenery.tsx): a page must not add a second one */
export const SKY_LIGHT: Record<Background, 'moon' | 'sun' | null> = {
  'meadow-day': 'sun', 'meadow-dusk': 'moon', 'meadow-night': 'moon', 'hive-inside': null, 'garden-flowers': 'sun', orchard: 'sun',
  'winter-snow': 'sun', 'winter-dusk': 'moon', 'winter-night': 'moon', 'sky-stars': 'moon',
}
/** most pollen balls a bee can carry (bajki/stage.ts POLLEN_SPOTS) */
export const POLLEN_MAX = 14
/** how many bees a winter cluster may have (bajki/stage.ts clusterBees) */
export const CLUSTER_MIN = 6
export const CLUSTER_MAX = 48
export const BACKGROUNDS = ['meadow-day', 'meadow-dusk', 'meadow-night', 'hive-inside', 'garden-flowers', 'orchard', 'winter-snow',
  'winter-dusk', 'winter-night', 'sky-stars'] as const
export const SPARKLES = ['fireflies', 'pollen', 'snow', 'stars', 'petals', 'dust', 'none'] as const
export type Background = (typeof BACKGROUNDS)[number]
export type Sparkle = (typeof SPARKLES)[number]

export const isAnim = (a: string) => (ANIMS as readonly string[]).includes(a)
/** An unknown background id → the nearest calm scene by its words (night, winter, hive…), else the dusk meadow. */
export function backgroundOf(id: string | undefined): Background {
  if (id && (BACKGROUNDS as readonly string[]).includes(id)) return id as Background
  const s = id ?? ''
  if (/hive|ul/.test(s)) return 'hive-inside'
  if (/winter|snow|zima|snieg/.test(s)) return /night|noc/.test(s) ? 'winter-night' : /dusk|evening|zmierzch|wieczor/.test(s) ? 'winter-dusk' : 'winter-snow'
  if (/star|sky|space|kosmos|gwiazd/.test(s)) return 'sky-stars'
  if (/night|noc/.test(s)) return 'meadow-night'
  if (/dusk|evening|zmierzch|wieczor/.test(s)) return 'meadow-dusk'
  if (/orchard|sad|apple/.test(s)) return 'orchard'
  if (/garden|flower|ogrod|kwiat/.test(s)) return 'garden-flowers'
  if (/day|dzien/.test(s)) return 'meadow-day'
  return 'meadow-dusk'
}
export const sparklesOf = (id: string | undefined): Sparkle => ((SPARKLES as readonly string[]).includes(id ?? '') ? (id as Sparkle) : 'none')

export const PAGES_MIN = 15
export const PAGES_MAX = 30

/** The book's text in this language (pl and en always exist; a language without it falls back to en). */
export const textOf = (t: Text, lang: string) => t[lang] ?? (lang === 'pl' ? t.pl : t.en)

/** A checked fact in the reader's language (`claims`), else the Polish original. */
export const claimOf = (f: { claim: string; claims?: Record<string, string> }, lang: string) => f.claims?.[lang] ?? f.claim

/** Every library slug one scene draws (a film shot: the pictures of the shot). */
export const sceneSlugs = (s: BookScene): string[] => s.film ? s.film.use ?? [] : s.layers.map((l) => l.picture)

/** Every library slug a book draws (cover + pages), stand-ins included. */
export function bookSlugs(b: Pick<Book, 'cover' | 'pages'>): string[] {
  const out = new Set<string>()
  for (const s of [b.cover, ...b.pages]) for (const x of sceneSlugs(s)) out.add(x)
  return [...out]
}

/**
 * Structural check of one book (the same rules as `frontend/scripts/bajki.py validate`, which also checks the
 * library): returns the problems, [] = fine.
 */
export function validateBook(b: Book, file?: string): string[] {
  const p: string[] = []
  const where = (i: number | 'cover') => (i === 'cover' ? 'cover' : `page ${i + 1}`)
  if (!/^[a-z0-9][a-z0-9-]*$/.test(b.slug ?? '')) p.push(`slug "${b.slug}" is not a-z0-9-`)
  if (file && file !== b.slug) p.push(`file name ${file} ≠ slug ${b.slug}`)
  if (b.status !== 'draft' && b.status !== 'published') p.push(`status must be draft|published`)
  for (const k of ['title', 'blurb', 'end'] as const) if (!b[k]?.pl || !b[k]?.en) p.push(`${k} needs pl and en`)
  if (!Array.isArray(b.pages)) return [...p, 'no pages']
  if (b.pages.length < PAGES_MIN || b.pages.length > PAGES_MAX) p.push(`${b.pages.length} pages (must be ${PAGES_MIN}–${PAGES_MAX})`)
  const scenes: [number | 'cover', BookScene][] = [['cover', b.cover], ...b.pages.map((x, i) => [i, x] as [number, BookScene])]
  for (const [i, s] of scenes) {
    if (!s || !Array.isArray(s.layers)) {
      p.push(`${where(i)}: no layers`)
      continue
    }
    if (!(BACKGROUNDS as readonly string[]).includes(s.background)) p.push(`${where(i)}: unknown background "${s.background}" (drawn as ${backgroundOf(s.background)})`)
    if (s.frame && s.frame !== 'window') p.push(`${where(i)}: unknown frame "${s.frame}"`)
    const light = SKY_LIGHT[backgroundOf(s.background)]
    if (light && s.sky_light !== false && s.layers.some((l) => l.picture === light))
      p.push(`${where(i)}: two ${light}s — the background "${s.background}" already draws one (drop the ${light} layer or set "sky_light": false)`)
    if (s.schema && !(SCHEMAS as readonly string[]).includes(s.schema)) p.push(`${where(i)}: unknown schema "${s.schema}"`)
    if (s.sparkles && !(SPARKLES as readonly string[]).includes(s.sparkles)) p.push(`${where(i)}: unknown sparkles "${s.sparkles}"`)
    if (i !== 'cover') {
      const t = (s as BookPage).text
      if (!t?.pl || !t?.en) p.push(`${where(i)}: text needs pl and en`)
    }
    let moving = 0
    for (const l of s.layers) {
      if (!l.picture) p.push(`${where(i)}: a layer without picture`)
      for (const k of ['x', 'y'] as const) if (!(typeof l[k] === 'number' && l[k] >= -0.3 && l[k] <= 1.3)) p.push(`${where(i)}: ${l.picture}.${k} out of the frame`)
      if (!(typeof l.k === 'number' && l.k > 0 && l.k <= 4)) p.push(`${where(i)}: ${l.picture}.k must be 0…4`)
      if (l.pollen != null && !(Number.isInteger(l.pollen) && l.pollen >= 0 && l.pollen <= POLLEN_MAX)) p.push(`${where(i)}: ${l.picture}.pollen must be 0…${POLLEN_MAX}`)
      if (l.cluster != null && !(Number.isInteger(l.cluster) && l.cluster >= CLUSTER_MIN && l.cluster <= CLUSTER_MAX)) p.push(`${where(i)}: ${l.picture}.cluster must be ${CLUSTER_MIN}…${CLUSTER_MAX}`)
      for (const a of l.anim ?? []) if (!isAnim(a)) p.push(`${where(i)}: unknown anim "${a}" (skipped by the reader)`)
      if ((l.anim ?? []).some((a) => !['breathe', 'blink', 'sway', 'tremble', 'sleep', 'sleepy', 'swap:out', 'swap:in'].includes(a))) moving++
    }
    if (moving > 3) p.push(`${where(i)}: ${moving} moving pictures (at most 3)`)
  }
  return p
}
