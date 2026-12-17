// Copied from the Pastelki repo (frontend/src/video/anims.ts) by tools/sync-stories.mjs. Do not edit here: change it in
// Pastelki and run `npm run sync`. The app draws book pages with this very logic, so they move like on the site.
/* eslint-disable */
/**
 * Animation presets and the pose evaluator. A pose is computed from scratch for every time `t`
 * by folding the layer's animations in start order, so scrubbing, preview and export are identical.
 *
 * Kinds of presets:
 *  - state: leaves a lasting change once played (move, walk, turn, scale, fade out, …);
 *  - overlay: only acts while it plays (bounce, talk, shake, float, …);
 *  - entrance: like state, but the layer is in its "before" look until the animation starts
 *    (fade in, pop in, slide in), so it does not show up early.
 * Pictures may carry named parts (`<g id="pk-mouth">`, `pk-eye-*`, `pk-leg-l`, `pk-leg-r`,
 * `pk-arm-l`, `pk-arm-r`, `pk-head`, `pk-tail`); presets drive them when present and fall back to
 * whole-body motion otherwise (docs/VIDEO.md, "Rig").
 */
import { WINGS, type Anim, type Ease, type Layer, type Project } from './model'
import { applyMood, gazeTo, glanceAt, lipsAt, MOODS, moodEnvelope, saccade } from './face'
import { along, curveOf, type Pt } from './path'
import { PARTICLE_TYPES } from './particles'
import { rand, seedOf } from './seeded'

// ── easing ─────────────────────────────────────────────────────────────────────────────────────

export const EASES: Ease[] = ['inOut', 'sine', 'linear', 'out', 'in', 'back', 'anticipate', 'spring', 'bounce', 'elastic']

/**
 * Damped spring step response (a mass on a spring let go towards 1): `zeta` = damping ratio (< 1 bounces),
 * `cycles` = wobbles over the whole move. Corrected so it lands exactly on 1 at x = 1.
 */
export function springEase(x: number, zeta = 0.42, cycles = 2.2): number {
  const t = Math.min(1, Math.max(0, x))
  const w = 2 * Math.PI * cycles, z = Math.min(0.99, Math.max(0.05, zeta)), wd = w * Math.sqrt(1 - z * z)
  const raw = (u: number) => 1 - Math.exp(-z * w * u) * (Math.cos(wd * u) + ((z * w) / wd) * Math.sin(wd * u))
  return raw(t) + (1 - raw(1)) * t
}

// "anticipate": a small step back first (back-in), then a smooth arrival; the halves meet with the
// same speed (out power = back-in end slope), so there is no kink in the middle
const ANT = 1.2

export function ease(e: Ease, x: number): number {
  const t = Math.min(1, Math.max(0, x))
  switch (e) {
    case 'linear':
      return t
    case 'in':
      return t * t * t
    case 'out':
      return 1 - (1 - t) ** 3
    case 'inOut':
      return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
    case 'back': {
      const c1 = 1.70158, c3 = c1 + 1
      return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2
    }
    case 'bounce': {
      const n1 = 7.5625, d1 = 2.75
      let u = t
      if (u < 1 / d1) return n1 * u * u
      if (u < 2 / d1) return n1 * (u -= 1.5 / d1) * u + 0.75
      if (u < 2.5 / d1) return n1 * (u -= 2.25 / d1) * u + 0.9375
      return n1 * (u -= 2.625 / d1) * u + 0.984375
    }
    case 'elastic':
      return t === 0 || t === 1 ? t : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1
    case 'sine':
      return 0.5 - 0.5 * Math.cos(Math.PI * t)
    case 'spring':
      return springEase(t)
    case 'anticipate': {
      if (t < 0.5) {
        const u = 2 * t
        return 0.5 * ((ANT + 1) * u * u * u - ANT * u * u)
      }
      return 0.5 + 0.5 * (1 - (1 - (2 * t - 1)) ** (ANT + 3))
    }
    default:
      return t
  }
}

/** How fast an ease moves at x (its slope; 1 = the average speed of the whole move). */
export function easeSpeed(e: Ease, x: number): number {
  const h = 0.01
  const a = Math.max(0, x - h), b = Math.min(1, x + h)
  return b > a ? (ease(e, b) - ease(e, a)) / (b - a) : 0
}

// ── poses ──────────────────────────────────────────────────────────────────────────────────────

export interface Parts {
  mouth: number // 0 closed … 1 wide open
  blink: number // 0 open … 1 closed
  legL: number // degrees
  legR: number
  armL: number
  armR: number
  head: number
  tail: number
  /** wing beat 0 (open, as drawn) … 1 (folded/foreshortened): the `pk-arm-*` parts as wings (scene.ts) */
  flap: number
  /** the open mouth's shape: 0 round (o, u) … 0.5 neutral … 1 wide (e, i, s) — face.ts openMouth */
  mouthW: number
  /** where the eyes look, in screen directions −1 … 1 (right / down positive); 0 = straight at the viewer */
  gazeX: number
  gazeY: number
  /** faces 0 … 1 (docs/ANIMATION.md §4 item 5; the `face` animation, face.ts applyMood): happy arcs, surprise,
   *  thinking, sleepy lids, a gentle sad face */
  joy: number
  wow: number
  think: number
  sleepy: number
  sad: number
  /** dizzy spiral eyes (face mood 6) and the seconds since the face began (how far the spirals have turned) */
  dizzy?: number
  dizzyT?: number
  /** c99: the tongue sticking out 0 … 1 (the `tongue` animation; drawn over a smile mouth, scene.ts), the seconds since
   *  it came out (its wiggle) and how much it wiggles 0 … 1 */
  tongue?: number
  tongueT?: number
  tongueWiggle?: number
  /** ears (`pk-ear-l*` / `pk-ear-r*`): degrees each turns round its base (a twitch now and then, lifeIdle) */
  ear?: number
}

export interface Pose {
  visible: boolean
  x: number
  y: number
  k: number // size multiplier
  face: 1 | -1 // 1 = as drawn, -1 = mirrored
  sx: number // squash/stretch (and the turn's narrowing)
  sy: number
  rot: number
  opacity: number
  /** blur in stage px (0 = sharp) */
  blur: number
  /** a soft warm "look here" halo behind it, 0 = none … 1 (scene.ts; the `glow` animation) */
  glow: number
  parts: Parts
}

export interface CameraPose {
  cx: number
  cy: number
  z: number
  rot: number
  /** full-frame transitions, 0 = off: fade to a colour, iris (circle) close, wipe panel, white flash */
  fade: number
  fadeColor: number
  iris: number
  irisX: number
  irisY: number
  wipe: number
  wipeDir: number
  wipeColor: number
  flash: number
  /** darkened corners 0…1 */
  vignette: number
}

/** Colours for transitions (param "color"): 0 night, 1 white, 2 the film's background, 3 warm cream. */
export const TRANSITION_COLORS = ['#2E2A3A', '#FFFFFF', '', '#FFF6D6']

const noParts = (): Parts => ({ mouth: 0, blink: 0, legL: 0, legR: 0, armL: 0, armR: 0, head: 0, tail: 0, flap: 0, mouthW: 0.5, gazeX: 0, gazeY: 0, joy: 0, wow: 0, think: 0, sleepy: 0, sad: 0 })

interface Ctx {
  /** seconds since the animation started */
  local: number
  /** still playing (overlay effects only act then) */
  active: boolean
  project: Project
  /** the picture has a part rig for this preset (mouth for talk, legs for walk…) */
  rig: Set<string>
  /** linear progress 0…1 (before the ease) */
  q: number
  /** absolute time */
  t: number
  /** lively moves 0…1.5 (Project.springy): anticipation, follow-through, landing squash; 0 = plain */
  k: number
  /** the layer's drawn width (px), for effects that scale with the character; 0 for the camera */
  size: number
  /** which way the picture is drawn: 1 right (or frontal), -1 left — `faceTo` turns a direction into Pose.face */
  facing: 1 | -1
  /** where another layer is at a time (look at, follow, camera follow); null if missing or a cycle */
  pose: (id: string, t: number) => Track | null
}

export interface Field {
  key: string
  min: number
  max: number
  step: number
  def: number
}

export interface AnimDef<S> {
  type: string
  group: 'move' | 'character' | 'inout' | 'effects' | 'particles' | 'camera' | 'transition'
  kind: 'state' | 'overlay' | 'entrance'
  dur: number
  ease: Ease
  fields: Field[]
  /** the animation relates to another layer (Anim.target): look at, follow, camera follow */
  target?: boolean
  apply: (s: S, p: number, a: Anim, c: Ctx) => void
}

const f = (key: string, min: number, max: number, step: number, def: number): Field => ({ key, min, max, step, def })
const PATH_DEF: Pt[] = [[300, -160], [600, 0], [900, -120], [1200, 0]]
const P = (a: Anim, k: string, d: number) => (Number.isFinite(a.params[k]) ? a.params[k]! : d)
const TAU = Math.PI * 2
const wave = (t: number, hz: number) => Math.sin(TAU * hz * t)
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const smooth = (a: number, b: number, x: number) => {
  const u = clamp((x - a) / (b - a), 0, 1)
  return u * u * (3 - 2 * u)
}
/**
 * Soft ends for effects that only act while they play (float, sway, orbit…): 0 at the start and the end, 1 in the
 * middle, eased (smoothstep) over `e` seconds — so an effect never starts or stops with a jump or a sudden speed.
 */
const edge = (c: { local: number }, dur: number, e = 0.35) => {
  const w = Math.max(0.01, Math.min(e, dur / 2))
  return smooth(0, 1, Math.min(c.local, dur - c.local) / w)
}
/**
 * 0…1 at an even speed in the middle with eased ends (`e` = the share of the time each end takes to speed up / slow
 * down): for loops (orbit) that should look steady but never start or stop with a jerk. Continuous slope.
 */
