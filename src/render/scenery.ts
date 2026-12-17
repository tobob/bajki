/**
 * The books' backgrounds on Skia, ported from pastelki frontend/src/bajki/scenery.tsx (same looks, numbers and seeds):
 * pastel gradient skies, the glow round the sun or the moon, slowly twinkling stars, drifting clouds, rolling hills,
 * flowers, the orchard, the honeycomb inside the hive, the barn; plus the overlays of a page (the barn's straw, the
 * round window, the warm/cold diagram). The site moves them with CSS (bajki.css: bk-tw 7 s, bk-drift 80 s alternate,
 * bk-glow 9 s, bk-spin 36 s); here the same motions are a function of the page's time `t`. Stage units: 1600 × 1000.
 * The static parts are recorded once per scene (SkPicture); only the moving ones are drawn every frame.
 */
import { BlendMode, ClipOp, FillType, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode, type SkCanvas, type SkPaint, type SkPicture } from 'react-native-skia';

import type { Background } from '@/vendor/pastelki/bajki/book';

const W = 1600, H = 1000;
const CULL = Skia.XYWHRect(-200, -200, W + 400, H + 400);
const TAU = Math.PI * 2;

interface Look {
  sky: [string, string, string];
  hills: [string, string, string];
  rim?: string;
  stars: number;
  moon?: boolean;
  sun?: boolean;
  glow: string;
  clouds: number;
  cloud: string;
  extra?: 'flowers' | 'orchard' | 'snow';
  nebula?: boolean;
}

const DAY_SKY: Look['sky'] = ['#BCDDF5', '#DCEBFA', '#F7EEF6'];
const LOOKS: Record<Exclude<Background, 'hive-inside'>, Look> = {
  'meadow-day': { sky: DAY_SKY, hills: ['#CDE7C8', '#B3DCAE', '#9DD19A'], rim: '#C4E6BE', stars: 6, sun: true, glow: '#FFF3C4', clouds: 3, cloud: '#FFFFFF' },
  'meadow-dusk': { sky: ['#AFA2D8', '#E6B7CB', '#F9D4B4'], hills: ['#AFC3BA', '#97B8A5', '#88AE97'], rim: '#A9C9B4', stars: 22, moon: true, glow: '#FDE3C8', clouds: 2, cloud: '#F6D3DF' },
  'meadow-night': { sky: ['#393868', '#56508D', '#8774AE'], hills: ['#64729D', '#5A6B93', '#53658A'], rim: '#6E80A6', stars: 70, moon: true, glow: '#E9E2FF', clouds: 1, cloud: '#7D72A8' },
  'garden-flowers': { sky: DAY_SKY, hills: ['#CFE8C6', '#B7DEAE', '#A3D49B'], rim: '#C8E8BF', stars: 6, sun: true, glow: '#FFF3C4', clouds: 2, cloud: '#FFFFFF', extra: 'flowers' },
  orchard: { sky: ['#C4E1F4', '#E2EDF7', '#FBF0E2'], hills: ['#CBE5C2', '#B1D9A8', '#A0CF96'], rim: '#C3E3B8', stars: 6, sun: true, glow: '#FFEFC2', clouds: 2, cloud: '#FFFFFF', extra: 'orchard' },
  'winter-snow': { sky: ['#C6D8F1', '#E0E6F6', '#F5EFF7'], hills: ['#E6EBF7', '#DCE3F4', '#F4F6FC'], rim: '#FFFFFF', stars: 6, sun: true, glow: '#FFF6E4', clouds: 3, cloud: '#FFFFFF', extra: 'snow' },
  'winter-dusk': { sky: ['#A7A1D6', '#D8B5D3', '#F3CFC4'], hills: ['#DCD7EE', '#D1CBE9', '#ECE6F5'], rim: '#F7F3FC', stars: 24, moon: true, glow: '#FBE2D6', clouds: 2, cloud: '#F1D6E6', extra: 'snow' },
  'winter-night': { sky: ['#34335F', '#4E4785', '#7A6CA3'], hills: ['#AEB3D6', '#A3A9D0', '#C6C9E6'], rim: '#DADCF0', stars: 70, moon: true, glow: '#ECE6FF', clouds: 1, cloud: '#7A70A6', extra: 'snow' },
  'sky-stars': { sky: ['#2C2A52', '#443D7A', '#6F5CA0'], hills: ['#5D5592', '#6A5F9E', '#7C6FB0'], stars: 110, moon: true, glow: '#E7E0FF', clouds: 0, cloud: '#8A7DBA', nebula: true },
};

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function hill(y: number, amp: number, waves: number, phase: number): string {
  const pts: string[] = [];
  const n = 32;
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * (W + 200) - 100;
    const yy = y + Math.sin((i / n) * Math.PI * waves + phase) * amp + Math.sin((i / n) * Math.PI * waves * 2.3 + phase * 1.7) * amp * 0.25;
    pts.push(`${x.toFixed(0)} ${yy.toFixed(1)}`);
  }
  return `M-100 ${H + 10}L${pts.join('L')}L${W + 100} ${H + 10}Z`;
}

