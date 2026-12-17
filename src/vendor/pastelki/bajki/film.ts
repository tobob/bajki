// Copied from the Pastelki repo (frontend/src/bajki/film.ts) by tools/sync-stories.mjs. Do not edit here: change it in
// Pastelki and run `npm run sync`. The app draws book pages with this very logic, so they move like on the site.
/* eslint-disable */
/**
 * A book page that shows a real shot of the book's film (Bob 2026-12-15/16: „te filmy powinny wyglądać tak jak video
 * na youtube”): the same drawings, set, sizes and moves as in the episode, alive in the reader. The shot is cut out of
 * the episode's render plan offline (`node scripts/bajki-shots.mjs film <slug>`, filmCompile.ts) into
 * `film/<slug>.json`; here it becomes a Studio project for the same engine that draws the films.
 * The shot plays (from `t` to `end` in the film's time) and then rests: eyes, breath, wings and leaves go on living.
 */
import type { Anim, Layer, Project } from '../video/model'
import type { Pic } from './book'

/** a page's `film` field */
export interface FilmSpec {
  /** the moment of the film (seconds) the page opens at */
  t: number
  /** where the shot ends and rests (default: up to 10 s on, always before the next change of the big round screen) */
  to?: number
  /** another episode than the book's own */
  episode?: string
  /** zoom (1 = the whole picture) and the middle of the frame, 0…1 (default 0.5, 0.5) */
  z?: number
  x?: number
  y?: number
  /** things of the shot this page does not need (library slug or the scene's own name) */
  hide?: string[]
  /** things that hang in the air: they hover there with beating wings */
  fly?: string[]
  /** nobody talks (a page the book tells itself) */
  quiet?: boolean
  /** the garden's season, when the story is told at another time of year than the film */
  world?: 'summer'
  /** a film character that keeps walking for as long as the page is open, to and fro between `range` (the middle of
   *  the creature, 0…1 of the picture's width). The film shows a walk once and it is over in a second or two; a page
   *  stays for half a minute, and a creature the text says is walking has to walk (Bob 2026-12-15). */
  stroll?: 'cat' | 'caterpillar' | 'caterpillar-small'
  range?: [number, number]
  /** library pictures the shot draws (written by the export; the API resolves them) */
  use?: string[]
}

export type FilmLayer = Pick<Layer, 'x' | 'y' | 'size'> & Partial<Pick<Layer, 'flip' | 'rot' | 'opacity' | 'blur' | 'from' | 'to' | 'life' | 'facing' | 'shadow'>> & {
  id: string
  /** library slug (drawn with the library's latest file) or `art`: the scene's own drawing (index in FilmFile.art) */
  slug: string
  art?: number
  /** [type, start, dur, params, ease, target?] */
  anims?: [string, number, number, Record<string, number>, Anim['ease'], string?][]
}
/** The walker of a shot: `frames` = one walk cycle (facing right) then the standing pose, all as indexes of
 *  FilmFile.art. It stands in the layer order just before `at`. `stride` = how far one cycle carries it (picture px):
 *  moving it by exactly that keeps the paws from sliding. */
export interface Stroll {
  frames: number[]; at: number; x0: number; x1: number; y: number; size: number; stride: number; cycle: number; rest: number; from: number
  /** a crawl: once from (x0, y) to (x1, y1) in `once` seconds, then it stays and keeps wriggling (no turning round) */
  once?: number; y1?: number
}
export interface FilmShot { t: number; end: number; width: number; height: number; background: string; springy: number; screen: boolean; layers: FilmLayer[]; stroll?: Stroll }
export interface FilmFile { _generated: string; art: string[]; shots: Record<string, FilmShot> }

/** Which shot a page shows: everything that changes the cut itself (the framing is applied here, at reading time). */
export const filmKey = (f: FilmSpec): string =>
  [f.episode ?? '', f.t, f.to ?? '', f.world ?? '', (f.hide ?? []).join(','), (f.fly ?? []).join(','), f.quiet ? 'q' : '', f.stroll ? `${f.stroll}:${(f.range ?? []).join('-')}` : ''].join('|')

/** Where the walker is at the film's time `t`: it walks a whole number of cycles one way, stands, turns, walks back.
 *  `frame` indexes `Stroll.frames` (the last one is the standing pose), `left` = it faces the way it goes. */
