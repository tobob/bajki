#!/usr/bin/env node
/**
 * App icon, Android adaptive layers and splash image, drawn with the app's own renderer (tools/preview) from the
 * library drawings `bazant` and `gniazdo-bazanta` on the night meadow: `node tools/brand/icons.mjs`. Bob asleep in his nest (Bob 2026-12-17).
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import CanvasKitInit from 'canvaskit-wasm/bin/full/canvaskit.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
globalThis.CanvasKit = await CanvasKitInit({});
const bundle = path.join(root, 'tools/.out/icons-bundle.mjs');
await build({
  entryPoints: [path.join(root, 'tools/preview/entry.ts')],
  bundle: true, format: 'esm', platform: 'node', outfile: bundle, logLevel: 'warning',
  tsconfig: path.join(root, 'tsconfig.json'),
  alias: { 'react-native-skia': path.join(root, 'tools/preview/skia-shim.mjs') },
  define: { __DEV__: 'false' },
  external: ['canvaskit-wasm'],
});
const m = await import(pathToFileURL(bundle).href);
const img = (name, bytes) => fs.writeFileSync(path.join(root, 'assets/images', name), bytes);
img('icon.png', await m.icon(1024, { bobScale: 1.95 }));
img('android-icon-background.png', await m.icon(1024, { bobScale: 0.001 }));
img('android-icon-foreground.png', await m.icon(1024, { layersOnly: true, bobScale: 1.1 }));
img('splash-icon.png', await m.splash(1024, { nest: 0.8, sky: 1.5 }));
img('splash-icon-android.png', await m.splash(1024, { nest: 0.56, sky: 0.85 }));
console.log('assets/images: icon, android-icon-background/-foreground, splash-icon');