const sparkle = (x: number, y: number, r: number) =>
  `M${x} ${y - r}Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y}Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r}Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y}Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z`;

const path = (d: string) => Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();
export function paint(col: string, alpha = 1): SkPaint {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(col));
  if (alpha < 1) p.setAlphaf(alpha);
  return p;
}
export function strokePaint(col: string, width: number, alpha = 1, cap = StrokeCap.Round): SkPaint {
  const p = paint(col, alpha);
  p.setStyle(PaintStyle.Stroke);
  p.setStrokeWidth(width);
  p.setStrokeCap(cap);
  p.setStrokeJoin(StrokeJoin.Round);
  return p;
}
const hex = (c: string, a: number) => {
  const col = new Float32Array(Skia.Color(c) as unknown as Float32Array);
  col[3] = a;
  return col as unknown as number;
};
function radial(cx: number, cy: number, r: number, stops: [number, string, number][]): SkPaint {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setShader(Skia.Shader.MakeRadialGradient(Skia.Point(cx, cy), r, stops.map(([, c, a]) => hex(c, a)) as never, stops.map(([o]) => o), TileMode.Clamp));
  return p;
}
function radialOval(cx: number, cy: number, rx: number, ry: number, stops: [number, string, number][]): SkPaint {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  const m = Skia.Matrix([rx, 0, cx, 0, ry, cy, 0, 0, 1]);
  p.setShader(Skia.Shader.MakeRadialGradient(Skia.Point(0, 0), 1, stops.map(([, c, a]) => hex(c, a)) as never, stops.map(([o]) => o), TileMode.Clamp, m));
  return p;
}
function record(draw: (c: SkCanvas) => void): SkPicture {
  const rec = Skia.PictureRecorder();
  draw(rec.beginRecording(CULL));
  return rec.finishRecordingAsPicture();
}

/** CSS ease-in-out (bajki.css uses ease-in-out for twinkle, drift, glow) */
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
/** `0%, 100% { a } 50% { b }` over `dur` s with a (negative) delay */
const pulse = (t: number, dur: number, delay: number, a: number, b: number) => {
  const q = ((((t - delay) % dur) + dur) % dur) / dur;
  const k = q < 0.5 ? easeInOut(q * 2) : easeInOut((1 - q) * 2);
  return a + (b - a) * k;
};

export interface SceneryOpts {
  id: Background;
  seed: number;
  comb?: { cx: number; cy: number; r: number } | null;
  light: boolean;
  indoors?: 'barn';
}

interface Twinkle { kind: 'star' | 'dot'; d?: string; x: number; y: number; r: number; delay: number; dur: number; col: string }

/** One page's background: `draw(canvas, t, still)` at stage scale. */
export class Scenery {
  private back: SkPicture;
  private front: SkPicture | null = null;
  private twinkles: Twinkle[] = [];
  private nebula: ((c: SkCanvas, o: number) => void) | null = null;
  private light: ((c: SkCanvas, o: number) => void) | null = null;
  private clouds: { x: number; y: number; s: number; i: number; fill: SkPaint }[] = [];
  private cloudLayer = paint('#FFFFFF', 0.75);
  private between: ((c: SkCanvas) => void) | null = null;
  private starPaints = new Map<string, SkPaint>();