const softLinear = (x: number, e: number) => {
  const u = clamp(x, 0, 1), w = clamp(e, 0.001, 0.5), v = 1 / (1 - w) // top speed so the whole move still ends at 1
  if (u < w) return (v * u * u) / (2 * w)
  if (u > 1 - w) return 1 - (v * (1 - u) * (1 - u)) / (2 * w)
  return (v * w) / 2 + v * (u - w)
}
/** A damped wobble after something stops: 0 at u = 0, swings once or twice and dies out (~0.7 s). */
const settle = (u: number, hz = 1.6, tau = 0.2) => (u <= 0 ? 0 : Math.exp(-u / tau) * Math.sin(TAU * hz * u))

/**
 * Animation principles for a straight move (Project.springy = c.k): a little crouch and lean back as it
 * sets off (anticipation), leaning into the direction while it goes, stretching along fast vertical moves,
 * and after it stops a small overshoot and lean that settle (follow-through) — a downward move lands
 * with a squash. All of it scales with k, so k = 0 is exactly the plain move.
 */
function lively(s: Pose, a: Anim, c: Ctx, dx: number, dy: number) {
  // `lively: 0` on a move = a plain glide (a diagram: the Earth going round the Sun keeps its axis still)
  const k = c.k * P(a, 'lively', 1), dist = Math.hypot(dx, dy)
  if (!k || dist < 4) return
  const dur = Math.max(0.05, a.dur), speed = dist / dur
  const dir = Math.sign(dx)
  const lean = dir * Math.min(7, speed / 90) * k
  const vertical = Math.abs(dy) > Math.abs(dx)
  if (c.active) {
    const v = Math.min(1, easeSpeed(a.ease, c.q) / 1.5)
    s.rot += lean * v
    const ant = c.local < 0.22 ? Math.sin((Math.PI * c.local) / 0.22) * Math.min(1, dur / 0.6) : 0
    s.sy *= 1 - 0.05 * k * ant
    s.sx *= 1 + 0.03 * k * ant
    s.rot -= lean * 0.6 * ant
    if (vertical) {
      const st = 0.07 * k * v * Math.min(1, Math.abs(dy) / dur / 500)
      s.sy *= 1 + st
      s.sx *= 1 - st * 0.6
    }
    return
  }
  const u = c.local - dur
  if (u <= 0 || u > 1) return
  // stopping from full speed (linear, 'in') overshoots more than easing into the stop
  const amt = 0.45 + 0.55 * Math.min(1, easeSpeed(a.ease, 1))
  const w = settle(u)
  s.rot += lean * 0.9 * amt * w
  s.x += dir * Math.min(16, dist * 0.025) * k * amt * w
  s.sy *= 1 - 0.03 * k * amt * w
  s.sx *= 1 + 0.02 * k * amt * w
  if (vertical && dy > 40) {
    const sq = 0.12 * k * amt * Math.exp(-u / 0.12) * Math.cos(TAU * 1.8 * u)
    s.sy *= 1 - sq
    s.sx *= 1 + sq * 0.7
  }
}

/** Where a target layer is (feet) for look-at / follow; null if missing. */
/** Pose.face that makes the picture look towards dir (> 0 right, < 0 left), whichever way it is drawn. */
const faceTo = (dir: number, c: Ctx): 1 | -1 => ((dir > 0 ? 1 : -1) * c.facing) as 1 | -1
const targetPose = (a: Anim, c: Ctx, t: number) => (a.target ? c.pose(a.target, t) : null)

/**
 * Critically damped follow of a moving goal (no overshoot, no jerk): the response of a 2nd-order system
 * with time constant T, written as a convolution so it is a pure function of t —
 * x(t) = ∫ goal(t − τ)·τ/T²·e^(−τ/T) dτ. Returns position and velocity.
 */
export function smoothFollow(goal: (t: number) => [number, number], t: number, T: number): { x: number; y: number; vx: number; vy: number } {
  const N = 28, span = 8 * T, d = span / N
  let x = 0, y = 0, wSum = 0
  const gs: [number, number, number][] = []
  for (let j = 0; j < N; j++) {
    const tau = (j + 0.5) * d
    const g = goal(t - tau)
    const w = (tau / (T * T)) * Math.exp(-tau / T) * d
    gs.push([g[0], g[1], tau])
    x += g[0] * w
    y += g[1] * w
    wSum += w
  }
  x /= wSum
  y /= wSum
  // velocity: the same samples with the kernel's derivative (its integral is 0, so subtract the position)
  let vx = 0, vy = 0
  for (const [gx, gy, tau] of gs) {
    const w = ((1 - tau / T) / (T * T)) * Math.exp(-tau / T) * d
    vx += (gx - x) * w
    vy += (gy - y) * w
  }
  return { x, y, vx: vx / wSum / T, vy: vy / wSum / T }
}

/** Particle emitters: the work happens in particles.ts (scene draws them); same def on layers and camera. */
const particleDef = <S,>(type: string, rate: number, dur: number): AnimDef<S> => ({
  type, group: 'particles', kind: 'overlay', dur, ease: 'linear',
  fields: [f('rate', 0.5, 30, 0.5, rate), f('size', 0.3, 3, 0.1, 1), f('spread', 0.2, 4, 0.1, 1),
    // the wind kinds blow one way: 1 = to the right, −1 = to the left
    ...(type === 'wind' || type === 'gust' ? [f('dir', -1, 1, 2, 1)] : [])],
  apply: () => {},
})
const PARTICLE_RATES: Record<(typeof PARTICLE_TYPES)[number], [rate: number, dur: number]> = {
  sparkles: [6, 2.5], hearts: [3, 2.5], bubbles: [3, 4], confetti: [12, 1.5], leaves: [1.5, 6], snow: [6, 6], notes: [2.5, 3],
  wind: [2.5, 4], gust: [1.2, 4],
}

/**
 * Gusts of wind, the same for every layer at a time (so the grass, the trees and the characters move together):
 * 0 between gusts … 1 at a gust's peak, one soft gust per `period` seconds (no jerks: a smooth swell and ease).
 * Phase from the absolute time, so a GIF whose length is a whole number of periods loops seamlessly.
 */
export function gustAt(t: number, period: number): number {
  const u = (((t / Math.max(0.3, period)) % 1) + 1) % 1
  // swells over the first 40 %, eases off over the rest
  const w = u < 0.4 ? smooth(0, 1, u / 0.4) : 1 - smooth(0, 1, (u - 0.4) / 0.6)
  return w
}
/** a little flutter in the wind: whole cycles per gust period (seamless loops), never faster than 2 Hz */
const flutterAt = (t: number, period: number) => {
  const n = Math.max(1, Math.floor(Math.max(0.3, period) * 1.8))
  return Math.sin((TAU * n * t) / Math.max(0.3, period))
}

