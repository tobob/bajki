/**
 * The frame loop of a moving picture: every ~33 ms (30 fps, like the site's animations) `draw(canvas, t)` is
 * recorded into an SkPicture that a `<Canvas><Picture picture={sv} /></Canvas>` shows. The loop runs on the JS
 * thread with requestAnimationFrame; it stops while the app is in the background or `paused`, and with `still`
 * (reduced motion) or `paused` it draws one frame only, with t = -1 (the draw picks its still moment). `version`
 * restarts the loop (a new page). A frame that throws is skipped (never the loop), and a watchdog restarts the frame
 * chain if no frame came for a second while the app is in front. `kick` (optional, stable) is handed a function that draws a frame
 * right now, without waiting for the next tick: a new page shows its first frame in the same commit that brought it
 * (a page turn used to wait up to a whole tick, 33 ms, plus the next requestAnimationFrame, for it).
 */
import { useEffect, useInsertionEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { Skia, type SkCanvas, type SkPicture } from 'react-native-skia';

const FRAME_MS = 1000 / 30;
/** how long a replaced frame is kept before it is freed (far beyond any UI-thread lag) */
const RETAIN_MS = 3000;

export type Draw = (c: SkCanvas, t: number) => void;

const EMPTY = (() => {
  const rec = Skia.PictureRecorder();
  rec.beginRecording(Skia.XYWHRect(0, 0, 1, 1));
  return rec.finishRecordingAsPicture();
})();

export function useSkiaLoop(
  draw: Draw,
  w: number,
  h: number,
  opts: { still?: boolean; paused?: boolean; version?: unknown; kick?: (now: (() => void) | null) => void } = {},
): SharedValue<SkPicture> {
  const picture = useSharedValue<SkPicture>(EMPTY);
  const drawRef = useRef(draw);
  useInsertionEffect(() => {
    drawRef.current = draw;
  });
  const { still = false, paused = false, version, kick } = opts;

  useEffect(() => {
    if (w < 1 || h < 1) return;
    const old: [SkPicture, number][] = [];
    const bounds = Skia.XYWHRect(0, 0, w, h);
    let drawnAt = performance.now();
    const frame = (t: number) => {
      drawnAt = performance.now();
      const rec = Skia.PictureRecorder();
      try {
        drawRef.current(rec.beginRecording(bounds), t);
      } catch (e) {
        // a frame that failed to draw must never stop the picture: show what was drawn, try again next frame
        if (__DEV__) console.warn('picture frame failed', e);
      }
      const p = rec.finishRecordingAsPicture();
      picture.value = p;
      // Old frames are freed late, never while the UI thread may still read them. The Canvas reads this shared value
      // on the UI thread, which can lag the JS loop (a busy UI frame, a page's fade, a gesture): a frame disposed
      // three frames later was sometimes still the one it read ("Attempted to access a disposed object"), the
      // Canvas kept the property unset and the picture stood still (Bob, 1.0.2). Now a frame goes RETAIN_MS after
      // it was replaced, and a stopped loop leaves its frames to the garbage collector.
      old.push([p, performance.now()]);
      const cut = performance.now() - RETAIN_MS;
      while (old.length > 1 && old[1]![1] < cut) old.shift()![0].dispose?.();
    };
    if (still || paused) {
      frame(-1);
      return;
    }
    let raf = 0;
    let last = 0;
    let t0 = performance.now();
    // Only the background stops the clock. At launch iOS often says "inactive" (and an iPad longer: its window scene
    // becomes active later); a loop that started then used to wait for "active" with pausedAt = 0, and the catch-up
    // added the whole time since boot to t0: t stayed negative, every frame drew the still pose (Bob on iPad, 2026-12-17)
    let active = AppState.currentState !== 'background';
    let pausedAt = active ? 0 : performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!active || now - last < FRAME_MS - 2) return;
      last = now;
      frame(Math.max(0, (now - t0) / 1000));
    };
    frame(0);
    raf = requestAnimationFrame(tick);
    // a frame now (a new page): the next tick then keeps the 30 fps pace from here
    kick?.(() => {
      if (!active) return;
      const now = performance.now();
      last = now;
      frame(Math.max(0, (now - t0) / 1000));
    });
    // watchdog: the frame chain must never die quietly (a lost animation frame, a stall); restart it if it did
    const watch = setInterval(() => {
      if (!active || performance.now() - drawnAt < 1000) return;
      cancelAnimationFrame(raf);
      last = 0;
      raf = requestAnimationFrame(tick);
    }, 1000);
    const sub = AppState.addEventListener('change', (s) => {
      const on = s !== 'background';
      if (on === active) return;
      // the page's clock does not run while the app is away
      if (!on) pausedAt = performance.now();
      else if (pausedAt > 0) t0 += performance.now() - pausedAt;
      active = on;
    });
    return () => {
      kick?.(null);
      cancelAnimationFrame(raf);
      clearInterval(watch);
      sub.remove();
    };
  }, [w, h, still, paused, picture, version, kick]);

  return picture;
}
