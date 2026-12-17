/**
 * How a picture's `pk-*` parts move for a pose: a port of pastelki frontend/src/video/scene.ts (`PART_IDS`,
 * `partTransform`, `wingBeat`, `joinWings`, `eyeShift`) from SVG transform strings to matrices. Pure (no Skia): the
 * renderer (art.ts) measures the parts and applies the matrices. Keep the numbers in step with scene.ts.
 */
import type { Parts } from '@/vendor/pastelki/video/anims';
import { sadSmile, wowEyes } from '@/vendor/pastelki/video/face';

import { chain, IDENTITY, rotate, scale, translate, type Affine } from './svg';

export type PartName = 'mouth' | 'eyes' | 'legL' | 'legR' | 'armL' | 'armR' | 'head' | 'tail' | 'ear';
export interface Box { x: number; y: number; width: number; height: number }

// `pk-beak` is a mouth that opens; `pk-ear-l*` / `pk-ear-r*` twitch (scene.ts PART_IDS)
export const PART_IDS: [RegExp, PartName][] = [
  [/^pk-mouth/, 'mouth'], [/^pk-beak/, 'mouth'], [/^pk-eye/, 'eyes'], [/^pk-leg-l/, 'legL'], [/^pk-leg-r/, 'legR'],
  [/^pk-arm-l/, 'armL'], [/^pk-arm-r/, 'armR'], [/^pk-head/, 'head'], [/^pk-tail/, 'tail'], [/^pk-ear/, 'ear'],
];

export const partOf = (id: string | undefined): PartName | undefined => (id ? PART_IDS.find(([re]) => re.test(id))?.[1] : undefined);
export const sideOf = (name: PartName, id: string): string | undefined =>
  name === 'eyes' ? /^pk-eye-?([lr])(?![a-z])/.exec(id)?.[1] ?? '' : name === 'ear' ? /^pk-ear-?([lr])(?![a-z])/.exec(id)?.[1] ?? '' : undefined;

export interface PartGeom {
  name: PartName;
  /** the part's own box (SVG getBBox: its content, without its own transform) */
  box: Box | null;
  side?: string;
  /** a smile (a mouth of unfilled strokes): the open mouth is drawn over it while talking */
  smile?: boolean;
  /** a wing drawn as several parts: the box of all of them */
  wing?: Box;
  /** a winged picture's wing root */
  root?: [number, number];
}

/** where a wing joins the body (scene.ts WING_BODY) and how far a wing turns at most when it waves */
const WING_BODY: [number, number] = [50, 60];
const WING_TURN = 28;

function wingBeat(b: Box, flap: number): Affine {
  const px = Math.min(b.x + b.width, Math.max(b.x, WING_BODY[0])), py = Math.min(b.y + b.height, Math.max(b.y, WING_BODY[1]));
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  const ang = (Math.atan2(cy - py, cx - px) * 180) / Math.PI;
  const out = cx < px ? -1 : 1;
  return chain(translate(px, py), rotate(ang + out * 12 * flap), scale(1 - 0.5 * flap, 1), rotate(-ang), translate(-px, -py));
}

/** The extra transform of a part (applied after its own transform attribute), like scene.ts partTransform. */
export function partMatrix(p: PartGeom, v: Parts, face = 1, eyeK = 0): Affine {
  const b = p.box;
  if (!b) return IDENTITY;
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  switch (p.name) {
    case 'mouth':
      if (v.sad > 0 && p.smile) return chain(translate(cx, cy), scale(1, sadSmile(v.sad)), translate(-cx, -cy));
      return v.mouth && !p.smile ? chain(translate(cx, b.y), scale(1, 1 + 0.9 * v.mouth), translate(-cx, -b.y)) : IDENTITY;
    case 'eyes': {
      const gx = v.gazeX * eyeK * face, gy = v.gazeY * eyeK * 0.6;
      const ms: Affine[] = [];
      if (gx || gy) ms.push(translate(gx, gy));
      if (v.wow > 0) ms.push(translate(cx, cy), scale(wowEyes(v.wow)), translate(-cx, -cy));
      if (v.blink) ms.push(translate(cx, cy), scale(1, Math.max(0.08, 1 - v.blink)), translate(-cx, -cy));
      return chain(...ms);
    }
    case 'legL': case 'legR': case 'armL': case 'armR': {
      const a = v[p.name];
      let m = IDENTITY;
      if (p.root && (p.name === 'armL' || p.name === 'armR')) m = a ? rotate(Math.max(-WING_TURN, Math.min(WING_TURN, a)), p.root[0], p.root[1]) : IDENTITY;
      else m = a ? rotate(a, cx, b.y) : IDENTITY;
      if (v.flap > 0.002 && (p.name === 'armL' || p.name === 'armR')) m = chain(m, wingBeat(p.wing ?? b, v.flap));
      return m;
    }
    case 'head':
      return v.head ? rotate(v.head, cx, b.y + b.height) : IDENTITY;
    case 'ear': {
      const deg = (v.ear ?? 0) * (p.side === 'l' ? -1 : 1);
      return deg ? rotate(deg, cx, b.y + b.height) : IDENTITY;
    }
    case 'tail': {
      const px = Math.abs(b.x - 50) < Math.abs(b.x + b.width - 50) ? b.x : b.x + b.width;
      return v.tail ? rotate(v.tail, px, cy) : IDENTITY;
    }
  }
  return IDENTITY;
}

/** How far the pupils move for a full gaze: a third of the biggest eye part, 0.7 … 2.4 (scene.ts eyeShift). */
export function eyeShift(parts: PartGeom[]): number {
  let w = 0;
  for (const p of parts) if (p.name === 'eyes' && p.box) w = Math.max(w, p.box.width);
  return w ? Math.min(2.4, Math.max(0.7, w * 0.32)) : 0;
}

/** A wing side of several parts beats as one; a winged picture's wings turn round their root (scene.ts joinWings). */
export function joinWings(parts: PartGeom[], winged: boolean): void {
  for (const name of ['armL', 'armR'] as const) {
    const side = parts.filter((p) => p.name === name && p.box);
    if (!side.length || (side.length < 2 && !winged)) continue;
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (const p of side) {
      const x = p.box!;
      l = Math.min(l, x.x); t = Math.min(t, x.y); r = Math.max(r, x.x + x.width); b = Math.max(b, x.y + x.height);
    }
    const box = { x: l, y: t, width: r - l, height: b - t };
    for (const p of side) {
      if (side.length > 1) p.wing = box;
      if (winged) p.root = [Math.min(r, Math.max(l, WING_BODY[0])), Math.min(b, Math.max(t, WING_BODY[1]))];
    }
  }
}

/** The union of boxes (null when none). */
export function union(boxes: (Box | null | undefined)[]): Box | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of boxes) {
    if (!b || (!b.width && !b.height)) continue;
    x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height);
  }
  return x1 > x0 || y1 > y0 ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : null;
}
