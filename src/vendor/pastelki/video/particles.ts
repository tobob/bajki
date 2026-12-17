// Copied from the Pastelki repo (frontend/src/video/particles.ts) by tools/sync-stories.mjs. Do not edit here: change it in
// Pastelki and run `npm run sync`. The app draws book pages with this very logic, so they move like on the site.
/* eslint-disable */
/**
 * Gentle particle emitters (sparkles, hearts, bubbles, soft confetti, leaves, snow, music notes, wind streaks and
 * leaves blown by the wind).
 * An emitter is an ordinary animation — on a layer (particles come out of the character) or on the
 * camera row (they fill the whole frame). Every particle is a pure function of (emitter, its index, t):
 * particle i is born at start + i/rate and its look comes from a seeded PRNG, so preview, scrubbing and
 * export match. Slow, softly fading in and out, never flashing; capped per emitter and per frame.
 */
import type { Anim, Layer, Project } from './model'
import { rand, randIn, seedOf } from './seeded'

export const PARTICLE_TYPES = ['sparkles', 'hearts', 'bubbles', 'confetti', 'leaves', 'snow', 'notes', 'wind', 'gust'] as const
export type ParticleType = (typeof PARTICLE_TYPES)[number]
export const isParticleType = (t: string): t is ParticleType => (PARTICLE_TYPES as readonly string[]).includes(t)

export type Shape = 'sparkle' | 'heart' | 'bubble' | 'confetti' | 'leaf' | 'flake' | 'note' | 'streak'

export interface Particle {
  /** stable identity: emitter id + index */
  key: string
  shape: Shape
  x: number
  y: number
  /** drawn size in px (the shape's 100-unit box) */
  size: number
  rot: number
  /** horizontal flip/flutter −1…1 (confetti turning over, a leaf rocking) */
  sx: number
  o: number
  color: string
  /** true: whole-frame emitter (screen space, above the camera); false: in the scene, with the camera */
  screen: boolean
}

/** No emitter shows more than this many at once (the rate is lowered to fit), nor a frame more than MAX_TOTAL. */
export const MAX_PER_EMITTER = 40
export const MAX_TOTAL = 160

// Pastelki palette (/api/library → palette)
const C = { red: '#E5534B', yellow: '#F6C945', blue: '#4A90D9', green: '#5BB36A', orange: '#F28C38', purple: '#9B6BC9', pink: '#F29BB8', brown: '#9A6B4A', white: '#FAF7F0' }

interface Spec {
  shape: Shape
  /** base size in px for a 1080-px short side */
  size: number
  /** life range in seconds (falling kinds in a whole frame live as long as the fall takes) */
  life: [number, number]
  colors: string[]
  /** falls from the top (whole frame) / rises from the bottom / appears anywhere / blows across from one side */
  frame: 'fall' | 'rise' | 'any' | 'across'
}

const SPECS: Record<ParticleType, Spec> = {
  sparkles: { shape: 'sparkle', size: 58, life: [1.3, 2.0], colors: [C.yellow, C.pink, C.yellow, C.blue, C.purple], frame: 'any' },
  hearts: { shape: 'heart', size: 64, life: [2.2, 3.0], colors: [C.pink, C.red, C.pink, C.purple], frame: 'rise' },
  bubbles: { shape: 'bubble', size: 66, life: [2.4, 3.4], colors: [C.blue, C.blue, C.purple, C.green], frame: 'rise' },
  confetti: { shape: 'confetti', size: 42, life: [2.4, 3.2], colors: [C.red, C.yellow, C.blue, C.green, C.orange, C.purple, C.pink], frame: 'fall' },
  leaves: { shape: 'leaf', size: 56, life: [4, 5.2], colors: [C.green, C.orange, C.yellow, C.green, C.brown], frame: 'fall' },
  snow: { shape: 'flake', size: 34, life: [5, 7], colors: [C.blue], frame: 'fall' },
  notes: { shape: 'note', size: 76, life: [2.4, 3.0], colors: [C.purple, C.blue, C.green, C.pink], frame: 'rise' },
  // the wind (Bob, 2026-11-25): soft white air streaks that blow across, and leaves the gusts carry sideways
  wind: { shape: 'streak', size: 150, life: [1.6, 2.4], colors: [C.white], frame: 'across' },
  gust: { shape: 'leaf', size: 52, life: [2.2, 3.0], colors: [C.green, C.orange, C.yellow, C.green, C.brown], frame: 'across' },
}

