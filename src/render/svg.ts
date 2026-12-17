/**
 * A small parser for Pastelki pictures (library SVGs, the films' drawings): markup -> a tree of groups and shapes,
 * every shape as SVG path data, every transform as an affine matrix. Pure (no Skia), so it is tested in jest and the
 * renderer (art.ts) only turns the result into Skia paths and paints.
 *
 * The pictures are sanitised on the server (pastelki backend/app/svg_safety.py): plain shapes, groups, clip paths and a
 * few gradients (engine/STYLE.md). Supported: svg g path circle ellipse rect line polyline polygon, clipPath,
 * linearGradient/radialGradient + stop, the transforms translate rotate scale matrix skewX skewY, the presentation
 * attributes below. Anything else is skipped and reported in `unsupported` (tests fail on it), never drawn wrong.
 */

/** [a, b, c, d, e, f] as in SVG matrix(a b c d e f): x' = a x + c y + e, y' = b x + d y + f */
export type Affine = [number, number, number, number, number, number];
export const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];

export const mul = (m: Affine, n: Affine): Affine => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
export const translate = (x: number, y: number): Affine => [1, 0, 0, 1, x, y];
export const scale = (x: number, y = x): Affine => [x, 0, 0, y, 0, 0];
export const rotate = (deg: number, cx = 0, cy = 0): Affine => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const r: Affine = [c, s, -s, c, 0, 0];
  return cx || cy ? mul(mul(translate(cx, cy), r), translate(-cx, -cy)) : r;
};
/** compose like an SVG transform list: chain(a, b, c) = a b c (c applies first to the points) */
export const chain = (...ms: Affine[]): Affine => ms.reduce(mul, IDENTITY);
export const apply = (m: Affine, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** An SVG transform attribute -> matrix (null when it has something unknown). */
export function parseTransform(t: string | undefined): Affine | null {
  if (!t || !t.trim()) return IDENTITY;
  let m = IDENTITY;
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
  let rest = t;
  for (let hit = re.exec(t); hit; hit = re.exec(t)) {
    rest = rest.replace(hit[0], '');
    const n = hit[2]!.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (n.some((x) => !Number.isFinite(x))) return null;
    switch (hit[1]) {
      case 'matrix': if (n.length !== 6) return null; m = mul(m, n as Affine); break;
      case 'translate': m = mul(m, translate(n[0] ?? 0, n[1] ?? 0)); break;
      case 'scale': m = mul(m, scale(n[0] ?? 1, n[1] ?? n[0] ?? 1)); break;
      case 'rotate': m = mul(m, rotate(n[0] ?? 0, n[1] ?? 0, n[2] ?? 0)); break;
      case 'skewX': m = mul(m, [1, 0, Math.tan(((n[0] ?? 0) * Math.PI) / 180), 1, 0, 0]); break;
      case 'skewY': m = mul(m, [1, Math.tan(((n[0] ?? 0) * Math.PI) / 180), 0, 1, 0, 0]); break;
    }
  }
  return rest.replace(/[\s,]/g, '') ? null : m;
}

/** Presentation attributes a node may set (inherited by its children, like CSS). */
export interface Style {
  fill?: string; stroke?: string; strokeWidth?: number; cap?: 'butt' | 'round' | 'square'; join?: 'miter' | 'round' | 'bevel';
  fillOpacity?: number; strokeOpacity?: number; fillRule?: 'nonzero' | 'evenodd'; dash?: number[]; miter?: number;
}

export interface SvgNode {
  tag: string;
  id?: string;
  /** the node's own transform (identity when none) */
  m: Affine;
  /** group / element opacity (not inherited: applied to the whole subtree) */
  opacity: number;
  style: Style;
  /** clip-path="url(#id)" */
  clip?: string;
  /** shapes: path data */
  d?: string;
  children: SvgNode[];
}

export interface Gradient {
  kind: 'linear' | 'radial';
  stops: { offset: number; color: string; opacity: number }[];
  /** objectBoundingBox (default) or userSpaceOnUse */
  user: boolean;
  m: Affine;
  x1: number; y1: number; x2: number; y2: number;
  cx: number; cy: number; r: number; fx: number; fy: number;
}

export interface SvgDoc {
  root: SvgNode;
  clips: Record<string, SvgNode>;
  gradients: Record<string, Gradient>;
  viewBox: [number, number, number, number];
  unsupported: string[];
}

const SKIP = new Set(['title', 'desc', 'metadata']);
const SHAPES = new Set(['path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon']);
const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function attrsOf(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) out[m[1]!] = decode(m[2] ?? m[3] ?? '');
  // style="fill:…;stroke:…" (rare in the library): the same keys as attributes
  if (out.style) for (const kv of out.style.split(';')) {
    const [k, v] = kv.split(':').map((x) => x.trim());
    if (k && v && out[k] == null) out[k] = v;
  }
  return out;
}

