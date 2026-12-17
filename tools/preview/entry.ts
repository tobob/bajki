// Renders every screen of every bundled book to PNG (tools/preview/render.mjs), with the app's own renderer.
import { BOOK_LIST, bookArt } from '@/content';
import { endScene, NEST } from '@/reader/end';
import { PageRenderer, STILL_T } from '@/render/page';
import { Skia } from 'react-native-skia';

export function screens() {
  return BOOK_LIST.flatMap((b) => {
    const scenes = [b.cover, ...b.pages, endScene(b)];
    return scenes.map((scene, i) => ({ book: b.slug, i, scene }));
  });
}

export function render(book: string, i: number, w: number, h: number, t = STILL_T): Promise<Uint8Array> | Uint8Array {
  const b = BOOK_LIST.find((x) => x.slug === book)!;
  const scenes = [b.cover, ...b.pages, endScene(b)];
  const page = new PageRenderer(scenes[i]!, bookArt(book), i + 1);
  const surface = Skia.Surface.MakeOffscreen(w, h)!;
  const c = surface.getCanvas();
  c.clear(Skia.Color('white'));
  page.draw(c, t, w, h, false);
  surface.flush();
  return surface.makeImageSnapshot().encodeToBytes();
}

/**
 * The app icon (tools/brand/icons.mjs): Bob asleep in his nest under the night sky (Bob 2026-12-17), square, laid out
 * like the „Dobranoc” end screen (src/reader/end.ts): the nest behind, Bob asleep, the nest's front over him.
 * `layersOnly` = transparent, Bob and the nest only.
 */
export function icon(px: number, opts: { layersOnly?: boolean; bobScale?: number } = {}): Promise<Uint8Array> | Uint8Array {
  const k = opts.bobScale ?? 1.25;
  const y = 0.5 - 0.2 * (k - 1);
  const nest = { picture: NEST, x: 0.5, y: y + 0.05 * k + 0.04, k };
  const scene = {
    background: 'meadow-night',
    sparkles: 'none',
    layers: [nest, { picture: 'bazant', x: 0.5, y: y + 0.04, k: k * 0.85, anim: ['sleep'] }, { ...nest, front: 60 }],
  } as never;
  const page = new PageRenderer(scene, bookArt('bob-i-jajeczko'), 3);
  const surface = Skia.Surface.MakeOffscreen(px, px)!;
  const c = surface.getCanvas();
  c.clear(opts.layersOnly ? Skia.Color('transparent') : Skia.Color('#141127'));
  if (opts.layersOnly) {
    // the stage square around Bob (x 800, the middle of his body)
    const size = 1000 / 1.0;
    c.save();
    c.scale(px / size, px / size);
    c.translate(-(800 - size / 2), -(500 - size / 2) - 115);
    page.layers(c, 2);
    c.restore();
  } else page.draw(c, 2, px, px, true);
  surface.flush();
  return surface.makeImageSnapshot().encodeToBytes();
}
