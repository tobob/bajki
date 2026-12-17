// react-native-skia for node (tools/preview): the same API on CanvasKit (WASM), via the package's web build.
import web from '../../node_modules/react-native-skia/lib/commonjs/skia/web/index.js';

export * from '../../node_modules/react-native-skia/lib/commonjs/skia/types/index.js';
let api = null;
export const Skia = new Proxy({}, { get: (_, k) => (api ??= web.JsiSkApi(globalThis.CanvasKit))[k] });
