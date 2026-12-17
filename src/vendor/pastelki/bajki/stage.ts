// Copied from the Pastelki repo (frontend/src/bajki/stage.ts) by tools/sync-stories.mjs. Do not edit here: change it in
// Pastelki and run `npm run sync`. The app draws book pages with this very logic, so they move like on the site.
/* eslint-disable */
/**
 * One book page → a Studio project (video/model.ts) the channel's own engine draws (video/scene.ts + anims.ts), so the
 * pictures move exactly like on the channel: alive idle (breathing, natural blinks, glances), wings that buzz,
 * walks, hops, flights, faces. The book's words (docs/BAJKI.md `anim`) become calm, looping engine animations:
 * little happens, slowly, again and again — like a GIF. Pure: same page → same project (testable without a DOM).
 *
 * Time: the reader plays t = seconds since the page opened, wrapped at LOOP; repeating moves are laid out as many
 * short blocks over LOOP (cheap: the engine folds only a few dozen blocks per layer).
 */
import { WINGS, type Anim, type Layer, type Project } from '../video/model'
import { isCharacter, newLayer } from '../video/model'
import type { BookScene, Pic } from './book'

/** the stage: 16:10 */
export const W = 1600
export const H = 1000
/** the standard picture box (k = 1): a character the size of Bob — a third-plus of the frame's height */
export const STANDARD = 0.4 * H
/** seconds before the page's time starts over (a page is read in well under a minute) */
export const LOOP = 600

let n = 0
const anim = (type: string, start: number, dur: number, params: Record<string, number> = {}, ease: Anim['ease'] = 'linear'): Anim =>
  ({ id: `b${(n++).toString(36)}`, type, start, dur, ease, params })

/** Blocks of `make(start)` every `every` seconds from `first` until LOOP. */
function repeat(first: number, every: number, make: (start: number, i: number) => Anim[]): Anim[] {
  const out: Anim[] = []
  for (let s = first, i = 0; s < LOOP - every; s += every, i++) out.push(...make(s, i))
  return out
}

/** A small deterministic jitter (so two pictures on a page never move in step). */
const jitter = (seed: string, k: number) => {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0
  return ((Math.abs(h) % 1000) / 1000) * k
}

/**
 * Comb pictures (the library's cell drawings and the honeycomb): where their hexagon sits in the 100×100 picture
 * (centre, radius; pointy-top like the backdrop). On a hive-inside page the comb backdrop is laid out round them,
 * so the big cell sits IN the comb (scenery.tsx `comb`), and they keep still (no breathing that would lift them out).
 */
export const COMB_FIT: Record<string, { cx: number; cy: number; r: number }> = {
  'komorka-jajeczko': { cx: 50, cy: 50, r: 43.7 }, 'komorka-larwa': { cx: 50, cy: 50, r: 43.7 }, 'komorka-pokrywka': { cx: 50, cy: 50, r: 43.7 },
  'komorka-poczwarka': { cx: 50, cy: 50, r: 43.7 }, 'komorka-dziurka': { cx: 50, cy: 50, r: 43.7 }, 'komorka-pusta': { cx: 50, cy: 50, r: 43.7 }, plaster: { cx: 50, cy: 50, r: 16.72 },
}

/** The comb backdrop's grid for a scene (stage px), or null when no comb picture is on it. */
export function combOf(scene: BookScene): { cx: number; cy: number; r: number } | null {
  const l = scene.layers.find((x) => x.picture in COMB_FIT)
  if (!l) return null
  const f = COMB_FIT[l.picture]!, size = STANDARD * l.k
  return { cx: l.x * W + ((f.cx - 50) / 100) * size, cy: l.y * H + ((f.cy - 50) / 100) * size, r: (f.r / 100) * size }
}

/** Library pictures drawn facing left that the engine's own list (video/model.ts) does not know yet. */
const DRAWN_LEFT = new Set(['bee', 'mala-pszczolka-w-ulu', 'hedgehog'])