const TAU = Math.PI * 2
const smooth = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return u * u * (3 - 2 * u)
}
const num = (a: Anim, k: string, d: number) => (Number.isFinite(a.params[k]) ? a.params[k]! : d)

/** Fall speed (px/s at 1080) of a whole-frame falling kind. */
const fallSpeed: Record<string, [number, number]> = { confetti: [120, 170], leaves: [80, 120], snow: [55, 95] }
/** Sideways speed (px/s at 1080) of the wind kinds: calm enough to follow with the eyes. */
const blowSpeed: Record<string, [number, number]> = { wind: [420, 560], gust: [240, 330] }

/** Dark background → snow is white, else soft blue (so it shows on the pastel backgrounds). */
function isDark(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return false
  const n = parseInt(m[1]!, 16)
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 110
}

interface Origin { x: number; y: number; r: number; size: number }

/** One particle at age `age` (seconds), or null when it is not alive. */
function particle(type: ParticleType, seed: number, i: number, age: number, o: Origin | null, p: Project, scale: number, dir = 1): Particle | null {
  const S = SPECS[type]
  const W = p.width, H = p.height
  const r = (j: number) => rand(seed, i, j)
  const falling = !o && S.frame === 'fall'
  const across = !o && S.frame === 'across'
  const vy = falling ? randIn(seed, i, 9, ...(fallSpeed[type] ?? [80, 120])) * scale : 0
  // the wind kinds: right (dir 1) or left; across the whole frame they live as long as the crossing takes
  const vx = S.frame === 'across' ? randIn(seed, i, 9, ...(blowSpeed[type] ?? [300, 400])) * scale * (o ? 0.6 : 1) * dir : 0
  const life = falling ? (H + 160 * scale) / vy : across ? (W + 320 * scale) / Math.abs(vx) : randIn(seed, i, 1, S.life[0], S.life[1])
  if (age < 0 || age >= life) return null
  const u = age / life
  let x = 0, y = 0, rot = 0, sx = 1, k = randIn(seed, i, 2, 0.7, 1.2)
  let o2 = smooth(0, 0.15, u) * (1 - smooth(0.7, 1, u))
  const ph = r(3) * TAU
  const rise = (amount: number) => -amount * scale * (1 - (1 - u) ** 1.6) // decelerates gently
  // where it starts: around the character, or somewhere in the frame
  let x0: number, y0: number
  if (o) {
    const a = r(4) * TAU, d = Math.sqrt(r(5)) * o.r
    x0 = o.x + Math.cos(a) * d
    y0 = o.y + Math.sin(a) * d * 0.7
  } else {
    x0 = across ? (dir > 0 ? -160 * scale : W + 160 * scale) : -40 * scale + r(4) * (W + 80 * scale)
    y0 = S.frame === 'fall' ? -60 * scale : S.frame === 'rise' ? H + 50 * scale
      // the wind kinds keep clear of the characters' faces: streaks blow through the sky, leaves through the sky or
      // low along the grass
      : across ? (type === 'gust' ? (r(8) < 0.5 ? 0.08 + r(5) * 0.3 : 0.86 + r(5) * 0.1) : 0.05 + r(5) * 0.38) * H : 0.08 * H + r(5) * 0.84 * H
  }
  switch (type) {
    case 'sparkles':
      // swells and shrinks once (≈ 0.6 Hz — a twinkle, never a flicker)
      k *= Math.sin(Math.PI * u)
      o2 = Math.min(1, Math.sin(Math.PI * u) * 1.4)
      y = -22 * scale * age
      rot = (r(6) - 0.5) * 80 * u
      break
    case 'hearts':
    case 'notes':
      y = rise(o ? randIn(seed, i, 6, 170, 270) : H * 0.75)
      x = Math.sin(TAU * 0.45 * age + ph) * 22 * scale
      rot = Math.sin(TAU * 0.4 * age + ph) * (type === 'notes' ? 16 : 10)
      k *= 0.55 + 0.45 * smooth(0, 0.3, u)
      if (o && type === 'notes') x += (r(7) < 0.5 ? -1 : 1) * 60 * scale * u
      break
    case 'bubbles':
      y = rise(o ? randIn(seed, i, 6, 260, 420) : H + 100 * scale)
      x = Math.sin(TAU * 0.7 * age + ph) * 14 * scale
      // a soft "pop" at the end: grows a little while it fades
      k *= (0.6 + 0.4 * smooth(0, 0.25, u)) * (1 + 0.25 * smooth(0.85, 1, u))
      o2 = smooth(0, 0.12, u) * (1 - smooth(0.85, 1, u))
      break
    case 'confetti': {
      sx = Math.cos(TAU * 0.8 * age + ph) // turning over, slowly
      rot = r(6) * 360 + (r(7) < 0.5 ? -1 : 1) * 70 * age
      if (o) {
        // a soft burst up and out, then floating down (strong air drag)
        const vx = (r(8) - 0.5) * 320 * scale, v0 = randIn(seed, i, 9, 260, 380) * scale
        const drag = 1.6, e = (1 - Math.exp(-drag * age)) / drag
        x = vx * e
        y = -v0 * e + 70 * scale * age
        y += Math.sin(TAU * 0.5 * age + ph) * 6 * scale
      } else {
        y = vy * age
        x = Math.sin(TAU * 0.35 * age + ph) * 30 * scale
      }
      break
    }
    case 'leaves':
      y = (o ? randIn(seed, i, 9, 70, 110) * scale : vy) * age
      x = Math.sin(TAU * 0.3 * age + ph) * 50 * scale
      rot = r(6) * 60 - 30 + Math.sin(TAU * 0.3 * age + ph) * 35
      sx = r(7) < 0.5 ? -1 : 1
      break
    case 'wind':
      // a soft streak of air: glides along with a slow wave, mirrored when it blows to the left
      x = vx * age
      y = Math.sin(TAU * 0.5 * age + ph) * 14 * scale
      rot = Math.sin(TAU * 0.5 * age + ph) * 4
      sx = dir
      k *= 0.8 + 0.4 * r(6)
      o2 = 0.85 * smooth(0, 0.2, u) * (1 - smooth(0.7, 1, u))
      break
    case 'gust':
      // a leaf carried sideways: tumbles slowly (under half a turn a second) and bobs up and down
      x = vx * age
      y = Math.sin(TAU * 0.6 * age + ph) * 30 * scale + (r(7) - 0.5) * 40 * scale * age
      rot = r(6) * 360 + dir * 140 * age
      sx = Math.cos(TAU * 0.7 * age + ph)
      o2 = smooth(0, 0.1, u) * (1 - smooth(0.85, 1, u))
      break
    case 'snow':
      y = (o ? randIn(seed, i, 9, 40, 70) * scale : vy) * age
      x = Math.sin(TAU * 0.2 * age + ph) * 28 * scale
      rot = r(6) * 60 + 18 * age
      k *= randIn(seed, i, 7, 0.6, 1.1)
      break
  }
  if (!o && S.frame === 'fall') o2 = smooth(0, 0.05, u) * (1 - smooth(0.92, 1, u))
  const colors = type === 'snow' ? [isDark(p.background) ? C.white : C.blue] : S.colors
  const size = S.size * scale * k * (o ? o.size : 1)
  if (size < 0.5 || o2 <= 0.01) return null
  return { key: '', shape: S.shape, x: x0 + x, y: y0 + y, size, rot, sx, o: o2, color: colors[Math.floor(r(10) * colors.length)]!, screen: !o }
}

