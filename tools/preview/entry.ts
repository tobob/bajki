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
    const size = 820 / Math.sqrt(k); // bigger k = Bob bigger in the adaptive icon (Bob 2026-12-17)
    c.save();
    c.scale(px / size, px / size);
    c.translate(-(800 - size / 2), -(500 - size / 2) - 115);
    page.layers(c, 2);
    c.restore();
  } else page.draw(c, 2, px, px, true);
  surface.flush();
  return surface.makeImageSnapshot().encodeToBytes();
}

/**
 * The splash image (tools/brand/icons.mjs, Bob 2026-12-17): Bob asleep in his nest under a crescent moon and a few
 * soft stars, on a transparent square that sits on the splash's night colour (app.json). Everything stays inside the
 * middle circle (Android 12+ masks the splash icon to a circle of 2/3 of its side).
 */
export function splash(px: number, opts: { nest?: number; sky?: number } = {}): Promise<Uint8Array> | Uint8Array {
  // nest = the nest's width as a share of the side (Bob 2026-12-17: Bob fills most of the splash); sky = moon and stars scale
  const nestW = opts.nest ?? 0.42, sky = opts.sky ?? 1;
  const surface = Skia.Surface.MakeOffscreen(px, px)!;
  const c = surface.getCanvas();
  c.clear(Skia.Color('transparent'));
  const u = px / 100;
  const paint = (color: string, a = 1) => {
    const p = Skia.Paint();
    p.setAntiAlias(true);
    p.setColor(Skia.Color(color));
    p.setAlphaf(a);
    return p;
  };
  // a soft glow round the moon, then the crescent (a disc minus a disc)
  const mx = (50 + 12 * sky) * u, my = (50 - 19 * sky - (nestW - 0.42) * 25) * u, mr = 5.6 * u * Math.min(sky, 1.2);
  const glow = paint('#FFF6D6');
  glow.setShader(Skia.Shader.MakeRadialGradient({ x: mx, y: my }, mr * 2.6, [Skia.Color('rgba(255, 246, 214, 0.22)'), Skia.Color('rgba(255, 246, 214, 0)')], [0, 1], 0));
  c.drawCircle(mx, my, mr * 2.6, glow);
  const moon = Skia.PathBuilder.Make();
  moon.addCircle(mx, my, mr);
  const bite = Skia.PathBuilder.Make();
  bite.addCircle(mx + mr * 0.55, my - mr * 0.32, mr * 0.86);
  const crescent = Skia.Path.MakeFromOp(moon.detach(), bite.detach(), 0 /* difference */);
  if (crescent) c.drawPath(crescent, paint('#FFF6D6'));
  // a few stars: four-point sparkles and dots, soft
  const stars: [number, number, number][] = [[37, 28, 1.3], [48, 21, 0.9], [29, 40, 0.7], [73, 44, 0.9], [51, 32, 0.6], [42, 35, 0.5]];
  for (const [x0, y0, r] of stars) {
    const x = 50 + (x0 - 50) * sky, y = 50 + (y0 - 50) * sky - (nestW - 0.42) * 25;
    const b = Skia.PathBuilder.Make();
    const cx = x * u, cy = y * u, R = r * 1.6 * u, w = r * 0.35 * u;
    b.moveTo(cx, cy - R).quadTo(cx + w, cy - w, cx + R, cy).quadTo(cx + w, cy + w, cx, cy + R).quadTo(cx - w, cy + w, cx - R, cy).quadTo(cx - w, cy - w, cx, cy - R).close();
    c.drawPath(b.detach(), paint('#F3EEFF', 0.85));
  }
  // Bob asleep in his nest, as on the icon and the „Dobranoc” page
  const nest = { picture: NEST, x: 0.5, y: 0.59, k: 1 };
  const scene = {
    background: 'meadow-night',
    sparkles: 'none',
    layers: [nest, { picture: 'bazant', x: 0.5, y: 0.54, k: 0.85, anim: ['sleep'] }, { ...nest, front: 60 }],
  } as never;
  const page = new PageRenderer(scene, bookArt('bob-i-jajeczko'), 3);
  // Bob in his nest (stage 800, 575) at 50 % across, 60 % down; the nest about 42 % of the side wide
  const k = (px * nestW) / 380;
  c.save();
  c.translate(px * 0.5, px * (0.6 + (nestW - 0.42) * 0.05));
  c.scale(k, k);
  c.translate(-800, -575);
  page.layers(c, 2);
  c.restore();
  surface.flush();
  return surface.makeImageSnapshot().encodeToBytes();
}

/**
 * Apple TV art (tools/brand/tv-art.mjs): the icon's night sky and Bob asleep in his nest on a landscape canvas.
 * `back` = sky only (opaque), `front` = Bob and the nest on transparency (the icon's parallax layer), `all` = both.
 * `fit` = the nest's width as a share of the canvas height.
 */
export function tvArt(w: number, h: number, part: 'back' | 'front' | 'all', fit = 1): Promise<Uint8Array> | Uint8Array {
  const nest = { picture: NEST, x: 0.5, y: 0.59, k: 1 };
  const scene = (layers: unknown[]) => new PageRenderer({ background: 'meadow-night', sparkles: 'none', layers } as never, bookArt('bob-i-jajeczko'), 3);
  const surface = Skia.Surface.MakeOffscreen(w, h)!;
  const c = surface.getCanvas();
  c.clear(Skia.Color(part === 'front' ? 'transparent' : '#141127'));
  if (part !== 'front') scene([]).draw(c, 2, w, h, true);
  if (part !== 'back') {
    const k = (h * fit) / 380; // the nest is about 380 stage units wide
    c.save();
    c.translate(w / 2, h * 0.52);
    c.scale(k, k);
    c.translate(-800, -545);
    scene([nest, { picture: 'bazant', x: 0.5, y: 0.54, k: 0.85, anim: ['sleep'] }, { ...nest, front: 60 }]).layers(c, 2);
    c.restore();
  }
  surface.flush();
  return surface.makeImageSnapshot().encodeToBytes();
}
