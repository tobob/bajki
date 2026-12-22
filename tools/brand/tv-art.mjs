#!/usr/bin/env node
/**
 * Apple TV icon (two parallax layers) and Top Shelf images for @react-native-tvos/config-tv: `node tools/brand/tv-art.mjs`.
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import CanvasKitInit from 'canvaskit-wasm/bin/full/canvaskit.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
globalThis.CanvasKit = await CanvasKitInit({});
const bundle = path.join(root, 'tools/.out/tv-art-bundle.mjs');
await build({
  entryPoints: [path.join(root, 'tools/preview/entry.ts')],
  bundle: true, format: 'esm', platform: 'node', outfile: bundle, logLevel: 'warning',
  tsconfig: path.join(root, 'tsconfig.json'),
  alias: { 'react-native-skia': path.join(root, 'tools/preview/skia-shim.mjs') },
  define: { __DEV__: 'false' },
  external: ['canvaskit-wasm'],
});
const m = await import(pathToFileURL(bundle).href);
const dir = path.join(root, 'assets/tv');
fs.mkdirSync(dir, { recursive: true });
const img = async (name, w, h, part, fit) => fs.writeFileSync(path.join(dir, name), await m.tvArt(w, h, part, fit));
for (const [name, w, h] of [['icon', 1280, 768], ['icon-small', 400, 240], ['icon-small@2x', 800, 480]]) {
  await img(`${name}-back.png`, w, h, 'back');
  await img(`${name}-front.png`, w, h, 'front', 1.15);
}
for (const [name, w, h] of [['top-shelf', 1920, 720], ['top-shelf@2x', 3840, 1440], ['top-shelf-wide', 2320, 720], ['top-shelf-wide@2x', 4640, 1440]]) {
  await img(`${name}.png`, w, h, 'all', 0.95);
}
console.log('assets/tv: icon layers and top shelf');