/** The longest any particle of this emitter can live (for the alive window). */
function maxLife(type: ParticleType, frame: boolean, p: Project, scale: number): number {
  const S = SPECS[type]
  if (frame && S.frame === 'fall') return (p.height + 160 * scale) / ((fallSpeed[type] ?? [80])[0]! * scale)
  if (frame && S.frame === 'across') return (p.width + 320 * scale) / ((blowSpeed[type] ?? [300])[0]! * scale)
  return S.life[1]
}

/** Particles per second actually used (lowered so no emitter ever needs more than MAX_PER_EMITTER). */
export function effectiveRate(type: ParticleType, rate: number, frame: boolean, p: Project): number {
  const scale = Math.min(p.width, p.height) / 1080
  return Math.max(0, Math.min(rate, (MAX_PER_EMITTER - 1) / maxLife(type, frame, p, scale)))
}

/** Pose of a layer at a time (passed in by anims.ts, which owns the evaluator). */
export type PoseAt = (l: Layer, t: number) => { visible: boolean; x: number; y: number; k: number }

function emit(out: Particle[], a: Anim, layer: Layer | null, t: number, p: Project, poseAt: PoseAt) {
  if (!isParticleType(a.type) || t < a.start) return
  const type = a.type
  const scale = Math.min(p.width, p.height) / 1080
  const rate = effectiveRate(type, num(a, 'rate', 4), !layer, p)
  if (rate <= 0) return
  const L = maxLife(type, !layer, p, scale)
  const end = a.start + Math.max(0.01, a.dur)
  const seed = seedOf(a.id)
  const size = num(a, 'size', 1)
  // particles born in [t - L, min(t, end)): indexes from the oldest still alive to the newest
  const iMin = Math.max(0, Math.ceil((t - L - a.start) * rate))
  const iMax = Math.floor((Math.min(t, end - 1e-6) - a.start) * rate)
  for (let i = iMin; i <= iMax && out.length < MAX_TOTAL; i++) {
    const born = a.start + i / rate
    let o: Origin | null = null
    if (layer) {
      const s = poseAt(layer, born)
      if (!s.visible || layer.hidden) continue
      const h = layer.size * s.k
      o = { x: s.x, y: s.y - h * 0.55, r: h * 0.5 * num(a, 'spread', 1), size: size * Math.min(1.6, Math.max(0.6, h / 330)) }
    }
    const q = particle(type, seed, i, t - born, o, p, scale, num(a, 'dir', 1) < 0 ? -1 : 1)
    if (q) {
      q.key = `${a.id}:${i}`
      if (!o) q.size *= size
      out.push(q)
    }
  }
}