export const LAYER_ANIMS: AnimDef<Pose>[] = [
  // ── movement
  {
    type: 'move', group: 'move', kind: 'state', dur: 1.2, ease: 'inOut',
    fields: [f('dx', -3000, 3000, 10, 400), f('dy', -3000, 3000, 10, 0), f('arc', -1500, 1500, 10, 0)],
    apply: (s, p, a, c) => {
      const dx = P(a, 'dx', 400), dy = P(a, 'dy', 0)
      s.x += dx * p
      // arc > 0: a curved path bulging up (a throw, a hop over something); < 0 dips down
      s.y += dy * p - P(a, 'arc', 0) * 4 * p * (1 - p)
      lively(s, a, c, dx, dy)
    },
  },
  {
    type: 'walk', group: 'move', kind: 'state', dur: 2.5, ease: 'linear',
    fields: [f('dx', -3000, 3000, 10, 500), f('steps', 0.5, 5, 0.1, 2.2), f('bob', 0, 80, 1, 14), f('face', 0, 1, 1, 1)],
    apply: (s, p, a, c) => {
      const dx = P(a, 'dx', 500)
      s.x += dx * p
      if (P(a, 'face', 1) && dx) s.face = faceTo(dx, c)
      const k = Math.min(1.5, c.k), speed = Math.abs(dx) / Math.max(0.1, a.dur)
      if (!c.active) {
        // stops: the body carries on a little and settles
        const u = c.local - a.dur
        if (k && u > 0 && u < 1 && dx) {
          const w = settle(u, 1.8, 0.18)
          s.rot += Math.sign(dx) * Math.min(5, speed / 100) * k * 0.8 * w
          s.sy *= 1 - 0.03 * k * w
        }
        return
      }
      const hz = P(a, 'steps', 2.2)
      const ph = wave(c.local, hz / 2)
      const step = Math.abs(ph)
      // lively: the steps ease in and out, the bounce follows the speed, a squash when a foot lands,
      // and the body leans into the walk
      const env = k ? Math.min(1, c.local / 0.3, (a.dur - c.local) / 0.3) : 1
      const m = Math.min(1, k)
      const bob = P(a, 'bob', 14) * (1 - m + m * env * clamp(speed / 200, 0.6, 1.4))
      s.y -= step * bob
      s.rot += ph * 4
      if (k) {
        const contact = (1 - step) ** 6
        s.sy *= (1 - 0.045 * k * contact * env) * (1 + 0.02 * k * step * env)
        s.sx *= 1 + 0.03 * k * contact * env
        s.rot += Math.sign(dx) * Math.min(5, speed / 100) * k * env
      }
      const swing = ph * 28
      s.parts.legL += swing
      s.parts.legR -= swing
      s.parts.armL -= swing * 0.7
      s.parts.armR += swing * 0.7
    },
  },
  {
    type: 'jump', group: 'move', kind: 'state', dur: 0.9, ease: 'linear',
    fields: [f('h', 10, 1500, 10, 220), f('dx', -3000, 3000, 10, 0)],
    apply: (s, p, a, c) => {
      const dx = P(a, 'dx', 0), h = P(a, 'h', 220)
      if (c.k) {
        // lively: crouch first (anticipation), stretch in the air, lean the way it goes, land with a squash that settles
        const k = c.k, pre = 0.16 * Math.min(1, k)
        const u = clamp((p - pre) / (1 - pre), 0, 1)
        s.x += dx * u
        if (!c.active) {
          const v = c.local - a.dur
          if (v > 0 && v < 0.8) {
            const sq = 0.16 * k * Math.min(1, h / 150) * Math.exp(-v / 0.1) * Math.cos(TAU * 2 * v)
            s.sy *= 1 - sq
            s.sx *= 1 + sq * 0.75
          }
          return
        }
        if (p < pre) {
          const cr = Math.sin((Math.PI * p) / pre) * Math.min(1, h / 120)
          s.sy *= 1 - 0.14 * k * cr
          s.sx *= 1 + 0.09 * k * cr
          return
        }
        s.y -= h * 4 * u * (1 - u)
        const st = 0.08 * k * Math.abs(1 - 2 * u) * Math.min(1, h / 150)
        s.sy *= 1 + st
        s.sx *= 1 - st * 0.6
        s.rot += Math.sign(dx) * 5 * k * (1 - 2 * u) * Math.min(1, Math.abs(dx) / 150)
        return
      }
      s.x += dx * p
      if (!c.active) return
      const q = p
      s.y -= h * 4 * q * (1 - q)
      const edge = Math.min(q, 1 - q)
      if (edge < 0.12) {
        const sq = 1 - edge / 0.12
        s.sy *= 1 - 0.14 * sq
        s.sx *= 1 + 0.1 * sq
      } else {
        s.sy *= 1.06
        s.sx *= 0.96
      }
    },
  },
  {
    type: 'turn', group: 'move', kind: 'state', dur: 0.5, ease: 'inOut',
    fields: [],
    apply: (s, p, a, c) => {
      if (p >= 1) {
        s.face = s.face === 1 ? -1 : 1
        // lively: a little wobble as it settles the other way
        const u = c.local - a.dur
        if (c.k && u > 0 && u < 0.8) s.sx *= 1 + 0.06 * c.k * settle(u, 2.2, 0.14)
        return
      }
      if (p >= 0.5) s.face = s.face === 1 ? -1 : 1
      s.sx *= Math.max(0.04, Math.abs(Math.cos(Math.PI * p)))
      if (c.k) {
        // stretches up and hops a touch while it is side-on
        const b = Math.sin(Math.PI * p)
        s.sy *= 1 + 0.07 * c.k * b
        s.y -= c.size * 0.05 * c.k * b
      }
    },
  },
  {
    type: 'scale', group: 'move', kind: 'state', dur: 0.8, ease: 'inOut',
    fields: [f('k', 0.05, 8, 0.05, 1.6)],
    apply: (s, p, a) => {
      s.k *= 1 + (P(a, 'k', 1.6) - 1) * p
    },
  },
  {
    type: 'rotate', group: 'move', kind: 'state', dur: 0.8, ease: 'inOut',
    fields: [f('deg', -1080, 1080, 5, 20)],
    apply: (s, p, a) => {
      s.rot += P(a, 'deg', 20) * p
    },
  },
  {
    // a smooth route through up to 4 waypoints (offsets from where it starts), at an even speed
    type: 'path', group: 'move', kind: 'state', dur: 3, ease: 'sine',
    fields: [
      f('n', 1, 4, 1, 3), f('x1', -3000, 3000, 10, 300), f('y1', -3000, 3000, 10, -160), f('x2', -3000, 3000, 10, 600), f('y2', -3000, 3000, 10, 0),
      f('x3', -3000, 3000, 10, 900), f('y3', -3000, 3000, 10, -120), f('x4', -3000, 3000, 10, 1200), f('y4', -3000, 3000, 10, 0),
      f('face', 0, 1, 1, 1), f('tilt', 0, 1, 0.1, 0.4),
    ],
    apply: (s, p, a, c) => {
      const n = clamp(Math.round(P(a, 'n', 3)), 1, 4)
      const pts: Pt[] = []
      for (let i = 1; i <= n; i++) pts.push([P(a, `x${i}`, PATH_DEF[i - 1]![0]), P(a, `y${i}`, PATH_DEF[i - 1]![1])])
      const curve = curveOf(pts)
      const at = along(curve, p)
      s.x += at.x
      s.y += at.y
      if (P(a, 'face', 1)) {
        // where it turns round (the way along x flips within ±0.12 s) it narrows through side-on and widens the other
        // way — a soft turn instead of a mirror pop
        const d = Math.min(0.15, 0.12 / Math.max(0.1, a.dur))
        const tA = along(curve, clamp(p - d, 0, 1)).tx, tB = along(curve, clamp(p + d, 0, 1)).tx
        if (c.active && Math.sign(tA) !== Math.sign(tB) && Math.max(Math.abs(tA), Math.abs(tB)) > 0.05) {
          // find where it turns (bisection), then narrow to side-on there over ±d and widen the other way
          let lo = clamp(p - d, 0, 1), hi = clamp(p + d, 0, 1)
          for (let i = 0; i < 10; i++) {
            const mid = (lo + hi) / 2
            if (Math.sign(along(curve, mid).tx) === Math.sign(tA)) lo = mid
            else hi = mid
          }
          const pc = (lo + hi) / 2
          s.sx *= 0.06 + 0.94 * smooth(0, 1, Math.abs(p - pc) / d)
          s.face = faceTo(p < pc ? tA : tB, c)
        } else if (Math.abs(at.tx) > 0.2) s.face = faceTo(at.tx, c)
      }
      const v = c.active ? Math.min(1, easeSpeed(a.ease, c.q)) : 0
      // banks along the slope while it moves (nose up going up)
      const slope = (Math.atan2(at.ty, Math.abs(at.tx)) * 180) / Math.PI
      s.rot += clamp(slope, -25, 25) * P(a, 'tilt', 0.4) * Math.sign(at.tx || 1) * v
      if (c.k && !c.active) {
        const u = c.local - a.dur
        if (u > 0 && u < 1) s.rot += Math.sign(at.tx) * 4 * c.k * settle(u) * Math.min(1, easeSpeed(a.ease, 1) + 0.4)
      }
    },
  },
  {
    // a flight from here to (dx, dy) on a soft arc: eases off and in, a gentle up-and-down bob on the way, banks with
    // the slope, faces the way it flies, and with Project.springy a little hover-settle after landing
    type: 'fly', group: 'move', kind: 'state', dur: 2, ease: 'inOut',
    fields: [f('dx', -3000, 3000, 10, 400), f('dy', -3000, 3000, 10, 0), f('lift', -1500, 1500, 10, 80), f('bob', 0, 60, 1, 8),
      f('face', 0, 1, 1, 1), f('tilt', 0, 1, 0.1, 0.5)],
    apply: (s, p, a, c) => {
      const dx = P(a, 'dx', 400), dy = P(a, 'dy', 0), lift = P(a, 'lift', 80)
      // quadratic Bézier, control point above the middle by 2·lift → the arc peaks `lift` px above the straight line
      const cy = dy / 2 - 2 * lift
      s.x += dx * p
      s.y += 2 * (1 - p) * p * cy + p * p * dy
      const ty = 2 * (1 - p) * cy + 2 * p * (dy - cy)
      const dist = Math.hypot(dx, dy)
      if (P(a, 'face', 1) && Math.abs(dx) > 1) {
        const to = faceTo(dx, c)
        // turning round to fly the other way: a quick soft turn (narrows and widens) instead of a mirror pop
        const T = Math.min(0.32, a.dur * 0.25)
        if (to !== s.face && c.local < T) {
          s.sx *= Math.max(0.06, Math.abs(Math.cos((Math.PI * c.local) / T)))
          if (c.local >= T / 2) s.face = to
        } else s.face = to
      }
      if (c.active && c.k && dist > 4) {
        // anticipation: a small dip back and down (and a little squash) before it sets off
        const T = Math.min(0.35, a.dur * 0.3)
        if (c.local < T) {
          const w = Math.sin((Math.PI * c.local) / T) * c.k, back = Math.min(10, dist * 0.04)
          s.x -= (dx / dist) * back * w
          s.y += Math.min(6, dist * 0.02) * w
          s.sy *= 1 - 0.04 * w
          s.sx *= 1 + 0.03 * w
        }
      }
      if (c.active) {
        const v = Math.min(1, easeSpeed(a.ease, c.q))
        if (Math.abs(dx) > 1) s.rot += clamp((Math.atan2(ty, Math.abs(dx)) * 180) / Math.PI, -20, 20) * P(a, 'tilt', 0.5) * Math.sign(dx) * v
        const env = Math.sin(Math.PI * c.q)
        s.y += Math.sin(TAU * 1.3 * c.local) * P(a, 'bob', 8) * env
        return
      }
      const u = c.local - a.dur
      if (c.k && u > 0 && u < 1.2 && dist > 4) {
        const w = settle(u, 1.1, 0.28)
        s.y += w * Math.min(12, dist * 0.02) * c.k
        s.rot += Math.sign(dx) * 3 * c.k * w
      }
    },
  },
  {
    // keeps a distance behind another character, catching up smoothly (critically damped — no jerks)
    type: 'follow', group: 'move', kind: 'state', dur: 4, ease: 'linear', target: true,
    fields: [f('gap', 0, 2000, 10, 260), f('lag', 0.1, 3, 0.05, 0.6), f('y', 0, 1, 1, 0), f('face', 0, 1, 1, 1), f('bob', 0, 80, 1, 12)],
    apply: (s, _p, a, c) => {
      const end = a.start + a.dur
      const x0 = s.x, y0 = s.y
      const first = targetPose(a, c, a.start)
      if (!first) return
      // stays on the side it started on
      const side = x0 <= first.x ? -1 : 1
      const gap = P(a, 'gap', 260), withY = P(a, 'y', 0) >= 0.5
      const goal = (tt: number): [number, number] => {
        if (tt < a.start) return [x0, y0]
        const q = targetPose(a, c, Math.min(tt, end))
        return q ? [q.x + side * gap, withY ? q.y : y0] : [x0, y0]
      }
      const m = smoothFollow(goal, c.t, P(a, 'lag', 0.6))
      s.x = m.x
      s.y = m.y
      const v = m.vx
      if (P(a, 'face', 1) && Math.abs(v) > 25) s.face = faceTo(v, c)
      // little steps while it moves (stronger when it hurries)
      const go = smooth(15, 120, Math.abs(v))
      if (go > 0) {
        s.y -= Math.abs(wave(c.local, 1.2)) * P(a, 'bob', 12) * go * Math.min(1.3, Math.abs(v) / 200)
        if (c.k) s.rot += Math.sign(v) * Math.min(5, Math.abs(v) / 100) * c.k * go
        const swing = wave(c.local, 1.2) * 24 * go
        s.parts.legL += swing
        s.parts.legR -= swing
      }
    },
  },
  // ── character
  {
    // turns to face another character (and keeps facing it while it moves), with a quick smooth turn
    type: 'lookAt', group: 'character', kind: 'state', dur: 2, ease: 'linear', target: true,
    fields: [f('tilt', 0, 1, 0.1, 1)],
    apply: (s, _p, a, c) => {
      const end = a.start + a.dur
      const tt = Math.min(c.t, end)
      const prior = s.face
      const want = (time: number): 1 | -1 | 0 => {
        if (time < a.start) return prior
        const q = targetPose(a, c, time)
        const d = q ? q.x - s.x : 0
        return Math.abs(d) < 12 ? 0 : faceTo(d, c)
      }
      // scan back on a fixed grid (stable from frame to frame) for the latest change of side
      const STEP = 0.05, TURN = 0.3
      const g0 = Math.floor(tt / STEP) * STEP
      let cur: 1 | -1 = prior, changed = -Infinity
      for (let j = Math.ceil(TURN / STEP) + 1; j >= 0; j--) {
        const time = j === 0 ? tt : g0 - (j - 1) * STEP
        const w = want(time)
        if (w !== 0 && w !== cur) (cur = w, (changed = time))
      }
      const r = (tt - changed) / TURN
      if (r < 1) {
        s.face = r < 0.5 ? (cur === 1 ? -1 : 1) : cur
        s.sx *= Math.max(0.04, Math.abs(Math.cos(Math.PI * r)))
      } else s.face = cur
      // looks up / down at it a little while active
      const q = c.active ? targetPose(a, c, c.t) : null
      if (q) {
        const env = Math.min(1, c.local / 0.4, (a.dur - c.local) / 0.4)
        const up = clamp((q.y - s.y) / 600, -1, 1) * 4 * P(a, 'tilt', 1) * env
        const looks = s.face * c.facing // +1 looking right in the frame
        if (c.rig.has('head')) s.parts.head += up * looks * 1.5
        else s.rot += up * looks
      }
    },
  },
  {
    type: 'talk',
    group: 'character', kind: 'overlay', dur: 2, ease: 'linear',
    fields: [f('rate', 1, 10, 0.5, 5), f('amount', 0, 2, 0.1, 1)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      // one syllable per slot: the mouth opens quickly and closes softly, each syllable its own height, and now and
      // then a slot stays shut (a little breath between words) — seeded by the animation id, so it is the same every frame
      const fade = Math.min(1, c.local / 0.1, (a.dur - c.local) / 0.1)
      let m: number, w: number
      if (a.lips) {
        // the real voice (channel lip sync): open as loud as this syllable, shaped by its vowel
        const v = lipsAt(a.lips, c.local)
        m = v.open * P(a, 'amount', 1)
        w = v.wide
      } else {
        const r = P(a, 'rate', 5), seed = seedOf(a.id)
        const x = c.local * r, i = Math.floor(x), u = x - i
        const rest = i > 1 && rand(seed, i, 1) < 0.13
        m = rest ? 0 : (0.5 + 0.5 * rand(seed, i, 2)) * Math.sin(Math.PI * u) ** 0.7 * P(a, 'amount', 1)
        w = 0.2 + 0.6 * rand(seed, i, 3) // each syllable its own vowel shape
      }
      if (c.rig.has('mouth') && m * fade >= s.parts.mouth) {
        s.parts.mouth = m * fade
        s.parts.mouthW = w
      }
      else {
        s.sy *= 1 + 0.045 * m * fade
        s.sx *= 1 - 0.025 * m * fade
      }
      s.parts.head += wave(c.local, 0.8) * 3 * fade
      if (!c.rig.has('head')) s.rot += wave(c.local, 0.8) * 1.5 * fade
    },
  },
  {
    type: 'blink', group: 'character', kind: 'overlay', dur: 4, ease: 'linear',
    fields: [f('every', 0.5, 10, 0.1, 2.6)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const ph = (c.local % P(a, 'every', 2.6)) / 0.18
      if (ph < 1) s.parts.blink = Math.max(s.parts.blink, Math.sin(Math.PI * ph))
    },
  },
  {
    // the eyes look somewhere (at another character with `target`, else dx/dy): a quick saccade there and back at
    // the end; a big shift comes with a blink, as real eyes do. Needs eyes as parts (pk-eye*); the head follows a bit.
    type: 'gaze', group: 'character', kind: 'overlay', dur: 2, ease: 'linear', target: true,
    fields: [f('dx', -1, 1, 0.1, 1), f('dy', -1, 1, 0.1, 0)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const e = saccade(c.local, a.dur)
      const q = targetPose(a, c, c.t)
      const g = q ? gazeTo(q.x - s.x, (q.y - q.k * 0.5) - (s.y - c.size * 0.5), c.size || 200)
        : { x: clamp(P(a, 'dx', 1), -1, 1), y: clamp(P(a, 'dy', 0), -1, 1) }
      s.parts.gazeX = g.x * e
      s.parts.gazeY = g.y * e
      if (Math.hypot(g.x, g.y) > 0.5 && c.local < 0.16) s.parts.blink = Math.max(s.parts.blink, Math.sin((Math.PI * c.local) / 0.16))
      if (c.rig.has('head')) s.parts.head += g.x * s.face * 2.5 * e
    },
  },
  {
    // a face (docs/ANIMATION.md §4 item 5): joy ^^, surprise, thinking, sleepy, sad — eased in and out in 0.2 s, on the
    // eyes and the mouth only (face.ts applyMood after the idle life), so blinks and the talking mouth go on
    type: 'face', group: 'character', kind: 'overlay', dur: 3, ease: 'linear',
    fields: [f('mood', 1, MOODS.length, 1, 1), f('amount', 0.1, 1, 0.05, 1)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const m = MOODS[clamp(Math.round(P(a, 'mood', 1)), 1, MOODS.length) - 1]!
      s.parts[m] = Math.max(s.parts[m] ?? 0, moodEnvelope(c.local, a.dur) * clamp(P(a, 'amount', 1), 0, 1))
      if (m === 'dizzy') s.parts.dizzyT = c.local
    },
  },
  {
    // c99 (Bob): the tongue out — it comes out of a smiling mouth (pk-mouth drawn as a line) in 0.2 s, wiggles gently
    // (0.7 Hz, a few degrees; `wiggle` 0 = still, stuck to something; `amount` > 1 = stretched longer) and goes back in
    // at the end; the eyes and the
    // talking mouth go on as usual. Pictures with a beak or a filled mouth have no smile: nothing shows.
    type: 'tongue', group: 'character', kind: 'overlay', dur: 2, ease: 'linear',
    fields: [f('amount', 0.2, 2, 0.05, 1), f('wiggle', 0, 1, 0.05, 1)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const v = moodEnvelope(c.local, a.dur) * clamp(P(a, 'amount', 1), 0, 2)
      if (v <= (s.parts.tongue ?? 0)) return
      s.parts.tongue = v
      s.parts.tongueT = c.local
      s.parts.tongueWiggle = clamp(P(a, 'wiggle', 1), 0, 1)
    },
  },
  {
    // wing beats by hand (pictures with wings as `pk-arm-*` parts; insects and birds in WINGS get them by themselves)
    type: 'flutter', group: 'character', kind: 'overlay', dur: 2, ease: 'linear',
    fields: [f('hz', 0.5, 8, 0.1, 5), f('amount', 0.1, 1, 0.05, 0.8)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const env = Math.min(1, c.local / 0.2, (a.dur - c.local) / 0.2)
      const beat = 0.5 + 0.5 * Math.sin(TAU * P(a, 'hz', 5) * c.local)
      s.parts.flap = Math.max(s.parts.flap, beat * P(a, 'amount', 0.8) * env)
    },
  },
  {
    type: 'wave', group: 'character', kind: 'overlay', dur: 1.6, ease: 'linear',
    fields: [f('hz', 0.5, 6, 0.1, 2.5)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const w = wave(c.local, P(a, 'hz', 2.5)), e = edge(c, a.dur, 0.3)
      if (c.rig.has('armR')) s.parts.armR += (-60 + w * 25) * e
      else s.rot += w * 6 * e
    },
  },
  {
    type: 'nod', group: 'character', kind: 'overlay', dur: 1.2, ease: 'linear',
    fields: [f('hz', 0.5, 5, 0.1, 2)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const w = wave(c.local, P(a, 'hz', 2)) * edge(c, a.dur, 0.2)
      if (c.rig.has('head')) s.parts.head += w * 10
      else {
        s.sy *= 1 + w * 0.03
        s.rot += w * 2
      }
    },
  },
  {
    type: 'wag', group: 'character', kind: 'overlay', dur: 2, ease: 'linear',
    fields: [f('hz', 0.5, 8, 0.1, 4)],
    apply: (s, _p, a, c) => {
      if (c.active) s.parts.tail += wave(c.local, P(a, 'hz', 4)) * 22 * edge(c, a.dur, 0.25)
    },
  },
  // ── in and out
  {
    type: 'fadeIn', group: 'inout', kind: 'entrance', dur: 0.8, ease: 'sine', fields: [],
    apply: (s, p) => {
      s.opacity *= p
    },
  },
  {
    type: 'popIn', group: 'inout', kind: 'entrance', dur: 0.6, ease: 'back', fields: [],
    apply: (s, p, _a, c) => {
      s.k *= Math.max(0, p)
      s.opacity *= Math.min(1, p * 4)
      // lively: stretches a little on the way up, then settles round
      if (c.k && c.active) {
        const w = Math.sin(Math.PI * c.q) * 0.06 * c.k
        s.sy *= 1 + w
        s.sx *= 1 - w * 0.7
      }
    },
  },
  {
    // grows out of the ground (a sprout, a flower, a fruit): stands on its feet the whole time, the height leads the
    // width a little (a soft stretch), and with Project.springy a small wobble as it settles
    type: 'grow', group: 'inout', kind: 'entrance', dur: 1.2, ease: 'out', fields: [f('from', 0, 0.9, 0.05, 0)],
    apply: (s, p, a, c) => {
      if (c.local > a.dur) {
        const u = c.local - a.dur
        if (c.k && u < 1) {
          const w = settle(u, 1.4, 0.22) * c.k
          s.sy *= 1 - 0.04 * w
          s.sx *= 1 + 0.03 * w
        }
        return
      }
      const from = P(a, 'from', 0)
      s.k *= from + (1 - from) * Math.max(0, p)
      const st = Math.sin(Math.PI * clamp(p, 0, 1)) * 0.12 * Math.max(0.5, c.k)
      s.sy *= 1 + st
      s.sx *= 1 - st * 0.6
    },
  },
  {
    type: 'slideIn', group: 'inout', kind: 'entrance', dur: 1, ease: 'out',
    fields: [f('from', -4000, 4000, 10, -1200)],
    apply: (s, p, a) => {
      s.x += P(a, 'from', -1200) * (1 - p)
    },
  },
  {
    type: 'dropIn', group: 'inout', kind: 'entrance', dur: 0.9, ease: 'bounce',
    fields: [f('h', 50, 4000, 10, 1200)],
    apply: (s, p, a) => {
      s.y -= P(a, 'h', 1200) * (1 - p)
    },
  },
  {
    type: 'fadeOut', group: 'inout', kind: 'state', dur: 0.8, ease: 'sine', fields: [],
    apply: (s, p) => {
      s.opacity *= 1 - p
    },
  },
  {
    type: 'popOut', group: 'inout', kind: 'state', dur: 0.5, ease: 'in', fields: [],
    apply: (s, p) => {
      s.k *= 1 - p
    },
  },
  {
    // a soft appearance: grows from `from` to full size (and fades in unless fade = 0) round a pivot — (ox, oy) px
    // from its feet (y up is minus), default its middle. A picture on the big round screen opens from the screen's
    // centre like an iris; with Project.springy a tiny settle after it arrives
    type: 'appear', group: 'inout', kind: 'entrance', dur: 0.7, ease: 'out',
    fields: [f('from', 0, 1, 0.05, 0.8), f('fade', 0, 1, 1, 1), f('ox', -4000, 4000, 1, 0), f('oy', -4000, 4000, 1, -9999)],
    apply: (s, p, a, c) => {
      let kf = P(a, 'from', 0.8) + (1 - P(a, 'from', 0.8)) * p
      if (!c.active && c.k && c.local > a.dur) kf *= 1 + 0.025 * c.k * settle(c.local - a.dur, 1.6, 0.18)
      const oy = P(a, 'oy', -9999) <= -9998 ? -c.size / 2 : P(a, 'oy', 0)
      s.x += P(a, 'ox', 0) * (1 - kf)
      s.y += oy * (1 - kf)
      s.k *= kf
      if (P(a, 'fade', 1)) s.opacity *= ease('sine', c.q)
    },
  },
  {
    // the soft way out: shrinks to `to` round the same pivot as `appear` (and fades out unless fade = 0)
    type: 'leave', group: 'inout', kind: 'state', dur: 0.6, ease: 'sine',
    fields: [f('to', 0, 1, 0.05, 0.85), f('fade', 0, 1, 1, 1), f('ox', -4000, 4000, 1, 0), f('oy', -4000, 4000, 1, -9999)],
    apply: (s, p, a, c) => {
      const kf = 1 - (1 - P(a, 'to', 0.85)) * p
      const oy = P(a, 'oy', -9999) <= -9998 ? -c.size / 2 : P(a, 'oy', 0)
      s.x += P(a, 'ox', 0) * (1 - kf)
      s.y += oy * (1 - kf)
      s.k *= kf
      if (P(a, 'fade', 1)) s.opacity *= 1 - p
    },
  },
  // ── effects
  {
    // a happy little hop on the spot (gentle excitement: "Ha! I knew it!"): crouch first, up, land with a soft squash;
    // h = height as a share of the picture's size, n hops
    type: 'hop', group: 'effects', kind: 'overlay', dur: 0.8, ease: 'linear',
    fields: [f('h', 0.02, 0.6, 0.01, 0.1), f('n', 1, 6, 1, 1)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const n = Math.max(1, Math.round(P(a, 'n', 1))), x = (c.local / a.dur) * n, u = x - Math.floor(x)
      const h = P(a, 'h', 0.1) * c.size
      if (u < 0.22) {
        const cr = Math.sin((Math.PI * u) / 0.22)
        s.sy *= 1 - 0.07 * cr
        s.sx *= 1 + 0.05 * cr
      } else if (u < 0.78) {
        const v = (u - 0.22) / 0.56
        s.y -= h * 4 * v * (1 - v)
        const st = 0.05 * Math.abs(1 - 2 * v)
        s.sy *= 1 + st
        s.sx *= 1 - st * 0.6
      } else {
        const sq = Math.sin((Math.PI * (u - 0.78)) / 0.22)
        s.sy *= 1 - 0.06 * sq
        s.sx *= 1 + 0.045 * sq
      }
    },
  },
  {
    // listening: leans a little towards someone (Anim.target; else `dir` −1 left / 1 right), feet stay where they are
    type: 'lean', group: 'character', kind: 'overlay', dur: 2, ease: 'linear', target: true,
    fields: [f('deg', 0.5, 15, 0.5, 3), f('dir', -1, 1, 2, 1)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const tp = targetPose(a, c, c.t)
      const dir = tp ? (Math.abs(tp.x - s.x) > 1 ? Math.sign(tp.x - s.x) : 0) : Math.sign(P(a, 'dir', 1))
      const deg = dir * P(a, 'deg', 3) * edge(c, a.dur, 0.6)
      s.rot += deg
      // rotation is round the picture's middle: pivot low (a third of the way up) so the feet barely slide, and the
      // whole body never moves more than a couple of px towards the other one
      s.x += Math.sin((deg * Math.PI) / 180) * (c.size * s.k * s.sy) / 6
      if (c.rig.has('head')) s.parts.head += deg * 1.5
    },
  },
  {
    // standing against the wind (Bob, 2026-11-25): the body leans into the wind (`from` −1 = it blows from the left)
    // with the feet kept on the spot, braced a little lower and wider; each gust pushes it back a few px and
    // straightens it a bit, then it leans in again; the head bows into the wind, wool and tail flutter in the gusts
    type: 'windLean', group: 'character', kind: 'overlay', dur: 4, ease: 'linear',
    fields: [f('deg', 0.5, 20, 0.5, 7), f('from', -1, 1, 2, -1), f('gust', 0, 1, 0.05, 0.6), f('period', 0.6, 10, 0.1, 2.6)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const env = edge(c, a.dur, 0.8), from = Math.sign(P(a, 'from', -1)) || -1, period = P(a, 'period', 2.6)
      const push = P(a, 'gust', 0.6) * gustAt(c.t, period), fl = flutterAt(c.t, period)
      const deg = from * P(a, 'deg', 7) * (1 - 0.3 * push) * env
      s.rot += deg
      // the picture turns round its middle: shift it so the feet stay where they are
      const half = (c.size * s.k * s.sy) / 2
      s.x += half * Math.sin((deg * Math.PI) / 180)
      s.x -= from * c.size * 0.015 * push * env // a gust pushes it back a little — it holds its place
      s.sy *= 1 - 0.035 * env
      s.sx *= (1 + 0.025 * env) * (1 + 0.008 * push * fl * env)
      if (c.rig.has('head')) s.parts.head += from * P(a, 'deg', 7) * 0.6 * env
      if (c.rig.has('tail')) s.parts.tail += 10 * push * fl * env
    },
  },
  {
    // bending in the wind (grass, trees, a windsock, laundry on a line): leans away from the wind, more in each gust,
    // round its foot (`pivot` 0, a plant) or hanging from its top (`pivot` 1, a shirt on the line), with a flutter
    type: 'windBend', group: 'effects', kind: 'overlay', dur: 4, ease: 'linear',
    fields: [f('deg', 0.5, 40, 0.5, 6), f('from', -1, 1, 2, -1), f('gust', 0, 1, 0.05, 0.6), f('period', 0.6, 10, 0.1, 2.6), f('pivot', 0, 1, 1, 0)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const env = edge(c, a.dur, 0.8), from = Math.sign(P(a, 'from', -1)) || -1, period = P(a, 'period', 2.6)
      const gust = P(a, 'gust', 0.6), push = gust * gustAt(c.t, period), top = P(a, 'pivot', 0) >= 0.5
      const b = P(a, 'deg', 6) * (1 - gust * 0.65 + 0.65 * push) + 1.2 * push * flutterAt(c.t, period)
      // downwind is −from: a plant's top tips that way (clockwise for wind from the left), a hanging thing's bottom
      const deg = (top ? from : -from) * b * env
      s.rot += deg
      const half = (c.size * s.k * s.sy) / 2
      s.x += (top ? -1 : 1) * half * Math.sin((deg * Math.PI) / 180)
    },
  },
  {
    // "look here": a soft warm halo behind it that breathes slowly (no flashing), easing in and out
    type: 'glow', group: 'effects', kind: 'overlay', dur: 2, ease: 'linear',
    fields: [f('amount', 0.1, 1, 0.05, 0.8)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const breath = 0.8 + 0.2 * Math.sin(TAU * 0.6 * c.local - Math.PI / 2)
      s.glow = Math.max(s.glow, P(a, 'amount', 0.8) * edge(c, a.dur, 0.5) * breath)
    },
  },
  {
    type: 'bounce', group: 'effects', kind: 'overlay', dur: 2, ease: 'linear',
    fields: [f('n', 1, 30, 1, 3), f('h', 5, 800, 5, 90)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const n = P(a, 'n', 3)
      const u = ((c.local / a.dur) * n) % 1
      s.y -= P(a, 'h', 90) * 4 * u * (1 - u)
      const edge = Math.min(u, 1 - u)
      if (edge < 0.1) {
        const sq = 1 - edge / 0.1
        s.sy *= 1 - 0.16 * sq
        s.sx *= 1 + 0.12 * sq
      }
    },
  },
  {
    type: 'float', group: 'effects', kind: 'overlay', dur: 4, ease: 'linear',
    fields: [f('amp', 2, 300, 1, 24), f('period', 0.3, 10, 0.1, 2)],
    apply: (s, _p, a, c) => {
      if (c.active) s.y += Math.sin((TAU * c.local) / P(a, 'period', 2)) * P(a, 'amp', 24) * edge(c, a.dur, 0.5)
    },
  },
  {
    // hovering on the spot like a bee or a hummingbird: a slow figure of eight with a little tilt, easing in and out
    type: 'hover', group: 'effects', kind: 'overlay', dur: 4, ease: 'linear',
    fields: [f('amp', 2, 200, 1, 10), f('period', 0.6, 8, 0.1, 2.4)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const env = Math.min(1, c.local / 0.5, (a.dur - c.local) / 0.5)
      const w = (TAU * c.local) / P(a, 'period', 2.4), amp = P(a, 'amp', 10) * env
      s.x += Math.sin(w) * amp * 0.7
      s.y += Math.sin(2 * w) * amp * 0.5
      s.rot += Math.cos(w) * 3 * env
    },
  },
  {
    type: 'sway', group: 'effects', kind: 'overlay', dur: 3, ease: 'linear',
    fields: [f('deg', 1, 45, 1, 6), f('period', 0.3, 10, 0.1, 1.6)],
    apply: (s, _p, a, c) => {
      if (c.active) s.rot += Math.sin((TAU * c.local) / P(a, 'period', 1.6)) * P(a, 'deg', 6) * edge(c, a.dur, 0.5)
    },
  },
  {
    type: 'wobble', group: 'effects', kind: 'overlay', dur: 0.9, ease: 'linear',
    fields: [f('amount', 0.02, 0.5, 0.01, 0.15)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const w = wave(c.local, 4) * P(a, 'amount', 0.15) * (1 - c.local / a.dur)
      s.sx *= 1 + w
      s.sy *= 1 - w
    },
  },
  {
    type: 'pulse', group: 'effects', kind: 'overlay', dur: 2, ease: 'linear',
    fields: [f('hz', 0.3, 5, 0.1, 1.4), f('amount', 0.02, 0.6, 0.01, 0.12)],
    apply: (s, _p, a, c) => {
      if (c.active) s.k *= 1 + P(a, 'amount', 0.12) * Math.max(0, wave(c.local, P(a, 'hz', 1.4))) ** 4
    },
  },
  {
    type: 'shake', group: 'effects', kind: 'overlay', dur: 0.6, ease: 'linear',
    fields: [f('amp', 1, 120, 1, 14)],
    apply: (s, _p, a, c) => {
      if (c.active) s.x += wave(c.local, 16) * P(a, 'amp', 14) * (1 - c.local / a.dur) * smooth(0, 1, c.local / Math.min(0.08, a.dur / 3))
    },
  },
  {
    type: 'spin', group: 'effects', kind: 'overlay', dur: 1, ease: 'inOut',
    fields: [f('n', -20, 20, 1, 1)],
    apply: (s, p, a, c) => {
      if (c.active) s.rot += 360 * P(a, 'n', 1) * p
    },
  },
  // ── pro: depth, focus, fancy entrances
  {
    type: 'fadeTo', group: 'effects', kind: 'state', dur: 0.8, ease: 'inOut',
    fields: [f('o', 0, 1, 0.05, 0.35)],
    apply: (s, p, a) => {
      s.opacity += (P(a, 'o', 0.35) - s.opacity) * p
    },
  },
  {
    type: 'blurTo', group: 'effects', kind: 'state', dur: 0.8, ease: 'inOut',
    fields: [f('b', 0, 40, 0.5, 8)],
    apply: (s, p, a) => {
      s.blur += (P(a, 'b', 8) - s.blur) * p
    },
  },
  {
    type: 'focus', group: 'effects', kind: 'overlay', dur: 3, ease: 'linear',
    fields: [f('dim', 0, 1, 0.05, 0.55), f('blur', 0, 30, 0.5, 6)],
    // the work happens in focusAt(): every OTHER layer fades and blurs, this one comes to the front
    apply: () => {},
  },
  {
    type: 'zoomIn', group: 'inout', kind: 'entrance', dur: 0.7, ease: 'out',
    fields: [f('from', 1.2, 8, 0.1, 3)],
    apply: (s, p, a) => {
      s.k *= P(a, 'from', 3) + (1 - P(a, 'from', 3)) * p
      s.opacity *= Math.min(1, p * 1.6)
    },
  },
  {
    type: 'spinIn', group: 'inout', kind: 'entrance', dur: 0.9, ease: 'out',
    fields: [f('n', -5, 5, 1, 1)],
    apply: (s, p, a) => {
      s.rot -= 360 * P(a, 'n', 1) * (1 - p)
      s.k *= Math.max(0, p)
    },
  },
  {
    type: 'blurIn', group: 'inout', kind: 'entrance', dur: 0.9, ease: 'out',
    fields: [f('b', 1, 40, 0.5, 18)],
    apply: (s, p, a) => {
      s.blur += P(a, 'b', 18) * (1 - p)
      s.opacity *= p
    },
  },
  {
    type: 'flyAway', group: 'inout', kind: 'state', dur: 1, ease: 'in',
    fields: [f('dx', -3000, 3000, 10, 300), f('dy', -3000, 3000, 10, -1400)],
    apply: (s, p, a) => {
      s.x += P(a, 'dx', 300) * p
      s.y += P(a, 'dy', -1400) * p
      s.rot += 25 * p
      s.k *= 1 - 0.4 * p
    },
  },
  {
    type: 'breathe', group: 'character', kind: 'overlay', dur: 4, ease: 'linear',
    fields: [f('period', 1, 8, 0.1, 2.8), f('amount', 0.005, 0.1, 0.005, 0.025)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const w = Math.sin((TAU * c.local) / P(a, 'period', 2.8)) * P(a, 'amount', 0.025)
      s.sy *= 1 + w
      s.sx *= 1 - w * 0.5
    },
  },
  {
    type: 'swing', group: 'effects', kind: 'overlay', dur: 2, ease: 'linear',
    fields: [f('deg', 2, 60, 1, 18), f('hz', 0.3, 4, 0.1, 1.2)],
    apply: (s, _p, a, c) => {
      if (c.active) s.rot += Math.sin(TAU * P(a, 'hz', 1.2) * c.local) * P(a, 'deg', 18) * Math.exp((-2.2 * c.local) / a.dur)
    },
  },
  {
    type: 'orbit', group: 'effects', kind: 'overlay', dur: 3, ease: 'linear',
    // flat: the ellipse's height ÷ width (0.6 = the old round-ish loop; ~0.2 = a ring seen from the side, a whirlwind)
    fields: [f('r', 5, 800, 5, 80), f('n', -10, 10, 0.5, 1), f('flat', 0.05, 1, 0.05, 0.6)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      // eases its speed in and out (no sudden start or stop), so loops chained one after another flow
      const n = P(a, 'n', 1), r = P(a, 'r', 80), flat = P(a, 'flat', 0.6)
      const ang = TAU * n * (a.dur > 0.6 ? softLinear(c.local / a.dur, Math.min(0.3, 0.35 / a.dur)) : ease('sine', c.local / a.dur))
      // a loop that does not come full circle glides back home at its end instead of jumping there
      const home = Math.abs(n - Math.round(n)) > 0.01 ? smooth(0, 1, (a.dur - c.local) / Math.min(0.4, a.dur / 2)) : 1
      s.x += (Math.cos(ang) * r - r) * home
      s.y += Math.sin(ang) * r * flat * home
    },
  },
  {
    type: 'squash', group: 'effects', kind: 'overlay', dur: 0.5, ease: 'linear',
    fields: [f('amount', 0.05, 0.6, 0.01, 0.25)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const w = Math.sin((Math.PI * c.local) / a.dur) * P(a, 'amount', 0.25)
      s.sy *= 1 - w
      s.sx *= 1 + w * 0.8
    },
  },
  {
    type: 'drift', group: 'effects', kind: 'overlay', dur: 4, ease: 'linear',
    fields: [f('amp', 5, 300, 1, 30), f('period', 0.3, 10, 0.1, 2.5)],
    apply: (s, _p, a, c) => {
      if (c.active) s.x += Math.sin((TAU * c.local) / P(a, 'period', 2.5)) * P(a, 'amp', 30) * edge(c, a.dur, 0.6)
    },
  },
  {
    type: 'ripple', group: 'effects', kind: 'overlay', dur: 3, ease: 'linear',
    fields: [f('hz', 0.3, 8, 0.1, 2), f('amount', 0.02, 0.4, 0.01, 0.12)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const w = Math.sin(TAU * P(a, 'hz', 2) * c.local) * P(a, 'amount', 0.12) * edge(c, a.dur, 0.3)
      s.sx *= 1 + w
      s.sy *= 1 - w * 0.6
    },
  },
  {
    type: 'rollIn', group: 'inout', kind: 'entrance', dur: 1, ease: 'out',
    fields: [f('from', -4000, 4000, 10, -1200), f('n', -5, 5, 0.5, 1.5)],
    apply: (s, p, a) => {
      s.x += P(a, 'from', -1200) * (1 - p)
      s.rot -= 360 * P(a, 'n', 1.5) * (1 - p)
    },
  },
  {
    type: 'zipOut', group: 'inout', kind: 'state', dur: 0.5, ease: 'in',
    fields: [f('dx', -3000, 3000, 10, 1200), f('dy', -3000, 3000, 10, 0)],
    apply: (s, p, a) => {
      s.x += P(a, 'dx', 1200) * p
      s.y += P(a, 'dy', 0) * p
      s.sx *= 1 + 1.5 * p
      s.opacity *= 1 - p * 0.8
    },
  },
  {
    type: 'excited', group: 'character', kind: 'overlay', dur: 2, ease: 'linear',
    fields: [f('hz', 1, 8, 0.5, 4), f('h', 10, 200, 5, 50)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const u = (c.local * P(a, 'hz', 4)) % 1, e = edge(c, a.dur, 0.25)
      s.y -= P(a, 'h', 50) * 4 * u * (1 - u) * e
      const w = wave(c.local, P(a, 'hz', 4)) * e
      s.parts.armL += w * 20
      s.parts.armR -= w * 20
    },
  },
  ...PARTICLE_TYPES.map((t) => particleDef<Pose>(t, ...PARTICLE_RATES[t])),
]