/** When `swap:out` / `swap:in` pictures cross-fade: the bee of `emerge` is out of its cell by then (it starts at 2.2 s). */
export const SWAP_AT = 4.4

/**
 * Pollen balls on a bee (layer `pollen`: how many; Bob 2026-12-09, like the channel's nectar-and-pollen episode):
 * small round balls in pollen colours stuck to her body — the hind-leg „baskets” first, then the back and the sides.
 * Places in the library bee's 100 box (drawn facing left: face x 17–46, wings above y 44), never on the face or wings.
 */
export const POLLEN_SPOTS: Record<string, [x: number, y: number, r: number][]> = {
  bee: [[58, 91, 7], [73, 86, 6.4], [44, 92, 5.4], [84, 73, 5.6], [66, 52, 4.8], [87, 57, 4.4], [30, 88, 4.4], [52, 47, 4.2],
    [78, 47, 4], [61, 72, 4.2], [20, 81, 3.6], [47, 79, 3.8], [91, 65, 3.6], [38, 47, 3.6]],
}
const POLLEN_COLORS = ['#F2A93B', '#F7D154', '#F29BB8', '#FFF1B8', '#E8962E', '#C9B3E8', '#F7D154', '#B9DE8A']

/** The picture with `n` pollen balls laid on it (only pictures with known spots; others are returned unchanged). */
export function withPollen(svg: string, n: number, slug: string): string {
  const spots = POLLEN_SPOTS[slug]
  if (!spots || n <= 0) return svg
  const balls = spots.slice(0, n).map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${POLLEN_COLORS[i % POLLEN_COLORS.length]}" stroke="#4B4453" stroke-width="1.8"/>`
    + (r >= 4 ? `<circle cx="${(x - r * 0.35).toFixed(2)}" cy="${(y - r * 0.35).toFixed(2)}" r="${(r * 0.28).toFixed(2)}" fill="#FFFFFF" opacity="0.8"/>` : '')).join('')
  return svg.replace(/<\/svg>\s*$/, `<g class="bk-pollen">${balls}</g></svg>`)
}

/** Words the book may use that the engine does not know: they are skipped (the reader never breaks on them). */
export const unknownAnims = new Set<string>()

