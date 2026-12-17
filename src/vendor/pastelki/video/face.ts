// Copied from the Pastelki repo (frontend/src/video/face.ts) by tools/sync-stories.mjs. Do not edit here: change it in
// Pastelki and run `npm run sync`. The app draws book pages with this very logic, so they move like on the site.
/* eslint-disable */
/**
 * The face (docs/ANIMATION.md §1–2): a talking mouth that really opens and follows the voice, and eyes that look
 * where the attention is. Pure functions — anims.ts computes the values (Parts.mouth/mouthW/gazeX/gazeY),
 * scene.ts draws them on the picture's `pk-mouth` / `pk-eye*` parts.
 */
import { rand } from './seeded'

/** A line's mouth track from the real voice (channel/pipeline/lipsync.py): one base-36 digit per frame. */
export interface Lips {
  hz: number
  /** opening 0 … 1 */
  open: string
  /** shape 0 round (o, u) … ½ neutral (a) … 1 wide (e, i, s) */
  wide: string
  /** seconds into the track at the animation's start (the talk starts a moment after the voice) */
  off?: number
}

const digit = (s: string, i: number) => {
  if (i < 0 || i >= s.length) return 0
  const c = s.charCodeAt(i)
  return (c <= 57 ? c - 48 : c - 87) / 35
}

/** Mouth shapes lead the sound by a frame or so: viewers read a lip movement that comes late as out of sync. */
export const LIPS_LEAD = 0.04

/** The track at `t` seconds after the animation start (linear between frames; past its end the mouth is shut). */
export function lipsAt(l: Lips, t: number): { open: number; wide: number } {
  const x = (t + (l.off ?? 0) + LIPS_LEAD) * l.hz
  const i = Math.floor(x), u = x - i
  const open = digit(l.open, i) * (1 - u) + digit(l.open, i + 1) * u
  const wide = l.wide.length ? digit(l.wide, Math.min(l.wide.length - 1, Math.max(0, Math.round(x)))) : 0.5
  return { open, wide }
}

/** the outline of the open mouth, relative to the smile's stroke: thinner, or a small mouth is all outline */
export const MOUTH_LINE = 0.6
export const MOUTH_INSIDE = '#7A4560' // a warm dark rose, not black: the inside of a friendly mouth
export const TONGUE = '#F08FA4'

/**
 * The open mouth drawn over a closed smile (a stroked curve, its box in the picture's units): a soft "D" — gently
 * curved top lip, round bottom — as wide as the smile (narrower and taller for o/u, flatter for e/i), as deep as the
 * opening. Returns the outline path and the tongue ellipse; null while (nearly) shut.
 */
export function openMouth(box: { x: number; y: number; width: number; height: number }, open: number, wide: number):
  { d: string; tongue: { cx: number; cy: number; rx: number; ry: number } | null } | null {
  if (open < 0.06) return null
  const w0 = Math.max(4, box.width)
  const cx = box.x + box.width / 2
  const W = w0 * (0.9 + 0.4 * wide)
  const H = Math.max(0.8, w0 * (0.15 + 0.8 * open) * (1.1 - 0.3 * wide))
  const x0 = cx - W / 2, x1 = cx + W / 2, y0 = box.y + Math.min(box.height, 1.2) * 0.35
  // the top lip dips a little for wide shapes and arches up for round ones
  const top = y0 + H * (0.22 * wide - 0.12)
  const r = (n: number) => Math.round(n * 100) / 100
  const d = `M${r(x0)} ${r(y0)} Q${r(cx)} ${r(top)} ${r(x1)} ${r(y0)} ` +
    `C${r(x1 + W * 0.04)} ${r(y0 + H * 0.7)} ${r(cx + W * 0.3)} ${r(y0 + H)} ${r(cx)} ${r(y0 + H)} ` +
    `C${r(cx - W * 0.3)} ${r(y0 + H)} ${r(x0 - W * 0.04)} ${r(y0 + H * 0.7)} ${r(x0)} ${r(y0)} Z`
  const tongue = open > 0.3 ? { cx: r(cx), cy: r(y0 + H * 0.8), rx: r(W * 0.3), ry: r(H * 0.26) } : null
  return { d, tongue }
}

/** the crease down the middle of a stuck-out tongue */
export const TONGUE_CREASE = '#D5889F'
/** how far the mouth opens while the tongue is out (openMouth's `open`) */
export const TONGUE_MOUTH = 0.32
/** a stuck-out tongue's gentle wiggle: slow (well under 2 Hz) and small */
export const TONGUE_HZ = 0.7
export const TONGUE_DEG = 7

/**
 * c99 (Bob: „dodaj do naszego silnika animacji pokazywanie języka”): a tongue sticking out of the mouth, drawn over a
 * smile part (its box in the picture's units) like the talking mouth. `out` 0 … 1 = how far it is out (it grows from
 * the mouth down; up to 2 = stretched long), `t` = seconds since it came out (the wiggle), `wiggle` 0 … 1 how much it wiggles (0 = still, e.g.
 * stuck to something). Returns the tongue's outline, the crease and the turn (degrees round `pivot`); null while in.
 */
