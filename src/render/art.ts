/**
 * One Pastelki picture on a Skia canvas, with its `pk-*` parts movable: the native counterpart of what the channel's
 * engine does in the browser (pastelki frontend/src/video/scene.ts mountArt / render / drawJoy / drawMouth).
 *
 * The picture is parsed once (svg.ts) into nodes with Skia paths and paints. Subtrees without moving parts are
 * recorded once as SkPictures, so a frame only replays them and moves the parts: eyes blink and look, mouths talk
 * (a smile opens into a drawn mouth), wings beat, heads, ears and tails turn, joyful eyes become happy arcs.
 */
import {
  type SkColor,
  ClipOp, FillType, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode,
  type SkCanvas, type SkMatrix, type SkPaint, type SkPath, type SkPicture, type SkShader,
} from 'react-native-skia';

import type { Parts } from '@/vendor/pastelki/video/anims';
import { joyArc, joyArcs, mouthMix, MOUTH_INSIDE, MOUTH_LINE, openMouth, TONGUE } from '@/vendor/pastelki/video/face';

import { eyeShift, joinWings, partMatrix, partOf, sideOf, union, type Box, type PartGeom } from './parts';
import { apply, chain, IDENTITY, parseSvg, type Affine, type Gradient, type Style, type SvgDoc, type SvgNode } from './svg';

const INK = '#4B4453';
const CULL = Skia.XYWHRect(-20000, -20000, 40000, 40000);

/** SVG matrix -> Skia (row-major 3×3) */
export const skMatrix = (m: Affine): SkMatrix => Skia.Matrix([m[0], m[2], m[4], m[1], m[3], m[5], 0, 0, 1]);
const isIdentity = (m: Affine) => m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0;

interface Resolved {
  fill: string; stroke: string; strokeWidth: number; cap: NonNullable<Style['cap']>; join: NonNullable<Style['join']>;
  fillOpacity: number; strokeOpacity: number; fillRule: NonNullable<Style['fillRule']>; dash?: number[]; miter: number;
}
const DEFAULT_STYLE: Resolved = { fill: '#000000', stroke: 'none', strokeWidth: 1, cap: 'butt', join: 'miter', fillOpacity: 1, strokeOpacity: 1, fillRule: 'nonzero', miter: 4 };

interface DNode {
  m: Affine;
  sm: SkMatrix | null;
  opacity: number;
  clip?: SkPath;
  path?: SkPath;
  fill?: SkPaint | null;
  stroke?: SkPaint | null;
  children: DNode[];
  /** the node holds a moving part (itself or below): drawn node by node; otherwise replayed from `pic` */
  live: boolean;
  pic?: SkPicture;
  part?: PartGeom & { base: SkMatrix | null; baseM: Affine };
  /** a smile's stroke colour and width (the open mouth's outline) */
  smileLine?: { color: string; width: number };
  /** the box of this node's content in its own coordinates (getBBox) */
  box: Box | null;
}

export interface Art {
  root: DNode;
  parts: PartGeom[];
  /** part names this picture has (the engine's `rig`) */
  rig: Set<string>;
  eyeK: number;
  /** the drawn extent in the picture's own units */
  extent: Box;
  /** happy-arc eyes per side: drawn after the side's last eye part, with the first part's transform */
  joy: { side: string; nodes: DNode[]; arc: { path: SkPath; width: number } | null }[];
}

function color(c: string, alpha: number): SkColor {
  const v = c === 'currentColor' ? INK : c;
  const col = Skia.Color(v);
  if (alpha >= 1) return col;
  // SkColor is a Float32Array [r, g, b, a]
  const out = new Float32Array(col);
  out[3] = (out[3] ?? 1) * alpha;
  return out;
}

function shaderOf(g: Gradient, bounds: Box, alpha: number): SkShader | null {
  if (!g.stops.length) return null;
  const colors = g.stops.map((s) => color(s.color, s.opacity * alpha));
  const pos = g.stops.map((s) => Math.min(1, Math.max(0, s.offset)));
  // objectBoundingBox: gradient coordinates are fractions of the shape's box
  const unit: Affine = g.user ? IDENTITY : [bounds.width, 0, 0, bounds.height, bounds.x, bounds.y];
  const local = skMatrix(chain(unit, g.m));
  if (g.kind === 'linear') return Skia.Shader.MakeLinearGradient(Skia.Point(g.x1, g.y1), Skia.Point(g.x2, g.y2), colors as never, pos, TileMode.Clamp, local);
  if (g.fx !== g.cx || g.fy !== g.cy)
    return Skia.Shader.MakeTwoPointConicalGradient(Skia.Point(g.fx, g.fy), 0, Skia.Point(g.cx, g.cy), g.r, colors as never, pos, TileMode.Clamp, local);
  return Skia.Shader.MakeRadialGradient(Skia.Point(g.cx, g.cy), g.r, colors as never, pos, TileMode.Clamp, local);
}