/** Book → engine: the animations of one layer. `facing`: +1 looks right on screen, −1 left (after mirroring). */
export function animsFor(words: string[], o: { id: string; size: number; x: number; y: number; facing: 1 | -1; slug: string }): { anims: Anim[]; life: number; dx: number; dy: number } {
  const anims: Anim[] = []
  let life = 0, dx = 0, dy = 0
  const j = jitter(o.id, 2.5)
  const alive = () => (life = Math.max(life, 1))
  for (const w of words) {
    switch (w) {
      case 'breathe':
        // a character breathes with the alive idle (life); a thing (a hive, a tree) only swells very softly
        anims.push(anim('breathe', -1, LOOP + 2, { period: 3.6, amount: 0.012 }))
        break
      case 'blink':
        alive()
        break
      case 'look:left': case 'look:right': case 'look:up': case 'look:down': {
        alive()
        const g = { 'look:left': [-1, 0], 'look:right': [1, 0], 'look:up': [0.3 * o.facing, -1], 'look:down': [0, 0.8] }[w]!
        anims.push(...repeat(0.6 + j, 7, (s) => [anim('gaze', s, 5.2, { dx: g[0]!, dy: g[1]! })]))
        break
      }
      case 'walk:from-left': case 'walk:from-right': {
        alive()
        // a slow walk in from outside the frame to its place (about a tenth of the frame per second), then it stays
        const from = w === 'walk:from-left' ? -0.1 * W - o.size * 0.4 : W * 1.1 + o.size * 0.4
        const dist = o.x - from
        dx = -dist
        anims.push(anim('walk', 0.5, Math.max(3, Math.abs(dist) / 150), { dx: dist, steps: 1.5, bob: 7, face: 1 }))
        break
      }
      case 'walk:to-right': case 'walk:to-left': {
        alive()
        // toddling: a few slow steps that way and back again, with rests (stays in the picture)
        const d = (w === 'walk:to-right' ? 1 : -1) * Math.min(0.12 * W, Math.max(0.05 * W, o.size * 0.6))
        anims.push(...repeat(1 + j, 14, (s) => [anim('walk', s, 3.2, { dx: d, steps: 1.4, bob: 6, face: 1 }),
          anim('walk', s + 7, 3.2, { dx: -d, steps: 1.4, bob: 6, face: 1 })]))
        break
      }
      case 'walk':
        alive()
        anims.push(...repeat(1.5 + j, 16, (s) => [anim('walk', s, 2.8, { dx: 0.04 * W, steps: 1.4, bob: 6, face: 1 }),
          anim('walk', s + 8, 2.8, { dx: -0.04 * W, steps: 1.4, bob: 6, face: 1 })]))
        break
      case 'hop':
        alive()
        anims.push(...repeat(2 + j, 6, (s) => [anim('hop', s, 0.8, { h: 0.08, n: 1 })]))
        break
      case 'fly:loop': {
        alive()
        // a calm circle round its place (one round in ~7 s) with a soft hover on top
        const r = Math.min(0.06 * W, Math.max(30, o.size * 0.9))
        dx = r // the orbit starts at its right edge (x + r − r): centre it on the given place
        anims.push(anim('orbit', 0, LOOP, { r, n: LOOP / 7, flat: 0.5 }), anim('hover', 0, LOOP, { amp: 6, period: 2.6 }))
        // it faces the way it flies: the circle goes left for the first half-round, right for the second (Bob: never backwards)
        if (o.facing === 1) anims.push(anim('turn', -0.6, 0.5))
        anims.push(...repeat(3.5 - 0.25, 3.5, (s) => [anim('turn', s, 0.5)]))
        break
      }
      case 'fly:path': {
        alive()
        // flies in softly from the nearer side to its place, then hovers there
        const side = o.x < W / 2 ? -1 : 1
        const fx = side < 0 ? -0.08 * W : W * 1.08
        const ddx = o.x - fx, ddy = Math.min(0.12 * H, H - o.y) * 0.6
        dx = -ddx
        dy = -ddy
        anims.push(anim('fly', 0.4, Math.max(3.5, Math.abs(ddx) / 260), { dx: ddx, dy: ddy, lift: 70, bob: 6, face: 1, tilt: 0.4 }, 'inOut'),
          anim('hover', 4, LOOP, { amp: 8, period: 2.8 }))
        break
      }
      case 'sway':
        // grass, a flower, a tree: bends a little from its foot in a soft breeze
        anims.push(anim('windBend', -1, LOOP + 2, { deg: 1.8, from: -1, gust: 0.25, period: 5.5 + j, pivot: 0 }))
        break
      case 'flap':
        alive()
        anims.push(anim('flutter', 0, LOOP, { hz: 1.4, amount: 0.55 }))
        break
      case 'sleepy':
        alive()
        anims.push(anim('face', -1, LOOP + 2, { mood: 4, amount: 1 }))
        break
      case 'sleep':
        // eyes shut the whole time (six overlapping blinks, as the site's sleeping mascots) and a slow, deep breath
        anims.push(...Array.from({ length: 6 }, (_, k) => anim('blink', -10 - (k * 0.18) / 6, LOOP + 20, { every: 0.18 })))
        anims.push(anim('breathe', -1, LOOP + 2, { period: 4.6, amount: 0.022 }))
        break
      case 'joy':
        alive()
        // a little hop once and a happy face, then again now and then
        anims.push(...repeat(1.2 + j, 12, (s) => [anim('hop', s, 0.8, { h: 0.07, n: 1 }), anim('face', s, 2.4, { mood: 1, amount: 1 })]))
        break
      case 'talk':
        alive()
        // the parent reads; the character "says" its line now and then (no voice: a syllable rhythm)
        anims.push(...repeat(0.8 + j, 7, (s) => [anim('talk', s, 2.6, { rate: 4, amount: 0.8 })]))
        break
      case 'bow':
        alive()
        // a gentle bow towards where it faces, now and then (engine `lean` + the head follows)
        anims.push(...repeat(1 + j, 7, (s) => [anim('lean', s, 2.4, { deg: 10, dir: o.facing })]))
        break
      case 'waggle': {
        alive()
        // the honeybee's waggle dance: a straight run with the body wiggling (≤ 2 Hz, a few degrees), then a return
        // loop back to the start — once over the top, once under, so the path draws a figure eight; slow and gentle
        const R = Math.min(0.16 * W, Math.max(0.08 * W, o.size * 0.9)) * o.facing, h = Math.abs(R) * 0.5
        dx = -R / 2
        anims.push(...repeat(0.8 + j, 6.4, (s, i) => [
          anim('move', s, 2.4, { dx: R, dy: 0, arc: 0 }, 'linear'),
          anim('sway', s, 2.4, { deg: 7, period: 0.5 }),
          anim('path', s + 2.6, 3.2, { n: 2, x1: -R / 2, y1: i % 2 ? h : -h, x2: -R, y2: 0, face: 0, tilt: 0 }, 'inOut'),
        ]))
        break
      }
      case 'tremble':
        // a lid scratched from inside: tiny quick-soft trembles now and then (a degree, under 2 Hz)
        anims.push(...repeat(1 + j, 3.6, (s) => [anim('sway', s, 1.2, { deg: 0.9, period: 0.6 })]))
        break
      case 'emerge': {
        alive()
        // a young bee climbing out of its cell: hidden in the hole first (the drawing shows the antennae), then it comes
        // up out of the cell growing to its size, lands beside it with one soft hop and stays
        // it starts a quarter of the frame lower: place the bee where it ends, right above its cell's hole
        const up = 0.26 * H
        dy = up
        anims.push(anim('appear', 2.2, 1.6, { from: 0.35, fade: 1, ox: 0, oy: 0 }, 'out'),
          anim('move', 2.2, 3.6, { dx: 0, dy: -up, arc: 0 }, 'inOut'),
          anim('wave', 4.2, 1.6, { hz: 1.2 }),
          anim('hop', 6.2, 0.8, { h: 0.08, n: 1 }))
        break
      }
      case 'sweep':
        alive()
        // cleaning the cell: rocks over it as if brushing, left and right, now and then a rest (dust: sparkles „dust”)
        anims.push(...repeat(0.6 + j, 6, (s) => [anim('lean', s, 1.4, { deg: 9, dir: 1 }), anim('lean', s + 1.5, 1.4, { deg: 9, dir: -1 }),
          anim('wave', s + 0.4, 2.4, { hz: 1.6 })]))
        anims.push(anim('drift', 0, LOOP, { amp: Math.max(12, o.size * 0.12), period: 3 }))
        break
      case 'swap:out':
        // the picture gives way to the next one in the same place (the empty cell after the young bee is out)
        anims.push(anim('fadeTo', SWAP_AT, 1, { o: 0 }, 'inOut'))
        break
      case 'swap:in':
        anims.push(anim('fadeTo', -2, 0.01, { o: 0 }), anim('fadeTo', SWAP_AT, 1, { o: 1 }, 'inOut'))
        break
      case 'handoff':
        // the chain (the droplet and the other bees' turns) is laid out by pageProject, which sees the whole page
        alive()
        break
      default:
        unknownAnims.add(w)
    }
  }
  if (WINGS[o.slug]) alive() // insects buzz, butterflies flutter: only an alive picture beats its wings
  return { anims, life, dx, dy }
}

