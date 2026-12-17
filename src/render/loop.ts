/**
 * The frame loop of a moving picture: every ~33 ms (30 fps, like the site's animations) `draw(canvas, t)` is
 * recorded into an SkPicture that a `<Canvas><Picture picture={sv} /></Canvas>` shows. The loop runs on the JS
 * thread with requestAnimationFrame; it stops while the app is in the background or `paused`, and with `still`
 * (reduced motion) or `paused` it draws one frame only, with t = -1 (the draw picks its still moment). `version`
 * restarts the loop (a new page).
 */
import { useEffect, useInsertionEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { Skia, type SkCanvas, type SkPicture } from 'react-native-skia';

const FRAME_MS = 1000 / 30;

export type Draw = (c: SkCanvas, t: number) => void;

const EMPTY = (() => {
  const rec = Skia.PictureRecorder();
  rec.beginRecording(Skia.XYWHRect(0, 0, 1, 1));
  return rec.finishRecordingAsPicture();
})();

export function useSkiaLoop(draw: Draw, w: number, h: number, opts: { still?: boolean; paused?: boolean; version?: unknown } = {}): SharedValue<SkPicture> {
  const picture = useSharedValue<SkPicture>(EMPTY);
  const drawRef = useRef(draw);
  useInsertionEffect(() => {
    drawRef.current = draw;
  });
  const { still = false, paused = false, version } = opts;

  useEffect(() => {
    if (w < 1 || h < 1) return;
    const old: SkPicture[] = [];
    const bounds = Skia.XYWHRect(0, 0, w, h);
    const frame = (t: number) => {
      const rec = Skia.PictureRecorder();
      drawRef.current(rec.beginRecording(bounds), t);
      const p = rec.finishRecordingAsPicture();
      picture.value = p;
      // the UI thread may still show the last two; older ones go
      old.push(p);
      while (old.length > 3) old.shift()?.dispose?.();
    };
    if (still || paused) {
      frame(-1);
      return;
    }
    let raf = 0;
    let last = 0;
    let t0 = performance.now();
    let active = AppState.currentState === 'active';
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!active || now - last < FRAME_MS - 2) return;
      last = now;
      frame((now - t0) / 1000);
    };
    frame(0);
    raf = requestAnimationFrame(tick);
    let pausedAt = 0;
    const sub = AppState.addEventListener('change', (s) => {
      const on = s === 'active';
      if (on === active) return;
      // the page's clock does not run while the app is away
      if (!on) pausedAt = performance.now();
      else t0 += performance.now() - pausedAt;
      active = on;
    });
    return () => {
      cancelAnimationFrame(raf);
      sub.remove();
    };
  }, [w, h, still, paused, picture, version]);

  return picture;
}