  constructor(o: SceneryOpts) {
    if (o.id === 'hive-inside') {
      this.back = record((c) => comb(c, o.comb));
      const glow = radialOval(W * 0.5, H * 0.46, W * 0.42, H * 0.42, [[0, '#FFF6D8', 0.85], [1, '#FFF6D8', 0]]);
      this.light = (c, a) => (glow.setAlphaf(a), c.drawOval(Skia.XYWHRect(W * 0.08, H * 0.04, W * 0.84, H * 0.84), glow));
      return;
    }
    if (o.indoors === 'barn') {
      const r = rng(11);
      const flakes = Array.from({ length: 16 }, () => [700 + r() * 200, 135 + r() * 190, 2.5 + r() * 3.5] as const);
      this.back = record((c) => barnBack(c));
      flakes.forEach(([x, y, s], i) => (i % 2 ? this.twinkles.push({ kind: 'dot', x, y, r: s, delay: 0, dur: 7, col: '#FFFFFF' }) : null));
      const still = flakes.filter((_, i) => !(i % 2));
      const lamp = radial(300, 250, 340, [[0, '#FFE7A3', 0.6], [1, '#FFE7A3', 0]]);
      this.light = (c, a) => (lamp.setAlphaf(a), c.drawCircle(300, 250, 340, lamp));
      this.front = record((c) => {
        for (const [x, y, s] of still) c.drawCircle(x, y, s, paint('#FFFFFF', 0.85));
        barnFront(c);
      });
      return;
    }
    const L = LOOKS[o.id];
    const night = L.sky[0].startsWith('#3') || L.sky[0].startsWith('#2');
    const horizon = o.id === 'sky-stars' ? 870 : 600;
    const seed = o.seed;
    this.back = record((c) => {
      const sky = Skia.Paint();
      sky.setShader(Skia.Shader.MakeLinearGradient(Skia.Point(0, 0), Skia.Point(0, H), L.sky.map((x) => Skia.Color(x)) as never, [0, 0.55, 1], TileMode.Clamp));
      c.drawRect(Skia.XYWHRect(0, 0, W, H), sky);
    });
    if (L.nebula) {
      const n1 = radialOval(420, 330, 520, 260, [[0, '#F29BB8', 0.35], [1, '#F29BB8', 0]]);
      const n2 = radialOval(1180, 520, 560, 280, [[0, '#A9CDF1', 0.3], [1, '#A9CDF1', 0]]);
      this.nebula = (c, a) => {
        n1.setAlphaf(a);
        n2.setAlphaf(a);
        c.drawOval(Skia.XYWHRect(420 - 520, 330 - 260, 1040, 520), n1);
        c.drawOval(Skia.XYWHRect(1180 - 560, 520 - 280, 1120, 560), n2);
      };
    }
    // stars (scenery.tsx Stars): the same seeded sequence, every third dot and every big star twinkles
    const statics: Twinkle[] = [];
    if (L.stars > 0) {
      const r = rng(seed * 13 + L.stars);
      for (let i = 0; i < L.stars; i++) {
        const x = r() * W, y = r() * (horizon - 40), big = r() < 0.16;
        const op = (night ? 0.55 : 0.35) + r() * 0.45;
        const delay = -r() * 9, dur = 5 + r() * 6;
        if (big) this.twinkles.push({ kind: 'star', d: sparkle(x, y, 7 + r() * 6), x, y, r: 0, delay, dur, col: '#FFF8E6' });
        else {
          const rad = 1.4 + r() * 2.2;
          if (i % 3) statics.push({ kind: 'dot', x, y, r: rad, delay: op, dur: 0, col: '#FFFDF4' });
          else this.twinkles.push({ kind: 'dot', x, y, r: rad, delay, dur, col: '#FFFDF4' });
        }
      }
    }
    const lightOn = o.light && (L.moon || L.sun);
    if (lightOn) {
      const R = L.sun ? 330 : 260;
      const g = radial(1290, 190, R, [[0, L.glow, 0.9], [0.45, L.glow, 0.35], [1, L.glow, 0]]);
      this.light = (c, a) => (g.setAlphaf(a), c.drawCircle(1290, 190, R, g));
    }
    const moonDisc = record((c) => {
      if (!lightOn) return;
      if (L.moon) {
        // a crescent: the disc with a circle cut out (the site's mask)
        c.save();
        c.clipPath(path('M1266 170a54 54 0 1 0 108 0a54 54 0 1 0 -108 0Z'), ClipOp.Difference, true);
        c.drawCircle(1290, 190, 62, paint('#FFF6DD'));
        c.restore();
      } else c.drawCircle(1290, 190, 70, paint('#FFF1B8', 0.95));
    });
    const dots = record((c) => {
      for (const s of statics) c.drawCircle(s.x, s.y, s.r, paint(s.col, s.delay));
    });
    this.between = (c) => {
      c.drawPicture(dots);
      c.drawPicture(moonDisc);
    };
    for (let i = 0; i < L.clouds; i++)
      this.clouds.push({ i, x: 220 + i * 520 + (seed % 3) * 60, y: 150 + (i % 2) * 110, s: 0.8 + (i % 2) * 0.35, fill: paint(L.cloud) });
    this.front = record((c) => {
      c.drawPath(path(hill(horizon - 40, 26, 3, seed * 0.7)), paint(L.hills[0]));
      if (L.extra === 'orchard') orchard(c, horizon + 10);
      c.drawPath(path(hill(horizon + 30, 34, 2.2, seed * 1.3 + 1)), paint(L.hills[1]));
      const near = path(hill(horizon + 120, 22, 1.6, seed * 0.4 + 2));
      c.drawPath(near, paint(L.hills[2]));
      if (L.rim) c.drawPath(near, strokePaint(L.rim, 10, 0.6));
      if (L.extra === 'flowers') flowers(c, seed, horizon + 120);
      if (o.id === 'meadow-day' || o.id === 'meadow-dusk' || o.id === 'orchard') flowers(c, seed + 5, horizon + 260);
    });
  }