export const CAMERA_ANIMS: AnimDef<CameraPose>[] = [
  {
    type: 'camZoom', group: 'camera', kind: 'state', dur: 1.5, ease: 'inOut',
    fields: [f('z', 0.2, 6, 0.05, 1.8), f('fx', 0, 4000, 10, 960), f('fy', 0, 4000, 10, 540)],
    apply: (s, p, a) => {
      const z = P(a, 'z', 1.8)
      s.z *= 1 + (z - 1) * p
      s.cx += (P(a, 'fx', s.cx) - s.cx) * p
      s.cy += (P(a, 'fy', s.cy) - s.cy) * p
    },
  },
  {
    type: 'camPan', group: 'camera', kind: 'state', dur: 1.5, ease: 'inOut',
    fields: [f('dx', -4000, 4000, 10, 400), f('dy', -4000, 4000, 10, 0)],
    apply: (s, p, a) => {
      s.cx += P(a, 'dx', 400) * p
      s.cy += P(a, 'dy', 0) * p
    },
  },
  {
    type: 'camReset', group: 'camera', kind: 'state', dur: 1.2, ease: 'inOut', fields: [],
    apply: (s, p, _a, c) => {
      s.z += (1 - s.z) * p
      s.cx += (c.project.width / 2 - s.cx) * p
      s.cy += (c.project.height / 2 - s.cy) * p
      s.rot += -s.rot * p
    },
  },
  {
    type: 'camShake', group: 'camera', kind: 'overlay', dur: 0.5, ease: 'linear',
    fields: [f('amp', 1, 100, 1, 18)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const d = 1 - c.local / a.dur
      s.cx += wave(c.local, 17) * P(a, 'amp', 18) * d
      s.cy += wave(c.local, 13) * P(a, 'amp', 18) * 0.6 * d
    },
  },
  {
    type: 'camRotate', group: 'camera', kind: 'state', dur: 1.2, ease: 'inOut',
    fields: [f('deg', -360, 360, 1, 8)],
    apply: (s, p, a) => {
      s.rot += P(a, 'deg', 8) * p
    },
  },
  {
    type: 'camHandheld', group: 'camera', kind: 'overlay', dur: 4, ease: 'linear',
    fields: [f('amp', 1, 60, 1, 10)],
    apply: (s, _p, a, c) => {
      if (!c.active) return
      const m = P(a, 'amp', 10), t = c.local
      const env = Math.min(1, t / 0.4, (a.dur - t) / 0.4)
      s.cx += (Math.sin(t * 1.3) + 0.5 * Math.sin(t * 2.9 + 1)) * m * env
      s.cy += (Math.sin(t * 1.7 + 2) + 0.5 * Math.sin(t * 3.7)) * m * 0.7 * env
      s.rot += Math.sin(t * 0.9 + 0.5) * m * 0.04 * env
    },
  },
  {
    type: 'camVignette', group: 'camera', kind: 'state', dur: 1, ease: 'inOut',
    fields: [f('v', 0, 1, 0.05, 0.5)],
    apply: (s, p, a) => {
      s.vignette += (P(a, 'v', 0.5) - s.vignette) * p
    },
  },
  {
    // the camera follows a character smoothly (critically damped: it eases after it, never jerks)
    type: 'camFollow', group: 'camera', kind: 'state', dur: 4, ease: 'inOut', target: true,
    fields: [f('z', 0.5, 4, 0.05, 1.25), f('lag', 0.1, 3, 0.05, 0.7), f('oy', -1, 2, 0.05, 0.5)],
    apply: (s, _p, a, c) => {
      const end = a.start + a.dur
      const cx0 = s.cx, cy0 = s.cy
      const l = a.target ? layerById(c.project, a.target) : undefined
      const goal = (tt: number): [number, number] => {
        if (tt < a.start || !l) return [cx0, cy0]
        const q = targetPose(a, c, Math.min(tt, end))
        return q ? [q.x, q.y - l.size * q.k * P(a, 'oy', 0.5)] : [cx0, cy0]
      }
      const m = smoothFollow(goal, c.t, P(a, 'lag', 0.7))
      const zp = ease(a.ease, clamp((c.t - a.start) / Math.min(1.2, Math.max(0.05, a.dur)), 0, 1))
      s.z *= 1 + (P(a, 'z', 1.25) - 1) * zp
      // keep the frame on the stage when zoomed in
      const W = c.project.width, H = c.project.height
      const hw = W / (2 * Math.max(1, s.z)), hh = H / (2 * Math.max(1, s.z))
      s.cx = clamp(m.x, hw, W - hw)
      s.cy = clamp(m.y, hh, H - hh)
    },
  },
  {
    type: 'tFade', group: 'transition', kind: 'overlay', dur: 1.2, ease: 'linear',
    fields: [f('color', 0, 3, 1, 0)],
    apply: (s, p, a, c) => {
      if (!c.active) return
      s.fade = Math.max(s.fade, Math.min(1, (1 - Math.abs(2 * p - 1)) * 1.6))
      s.fadeColor = P(a, 'color', 0)
    },
  },
  {
    type: 'tIris', group: 'transition', kind: 'overlay', dur: 1.4, ease: 'linear',
    fields: [f('fx', 0, 4000, 10, 540), f('fy', 0, 4000, 10, 960), f('color', 0, 3, 1, 0)],
    apply: (s, p, a, c) => {
      if (!c.active) return
      const q = 1 - Math.abs(2 * p - 1) // 0 → closed at the middle → 0
      s.iris = Math.max(s.iris, Math.min(1, q * 1.15))
      s.irisX = P(a, 'fx', c.project.width / 2)
      s.irisY = P(a, 'fy', c.project.height / 2)
      s.fadeColor = P(a, 'color', 0)
    },
  },
  {
    type: 'tWipe', group: 'transition', kind: 'overlay', dur: 1.2, ease: 'inOut',
    fields: [f('dir', 0, 3, 1, 0), f('color', 0, 3, 1, 3)],
    apply: (s, p, a, c) => {
      if (!c.active) return
      s.wipe = Math.max(0.0001, p)
      s.wipeDir = P(a, 'dir', 0)
      s.wipeColor = P(a, 'color', 3)
    },
  },
  {
    type: 'tFlash', group: 'transition', kind: 'overlay', dur: 0.5, ease: 'linear',
    fields: [f('amount', 0.1, 1, 0.05, 0.85)],
    apply: (s, _p, a, c) => {
      if (c.active) s.flash = Math.max(s.flash, P(a, 'amount', 0.85) * (1 - c.local / a.dur) ** 2)
    },
  },
  ...PARTICLE_TYPES.map((t) => particleDef<CameraPose>(t, ...PARTICLE_RATES[t])),
]