/** Only the lower part of a picture (from y = cut of its 100 box down), clipped — for the front rim of a nest. */
export function frontOf(svg: string, cut: number): string {
  const body = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  const y = Math.max(0, Math.min(100, cut))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="bk-front"><rect x="-20" y="${y}" width="140" height="${140 - y}"/></clipPath></defs><g clip-path="url(#bk-front)">${body}</g></svg>`
}

/**
 * Portrait phones crop the 16:10 stage to a narrower frame (r50, Bob 2026-12-10: 4:3, so the picture is bigger): where
 * the window sits, 0 = left edge … 1 = right edge of the possible range. It is centred on what the page draws (every
 * layer's box; a cluster's oval) so characters, props and the cluster with its diagram stay in.
 */
export function cropFocus(scene: BookScene, aspect: number): number {
  const win = H * aspect, slack = W - win
  if (slack <= 0) return 0.5
  let lo = Infinity, hi = -Infinity
  for (const l of scene.layers) {
    const half = (STANDARD * l.k) / 2 * 0.9
    lo = Math.min(lo, l.x * W - half)
    hi = Math.max(hi, l.x * W + half)
  }
  if (!Number.isFinite(lo)) return 0.5
  return Math.max(0, Math.min(1, ((lo + hi) / 2 - win / 2) / slack))
}

/** Picture box in px for a layer of size k. */
export const sizeOf = (k: number) => Math.round(STANDARD * k)

/**
 * The page as an engine project. `pics` = slug → picture (svg URL + category); `svgs` = URL → markup (the reader
 * loads them, so a draft preview can draw pictures still waiting in the library's review queue). Pictures that are
 * not available are left out.
 */
export function pageProject(scene: BookScene, pics: Record<string, Pic>, svgs: Map<string, string>, id = 'page'): Project {
  const layers: Layer[] = []
  const placed: Placed[] = []
  scene.layers.forEach((b, i) => {
    const pic = pics[b.picture]
    const full = pic && svgs.get(pic.svg)
    if (!pic || !full) return
    if (b.cluster) {
      layers.push(...clusterBees(b, pic, full, `${id}-${i}`))
      return
    }
    const svg = withPollen(b.front ? frontOf(full, b.front) : full, b.pollen ?? 0, b.picture)
    const size = sizeOf(b.k)
    const x = b.x * W, y = b.y * H + size / 2
    const base: Layer = newLayer({ width: W, height: H } as Project, { slug: b.picture, name: b.picture, svg_url: '', category: pic.category })
    if (DRAWN_LEFT.has(b.picture)) base.facing = -1
    const drawnLeft = base.facing === -1
    const words = b.anim ?? []
    // face: -1 mirrors; a picture drawn facing left that should look right turns round by itself (and the other way)
    let flip = b.face === -1
    if (b.face == null) {
      if (drawnLeft && words.some((w) => w === 'look:right' || w === 'walk:to-right' || w === 'walk:from-left')) flip = true
      if (!drawnLeft && words.some((w) => w === 'look:left' || w === 'walk:to-left' || w === 'walk:from-right')) flip = true
    }
    const facing: 1 | -1 = ((drawnLeft ? -1 : 1) * (flip ? -1 : 1)) as 1 | -1
    const lid = `${id}-${i}`
    const fit = b.picture in COMB_FIT && scene.background === 'hive-inside'
    const m = animsFor(fit ? words.filter((w) => w !== 'breathe') : words, { id: lid, size, x, y, facing, slug: b.picture })
    if (fit) m.life = 0
    placed.push({ b, layer: null as unknown as Layer, facing, size, x, bottom: y })
    layers.push({
      ...base, id: lid, svg, x: x + m.dx, y: y + m.dy, size, flip, from: -1e3, to: null, anims: m.anims,
      life: fit ? undefined : m.life || (isCharacter({ slug: b.picture, category: pic.category }) && !words.includes('sleep') ? 1 : undefined),
      // a screen or a face held up as a diagram stands on nothing: no ground shadow
      shadow: !fit && !b.front && b.y > 0.55 && !b.picture.startsWith('film-ekran-') && b.picture !== 'film-pszczola' && b.picture !== 'film-kropla' && !words.some((w) => w.startsWith('fly') || w === 'emerge') ? 0.6 : undefined,
    })
    placed[placed.length - 1]!.layer = layers[layers.length - 1]!
  })
  const giver = placed.find((m) => m.b.anim?.includes('handoff'))
  if (giver) layers.push(...handoff(giver, placed, id))
  return {
    v: 1, id, name: id, width: W, height: H, fps: 30, duration: LOOP, background: 'none',
    camera: [], layers, sounds: [], tracks: 1, springy: 1, updatedAt: '',
  }
}

/** a small seeded random number generator (mulberry32): the same page always packs its cluster the same way */
function rng(seed: string): () => number {
  let a = 0
  for (const c of seed) a = (a * 31 + c.charCodeAt(0)) | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The places of a winter cluster's bees, as fractions of its half-width (centre 0,0; y down), back to front. */
export function clusterSpots(n: number, seed = 'cluster'): { u: number; v: number; s: number; flip: boolean; rot: number }[] {
  const r = rng(seed)
  // a honeycomb grid of places inside an oval (a bit wider than tall), the middle kept free for the queen; the grid
  // is made finer until it has room for n bees, and the n places nearest the middle are taken (a round, packed ball)
  const OVAL = 0.8, QUEEN = { u: 0.42, v: 0.24 }
  let spots: { u: number; v: number }[] = []
  let step = 0.5
  for (; step > 0.1; step *= 0.94) {
    spots = []
    const dy = step * 0.82
    for (let row = -Math.ceil(1 / dy); row <= Math.ceil(1 / dy); row++)
      for (let col = -Math.ceil(1 / step) - 1; col <= Math.ceil(1 / step) + 1; col++) {
        const u = (col + (row & 1 ? 0.5 : 0)) * step, v = row * dy
        if ((u * u) + (v / OVAL) ** 2 > 0.86) continue
        if ((u / QUEEN.u) ** 2 + (v / QUEEN.v) ** 2 < 1) continue
        spots.push({ u, v })
      }
    if (spots.length >= n) break
  }
  return spots.sort((a, b) => (a.u * a.u + (a.v / OVAL) ** 2) - (b.u * b.u + (b.v / OVAL) ** 2)).slice(0, n)
    .map((p) => ({ u: p.u + (r() - 0.5) * step * 0.18, v: p.v + (r() - 0.5) * step * 0.18, s: step * (1.5 + r() * 0.12), flip: r() < 0.5, rot: (r() - 0.5) * 34 }))
    .sort((a, b) => a.v - b.v)
}

/**
 * Layer `cluster` (Bob 2026-12-09, pszczolki-zima): the winter cluster drawn from scratch as many bees — each one the
 * library bee, packed side by side on the comb round the middle (the queen is the book's own layer on top). Every
 * bee lives on its own: blinks, buzzes its wings very softly, now and then shivers (a tiny quick sway: warming up
 * with the wing muscles) and shuffles a step and back. Nothing moves the cluster as a whole (no jelly ball).
 */
function clusterBees(b: BookScene['layers'][number], pic: Pic, svg: string, id: string): Layer[] {
  const half = (STANDARD * b.k) / 2, cx = b.x * W, cy = b.y * H
  const base: Layer = newLayer({ width: W, height: H } as Project, { slug: b.picture, name: b.picture, svg_url: '', category: pic.category })
  const r = rng(`${id}-moves`)
  return clusterSpots(b.cluster ?? 0, id).map((p, j) => {
    const size = Math.round(p.s * half), lid = `${id}-c${j}`
    const anims: Anim[] = [
      // shivering: a tiny quick sway of the body now and then (wings still folded; bees warm up with their muscles)
      ...repeat(0.5 + r() * 6, 7 + r() * 5, (s) => [anim('sway', s, 1.6, { deg: 2.2, period: 0.32 })]),
      // a little shuffle towards a neighbour and back again, rarely
      ...repeat(3 + r() * 12, 14 + r() * 8, (s) => {
        const dx = (r() - 0.5) * size * 0.16, dy = (r() - 0.5) * size * 0.1
        return [anim('move', s, 1.6, { dx, dy, arc: 0 }, 'inOut'), anim('move', s + 3.2, 1.6, { dx: -dx, dy: -dy, arc: 0 }, 'inOut')]
      }),
    ]
    return { ...base, id: lid, svg, x: cx + p.u * half, y: cy + p.v * half + size / 2, size, flip: p.flip, rot: p.rot, facing: -1 as const,
      from: -1e3, to: null, anims, life: 0.4 }
  })
}

interface Placed { b: BookScene['layers'][number]; layer: Layer; facing: 1 | -1; size: number; x: number; bottom: number }

/** a drop of nectar passed from bee to bee (layer of its own, drawn by the engine like the sparkles) */
const DROP_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 12C61 31 76 45 76 62C76 78 64 89 50 89C36 89 24 78 24 62C24 45 39 31 50 12Z" fill="#F9D46B" stroke="#4B4453" stroke-width="5" stroke-linejoin="round"/>'
  + '<path d="M37 62C37 53 41 46 46 41" fill="none" stroke="#FFF4CC" stroke-width="7" stroke-linecap="round"/></svg>'

/**
 * `handoff` (Bob 2026-12-09, skad-sie-bierze-miod): the bee with this word starts a chain — a drop of nectar goes from
 * her mouth to the next standing bee ahead of her, that one turns round and passes it on, … to the last one; then the
 * drop fades and the chain starts again (the middle bees turn back). Bees face each other when they pass it (as real
 * bees do), so in the book every bee after the first faces back towards the one before it. Calm: ~10 s a round.
 */
function handoff(giver: Placed, placed: Placed[], id: string): Layer[] {
  const ahead = (m: Placed) => (m.x - giver.x) * giver.facing
  const chain = [giver, ...placed.filter((m) => m !== giver && m.b.picture === giver.b.picture && ahead(m) > 0
    && !(m.b.anim ?? []).some((w) => w.startsWith('fly') || w.startsWith('walk'))).sort((a, b) => ahead(a) - ahead(b))]
  if (chain.length < 2) return []
  // the mouth of a bee facing `f` (library bee: mouth at x 31, y 72 of its box when facing left)
  const mouth = (m: Placed, f: 1 | -1) => ({ x: m.x + 0.23 * f * m.size, y: m.bottom - 0.3 * m.size })
  const d = Math.round(giver.size * 0.4)
  const start = mouth(giver, giver.facing)
  let cur = start
  const drop: Anim[] = [anim('fadeTo', -2, 0.01, { o: 0 })]
  const goTo = (p: { x: number; y: number }, s: number, dur: number, arc = 0) => {
    drop.push(anim('move', s, dur, { dx: p.x - cur.x, dy: p.y - cur.y, arc }, 'inOut'))
    cur = p
  }
  for (let c = 0.8; c < LOOP - 20; ) {
    let s = c
    goTo(start, s, 0.05)
    drop.push(anim('fadeTo', s + 0.1, 0.5, { o: 1 }, 'inOut'))
    s += 1.6
    const backs: Placed[] = []
    chain.slice(1).forEach((m, i) => {
      goTo(mouth(m, m.facing), s, 1.5, Math.min(60, Math.abs(m.x - cur.x) * 0.15))
      s += 1.5
      m.layer.anims.push(anim('hop', s, 0.6, { h: 0.04, n: 1 }))
      s += 0.8
      if (i < chain.length - 2) {
        // she turns round with the drop to pass it on
        m.layer.anims.push(anim('turn', s, 0.5))
        goTo(mouth(m, -m.facing as 1 | -1), s, 0.5)
        backs.push(m)
        s += 1.1
      }
    })
    drop.push(anim('fadeTo', s + 0.4, 0.6, { o: 0 }, 'inOut'))
    for (const m of backs) m.layer.anims.push(anim('turn', s + 0.6, 0.5))
    c = s + 2
  }
  const base = newLayer({ width: W, height: H } as Project, { slug: 'kropelka-nektaru', name: 'kropelka-nektaru', svg_url: '', category: 'jedzenie' })
  return [{ ...base, id: `${id}-drop`, svg: DROP_SVG, x: start.x, y: start.y + d / 2, size: d, from: -1e3, to: null, anims: drop, life: undefined }]
}