const num = (v: string | undefined, d = 0) => {
  if (v == null || v === '') return d;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : d;
};
const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** A shape element -> path data (circles, ellipses and rects as arcs, like the browser draws them). */
export function shapePath(tag: string, a: Record<string, string>): string | null {
  switch (tag) {
    case 'path': return a.d?.trim() || null;
    case 'circle': {
      const cx = num(a.cx), cy = num(a.cy), r = num(a.r);
      if (r <= 0) return null;
      return `M${r3(cx - r)} ${r3(cy)}A${r3(r)} ${r3(r)} 0 1 0 ${r3(cx + r)} ${r3(cy)}A${r3(r)} ${r3(r)} 0 1 0 ${r3(cx - r)} ${r3(cy)}Z`;
    }
    case 'ellipse': {
      const cx = num(a.cx), cy = num(a.cy), rx = num(a.rx), ry = num(a.ry);
      if (rx <= 0 || ry <= 0) return null;
      return `M${r3(cx - rx)} ${r3(cy)}A${r3(rx)} ${r3(ry)} 0 1 0 ${r3(cx + rx)} ${r3(cy)}A${r3(rx)} ${r3(ry)} 0 1 0 ${r3(cx - rx)} ${r3(cy)}Z`;
    }
    case 'rect': {
      const x = num(a.x), y = num(a.y), w = num(a.width), h = num(a.height);
      if (w <= 0 || h <= 0) return null;
      let rx = a.rx != null ? num(a.rx) : a.ry != null ? num(a.ry) : 0;
      let ry = a.ry != null ? num(a.ry) : rx;
      rx = Math.min(rx, w / 2);
      ry = Math.min(ry, h / 2);
      if (!rx || !ry) return `M${x} ${y}H${r3(x + w)}V${r3(y + h)}H${x}Z`;
      return `M${r3(x + rx)} ${y}H${r3(x + w - rx)}A${rx} ${ry} 0 0 1 ${r3(x + w)} ${r3(y + ry)}V${r3(y + h - ry)}A${rx} ${ry} 0 0 1 ${r3(x + w - rx)} ${r3(y + h)}`
        + `H${r3(x + rx)}A${rx} ${ry} 0 0 1 ${x} ${r3(y + h - ry)}V${r3(y + ry)}A${rx} ${ry} 0 0 1 ${r3(x + rx)} ${y}Z`;
    }
    case 'line': return `M${num(a.x1)} ${num(a.y1)}L${num(a.x2)} ${num(a.y2)}`;
    case 'polyline': case 'polygon': {
      const n = (a.points ?? '').trim().split(/[\s,]+/).filter(Boolean).map(Number);
      if (n.length < 4 || n.some((x) => !Number.isFinite(x))) return null;
      const pts: string[] = [];
      for (let i = 0; i + 1 < n.length; i += 2) pts.push(`${n[i]} ${n[i + 1]}`);
      return `M${pts.join('L')}${tag === 'polygon' ? 'Z' : ''}`;
    }
  }
  return null;
}

function styleOf(a: Record<string, string>): Style {
  const s: Style = {};
  if (a.fill != null) s.fill = a.fill.trim();
  if (a.stroke != null) s.stroke = a.stroke.trim();
  if (a['stroke-width'] != null) s.strokeWidth = num(a['stroke-width'], 1);
  if (a['stroke-linecap']) s.cap = a['stroke-linecap'] as Style['cap'];
  if (a['stroke-linejoin']) s.join = a['stroke-linejoin'] as Style['join'];
  if (a['stroke-miterlimit']) s.miter = num(a['stroke-miterlimit'], 4);
  if (a['fill-opacity'] != null) s.fillOpacity = num(a['fill-opacity'], 1);
  if (a['stroke-opacity'] != null) s.strokeOpacity = num(a['stroke-opacity'], 1);
  if (a['fill-rule']) s.fillRule = a['fill-rule'] === 'evenodd' ? 'evenodd' : 'nonzero';
  if (a['stroke-dasharray'] && a['stroke-dasharray'] !== 'none') {
    const d = a['stroke-dasharray'].split(/[\s,]+/).map(Number).filter((x) => Number.isFinite(x) && x >= 0);
    if (d.length && d.some((x) => x > 0)) s.dash = d.length % 2 ? [...d, ...d] : d;
  }
  return s;
}

