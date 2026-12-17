/**
 * The page's gentle particles on Skia, ported from pastelki frontend/src/bajki/sparkles.ts (same counts, seeds and
 * motions): fireflies that glow and wander, drifting pollen, slow snow, twinkling stars, falling petals, a little
 * dust; and the trail of golden pollen behind a flying bee covered in pollen. A pure function of time: nothing
 * flashes, every light fades in and out over seconds. Drawn in stage units (1600 × 1000), so the site's `u` is 1.
 */
import { BlurStyle, type SkColor, Skia, TileMode, type SkCanvas, type SkPaint } from 'react-native-skia';

import type { Sparkle } from '@/vendor/pastelki/bajki/book';

const TAU = Math.PI * 2;
const W = 1600, H = 1000;

interface P { x: number; y: number; s: number; ph: number; sp: number; k: number }

function seeded(n: number, seed: number): P[] {
  let s = seed >>> 0 || 7;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: n }, () => ({ x: r(), y: r(), s: r(), ph: r() * TAU, sp: 0.6 + r() * 0.8, k: r() }));
}

const COUNT: Record<Sparkle, number> = { fireflies: 16, pollen: 26, snow: 34, stars: 14, petals: 16, dust: 9, none: 0 };

const rgba = (r: number, g: number, b: number, a: number) => Float32Array.of(r / 255, g / 255, b / 255, Math.max(0, Math.min(1, a)));
const P0 = Skia.Paint();
P0.setAntiAlias(true);
const fillP = (col: SkColor): SkPaint => (P0.setShader(null), P0.setColor(col), P0);
const star = (x: number, y: number, r: number) =>
  Skia.Path.MakeFromSVGString(`M${x} ${y - r}Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y}Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r}Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y}Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z`)!;

export class Sparkles {
  private ps: P[];
  constructor(private kind: Sparkle, seed = 3, private anchor = { x: 0.5, y: 0.7 }) {
    this.ps = seeded(COUNT[kind], seed);
  }

  /** Draw frame t (seconds) over the 1600 × 1000 stage. */
  draw(c: SkCanvas, t: number): void {
    const w = W, h = H, u = 1;
    for (const p of this.ps) {
      switch (this.kind) {
        case 'fireflies': {
          const x = (p.x + 0.05 * Math.sin(t * 0.13 * p.sp + p.ph) + 0.03 * Math.sin(t * 0.31 + p.ph * 2)) * w;
          const y = (0.38 + p.y * 0.55 + 0.04 * Math.cos(t * 0.17 * p.sp + p.ph)) * h;
          const a = 0.15 + 0.75 * Math.max(0, Math.sin(t * 0.7 * p.sp + p.ph)) ** 2;
          const r = (10 + 8 * p.s) * u;
          P0.setShader(Skia.Shader.MakeRadialGradient(Skia.Point(x, y), r * 2.6, [rgba(255, 246, 190, a), rgba(246, 225, 120, a * 0.55), rgba(246, 225, 120, 0)], [0, 0.3, 1], TileMode.Clamp));
          c.drawCircle(x, y, r * 2.6, P0);
          P0.setShader(null);
          break;
        }
        case 'pollen': {
          const x = ((((p.x + t * 0.008 * p.sp) % 1) + 1) % 1) * w + Math.sin(t * 0.5 + p.ph) * 8 * u;
          const y = ((((p.y - t * 0.006 * p.sp) % 1) + 1) % 1) * h;
          c.drawCircle(x, y, (4.5 + 4.5 * p.s) * u, fillP(rgba(250, 214, 92, 0.5 + 0.4 * Math.sin(t * 0.6 + p.ph) ** 2)));
          break;
        }
        case 'snow': {
          const y = ((((p.y + t * 0.018 * p.sp) % 1) + 1) % 1) * (h * 1.05) - h * 0.025;
          const x = p.x * w + Math.sin(t * 0.4 * p.sp + p.ph) * 22 * u;
          c.drawCircle(x, y, (4 + 6 * p.s) * u, fillP(rgba(255, 255, 255, 0.65 + 0.3 * p.s)));
          break;
        }
        case 'stars': {
          const x = p.x * w, y = p.y * h * 0.55;
          const a = Math.max(0, Math.sin(t * 0.45 * p.sp + p.ph)) ** 3;
          if (a < 0.02) break;
          const r = (9 + 9 * p.s) * u * (0.7 + 0.3 * a);
          c.drawPath(star(x, y, r), fillP(rgba(255, 248, 214, 0.9 * a)));
          break;
        }
        case 'petals': {
          const y = ((((p.y + t * 0.02 * p.sp) % 1) + 1) % 1) * (h * 1.1) - h * 0.05;
          const x = p.x * w + Math.sin(t * 0.35 * p.sp + p.ph) * 40 * u;
          const r = (8 + 6 * p.s) * u;
          c.save();
          c.translate(x, y);
          c.rotate(((t * 0.4 * (p.k - 0.5) + p.ph) * 180) / Math.PI, 0, 0);
          c.scale(1, 0.55 + 0.35 * Math.sin(t * 0.9 * p.sp + p.ph));
          c.drawOval(Skia.XYWHRect(-r, -r * 0.62, r * 2, r * 1.24), fillP(p.k < 0.5 ? rgba(248, 202, 218, 0.9) : rgba(253, 235, 241, 0.95)));
          c.restore();
          break;
        }
        case 'dust': {
          const life = 3 + 1.5 * p.s, q = ((((t * 0.9 + p.ph * 3) % life) + life) % life) / life;
          const x = (this.anchor.x + (p.x - 0.5) * 0.12 + Math.sin(t * 0.8 + p.ph) * 0.01) * w;
          const y = (this.anchor.y - q * 0.16) * h;
          c.drawCircle(x, y, (5 + 4 * p.s) * u, fillP(rgba(176, 140, 92, Math.sin(Math.PI * q) * 0.75)));
          break;
        }
        case 'none':
          return;
      }
    }
  }
}