  private star(col: string, a: number): SkPaint {
    const k = `${col}${Math.round(a * 50)}`;
    let p = this.starPaints.get(k);
    if (!p) this.starPaints.set(k, (p = paint(col, Math.round(a * 50) / 50)));
    return p;
  }

  /** Draw at time `t` (seconds); `still`: the reduced-motion frame (no CSS animation: the attributes' values). */
  draw(c: SkCanvas, t: number, still: boolean): void {
    c.drawPicture(this.back);
    const glowA = still ? 1 : pulse(t, 9, 0, 0.8, 1);
    // scenery.tsx order: sky, nebula, stars, the sun's or moon's glow and disc, clouds, hills
    this.nebula?.(c, glowA);
    for (const s of this.twinkles) {
      const a = still ? 0.8 : pulse(t, s.dur, s.delay, 0.25, 1);
      if (s.kind === 'star') c.drawPath(path(s.d!), this.star(s.col, a));
      else c.drawCircle(s.x, s.y, s.r, this.star(s.col, a));
    }
    this.light?.(c, glowA);
    this.between?.(c);
    for (const cl of this.clouds) {
      const dur = 70 + cl.i * 23, delay = -cl.i * 17;
      // alternate: -60 -> 60 -> -60 px, ease-in-out; the whole cloud at 0.75 (one layer, no darker overlaps)
      const dx = still ? -60 : pulse(t, dur * 2, delay, -60, 60);
      c.save();
      c.translate(cl.x + dx, cl.y);
      c.scale(cl.s, cl.s);
      c.saveLayer(this.cloudLayer, null, null);
      c.drawOval(Skia.XYWHRect(-120, -38, 240, 76), cl.fill);
      c.drawOval(Skia.XYWHRect(-108, -62, 116, 80), cl.fill);
      c.drawOval(Skia.XYWHRect(-36, -80, 140, 100), cl.fill);
      c.restore();
      c.restore();
    }
    if (this.front) c.drawPicture(this.front);
  }
}