const BY_TYPE = new Map<string, AnimDef<Pose> | AnimDef<CameraPose>>(
  [...LAYER_ANIMS, ...CAMERA_ANIMS].map((d) => [d.type, d] as const),
)
/** Particle emitters live on layers and on the camera row (same defs). */
export const isEmitter = (type: string) => BY_TYPE.get(type)?.group === 'particles'
export const animDef = (type: string) => BY_TYPE.get(type)

export function makeAnim(type: string, start: number, id: string): Anim {
  const d = BY_TYPE.get(type)
  if (!d) throw new Error(`unknown animation ${type}`)
  return { id, type, start, dur: d.dur, ease: d.ease, params: Object.fromEntries(d.fields.map((x) => [x.key, x.def])) }
}

type Base = Omit<Ctx, 'local' | 'active' | 'q'>

function fold<S>(defs: Map<string, AnimDef<S>>, anims: Anim[], s: S, t: number, base: Base) {
  // lasting changes first (in start order), then the effects that only act while they play — so a
  // shake or handheld sway rides on top of whatever pose/camera the lasting moves produced (otherwise a
  // later "back to the whole frame" would wipe out a handheld sway for the rest of the film)
  const sorted = [...anims].sort((a, b) => {
    const oa = defs.get(a.type)?.kind === 'overlay' ? 1 : 0, ob = defs.get(b.type)?.kind === 'overlay' ? 1 : 0
    return oa - ob || a.start - b.start
  })
  for (const a of sorted) {
    const d = defs.get(a.type)
    if (!d) continue
    const dur = Math.max(0.01, a.dur)
    if (t < a.start) {
      if (d.kind === 'entrance') d.apply(s, 0, a, { ...base, local: 0, active: false, q: 0 })
      continue
    }
    const q = Math.min(1, (t - a.start) / dur)
    const active = t < a.start + dur
    if (d.kind === 'overlay' && !active) continue
    d.apply(s, ease(a.ease, q), a.dur === dur ? a : { ...a, dur }, { ...base, local: t - a.start, active, q })
  }
}