/** Every particle visible at `t` (scene emitters first, then layer emitters in layer order). */
export function particlesAt(p: Project, t: number, poseAt: PoseAt): Particle[] {
  const out: Particle[] = []
  for (const a of p.camera) emit(out, a, null, t, p, poseAt)
  for (const l of p.layers) if (!l.hidden) for (const a of l.anims) emit(out, a, l, t, p, poseAt)
  return out
}

/** How long after its end an emitter still shows particles (they finish their flight). */
export function particleTail(a: Anim, p: Project, onLayer: boolean): number {
  if (!isParticleType(a.type)) return 0
  return maxLife(a.type, !onLayer, p, Math.min(p.width, p.height) / 1080)
}

/**
 * The shapes, drawn in a 100-unit box centred on (0, 0). `fill` comes from the <use> (inherited),
 * `currentColor` from its `color`. Outlines in the Pastelki ink colour, like the pictures.
 */
export const SHAPES_SVG: Record<Shape, string> = {
  sparkle: '<path d="M0-50C5-14 14-5 50 0C14 5 5 14 0 50C-5 14-14 5-50 0C-14-5-5-14 0-50Z"/><circle r="9" fill="#FFFFFF" opacity="0.7"/>',
  heart: '<path d="M0 40C-30 20-47 3-47-15C-47-31-35-41-22-41C-11-41-4-35 0-26C4-35 11-41 22-41C35-41 47-31 47-15C47 3 30 20 0 40Z" stroke="#3A3A44" stroke-width="5" stroke-linejoin="round"/><path d="M-30-20C-28-28-20-31-14-29" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" opacity="0.7"/>',
  bubble: '<circle r="44" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="5"/><path d="M-26-14C-22-26-12-32 0-33" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round"/>',
  confetti: '<rect x="-36" y="-17" width="72" height="34" rx="9"/>',
  leaf: '<path d="M0-48C27-30 31 10 0 48C-31 10-27-30 0-48Z" stroke="#3A3A44" stroke-width="5" stroke-linejoin="round"/><path d="M0-34V40" stroke="#3A3A44" stroke-width="4" stroke-linecap="round" opacity="0.55"/>',
  flake: '<g fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"><path d="M0-44V44M-38-22L38 22M-38 22L38-22"/><path d="M-10-34L0-24L10-34M-10 34L0 24L10 34" stroke-width="6"/></g>',
  streak: '<g fill="none" stroke-linecap="round"><path d="M-50 4C-28-6-6-6 14 2C28 8 40 4 44-6C47-14 40-19 34-14" stroke="#B7D3E6" stroke-width="10"/><path d="M-50 4C-28-6-6-6 14 2C28 8 40 4 44-6C47-14 40-19 34-14" stroke="currentColor" stroke-width="5"/><path d="M-40 22C-22 16-4 17 14 21" stroke="#B7D3E6" stroke-width="8"/><path d="M-40 22C-22 16-4 17 14 21" stroke="currentColor" stroke-width="3.5"/></g>',
  note: '<path d="M4 24V-44C20-38 32-28 28-6C24-20 16-24 4-26" stroke="#3A3A44" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><ellipse cx="-12" cy="26" rx="18" ry="14" transform="rotate(-20 -12 26)" stroke="#3A3A44" stroke-width="5"/>',
}