export function strollAt(s: Stroll, t: number): { x: number; y: number; frame: number; left: boolean } {
  if (s.once) {
    const tau = Math.max(0, t - s.from), p = Math.min(1, tau / s.once), n = s.frames.length
    return { x: s.x0 + (s.x1 - s.x0) * p, y: s.y + ((s.y1 ?? s.y) - s.y) * p, frame: Math.floor((tau / s.cycle) * n) % n, left: false }
  }
  const cycles = Math.max(1, Math.round((s.x1 - s.x0) / s.stride)), walk = cycles * s.cycle, len = s.stride * cycles
  const leg = walk + s.rest, u = (((t - s.from) % (2 * leg)) + 2 * leg) % (2 * leg)
  const left = u >= leg, tau = left ? u - leg : u, gone = Math.min(1, tau / walk) * len
  const n = s.frames.length - 1
  return { x: left ? s.x0 + len - gone : s.x0 + gone, y: s.y, frame: tau >= walk ? n : Math.floor((tau / s.cycle) * n) % n, left }
}
const strollId = (id: string, i: number) => `${id}-stroll-${i}`
/** Puts the walker where it is at `t` (the engine reads x, flip and opacity of a layer at every frame). */
export function stroll(p: Project, shot: FilmShot, id: string, t: number): void {
  const s = shot.stroll
  if (!s) return
  const now = strollAt(s, t)
  for (let i = 0; i < s.frames.length; i++) {
    const l = p.layers.find((x) => x.id === strollId(id, i))
    if (l) (l.opacity = i === now.frame ? 1 : 0, l.x = now.x, l.y = now.y, l.flip = now.left)
  }
}


/** The shot as a Studio project (the engine's own format). */
export function filmProject(shot: FilmShot, file: FilmFile, pics: Record<string, Pic>, svgs: Map<string, string>, id: string): Project {
  const layers: Layer[] = []
  for (const l of shot.layers) {
    const svg = l.art != null ? file.art[l.art] : svgs.get(pics[l.slug]?.svg ?? '')
    if (!svg) continue
    layers.push({
      id: `${id}-${l.id}`, slug: l.slug, name: l.slug, svgUrl: '', svg, x: l.x, y: l.y, size: l.size, flip: !!l.flip, rot: l.rot ?? 0,
      opacity: l.opacity ?? 1, blur: l.blur ?? 0, from: l.from ?? 0, to: l.to ?? null, life: l.life, facing: l.facing, shadow: l.shadow,
      anims: (l.anims ?? []).map(([type, start, dur, params, ease, target], i): Anim => ({ id: `${id}-${l.id}-${i}`, type, start, dur, params, ease, ...(target ? { target: `${id}-${target}` } : {}) })),
    })
  }
  const s = shot.stroll
  if (s) {
    const walker = s.frames.map((art, i): Layer => ({
      id: strollId(id, i), slug: 'film-stroll', name: 'film-stroll', svgUrl: '', svg: file.art[art]!, x: s.x0, y: s.y, size: s.size, flip: false, rot: 0,
      opacity: i ? 0 : 1, blur: 0, from: s.from, to: null, anims: [],
    }))
    const next = shot.layers[s.at]
    const at = next ? layers.findIndex((l) => l.id === `${id}-${next.id}`) : -1
    layers.splice(at < 0 ? layers.length : at, 0, ...walker)
  }
  return {
    v: 1, id, name: id, width: shot.width, height: shot.height, fps: 30, duration: shot.end + 600, background: shot.background,
    camera: [], layers, sounds: [], tracks: 0, springy: shot.springy, updatedAt: '',
  }
}

/** The widest picture a portrait phone must still show: both friends of a film stand inside it. */
const FRIENDS_W = 0.8
/**
 * The part of the film's 16:9 picture a page shows, for a frame of this shape (width / height): the 16:10 stage, or the
 * 4:3 of a portrait phone, which shows a little more sky and ground instead of cutting the friends at the sides.
 */
export function filmFrame(f: FilmSpec, aspect: number, W = 1920, H = 1080) {
  const wide = Math.min(W, (H / (f.z ?? 1)) * 1.6)
  const w = aspect >= 1.6 ? wide : Math.max((wide / 1.6) * aspect, Math.min(wide, W * FRIENDS_W)), h = w / aspect
  // the set is drawn a little past the picture's edges (episode.ts scenery): up to 6 % is safe
  const keep = (mid: number, len: number, full: number) => {
    const pad = Math.max(0, Math.min(full * 0.06, (len - full) / 2))
    return len >= full ? (full - len) / 2 : Math.min(full + pad - len, Math.max(-pad, mid * full - len / 2))
  }
  return { x: keep(f.x ?? 0.5, w, W), y: keep(f.y ?? 0.5, h, H), w, h }
}
