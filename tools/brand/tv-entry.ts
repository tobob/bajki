// Apple TV brand assets (tools/brand/tv.mjs): the app icon's night meadow and Bob asleep in his nest, as the
// layered tvOS icon (back = the sky and meadow, front = Bob and the nest) and the wide Top Shelf images.
import { bookArt } from '@/content';
import { NEST } from '@/reader/end';
import { PageRenderer } from '@/render/page';
import { Skia } from 'react-native-skia';

const T = 2;
function scene(withBob: boolean, bobScale = 1.25) {
  const k = bobScale;
  const y = 0.5 - 0.2 * (k - 1);
  const nest = { picture: NEST, x: 0.5, y: y + 0.05 * k + 0.04, k };
  const layers = withBob ? [nest, { picture: 'bazant', x: 0.5, y: y + 0.04, k: k * 0.85, anim: ['sleep'] }, { ...nest, front: 60 }] : [];
  return new PageRenderer({ background: 'meadow-night', sparkles: 'none', layers } as never, bookArt('bob-i-jajeczko'), 3);
}

/** the night meadow, no Bob (the icon's back layer) */
export function back(w: number, h: number) {
  const surface = Skia.Surface.MakeOffscreen(w, h)!;
  const c = surface.getCanvas();
  c.clear(Skia.Color('#141127'));
  scene(false).draw(c, T, w, h, true);
  surface.flush();
  return surface.makeImageSnapshot().encodeToBytes();
}

/**
 * Bob asleep in his nest on transparent (the icon's front layer), or on the meadow (`onMeadow`, the Top Shelf).
 * `size` = the height of Bob's square as a share of the image, `cx` = its centre across.
 */
export function bob(w: number, h: number, opts: { size?: number; cx?: number; cy?: number; onMeadow?: boolean; zoom?: number } = {}) {
  const surface = Skia.Surface.MakeOffscreen(w, h)!;
  const c = surface.getCanvas();
  c.clear(opts.onMeadow ? Skia.Color('#141127') : Skia.Color('transparent'));
  if (opts.onMeadow) scene(false).draw(c, T, w, h, true);
  const px = h * (opts.size ?? 0.9);
  const unit = 1000 / (opts.zoom ?? 1); // the stage square around Bob (as tools/preview/entry.ts icon())
  c.save();
  c.translate(w * (opts.cx ?? 0.5) - px / 2, h * (opts.cy ?? 0.5) - px / 2);
  c.scale(px / unit, px / unit);
  c.translate(-(800 - unit / 2), -(500 - unit / 2) - 115 / (opts.zoom ?? 1));
  scene(true, 0.9).layers(c, T);
  c.restore();
  surface.flush();
  return surface.makeImageSnapshot().encodeToBytes();
}

/** the whole picture: the meadow with Bob asleep in his nest (the Top Shelf), laid out by the page renderer */
export function shelf(w: number, h: number) {
  const surface = Skia.Surface.MakeOffscreen(w, h)!;
  const c = surface.getCanvas();
  c.clear(Skia.Color('#141127'));
  scene(true, 1.25).draw(c, T, w, h, true);
  surface.flush();
  return surface.makeImageSnapshot().encodeToBytes();
}