function flowers(c: SkCanvas, seed: number, y0: number): void {
  const r = rng(seed);
  const cols = ['#F8CADA', '#FBE59E', '#D2BDE8', '#A9CDF1', '#F9C79A', '#FFFFFF'];
  const stem = strokePaint('#7FBF84', 3);
  const mid = paint('#F6C945');
  for (let i = 0; i < 46; i++) {
    const x = r() * W, y = y0 + 40 + r() * (H - y0 - 60), s = 0.6 + ((y - y0) / (H - y0)) * 1.1;
    const col = paint(cols[Math.floor(r() * cols.length)]!);
    c.save();
    c.translate(Number(x.toFixed(0)), Number(y.toFixed(0)));
    c.scale(Number(s.toFixed(2)), Number(s.toFixed(2)));
    c.drawLine(0, 0, 0, 18, stem);
    for (const a of [0, 72, 144, 216, 288]) {
      c.save();
      c.rotate(a, 0, 0);
      c.drawOval(Skia.XYWHRect(-5, -16, 10, 16), col);
      c.restore();
    }
    c.drawCircle(0, 0, 4.5, mid);
    c.restore();
  }
}

function orchard(c: SkCanvas, y: number): void {
  const trees = [[140, 1.0], [430, 0.8], [760, 0.9], [1080, 0.75], [1420, 1.05]] as const;
  trees.forEach(([x, s], i) => {
    c.save();
    c.translate(x, y - 10 + (i % 2) * 14);
    c.scale(s, s);
    c.drawPath(path('M-9 0L-7 -95H7L9 0Z'), paint('#C9A487'));
    c.drawCircle(-48, -120, 62, paint('#9CCB93'));
    c.drawCircle(44, -118, 66, paint('#A7D29C'));
    c.drawCircle(0, -165, 72, paint('#B2D8A6'));
    for (const [a, b] of [[-40, -140], [30, -170], [55, -110], [-10, -105], [5, -200]]) c.drawCircle(a!, b!, 7, paint('#F7B7B1', 0.8));
    c.restore();
  });
}

function comb(c: SkCanvas, grid?: { cx: number; cy: number; r: number } | null): void {
  const r = grid?.r ?? 74, w = Math.sqrt(3) * r, rand = rng(7);
  const ox = grid ? grid.cx : 0, oy = grid ? grid.cy : 0;
  c.drawRect(Skia.XYWHRect(0, 0, W, H), paint('#F8D99A'));
  const rows = Math.ceil(H / (1.5 * r)) + 2, cols = Math.ceil(W / w) + 2;
  const r0 = -Math.ceil(oy / (1.5 * r)) - 1, c0 = -Math.ceil(ox / w) - 1;
  const edge = strokePaint('#E8B96A', Math.max(3, r * 0.12));
  for (let row = r0; row < r0 + rows + 1; row++)
    for (let col = c0; col < c0 + cols + 1; col++) {
      const cx = ox + col * w + (Math.abs(row) % 2 ? w / 2 : 0), cy = oy + row * r * 1.5;
      const k = rand();
      const fill = k < 0.28 ? '#F6C945' : k < 0.5 ? '#FBE59E' : k < 0.62 ? '#F9C79A' : '#FDEFC8';
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = (Math.PI / 3) * i + Math.PI / 6, rr = r * 0.94;
        return `${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`;
      });
      const hexPath = path(`M${pts.join('L')}Z`);
      // the site draws each cell (fill and stroke) at 0.85 opacity as one element
      c.saveLayer(alpha85, null, null);
      c.drawPath(hexPath, paint(fill));
      c.drawPath(hexPath, edge);
      c.restore();
    }
  c.drawRect(Skia.XYWHRect(0, 0, W, H), radialOval(W * 0.5, H * 0.45, W * 0.75 * 1.0, H * 0.75 * 1.0, [[0, '#C98A3A', 0], [0.55, '#C98A3A', 0], [1, '#B8742E', 0.45]]));
}
const alpha85 = (() => {
  const p = Skia.Paint();
  p.setAlphaf(0.85);
  return p;
})();

