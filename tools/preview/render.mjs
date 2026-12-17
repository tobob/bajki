#!/usr/bin/env node
/**
 * Off-device check of the picture renderer: draws book screens with the app's Skia code on CanvasKit (WASM) and
 * writes PNGs. `node tools/preview/render.mjs [book] [screen] [--w 1600 --h 1000] [--t 14] [--out dir]`
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import CanvasKitInit from 'canvaskit-wasm/bin/full/canvaskit.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const out = path.resolve(opt('--out', path.join(root, 'tools/.out/preview')));
fs.mkdirSync(out, { recursive: true });

globalThis.CanvasKit = await CanvasKitInit({});
const bundle = path.join(root, 'tools/.out/preview-bundle.mjs');
await build({
  entryPoints: [path.join(root, 'tools/preview/entry.ts')],
  bundle: true, format: 'esm', platform: 'node', outfile: bundle, logLevel: 'warning',
  tsconfig: path.join(root, 'tsconfig.json'),
  alias: { 'react-native-skia': path.join(root, 'tools/preview/skia-shim.mjs') },
  define: { __DEV__: 'false' },
  external: ['canvaskit-wasm'],
});
const m = await import(pathToFileURL(bundle).href);
const w = Number(opt('--w', 1600)), h = Number(opt('--h', 1000)), t = Number(opt('--t', 14));
let n = 0;
const t0 = Date.now();
for (const s of m.screens()) {
  if (pos[0] && s.book !== pos[0]) continue;
  if (pos[1] !== undefined && String(s.i) !== pos[1]) continue;
  const png = await m.render(s.book, s.i, w, h, t);
  fs.writeFileSync(path.join(out, `${s.book}-${String(s.i).padStart(2, '0')}.png`), png);
  n++;
}
console.log(`${n} screen(s) -> ${out} (${Date.now() - t0} ms)`);
