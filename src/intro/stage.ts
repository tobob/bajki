/**
 * Bob's big moments in the intro (Bob, 2026-12-17: "żeby on czasem zasłaniał cały ekran, żeby był taki zawadiacki,
 * trochę śmieszny, trochę gapowaty"): in some steps Bob leaves his spot by the speech bubble and comes right up to
 * the camera, the same library drawing `bazant` scaled up until the screen is all feathers:
 *   hello  he waddles in from the side much too close (only feathers and one huge eye), then backs off, embarrassed;
 *   pick   his huge eye peeks in through the screen's edge at his own story;
 *   trip   he slips and slides across the picture on his tummy;
 *   swipe  he walks across the picture and sweeps it with his tail;
 *   night  his head comes up from below and he yawns so wide the screen goes dark;
 *   bye    he comes up big in the middle and bows.
 * Every move is slow (1 s or more, eased), nothing flashes or shakes; the speech bubble with Next and Skip stays on
 * top the whole time. Reduced motion: none of this (Bob stays by his bubble, Intro.tsx).
 *
 * Pure geometry, no drawing: positions are the centre (x, y) and the size s of Bob's square box (actor.ts BOX) in
 * screen points, computed from the screen and his home spot every frame (the bubble may still be moving in).
 */
import type { LineId } from './script';

export interface Box { x: number; y: number; s: number; r: number; flip: boolean }
export interface Rect { x: number; y: number; width: number; height: number }
export interface StageCtx {
  W: number;
  H: number;
  /** his spot by the bubble: box centre and size; flip = facing right */
  home: { x: number; y: number; s: number; flip: boolean };
  /** the moving picture on screen, if the reader shows one */
  picture: Rect | null;
  /** the control this step lights up */
  target: Rect | null;
}

/** points of the drawing, as fractions of the box, facing left as drawn (measured from the `bazant` SVG) */
export const FEATURE = {
  eye: { x: 0.356, y: 0.393 },
  head: { x: 0.331, y: 0.41 },
  body: { x: 0.466, y: 0.612 },
  tail: { x: 0.8, y: 0.4 },
  feet: { x: 0.5, y: 0.83 },
} as const;
type Feature = keyof typeof FEATURE;

/** the box that puts a feature of Bob at screen point (sx, sy) */
export function put(f: Feature, sx: number, sy: number, s: number, flip = false, r = 0): Box {
  const p = FEATURE[f];
  const fx = flip ? 1 - p.x : p.x;
  return { x: sx - (fx - 0.5) * s, y: sy - (p.y - 0.5) * s, s, r, flip };
}

/** a keyframe: where he is at time t (seconds since the step began); `cut` = he is there at once (off screen) */
export interface Key { t: number; at: (c: StageCtx) => Box; cut?: boolean }

/** an engine move for the actor (actor.ts turns these into engine animations) */
export interface Move {
  type: 'walk' | 'face' | 'yawn' | 'gaze' | 'wag' | 'bow' | 'hop' | 'blink' | 'nod' | 'squash' | 'wobble';
  t: number;
  dur: number;
  /** face: 1 joy, 2 wow, 3 think, 4 sleepy; gaze: dx; bow: degrees */
  v?: number;
}

export interface Cameo {
  /** when his voice (and his talking beak) starts */
  voice: number;
  keys: Key[];
  moves: Move[];
  /** the screen behind Bob darkens: [t, 0…1] points, eased between */
  dark?: [number, number][];
  /** his time at home again, after which he only breathes and blinks */
  done: number;
}

const home = (c: StageCtx): Box => ({ ...c.home, r: 0 });
/** just behind the speech bubble (the bubble is drawn over him): he ducks down there and pops up again */
const hidden = (c: StageCtx): Box => ({ ...c.home, y: c.home.y + c.home.s * 0.85, r: 0 });
const big = (c: StageCtx) => Math.max(c.W, c.H);
const small = (c: StageCtx) => Math.min(c.W, c.H);
/** the middle of the screen's half without the bubble (the bubble is where his home spot is) */
const freeMid = (c: StageCtx) => (c.home.y < c.H / 2 ? c.H * 0.64 : c.H * 0.34);
const picBottom = (c: StageCtx) => (c.picture ? c.picture.y + c.picture.height : c.H * 0.5);