const LAYER_DEFS = new Map(LAYER_ANIMS.map((d) => [d.type, d]))
const CAMERA_DEFS = new Map(CAMERA_ANIMS.map((d) => [d.type, d]))

const NO_RIG = new Set<string>()

/** A layer's position for others to look at / follow. */
export interface Track { x: number; y: number; k: number }

/**
 * Positions of a layer as seen by look-at / follow / camera follow, sampled on a 1/120 s grid and
 * linearly interpolated — memoised per layer object (projects are replaced, never mutated, on edits), so
 * a chain of followers (ducklings after their mum) costs one evaluation per grid point instead of
 * multiplying. `busy` breaks cycles (A follows B follows A): the inner one sees nothing.
 */
const GRID = 120
const tracks = new WeakMap<Layer, Map<number, Track>>()
const busy = new Set<string>()
function trackAt(p: Project, l: Layer, t: number): Track | null {
  if (busy.has(l.id)) return null
  let m = tracks.get(l)
  if (!m) tracks.set(l, (m = new Map()))
  const at = (i: number): Track => {
    let v = m.get(i)
    if (!v) {
      busy.add(l.id)
      try {
        const s = layerPose(l, i / GRID, p, NO_RIG)
        v = { x: s.x, y: s.y, k: s.k }
      } finally {
        busy.delete(l.id)
      }
      if (m.size > 60000) m.clear()
      m.set(i, v)
    }
    return v
  }
  const g = t * GRID, i = Math.floor(g), w = g - i
  const a = at(i)
  if (w < 1e-9) return a
  const b = at(i + 1)
  return { x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w, k: a.k + (b.k - a.k) * w }
}
const layerIndex = new WeakMap<Layer[], Map<string, Layer>>()
function layerById(p: Project, id: string): Layer | undefined {
  let m = layerIndex.get(p.layers)
  if (!m || m.size !== p.layers.length) layerIndex.set(p.layers, (m = new Map(p.layers.map((l) => [l.id, l]))))
  const l = m.get(id)
  return l && p.layers.includes(l) ? l : p.layers.find((x) => x.id === id)
}
const poseFn = (project: Project, self?: string) => (id: string, tt: number): Track | null => {
  if (id === self) return null
  const o = layerById(project, id)
  return o ? trackAt(project, o, tt) : null
}
const springyOf = (p: Project) => clamp(Number.isFinite(p.springy) ? p.springy! : 0, 0, 1.5)