function barnBack(c: SkCanvas): void {
  c.drawRect(Skia.XYWHRect(0, 0, W, H), paint('#7A5A62'));
  for (let i = 0; i < 13; i++) c.drawRect(Skia.XYWHRect(i * 128 - 20, 0, 122, 690), paint(i % 2 ? '#8A666B' : '#83606A'));
  c.drawPath(path('M0 62H1600M300 62L200 0M1300 62L1400 0'), strokePaint('#5E4350', 34, 1, StrokeCap.Butt));
  c.drawPath(path('M70 62V690M1530 62V690'), strokePaint('#664957', 46, 1, StrokeCap.Butt));
  c.drawRRect(Skia.RRectXY(Skia.XYWHRect(680, 115, 240, 230), 18, 18), paint('#3B3A6B'));
  c.drawCircle(855, 185, 30, paint('#FFF6DD'));
}
function barnFront(c: SkCanvas): void {
  c.drawPath(path('M680 345C730 312 780 335 830 322C870 312 900 325 920 318V345Z'), paint('#E6EBF7'));
  const frame = strokePaint('#C9A487', 20, 1, StrokeCap.Butt);
  c.drawRRect(Skia.RRectXY(Skia.XYWHRect(680, 115, 240, 230), 18, 18), frame);
  c.drawPath(path('M800 115V345M680 230H920'), strokePaint('#C9A487', 12, 1, StrokeCap.Butt));
  c.drawPath(path('M300 62V205'), strokePaint('#4B4453', 6, 1, StrokeCap.Butt));
  c.drawRRect(Skia.RRectXY(Skia.XYWHRect(272, 212, 56, 70), 14, 14), paint('#FFE7A3'));
  c.drawRRect(Skia.RRectXY(Skia.XYWHRect(272, 212, 56, 70), 14, 14), strokePaint('#4B4453', 7));
  c.drawPath(path('M264 214Q300 180 336 214Z'), paint('#4B4453'));
  c.drawPath(path('M0 660Q400 625 800 655T1600 650V1000H0Z'), paint('#B99A5E'));
  c.drawPath(path('M0 770Q420 735 830 765T1600 755V1000H0Z'), paint('#C7A866'));
}

/** The straw the flock in the barn lies in: drawn over the pictures (scenery.tsx BarnStraw). */
export function barnStraw(): SkPicture {
  return record((c) => {
    const r = rng(23);
    c.drawPath(path('M0 850Q100 815 210 842T430 832T660 846T880 830T1110 845T1350 830T1600 842V1000H0Z'), paint('#D2B36B'));
    for (let i = 0; i < 260; i++) {
      const x = r() * W, y = 838 + r() * 160, a = (r() - 0.5) * 1.1, l = 30 + r() * 46;
      const col = ['#F0D58A', '#E3C172', '#A98A4E'][Math.floor(r() * 3)]!;
      const x0 = Number(x.toFixed(0)), y0 = Number(y.toFixed(0));
      c.drawLine(x0, y0, x0 + Number((Math.cos(a) * l).toFixed(0)), y0 + Number((Math.sin(a) * l).toFixed(0)), strokePaint(col, 6));
    }
  });
}

/** The round window (page `frame: "window"`, scenery.tsx WindowFrame). */
export function windowFrame(): SkPicture {
  return record((c) => {
    const b = Skia.PathBuilder.Make();
    b.addPath(path(`M0 0H${W}V${H}H0Z`));
    b.addPath(path(`M${W / 2 - 720} ${H / 2}a720 470 0 1 0 1440 0a720 470 0 1 0 -1440 0Z`));
    b.setFillType(FillType.EvenOdd);
    c.drawPath(b.detach(), paint('#F3D9B1'));
    c.drawOval(Skia.XYWHRect(W / 2 - 720, H / 2 - 470, 1440, 940), strokePaint('#4B4453', 10));
    c.drawOval(Skia.XYWHRect(W / 2 - 742, H / 2 - 490, 1484, 980), strokePaint('#E2BE8C', 22, 0.8));
  });
}