const urlId = (v: string | undefined) => /^url\(\s*#([^)\s]+)\s*\)$/.exec(v?.trim() ?? '')?.[1];

/** Parse a picture. Never throws: what it cannot read is listed in `unsupported`. */
export function parseSvg(text: string): SvgDoc {
  const unsupported: string[] = [];
  const clips: Record<string, SvgNode> = {};
  const gradients: Record<string, Gradient> = {};
  const root: SvgNode = { tag: 'svg', m: IDENTITY, opacity: 1, style: {}, children: [] };
  let viewBox: SvgDoc['viewBox'] = [0, 0, 100, 100];
  // where the elements go: a normal group, a clipPath (collected by id) or a gradient (collected), or skipped
  type Frame = { node: SvgNode | null; grad?: Gradient; skip?: boolean };
  const frames: Frame[] = [];
  const cur = () => frames[frames.length - 1];
  const body = text.replace(/<!--[\s\S]*?-->/g, '').replace(/<\?xml[\s\S]*?\?>/, '').replace(/<!DOCTYPE[^>]*>/i, '');
  const re = /<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g;
  for (let m = re.exec(body); m; m = re.exec(body)) {
    const [, close, tagRaw, rest, selfClose] = m;
    const tag = tagRaw!.toLowerCase().replace(/^svg:/, '');
    if (close) {
      frames.pop();
      continue;
    }
    const a = attrsOf(rest!);
    const parent = cur();
    const done = !!selfClose;
    if (parent?.skip) {
      if (!done) frames.push({ node: null, skip: true });
      continue;
    }
    if (tag === 'svg' && !frames.length) {
      const vb = (a.viewBox ?? '').split(/[\s,]+/).map(Number);
      if (vb.length === 4 && vb.every(Number.isFinite)) viewBox = vb as SvgDoc['viewBox'];
      const t = parseTransform(a.transform);
      if (!t) unsupported.push(`transform ${a.transform}`);
      Object.assign(root, { id: a.id, m: t ?? IDENTITY, opacity: num(a.opacity, 1), style: styleOf(a), clip: urlId(a['clip-path']) });
      frames.push({ node: root });
      continue;
    }
    if (SKIP.has(tag)) {
      if (!done) frames.push({ node: null, skip: true });
      continue;
    }
    if (tag === 'lineargradient' || tag === 'radialgradient') {
      const gm = parseTransform(a.gradientTransform);
      const g: Gradient = {
        kind: tag === 'lineargradient' ? 'linear' : 'radial', stops: [], user: a.gradientUnits === 'userSpaceOnUse', m: gm ?? IDENTITY,
        x1: pct(a.x1, 0), y1: pct(a.y1, 0), x2: pct(a.x2, 1), y2: pct(a.y2, 0),
        cx: pct(a.cx, 0.5), cy: pct(a.cy, 0.5), r: pct(a.r, 0.5), fx: pct(a.fx ?? a.cx, 0.5), fy: pct(a.fy ?? a.cy, 0.5),
      };
      if (a['xlink:href'] || a.href) unsupported.push('gradient href');
      if (a.id) gradients[a.id] = g;
      if (!done) frames.push({ node: null, grad: g });
      continue;
    }
    if (tag === 'stop') {
      const g = parent?.grad;
      if (g) g.stops.push({ offset: pct(a.offset, 0), color: (a['stop-color'] ?? '#000').trim(), opacity: num(a['stop-opacity'], 1) });
      if (!done) frames.push({ node: null, skip: true });
      continue;
    }
    if (tag === 'defs') {
      if (!done) frames.push({ node: null });
      continue;
    }
    const t = parseTransform(a.transform);
    if (!t) unsupported.push(`transform ${a.transform}`);
    const node: SvgNode = { tag, id: a.id, m: t ?? IDENTITY, opacity: num(a.opacity, 1), style: styleOf(a), clip: urlId(a['clip-path']), children: [] };
    if (tag === 'clippath') {
      if (a.id) clips[a.id] = node;
      if (!done) frames.push({ node });
      continue;
    }
    if (tag === 'g' || SHAPES.has(tag)) {
      if (SHAPES.has(tag)) {
        const d = shapePath(tag, a);
        if (!d) {
          if (!done) frames.push({ node: null, skip: true });
          continue;
        }
        node.d = d;
      }
      // a child of a group, of a clipPath or of the root; inside <defs> outside a clipPath: not drawn
      if (parent?.node) parent.node.children.push(node);
      if (!done) frames.push({ node });
      continue;
    }
    unsupported.push(tag);
    if (!done) frames.push({ node: null, skip: true });
  }
  return { root, clips, gradients, viewBox, unsupported };
}

/** "50%" -> 0.5, "0.3" -> 0.3 (gradient coordinates and stop offsets) */
function pct(v: string | undefined, d: number): number {
  if (v == null || v === '') return d;
  const t = v.trim();
  return t.endsWith('%') ? num(t.slice(0, -1), d * 100) / 100 : num(t, d);
}

/** Every node of a tree, depth first, document order. */
export function* walk(n: SvgNode): Generator<SvgNode> {
  yield n;
  for (const c of n.children) yield* walk(c);
}