/** duck behind the bubble at t0, then off he goes */
const duck = (t0: number): Key[] => [{ t: t0, at: home }, { t: t0 + 0.6, at: hidden }];
/** pop up from behind the bubble, at home by t0 + 0.8 */
const popUp = (t0: number): Key[] => [{ t: t0, at: hidden, cut: true }, { t: t0 + 0.8, at: home }];

export const CAMEOS: Partial<Record<LineId, Cameo>> = {
  // waddles in from the right far too close: the whole screen is feathers and one huge eye; "Ojej, za blisko!",
  // then he backs off to his spot, a bit embarrassed
  hello: {
    voice: 1.7,
    keys: [
      { t: 0, at: (c) => put('eye', c.W + 0.22 * big(c) * 2, c.H * 0.3, big(c) * 2), cut: true },
      { t: 1.7, at: (c) => put('eye', c.W * 0.58, c.H * 0.3, big(c) * 2) },
      { t: 2.7, at: (c) => put('eye', c.W * 0.58, c.H * 0.3, big(c) * 2) },
      { t: 4.2, at: (c) => ({ ...home(c), flip: false }) },
    ],
    moves: [
      { type: 'walk', t: 0, dur: 1.7 },
      { type: 'face', t: 1.3, dur: 1.8, v: 2 },
      { type: 'blink', t: 2.1, dur: 0.3 },
      { type: 'walk', t: 2.7, dur: 1.5 },
      { type: 'face', t: 3.1, dur: 2.2, v: 3 },
      { type: 'hop', t: 5.4, dur: 0.8 },
      { type: 'face', t: 5.4, dur: 2.4, v: 1 },
    ],
    done: 4.2,
  },
  // points at the story, ducks, and his huge eye peeks in through the right edge at it: "O, ta jest o mnie!"
  pick: {
    voice: 0,
    keys: [
      ...duck(1.4),
      { t: 2.0, at: (c) => put('eye', c.W + small(c) * 0.5, eyeY(c), small(c) * 3.6), cut: true },
      { t: 3.0, at: (c) => put('eye', c.W - Math.max(60, small(c) * 0.16), eyeY(c), small(c) * 3.6) },
      { t: 4.8, at: (c) => put('eye', c.W - Math.max(60, small(c) * 0.16), eyeY(c), small(c) * 3.6) },
      { t: 5.8, at: (c) => put('eye', c.W + small(c) * 0.5, eyeY(c), small(c) * 3.6) },
      ...popUp(5.8),
    ],
    moves: [
      { type: 'gaze', t: 2.9, dur: 1.9, v: -1 },
      { type: 'blink', t: 4.0, dur: 0.3 },
      { type: 'hop', t: 6.7, dur: 0.8 },
      { type: 'face', t: 6.6, dur: 2.2, v: 1 },
    ],
    done: 6.6,
  },
  // slips on the arrow and slides across the picture on his tummy, then pops up by the bubble as if nothing happened
  trip: {
    voice: 0,
    keys: [
      ...duck(0),
      { t: 0.6, at: (c) => put('body', c.W + small(c) * 0.75, freeMid(c), small(c) * 1.3, false, -12), cut: true },
      { t: 2.0, at: (c) => put('body', c.W * 0.5, freeMid(c) + small(c) * 0.04, small(c) * 1.3, false, -22) },
      { t: 3.4, at: (c) => put('body', -small(c) * 0.75, freeMid(c), small(c) * 1.3, false, -14) },
      ...popUp(3.5),
    ],
    moves: [
      { type: 'face', t: 0.6, dur: 2.8, v: 2 },
      { type: 'squash', t: 0.7, dur: 0.6 },
      { type: 'hop', t: 4.5, dur: 0.8 },
      { type: 'face', t: 4.3, dur: 2.4, v: 1 },
    ],
    done: 4.3,
  },
  // "Ja wolę ogonem!": walks across the picture, big, sweeping it with his tail
  swipe: {
    voice: 0,
    keys: [
      ...duck(2.6),
      { t: 3.2, at: (c) => put('feet', c.W + small(c) * 0.8, picBottom(c) - small(c) * 0.04, small(c) * 1.4), cut: true },
      { t: 6.4, at: (c) => put('feet', -small(c) * 0.9, picBottom(c) - small(c) * 0.04, small(c) * 1.4) },
      ...popUp(6.5),
    ],
    moves: [
      { type: 'walk', t: 3.2, dur: 3.2 },
      { type: 'wag', t: 4.2, dur: 2.2 },
      { type: 'face', t: 3.4, dur: 3, v: 1 },
      { type: 'face', t: 7.2, dur: 2, v: 1 },
    ],
    done: 7.3,
  },
  // his head comes up from below, he yawns ever so wide and the screen goes dark (night mode), then back to his spot
  night: {
    voice: 0,
    keys: [
      ...duck(0),
      { t: 0.6, at: (c) => put('head', c.W * 0.56, c.H + small(c) * 1.1, small(c) * 3.2), cut: true },
      { t: 1.9, at: (c) => put('head', c.W * 0.56, c.H * 0.5, small(c) * 3.2) },
      { t: 5.6, at: (c) => put('head', c.W * 0.56, c.H * 0.52, small(c) * 3.2) },
      { t: 6.8, at: (c) => put('head', c.W * 0.56, c.H + small(c) * 1.1, small(c) * 3.2) },
      ...popUp(6.9),
    ],
    moves: [
      { type: 'face', t: 2.2, dur: 5.8, v: 4 },
      { type: 'yawn', t: 3.0, dur: 2.4 },
      { type: 'face', t: 7.6, dur: 3, v: 4 },
    ],
    dark: [[1.6, 0], [3.0, 0.55], [5.0, 0.55], [6.4, 0]],
    done: 7.7,
  },
  // points at "How to read?", then comes up big in the middle of the screen and bows low
  bye: {
    voice: 0,
    keys: [
      ...duck(2.6),
      { t: 3.2, at: (c) => put('body', c.W * 0.5, c.H + small(c) * 0.9, small(c) * 1.6), cut: true },
      { t: 4.3, at: (c) => put('body', c.W * 0.5, c.H * 0.5, small(c) * 1.6) },
      { t: 7.0, at: (c) => put('body', c.W * 0.5, c.H * 0.5, small(c) * 1.6) },
      { t: 8.2, at: home },
    ],
    moves: [
      { type: 'face', t: 3.4, dur: 1.4, v: 1 },
      { type: 'bow', t: 4.5, dur: 2.4, v: 18 },
      { type: 'face', t: 6.6, dur: 2.4, v: 1 },
      { type: 'walk', t: 7.0, dur: 1.2 },
    ],
    done: 8.2,
  },
};