/** The warm/cold diagram over the winter cluster (scenery.tsx WarmCold); the arrows go round in 36 s. */
export class WarmCold {
  private still: SkPicture;
  private arrows: SkPicture;
  constructor(private x: number, private y: number, private r: number) {
    this.still = record((c) => {
      c.translate(x, y);
      c.drawCircle(0, 0, r * 1.18, radial(0, 0, r * 1.18, [[0, '#F2604B', 0.38], [0.35, '#F7A24A', 0.36], [0.62, '#F6E3B0', 0.12], [0.86, '#7FB2E8', 0.42], [1, '#4A90D9', 0]]));
      const dash = strokePaint('#7FB2E8', r * 0.025, 0.8, StrokeCap.Butt);
      dash.setPathEffect(Skia.PathEffect.MakeDash([r * 0.06, r * 0.07], 0));
      c.drawCircle(0, 0, r * 1.02, dash);
      for (const [fx, fy] of [[-1.12, -0.5], [1.15, 0.42], [-0.62, 1.05], [0.7, -1.02]] as const) {
        c.save();
        c.translate(fx * r, fy * r);
        c.scale(r / 260, r / 260);
        const flake = path('M0-30V30M-26-15L26 15M-26 15L26-15');
        c.drawPath(flake, strokePaint('#FFFFFF', 15));
        c.drawPath(flake, strokePaint('#5E9BDB', 7));
        c.restore();
      }
    });
    this.arrows = record((c) => {
      const arrow = (from: number, to: number, a: number, b: number) => {
        const pt = (f: number, deg: number) => [Math.cos((deg * Math.PI) / 180) * f * r, Math.sin((deg * Math.PI) / 180) * f * r] as const;
        const [x0, y0] = pt(from, a), [x1, y1] = pt((from + to) / 2, (a + b) / 2), [x2, y2] = pt(to, b);
        const ang = Math.atan2(y2 - y1, x2 - x1), hl = r * 0.13;
        const head = `M${x2 + Math.cos(ang - 2.6) * hl} ${y2 + Math.sin(ang - 2.6) * hl}L${x2} ${y2}L${x2 + Math.cos(ang + 2.6) * hl} ${y2 + Math.sin(ang + 2.6) * hl}`;
        return { d: `M${x0} ${y0}Q${2 * x1 - (x0 + x2) / 2} ${2 * y1 - (y0 + y2) / 2} ${x2} ${y2}`, head };
      };
      const inA = arrow(1.02, 0.42, -40, 20), outA = arrow(0.42, 1.02, 140, 200);
      for (const [a, k] of [[inA, 'in'], [outA, 'out']] as const) {
        c.drawPath(path(a.d), strokePaint('#FFFFFF', r * 0.1, 0.85));
        c.drawPath(path(a.head), strokePaint('#FFFFFF', r * 0.1, 0.85));
        const g = strokePaint('#FFFFFF', r * 0.05);
        const [p0, p1] = k === 'in' ? [[r, -r * 0.6], [r * 0.4, r * 0.15]] : [[-r * 0.4, -r * 0.15], [-r, r * 0.6]];
        g.setShader(Skia.Shader.MakeLinearGradient(Skia.Point(p0[0]!, p0[1]!), Skia.Point(p1[0]!, p1[1]!),
          (k === 'in' ? ['#4A90D9', '#E5534B'] : ['#E5534B', '#4A90D9']).map((x) => Skia.Color(x)) as never, [0, 1], TileMode.Clamp));
        c.drawPath(path(a.d), g);
        c.drawPath(path(a.head), strokePaint(k === 'in' ? '#E5534B' : '#4A90D9', r * 0.05));
      }
    });
  }
  draw(c: SkCanvas, t: number, still: boolean): void {
    c.drawPicture(this.still);
    c.save();
    c.translate(this.x, this.y);
    // bk-spin turns the arrows' group (the flakes are outside it on the site; they stay put here too)
    c.rotate(still ? 0 : ((t / 36) * 360) % 360, 0, 0);
    c.drawPicture(this.arrows);
    c.restore();
  }
}

export const BLEND_NORMAL = BlendMode.SrcOver;
export const STAGE = { W, H, TAU };
