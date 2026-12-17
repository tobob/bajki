#!/usr/bin/env node
/**
 * Apple TV icon layers and Top Shelf images (the @react-native-tvos/config-tv plugin's `appleTVImages` in app.json),
 * drawn with the app's own renderer like the phone icon: `node tools/brand/tv.mjs` -> assets/images/tv/.
 * Sizes are Apple's exact ones (wrong sizes fail at App Store upload).
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import CanvasKitInit from 'canvaskit-wasm/bin/full/canvaskit.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
globalThis.CanvasKit = await CanvasKitInit({});
const bundle = path.join(root, 'tools/.out/tv-bundle.mjs');
await build({
  entryPoints: [path.join(root, 'tools/brand/tv-entry.ts')],
  bundle: true, format: 'esm', platform: 'node', outfile: bundle, logLevel: 'warning',
  tsconfig: path.join(root, 'tsconfig.json'),
  alias: { 'react-native-skia': path.join(root, 'tools/preview/skia-shim.mjs') },
  define: { __DEV__: 'false' },
  external: ['canvaskit-wasm'],
});
const m = await import(pathToFileURL(bundle).href);
const dir = path.join(root, 'assets/images/tv');
fs.mkdirSync(dir, { recursive: true });
const img = async (name, bytes) => fs.writeFileSync(path.join(dir, name), await bytes);

for (const [name, w, h] of [['icon', 1280, 768], ['icon-small', 400, 240], ['icon-small@2x', 800, 480]]) {
  await img(`${name}-back.png`, m.back(w, h));
  await img(`${name}-front.png`, m.bob(w, h, { size: 0.92, zoom: 2.2, cy: 0.42 }));
}
for (const [name, w, h] of [['top-shelf', 1920, 720], ['top-shelf@2x', 3840, 1440], ['top-shelf-wide', 2320, 720], ['top-shelf-wide@2x', 4640, 1440]]) {
  await img(`${name}.png`, m.bob(w, h, { size: 0.9, zoom: 1.7, cx: 0.66, cy: 0.42, onMeadow: true }));
}
console.log('assets/images/tv: icon layers (3 sizes), top shelf (4 sizes)');