export function layerPose(l: Layer, t: number, project: Project, rig: Set<string>): Pose {
  const s: Pose = {
    visible: t >= l.from && (l.to == null || t < l.to),
    x: l.x, y: l.y, k: 1, face: l.flip ? -1 : 1, sx: 1, sy: 1, rot: l.rot, opacity: l.opacity, blur: l.blur ?? 0, glow: 0, parts: noParts(),
  }
  fold(LAYER_DEFS, l.anims, s, t, { project, rig, t, k: springyOf(project), size: l.size, facing: l.facing === -1 ? -1 : 1, pose: poseFn(project, l.id) })
  if (l.life) lifeIdle(s, l, t, rig)
  const pp = s.parts
  if (pp.joy || pp.wow || pp.think || pp.sleepy || pp.sad || pp.dizzy) applyMood(pp, s.x < project.width / 2 ? -1 : 1)
  return s
}

export function cameraPose(p: Project, t: number): CameraPose {
  const s: CameraPose = {
    cx: p.width / 2, cy: p.height / 2, z: 1, rot: 0,
    fade: 0, fadeColor: 0, iris: 0, irisX: p.width / 2, irisY: p.height / 2, wipe: 0, wipeDir: 0, wipeColor: 3, flash: 0, vignette: 0,
  }
  fold(CAMERA_DEFS, p.camera, s, t, { project: p, rig: NO_RIG, t, k: springyOf(p), size: 0, facing: 1, pose: poseFn(p) })
  return s
}