/** A picture's position over time (stage px: centre of the pollen on its body), or null while it is not drawn. */
export type PosAt = (t: number) => { x: number; y: number } | null;

const TRAIL_STEP = 0.07;
const TRAIL_LIFE = 1.8;
const GLOW = Skia.Paint();
GLOW.setAntiAlias(true);

/** The trail of a flying bee covered in pollen (sparkles.ts PollenTrail), in stage px. */
export class PollenTrail {
  private cache: Map<number, { x: number; y: number } | null>[];
  constructor(private bees: PosAt[]) {
    this.cache = bees.map(() => new Map());
  }

  private at(b: number, i: number) {
    const c = this.cache[b]!;
    if (!c.has(i)) {
      if (c.size > 4000) c.clear();
      c.set(i, this.bees[b]!(i * TRAIL_STEP));
    }
    return c.get(i)!;
  }

  draw(c: SkCanvas, t: number): void {
    for (let b = 0; b < this.bees.length; b++) {
      const iMax = Math.floor(t / TRAIL_STEP), iMin = Math.max(1, Math.ceil((t - TRAIL_LIFE) / TRAIL_STEP));
      for (let i = iMin; i <= iMax; i++) {
        const p = this.at(b, i), q = this.at(b, i - 1);
        if (!p || !q) continue;
        const speed = Math.hypot(p.x - q.x, p.y - q.y) / TRAIL_STEP;
        if (speed < 30) continue;
        const age = t - i * TRAIL_STEP, u = age / TRAIL_LIFE;
        let hh = (i * 2654435761 + b * 97) >>> 0;
        const r = () => ((hh = (hh * 1664525 + 1013904223) >>> 0) / 4294967296);
        const jx = (r() - 0.5) * 30, jy = (r() - 0.5) * 24, size = 6 + r() * 6, ph = r() * TAU, kind = r();
        const x = p.x + jx + Math.sin(age * 2.2 + ph) * 6;
        const y = p.y + jy + 22 * age;
        const a = (1 - u) ** 1.3 * (0.6 + 0.4 * Math.sin(age * 5 + ph) ** 2);
        if (a < 0.03) continue;
        const col = kind < 0.6 ? [246, 186, 48] : kind < 0.82 ? [255, 240, 180] : [242, 150, 190];
        // a soft golden glow round every speck (the site's canvas shadowBlur 10)
        GLOW.setColor(rgba(255, 205, 70, a * 0.9));
        GLOW.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 5, true));
        if (kind < 0.35) {
          const R = size * 2.1 * (0.8 + 0.2 * Math.sin(age * 4 + ph));
          const s = star(x, y, R);
          c.drawPath(s, GLOW);
          c.drawPath(s, fillP(rgba(col[0]!, col[1]!, col[2]!, a)));
        } else {
          c.drawCircle(x, y, size * 0.6, GLOW);
          c.drawCircle(x, y, size * 0.6, fillP(rgba(col[0]!, col[1]!, col[2]!, a)));
        }
      }
    }
  }
}
