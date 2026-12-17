/**
 * One animated picture of a book on Skia: the native counterpart of pastelki frontend/src/bajki/Picture.tsx +
 * video/scene.ts `render`. The page becomes the channel engine's project with the site's own code (vendored
 * bajki/stage.ts `pageProject`, bajki/film.ts `filmProject`); every frame asks the same engine (video/anims.ts
 * `layerPose`) where each picture is and how its parts move, and draws: background (scenery.ts), pictures (art.ts)
 * with their soft ground shadows, the barn's straw, the warm/cold diagram, the particles (sparkles.ts), the round
 * window. Time is the page's own clock (seconds since it opened), wrapped at LOOP like on the site.
 */
import { ClipOp, Skia, TileMode, type SkCanvas, type SkPaint, type SkPicture } from 'react-native-skia';

import { backgroundOf, sparklesOf, type BookScene, type Pic } from '@/vendor/pastelki/bajki/book';
import { filmFrame, filmKey, filmProject, stroll, type FilmFile } from '@/vendor/pastelki/bajki/film';
import { combOf, cropFocus, H, LOOP, pageProject, STANDARD, W } from '@/vendor/pastelki/bajki/stage';
import { layerPose } from '@/vendor/pastelki/video/anims';
import { WINGS, type Layer, type Project } from '@/vendor/pastelki/video/model';

import { artOf, drawArt, type Art } from './art';
import { barnStraw, Scenery, WarmCold, windowFrame } from './scenery';
import { PollenTrail, Sparkles } from './sparkles';

/** where a still picture is taken: after every entrance (walks, flights) has ended (Picture.tsx STILL_T) */
export const STILL_T = 14;

export interface PageArt {
  /** slug -> picture (the engine wants a URL per picture; the app's "URL" is `pic:<slug>`) */
  pics: Record<string, Pic>;
  /** `pic:<slug>` -> markup */
  svgs: Map<string, string>;
  film: FilmFile | null;
}

const shadowPaint = (() => {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  const c = (a: number) => Float32Array.of(0x4b / 255, 0x44 / 255, 0x53 / 255, a) as unknown as number;
  p.setShader(Skia.Shader.MakeRadialGradient(Skia.Point(0, 0), 1, [c(0.34), c(0.22), c(0)] as never, [0, 0.55, 1], TileMode.Clamp));
  return p;
})();
const layerAlpha = new Map<number, SkPaint>();
const alphaOf = (a: number) => {
  const k = Math.round(a * 100);
  let p = layerAlpha.get(k);
  if (!p) {
    p = Skia.Paint();
    p.setAlphaf(k / 100);
    layerAlpha.set(k, p);
  }
  return p;
};

let straw: SkPicture | null = null;
let windowPic: SkPicture | null = null;

interface Mounted { layer: Layer; art: Art | null }

export class PageRenderer {
  readonly project: Project;
  readonly mounted: Mounted[];
  private scenery: Scenery | null;
  private sparkles: Sparkles;
  private trail: PollenTrail | null;
  private warm: WarmCold | null;
  private shot: FilmFile['shots'][string] | undefined;
  private zero: number;

  constructor(readonly scene: BookScene, art: PageArt, readonly seed: number) {
    this.shot = scene.film ? art.film?.shots[filmKey(scene.film)] : undefined;
    this.project = this.shot ? filmProject(this.shot, art.film!, art.pics, art.svgs, `p${seed}`) : pageProject(scene, art.pics, art.svgs, `p${seed}`);
    this.zero = this.shot?.t ?? 0;
    this.mounted = this.project.layers.map((layer) => {
      const svg = layer.svg ?? art.svgs.get(art.pics[layer.slug]?.svg ?? '');
      return { layer, art: svg ? artOf(svg, layer.slug in WINGS) : null };
    });
    this.scenery = this.shot ? null : new Scenery({ id: backgroundOf(scene.background), seed: (seed % 5) + 1, comb: combOf(scene), light: scene.sky_light !== false, indoors: scene.indoors });
    const l0 = scene.layers.find((x) => x.anim?.includes('sweep')) ?? scene.layers[0];
    const anchor = l0 ? { x: l0.x, y: Math.min(0.95, l0.y + (STANDARD * l0.k * 0.3) / H) } : { x: 0.5, y: 0.7 };
    this.sparkles = new Sparkles(sparklesOf(scene.sparkles), seed * 7 + 3, anchor);
    // flying bees covered in pollen leave a trail of golden sparkles (Picture.tsx)
    const rig = new Set<string>();
    const bees = scene.layers.flatMap((l, i) => {
      const layer = (l.pollen ?? 0) > 0 && (l.anim ?? []).some((w) => w.startsWith('fly')) && this.project.layers.find((x) => x.id === `${this.project.id}-${i}`);
      return layer ? [(t: number) => {
        const s = layerPose(layer, t, this.project, rig);
        return s.visible ? { x: s.x, y: s.y - layer.size * s.k * 0.3 } : null;
      }] : [];
    });
    this.trail = bees.length ? new PollenTrail(bees) : null;
    const s0 = scene.layers[0];
    this.warm = scene.schema === 'warm-cold' && s0 ? new WarmCold(s0.x * W, s0.y * H, STANDARD * s0.k * 0.47) : null;
  }