export function tongueOut(box: { x: number; y: number; width: number; height: number }, out: number, t = 0, wiggle = 1):
  { d: string; crease: string; deg: number; pivot: [number, number] } | null {
  if (out < 0.06) return null
  const w0 = Math.max(4, box.width)
  const cx = box.x + box.width / 2
  const y0 = box.y + Math.min(box.height, 1.2) * 0.35
  const H = Math.max(0.8, w0 * (0.15 + 0.8 * TONGUE_MOUTH) * 0.95)
  const top = y0 + H * 0.45
  const hw = w0 * 0.3
  // out > 1 (up to 2): a stretched tongue, e.g. stuck to something and pulled
  const len = w0 * (0.3 + 0.75 * Math.min(2, out))
  const r = (n: number) => Math.round(n * 100) / 100
  const bot = top + Math.max(hw, len)
  const d = `M${r(cx - hw)} ${r(top)} L${r(cx - hw)} ${r(bot - hw)} A${r(hw)} ${r(hw)} 0 0 0 ${r(cx + hw)} ${r(bot - hw)} L${r(cx + hw)} ${r(top)} Z`
  const crease = `M${r(cx)} ${r(top + (bot - top) * 0.2)} L${r(cx)} ${r(top + (bot - top) * 0.62)}`
  const deg = r(TONGUE_DEG * Math.max(0, Math.min(1, wiggle)) * Math.sin(2 * Math.PI * TONGUE_HZ * t)) + 0 // no −0
  return { d, crease, deg, pivot: [r(cx), r(top)] }
}

/**
 * How much of the open mouth shows: all or nothing. A half-transparent dark mouth reads as a grey smudge, so the
 * closed smile switches to a thin open mouth (which then grows smoothly with the opening) — like a drawn mouth chart.
 */
export const mouthMix = (open: number) => (open >= 0.06 ? 1 : 0)

/**
 * A gaze shift envelope: eyes move fast (a saccade, ~0.09 s) and hold, then come back at the end (0.12 s).
 * 0 … 1 over an animation of `dur` seconds at `local`.
 */
export function saccade(local: number, dur: number): number {
  if (local < 0 || local > dur) return 0
  const s = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
  return Math.min(s(local / 0.09), s((dur - local) / 0.12))
}

/** A gaze direction (−1 … 1 each axis) towards a point `dx, dy` px away, for a character `size` px wide. */
export function gazeTo(dx: number, dy: number, size: number): { x: number; y: number } {
  const n = Math.max(1, size * 0.35)
  const x = dx / Math.hypot(dx, n), y = dy / Math.hypot(dy, n * 2.5)
  return { x: Math.round(x * 1000) / 1000, y: Math.round(Math.max(-0.6, Math.min(0.6, y)) * 1000) / 1000 }
}

const GLANCE_SLOT = 3.1
/**
 * Small idle glances for a living character (Layer.life) — the "moving hold": even when nothing happens the eyes
 * now and then look a little aside and come back. Seeded per layer, a pure function of t. ±0.3 sideways, ±0.15 up/down.
 */
export function glanceAt(seed: number, t: number): { x: number; y: number } {
  const n = Math.floor(t / GLANCE_SLOT)
  for (let m = n; m >= Math.max(0, n - 1); m--) {
    if (rand(seed, m, 11) > 0.55) continue
    const t0 = m * GLANCE_SLOT + 0.4 + 1.4 * rand(seed, m, 12)
    const len = 0.7 + 0.9 * rand(seed, m, 13)
    const e = saccade(t - t0, len)
    if (e > 0) return { x: (rand(seed, m, 14) - 0.5) * 0.6 * e, y: (rand(seed, m, 15) - 0.5) * 0.3 * e }
  }
  return { x: 0, y: 0 }
}

// ── moods (docs/ANIMATION.md §4 item 5): a small set of faces on the same `pk-eye*` / `pk-mouth` parts ───────────

/** The faces a character can make (line field `face`, Studio animation „Mina”). Index + 1 = the `face` anim's `mood`. */
export const MOODS = ['joy', 'wow', 'think', 'sleepy', 'sad', 'dizzy'] as const
export type Mood = (typeof MOODS)[number]

/** how long a face takes to come and to go (seconds; criterion ≤ 0.25 s) */
export const MOOD_EASE = 0.2

/** A face's weight over an animation of `dur` seconds at `local`: eased in and out over MOOD_EASE, 1 in between. */
export function moodEnvelope(local: number, dur: number): number {
  if (local < 0 || local > dur) return 0
  const w = Math.max(0.01, Math.min(MOOD_EASE, dur / 2))
  const x = Math.min(1, local / w, (dur - local) / w)
  return x * x * (3 - 2 * x)
}