/** the big eye peeks in at the height of the lit control (the story's cover), kept on screen */
function eyeY(c: StageCtx): number {
  const y = c.target ? c.target.y + c.target.height / 2 : c.H * 0.4;
  return Math.max(c.H * 0.22, Math.min(c.H * 0.7, y));
}

const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

/** where Bob is at time t of a cameo (home before the first key and after the last) */
export function boxAt(cameo: Cameo | undefined, c: StageCtx, t: number): Box {
  if (!cameo || !cameo.keys.length) return home(c);
  const keys = cameo.keys;
  if (t < keys[0]!.t) return home(c);
  for (let i = keys.length - 1; i >= 0; i--) {
    const k = keys[i]!;
    if (t < k.t) continue;
    const next = keys[i + 1];
    if (!next || next.cut) return k.at(c);
    const a = k.at(c), b = next.at(c);
    const u = ease((t - k.t) / (next.t - k.t));
    return { x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), s: mix(a.s, b.s, u), r: mix(a.r, b.r, u), flip: u < 0.5 ? a.flip : b.flip };
  }
  return home(c);
}

/** how dark the screen behind Bob is at time t (0 … 1) */
export function darkAt(cameo: Cameo | undefined, t: number): number {
  const d = cameo?.dark;
  if (!d?.length || t <= d[0]![0]) return 0;
  for (let i = 0; i < d.length - 1; i++) {
    const [t0, v0] = d[i]!, [t1, v1] = d[i + 1]!;
    if (t < t1) return mix(v0, v1, ease((t - t0) / (t1 - t0)));
  }
  return d[d.length - 1]![1];
}

/** the biggest Bob gets in a cameo, as a share of the screen's longer side (tests: the close-ups really fill it) */
export function peakSize(cameo: Cameo, c: StageCtx): number {
  return Math.max(...cameo.keys.map((k) => k.at(c).s)) / big(c);
}