function paintOf(doc: SvgDoc, value: string, alpha: number, bounds: Box): SkPaint | null {
  if (!value || value === 'none' || value === 'transparent' || alpha <= 0) return null;
  const p = Skia.Paint();
  p.setAntiAlias(true);
  const id = /^url\(\s*#([^)\s]+)\s*\)/.exec(value)?.[1];
  if (id) {
    const g = doc.gradients[id];
    const sh = g && shaderOf(g, bounds, alpha);
    if (!sh) return null;
    p.setShader(sh);
    return p;
  }
  p.setColor(color(value, alpha));
  return p;
}

const pathCache = new Map<string, SkPath>();
function skPath(d: string, evenOdd = false): SkPath {
  const key = evenOdd ? `e${d}` : d;
  let p = pathCache.get(key);
  if (!p) {
    const base = Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();
    p = evenOdd ? Skia.PathBuilder.Make().addPath(base).setFillType(FillType.EvenOdd).detach() : base;
    if (pathCache.size > 4000) pathCache.clear();
    pathCache.set(key, p);
  }
  return p;
}

const moveBox = (b: Box | null, m: Affine): Box | null => {
  if (!b) return null;
  const pts = [apply(m, b.x, b.y), apply(m, b.x + b.width, b.y), apply(m, b.x, b.y + b.height), apply(m, b.x + b.width, b.y + b.height)];
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
};

function clipPathOf(doc: SvgDoc, id: string): SkPath | undefined {
  const c = doc.clips[id];
  if (!c) return undefined;
  const b = Skia.PathBuilder.Make();
  const add = (n: SvgNode, m: Affine) => {
    const mm = chain(m, n.m);
    if (n.d) b.addPath(skPath(n.d), skMatrix(mm));
    for (const k of n.children) add(k, mm);
  };
  for (const k of c.children) add(k, c.m);
  return b.detach();
}

function build(doc: SvgDoc, n: SvgNode, inherited: Resolved, parts: PartGeom[], insidePart: Set<string>): DNode {
  const st: Resolved = { ...inherited, ...(Object.fromEntries(Object.entries(n.style).filter(([, v]) => v != null)) as Partial<Resolved>) };
  const name = partOf(n.id);
  // a part nested in a part of the same kind already moves with its parent (scene.ts mountArt)
  const isPart = !!name && !insidePart.has(name);
  const node: DNode = { m: n.m, sm: isIdentity(n.m) ? null : skMatrix(n.m), opacity: n.opacity, children: [], live: false, box: null };
  if (n.clip) node.clip = clipPathOf(doc, n.clip);
  const inner = isPart ? new Set([...insidePart, name!]) : insidePart;
  if (n.d) {
    const path = skPath(n.d, st.fillRule === 'evenodd');
    node.path = path;
    const bounds = path.computeTightBounds();
    const box = { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
    node.box = box;
    // an element's own opacity goes into its paints (cheaper than a layer; the library's shapes do not overlap themselves)
    node.fill = paintOf(doc, st.fill, st.fillOpacity * n.opacity, box);
    const stroke = paintOf(doc, st.stroke, st.strokeOpacity * n.opacity, box);
    if (stroke) {
      stroke.setStyle(PaintStyle.Stroke);
      stroke.setStrokeWidth(st.strokeWidth);
      stroke.setStrokeCap(st.cap === 'round' ? StrokeCap.Round : st.cap === 'square' ? StrokeCap.Square : StrokeCap.Butt);
      stroke.setStrokeJoin(st.join === 'round' ? StrokeJoin.Round : st.join === 'bevel' ? StrokeJoin.Bevel : StrokeJoin.Miter);
      stroke.setStrokeMiter(st.miter);
      if (st.dash) stroke.setPathEffect(Skia.PathEffect.MakeDash(st.dash, 0));
    }
    node.stroke = stroke;
    node.opacity = 1;
  }
  for (const c of n.children) node.children.push(build(doc, c, st, parts, inner));
  if (!n.d) node.box = union(node.children.map((c) => moveBox(c.box, c.m)));
  if (isPart) {
    const geom: PartGeom & { base: SkMatrix | null; baseM: Affine } = { name: name!, box: node.box, side: sideOf(name!, n.id!), base: node.sm, baseM: n.m };
    if (name === 'mouth') {
      // a mouth drawn only as unfilled strokes is a smile: it opens into a drawn mouth (scene.ts smileOverlay)
      const shapes: { s: Resolved }[] = [];
      const collect = (x: SvgNode, s: Resolved) => {
        const r: Resolved = { ...s, ...(Object.fromEntries(Object.entries(x.style).filter(([, v]) => v != null)) as Partial<Resolved>) };
        if (x.d) shapes.push({ s: r });
        for (const k of x.children) collect(k, r);
      };
      collect(n, inherited);
      if (shapes.length && shapes.every((x) => x.s.fill === 'none')) {
        geom.smile = true;
        const first = shapes[0]!.s;
        node.smileLine = { color: first.stroke !== 'none' ? first.stroke : INK, width: Math.round(first.strokeWidth * MOUTH_LINE * 100) / 100 };
      }
    }
    node.part = geom;
    parts.push(geom);
  }
  node.live = isPart || node.children.some((c) => c.live);
  return node;
}

/** Draw a node with no moving parts (also used to record the static pictures). */
function drawStatic(c: SkCanvas, n: DNode): void {
  const layered = n.opacity < 0.999;
  if (!n.sm && !n.clip && !layered && !n.path) {
    for (const k of n.children) drawStatic(c, k);
    return;
  }
  c.save();
  if (n.sm) c.concat(n.sm);
  if (layered) c.saveLayer(alphaPaint(n.opacity), null, null);
  if (n.clip) c.clipPath(n.clip, ClipOp.Intersect, true);
  if (n.path) {
    if (n.fill) c.drawPath(n.path, n.fill);
    if (n.stroke) c.drawPath(n.path, n.stroke);
  }
  for (const k of n.children) drawStatic(c, k);
  if (layered) c.restore();
  c.restore();
}

const alphaPaints = new Map<number, SkPaint>();
function alphaPaint(a: number): SkPaint {
  const k = Math.round(a * 100);
  let p = alphaPaints.get(k);
  if (!p) {
    p = Skia.Paint();
    p.setAlphaf(k / 100);
    alphaPaints.set(k, p);
  }
  return p;
}

/** Record every static subtree once (cheap frames: replay instead of hundreds of draw calls). */
function freeze(n: DNode): void {
  if (!n.live) {
    if (n.children.length > 1 || (n.children.length && n.path) || countShapes(n) > 2) {
      const rec = Skia.PictureRecorder();
      drawStatic(rec.beginRecording(CULL), n);
      n.pic = rec.finishRecordingAsPicture();
    }
    return;
  }
  for (const k of n.children) freeze(k);
}
const countShapes = (n: DNode): number => (n.path ? 1 : 0) + n.children.reduce((s, k) => s + countShapes(k), 0);

const cache = new Map<string, Art>();

/** A picture ready to draw (cached by its markup; `winged`: its arms are wings, video/model.ts WINGS). */
export function artOf(svg: string, winged: boolean): Art {
  const key = `${winged ? 'w' : 'n'}${svg.length}:${svg}`;
  let a = cache.get(key);
  if (a) return a;
  const doc = parseSvg(svg);
  const parts: PartGeom[] = [];
  const root = build(doc, doc.root, DEFAULT_STYLE, parts, new Set());
  freeze(root);
  joinWings(parts, winged);
  // happy eyes: the eye parts of each named side (one part for both eyes cannot become two arcs: it only shuts)
  const joy: Art['joy'] = [];
  const eyeNodes: DNode[] = [];
  const findEyes = (n: DNode) => {
    if (n.part?.name === 'eyes') eyeNodes.push(n);
    for (const k of n.children) findEyes(k);
  };
  findEyes(root);
  for (const side of ['l', 'r']) {
    const nodes = eyeNodes.filter((n) => n.part!.side === side);
    if (!nodes.length) continue;
    // the arc lives in the eyes' parent coordinates with the first part's own transform (scene.ts joyEyes), so its
    // box is measured in the parts' own units (getBBox)
    const own = union(nodes.map((n) => n.part!.box));
    const arcOwn = own ? joyArc(own) : null;
    joy.push({ side, nodes, arc: arcOwn ? { path: skPath(arcOwn.d), width: arcOwn.width } : null });
  }
  const extent = moveBox(root.box, root.m) ?? { x: 15, y: 10, width: 70, height: 90 };
  a = { root, parts, rig: new Set(parts.map((p) => p.name)), eyeK: eyeShift(parts), extent, joy };
  if (cache.size > 300) cache.clear();
  cache.set(key, a);
  return a;
}

const strokes = new Map<string, SkPaint>();
const stroke = (col: string, width: number) => {
  const key = `${col}/${width}`;
  const hit = strokes.get(key);
  if (hit) return hit;
  const p = Skia.Paint();
  strokes.set(key, p);
  p.setAntiAlias(true);
  p.setStyle(PaintStyle.Stroke);
  p.setStrokeCap(StrokeCap.Round);
  p.setStrokeJoin(StrokeJoin.Round);
  p.setStrokeWidth(width);
  p.setColor(Skia.Color(col));
  return p;
};
const fill = (col: string) => {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(col));
  return p;
};
const INSIDE = fill(MOUTH_INSIDE);
const TONGUE_PAINT = fill(TONGUE);

/** Draw the picture in its own 100-unit box for a pose's parts (`face`: 1 as drawn, -1 mirrored). */
export function drawArt(c: SkCanvas, art: Art, v: Parts, face: number): void {
  const joyOn = joyArcs(v.joy);
  const hidden = new Set<DNode>();
  const after = new Map<DNode, () => void>();
  if (joyOn)
    for (const e of art.joy) {
      if (!e.arc) continue;
      for (const n of e.nodes) hidden.add(n);
      const last = e.nodes[e.nodes.length - 1]!, first = e.nodes[0]!;
      const arc = e.arc;
      after.set(last, () => {
        c.save();
        if (first.part!.base) c.concat(first.part!.base);
        c.drawPath(arc.path, stroke(INK, arc.width));
        c.restore();
      });
    }
  drawLive(c, art.root, v, face, art.eyeK, hidden, after);
}

function drawLive(c: SkCanvas, n: DNode, v: Parts, face: number, eyeK: number, hidden: Set<DNode>, after: Map<DNode, () => void>): void {
  if (hidden.has(n)) return after.get(n)?.();
  if (!n.live) {
    if (n.pic) {
      c.drawPicture(n.pic);
      return;
    }
    return drawStatic(c, n);
  }
  const p = n.part;
  let opacity = n.opacity;
  let mouth: { d: string; tongue: { cx: number; cy: number; rx: number; ry: number } | null } | null = null;
  if (p?.smile && p.box) {
    // a talking smile: the drawn open mouth replaces the curve (no pop: all or nothing, face.ts mouthMix)
    const mix = mouthMix(v.mouth);
    mouth = mix > 0 ? openMouth(p.box, v.mouth, v.mouthW) : null;
    if (mouth) opacity = 0;
  }
  c.save();
  if (n.sm) c.concat(n.sm);
  if (p) {
    const m = partMatrix(p, v, face, eyeK);
    if (!isIdentity(m)) c.concat(skMatrix(m));
  }
  const layered = opacity < 0.999 && opacity > 0;
  if (layered) c.saveLayer(alphaPaint(opacity), null, null);
  if (n.clip) c.clipPath(n.clip, ClipOp.Intersect, true);
  if (opacity > 0) {
    if (n.path) {
      if (n.fill) c.drawPath(n.path, n.fill);
      if (n.stroke) c.drawPath(n.path, n.stroke);
    }
    for (const k of n.children) drawLive(c, k, v, face, eyeK, hidden, after);
  }
  if (layered) c.restore();
  c.restore();
  if (mouth && n.smileLine) {
    // the open mouth sits next to the smile, with the smile's own transform (scene.ts drawMouth)
    c.save();
    if (n.sm) c.concat(n.sm);
    const path = skPath(mouth.d);
    c.drawPath(path, INSIDE);
    if (mouth.tongue) {
      const t = mouth.tongue;
      c.drawOval(Skia.XYWHRect(t.cx - t.rx, t.cy - t.ry, t.rx * 2, t.ry * 2), TONGUE_PAINT);
    }
    c.drawPath(path, stroke(n.smileLine.color, n.smileLine.width));
    c.restore();
  }
  after.get(n)?.();
}

/** Problems a picture would draw wrong (tests): unknown elements, transforms or paints. */
export function artProblems(svg: string): string[] {
  return parseSvg(svg).unsupported;
}