/** The part values a face touches (a subset of anims.ts Parts). */
export interface FaceParts {
  blink: number
  mouth: number
  mouthW: number
  gazeX: number
  gazeY: number
  joy: number
  wow: number
  think: number
  sleepy: number
  sad: number
  /** dizzy after a fall: the eyes become slowly turning spirals (scene.ts drawJoy); `dizzyT` = seconds since it began */
  dizzy?: number
  dizzyT?: number
  /** c99: the tongue out (0 … 1), seconds since it came out, and how much it wiggles (the `tongue` animation) */
  tongue?: number
  tongueT?: number
  tongueWiggle?: number
}

/** where a thinking character looks: up and aside (−1 … 1 screen directions, times `side`) */
const THINK_GAZE = { x: 0.55, y: -0.6 }
/** half-shut lids of a sleepy face (as a blink value) */
export const SLEEPY_LIDS = 0.5

/**
 * Apply the moods already set on `v` (0 … 1 each, from the `face` animation) to the eyes and mouth — after every
 * other animation and the idle life, so a face wins over glances but never stops a blink or the talking mouth:
 * - joy: the eyes close into happy arcs (^^): they shut like a blink, then scene.ts draws the arcs in their place;
 * - wow: bigger pupils (scene.ts) and a rounder talking mouth (o);
 * - think: the eyes look up and aside (`side` = 1 right, −1 left on screen), the glances stop;
 * - sleepy: half-shut lids (a blink still closes them fully);
 * - sad: the eyes look a little down, the closed smile turns gently down (scene.ts); no tears.
 * - dizzy (c80, Bob: „oczy Edyty też powinny pójść w spiralkę”): the eyes shut like a blink, then scene.ts draws a
 *   cartoon spiral in each eye's place, turning slowly (DIZZY_HZ, the two eyes opposite ways).
 */
export function applyMood(v: FaceParts, side: 1 | -1): void {
  if (v.joy > 0) v.blink = Math.max(v.blink, Math.min(1, v.joy * 2))
  if (v.dizzy) v.blink = Math.max(v.blink, Math.min(1, v.dizzy * 2))
  if (v.sleepy > 0) v.blink = Math.max(v.blink, SLEEPY_LIDS * v.sleepy)
  if (v.wow > 0 && v.mouth > 0) v.mouthW *= 1 - 0.7 * v.wow
  if (v.think > 0) {
    const k = v.think
    v.gazeX = v.gazeX * (1 - k) + THINK_GAZE.x * side * k
    v.gazeY = v.gazeY * (1 - k) + THINK_GAZE.y * k
  }
  if (v.sad > 0) v.gazeY = v.gazeY * (1 - v.sad) + 0.3 * v.sad
}

/** Joy's arcs replace the eyes once they are (nearly) shut — a switch, never a half-transparent pair of eyes. */
export const joyArcs = (joy: number) => joy >= 0.5

/** A happy closed eye (^): an arch over the eye's box (picture units), as wide as the eye and a bit more. */
export function joyArc(box: { x: number; y: number; width: number; height: number }): { d: string; width: number } {
  const w = Math.max(3, Math.max(box.width, box.height))
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2
  const r = (n: number) => Math.round(n * 100) / 100
  const half = w * 0.62
  const d = `M${r(cx - half)} ${r(cy + w * 0.18)} Q${r(cx)} ${r(cy - w * 0.62)} ${r(cx + half)} ${r(cy + w * 0.18)}`
  return { d, width: r(Math.min(3.2, Math.max(1.6, w * 0.3))) }
}

/** Dizzy spirals replace the eyes once they are (nearly) shut, like joy's arcs. */
export const dizzyEyes = (dizzy: number | undefined) => (dizzy ?? 0) >= 0.5
/** how fast a dizzy eye turns (turns per second; slow and calm, nothing near flicker) */
export const DIZZY_HZ = 0.45

/**
 * A dizzy eye: a hand-drawn spiral (two turns from the middle out) over the eye's box (picture units), a little bigger
 * than the eye so it reads at small sizes; one ink line, no colour (Bob: not a hypnosis disc).
 */
export function dizzySpiral(box: { x: number; y: number; width: number; height: number }): { d: string; width: number; cx: number; cy: number } {
  const w = Math.max(3, Math.max(box.width, box.height))
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2
  const r = (n: number) => Math.round(n * 100) / 100
  const R = w * 0.68, turns = 2, n = 40
  const pts: string[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = t * turns * 2 * Math.PI, rr = R * (0.08 + 0.92 * t)
    pts.push(`${i ? 'L' : 'M'}${r(cx + Math.cos(a) * rr)} ${r(cy + Math.sin(a) * rr)}`)
  }
  return { d: pts.join(' '), width: r(Math.min(2.4, Math.max(1.1, w * 0.17))), cx: r(cx), cy: r(cy) }
}

/** How a sad face bends the closed smile: 1 = as drawn … −0.6 = gently turned down (scale y round its middle). */
export const sadSmile = (sad: number) => 1 - 1.6 * Math.min(1, Math.max(0, sad))
/** How much bigger the eyes get in surprise. */
export const wowEyes = (wow: number) => 1 + 0.22 * Math.min(1, Math.max(0, wow))