  /** The part of the stage shown in a frame of this shape (width / height), in stage units. */
  viewBox(aspect: number): { x: number; y: number; w: number; h: number } {
    if (this.shot) return filmFrame(this.scene.film!, aspect, this.shot.width, this.shot.height);
    if (aspect >= W / H) {
      // wider than 16:10 (never laid out so; just in case): the whole stage, cut top and bottom
      const h = W / aspect;
      return { x: 0, y: (H - h) / 2, w: W, h };
    }
    const w = H * aspect;
    return { x: cropFocus(this.scene, aspect) * (W - w), y: 0, w, h: H };
  }

  /** Draw the page at its time `t` (seconds since it opened) into a w × h px frame. */
  draw(c: SkCanvas, t: number, w: number, h: number, still: boolean): void {
    const vb = this.viewBox(w / h);
    const k = w / vb.w;
    const tt = t % LOOP;
    c.save();
    c.clipRect(Skia.XYWHRect(0, 0, w, h), ClipOp.Intersect, true);
    c.scale(k, k);
    c.translate(-vb.x, -vb.y);
    const p = this.project;
    if (this.scenery) this.scenery.draw(c, tt, still);
    else if (p.background && p.background !== 'none') c.drawRect(Skia.XYWHRect(vb.x - 2, vb.y - 2, vb.w + 4, vb.h + 4), solid(p.background));
    if (this.shot) stroll(p, this.shot, `p${this.seed}`, this.zero + tt);
    this.layers(c, this.zero + tt);
    if (!this.shot && this.scene.indoors === 'barn') c.drawPicture((straw ??= barnStraw()));
    this.warm?.draw(c, tt, still);
    if (this.shot) {
      // the particles cover the frame (the site's canvas over the box)
      c.save();
      c.translate(vb.x, vb.y);
      c.scale(vb.w / W, vb.h / H);
      this.sparkles.draw(c, tt);
      c.restore();
    } else this.sparkles.draw(c, tt);
    this.trail?.draw(c, tt);
    if (this.scene.frame === 'window') c.drawPicture((windowPic ??= windowFrame()));
    c.restore();
  }

  /** Only the pictures (no background, particles or overlays), at the page's time `t`, in stage units. */
  layers(c: SkCanvas, t: number): void {
    const p = this.project;
    for (const m of this.mounted) {
      const l = m.layer;
      if (!m.art) continue;
      const s = layerPose(l, t, p, m.art.rig);
      if (l.hidden || !s.visible || s.opacity <= 0.001 || s.k <= 0.0001) continue;
      const unit = (l.size * s.k) / 100;
      const half = (l.size * s.k * s.sy) / 2;
      if (l.shadow) this.shadow(c, m.art, l, s.x, s.y, s.k, s.sx, s.face, s.opacity);
      c.save();
      // scene.ts: translate(x, y - half) rotate(rot) translate(0, half) scale(unit·face·sx, unit·sy) translate(-50, -100)
      c.translate(s.x, s.y - half);
      if (s.rot) c.rotate(s.rot, 0, 0);
      c.translate(0, half);
      c.scale(unit * s.face * s.sx, unit * s.sy);
      c.translate(-50, -100);
      const layered = s.opacity < 0.999;
      if (layered) c.saveLayer(alphaOf(s.opacity), null, null);
      drawArt(c, m.art, s.parts, s.face);
      if (layered) c.restore();
      c.restore();
    }
  }

  /** The soft contact shadow on the ground under the feet (scene.ts contactShadow). */
  private shadow(c: SkCanvas, art: Art, l: Layer, x: number, y: number, k: number, sx: number, face: number, opacity: number): void {
    const e = art.extent;
    const unit = (l.size * k) / 100;
    const ground = Math.max(y, l.y);
    const hh = Math.min(1, Math.max(0, (ground - y) / Math.max(1, l.size * 1.2)));
    const w = e.width * unit * 0.46 * (1 - 0.45 * hh) * Math.min(1.25, Math.max(0.8, sx));
    const cx = x + (e.x + e.width / 2 - 50) * unit * face;
    const cy = ground + (e.y + e.height - 100) * unit;
    const o = Math.min(2, l.shadow ?? 0) * opacity * (1 - 0.7 * hh);
    if (o < 0.01 || w < 0.5) return;
    c.save();
    c.translate(cx, cy);
    c.scale(w, Math.max(2, w * 0.16));
    if (o < 0.999) c.saveLayer(alphaOf(Math.min(1, o)), null, null);
    c.drawCircle(0, 0, 1, shadowPaint);
    if (o < 0.999) c.restore();
    c.restore();
  }
}

const solids = new Map<string, SkPaint>();
function solid(col: string): SkPaint {
  let p = solids.get(col);
  if (!p) {
    p = Skia.Paint();
    p.setColor(Skia.Color(col));
    solids.set(col, p);
  }
  return p;
}