// ── "alive" idle (Layer.life) ──────────────────────────────────────────────────────────────────

/** Animations during which a character counts as moving (no idle sway then; it fades back in after). */
const MOVING = new Set(['move', 'walk', 'jump', 'path', 'follow', 'bounce', 'excited', 'orbit', 'spin', 'slideIn', 'dropIn', 'rollIn',
  'flyAway', 'zipOut', 'swing', 'popIn', 'spinIn', 'zoomIn', 'turn', 'shake', 'wobble', 'squash', 'popOut', 'fly', 'hover', 'grow', 'hop'])

/** 0 while the layer moves, rising smoothly to 1 within 0.8 s after the last move ends. */
export function stillness(l: Layer, t: number): number {
  let last = -Infinity
  for (const a of l.anims) {
    if (!MOVING.has(a.type) || t < a.start) continue
    // a follower keeps moving a while after its block ends (it catches up)
    const end = a.start + a.dur + (a.type === 'follow' ? 3 * (a.params.lag ?? 0.6) : 0)
    if (t < end) return 0
    last = Math.max(last, end)
  }
  return smooth(0, 0.8, t - last)
}

const BLINK_SLOT = 3.4, BLINK_LEN = 0.17
/** Natural blinks at seeded pseudo-random moments (one per 3.4 s slot, now and then a double blink): 0…1 closed. */
export function blinkAt(seed: number, t: number): number {
  const bump = (x: number) => (x >= 0 && x < BLINK_LEN ? Math.sin((Math.PI * x) / BLINK_LEN) : 0)
  const n = Math.floor(t / BLINK_SLOT)
  let v = 0
  for (let m = n - 1; m <= n; m++) {
    if (m < 0) continue
    const t0 = m * BLINK_SLOT + 0.4 + 2.3 * rand(seed, m, 7)
    v = Math.max(v, bump(t - t0))
    if (rand(seed, m, 8) < 0.2) v = Math.max(v, bump(t - t0 - 0.34))
  }
  return v
}

/** An ear twitch now and then (one per ~4.6 s slot, at a seeded moment): 0…1, a soft 0.5 s flick out and back. */
export function earTwitch(seed: number, t: number): number {
  const SLOT = 4.6, LEN = 0.5
  const n = Math.floor(t / SLOT)
  let v = 0
  for (let m = n - 1; m <= n; m++) {
    if (m < 0 || rand(seed, m, 11) < 0.35) continue
    const x = t - (m * SLOT + 0.5 + 3 * rand(seed, m, 12))
    if (x >= 0 && x < LEN) v = Math.max(v, Math.sin((Math.PI * x) / LEN))
  }
  return v
}

/**
 * Life without effort: calm breathing, natural blinks (eyes as parts; otherwise a tiny squash), and when
 * standing still a slow weight shift and sway (head and tail too, when the picture has them). Seeded by
 * the layer id, so two sheep never breathe in step, and a pure function of t like everything else.
 */
export function lifeIdle(s: Pose, l: Layer, t: number, rig: Set<string>): void {
  const life = clamp(l.life ?? 0, 0, 2)
  if (!life || !s.visible) return
  const seed = seedOf(l.id)
  const ph = rand(seed, 0, 2) * TAU
  const b = Math.sin((TAU * t) / (2.6 + 0.9 * rand(seed, 0, 1)) + ph)
  s.sy *= 1 + 0.016 * life * b
  s.sx *= 1 - 0.007 * life * b
  const bl = blinkAt(seed, t)
  if (bl) {
    if (rig.has('eyes')) s.parts.blink = Math.max(s.parts.blink, bl)
    else {
      s.sy *= 1 - 0.018 * life * bl
      s.sx *= 1 + 0.01 * life * bl
    }
  }
  if (rig.has('eyes')) {
    // the eyes now and then glance a little aside (smaller while they already look at someone)
    const gl = glanceAt(seed, t)
    const busy = s.parts.gazeX || s.parts.gazeY ? 0.4 : 1
    s.parts.gazeX += gl.x * busy * Math.min(1, life)
    s.parts.gazeY += gl.y * busy * Math.min(1, life)
  }
  const calm = stillness(l, t)
  const wings = WINGS[l.slug]
  if (wings && (rig.has('armL') || rig.has('armR'))) {
    // insects buzz all the time (softer when sitting), butterflies flutter slowly, birds flap only while flying
    const [hz, sitting] = wings === 'buzz' ? [6, 0.5] : wings === 'flutter' ? [1.6, 0.35] : [2.4, 0]
    const amt = (sitting + (1 - sitting) * (1 - calm)) * Math.min(1, life)
    if (amt > 0.01) s.parts.flap = Math.max(s.parts.flap, amt * (0.5 + 0.5 * Math.sin(TAU * hz * t + ph)))
  }
  const still = calm * life
  if (still <= 0) return
  s.rot += Math.sin((TAU * t) / (5.2 + 1.6 * rand(seed, 0, 3)) + ph * 1.7) * 1.1 * still
  s.x += Math.sin((TAU * t) / (6.5 + 2 * rand(seed, 0, 4)) + ph) * l.size * 0.006 * still
  if (rig.has('head')) s.parts.head += Math.sin((TAU * t) / (4.1 + rand(seed, 0, 5)) + ph) * 2.5 * still
  if (rig.has('tail')) s.parts.tail += Math.sin((TAU * t) / 1.9 + ph) * 7 * still
  if (rig.has('ear')) s.parts.ear = (s.parts.ear ?? 0) + earTwitch(seed, t) * 9 * life
}

/**
 * "Spotlight" (focus animation): which layer is in focus at `t`, how strongly (fades in and out over
 * 0.3 s) and how much every other layer dims / blurs. Used by the scene for all layers at once.
 */
export function focusAt(p: Project, t: number): { id: string; w: number; dim: number; blur: number } | null {
  let best: { id: string; w: number; dim: number; blur: number; start: number } | null = null
  for (const l of p.layers)
    for (const a of l.anims) {
      if (a.type !== 'focus' || t < a.start || t >= a.start + a.dur) continue
      const local = t - a.start
      const w = Math.min(1, local / 0.3, (a.dur - local) / 0.3)
      // overlapping spotlights: the one that started later wins (it is the newer cue)
      if (!best || a.start > best.start || (a.start === best.start && w > best.w))
        best = { id: l.id, w, dim: P(a, 'dim', 0.55), blur: P(a, 'blur', 6), start: a.start }
    }
  return best && { id: best.id, w: best.w, dim: best.dim, blur: best.blur }
}

/** Where the project ends: the set duration, or the last animation/sound if later. */
export function contentEnd(p: Project): number {
  let end = 0
  for (const l of p.layers) for (const a of l.anims) end = Math.max(end, a.start + a.dur)
  for (const a of p.camera) end = Math.max(end, a.start + a.dur)
  for (const s of p.sounds) end = Math.max(end, s.start + (s.dur ?? 0))
  return end
}

/** A sensible "who" for look-at / follow / camera follow: the nearest other visible character (alive
 *  ones first), or for the camera the first character. */
export function defaultTarget(p: Project, owner: string | null): string | undefined {
  const me = owner ? p.layers.find((l) => l.id === owner) : undefined
  const others = p.layers.filter((l) => l.id !== owner && !l.hidden)
  const score = (l: Layer) => (l.life ? 0 : 1e6) + (me ? Math.abs(l.x - me.x) + Math.abs(l.y - me.y) * 0.5 : 0)
  return [...others].sort((a, b) => score(a) - score(b))[0]?.id
}
