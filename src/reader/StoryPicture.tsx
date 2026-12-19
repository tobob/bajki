/**
 * A book's moving picture (the site's Picture.tsx): the page scene drawn by PageRenderer every frame, its clock
 * starting when the page opens. A new page crossfades in like the site's `.bk-in` (0.7 s, CSS ease-out,
 * src/reader/motion.ts):
 *  - as the new page commits, the leaving page's frame is frozen into a picture held fully over the canvas, so the
 *    turn's JS work happens behind a still, identical frame;
 *  - when the new page has drawn its first frame, the frozen one fades out on the UI thread (Reanimated withTiming)
 *    and is dropped at the end (completion callback; a watchdog clears it if that never comes; also on a new size and
 *    on unmount). A turn in the middle of a fade freezes what is on screen (both pages), so nothing pops.
 *  - the JS side never reads the overlay's shared values back (that is a blocking call to the UI thread): it keeps
 *    its own copy and computes the fade's opacity from its start time. A freeze that fails means no fade, never a
 *    stuck picture (Bob 1.0.2: after a swipe the picture stood still).
 *  - the new page's first frame is drawn in the same commit (the loop's `kick`), not at the loop's next tick, so the
 *    fade starts right away;
 *  - the neighbouring pages (`ahead`: the reader passes the page before and after) are built while the reader rests
 *    (after the fade), so a turn finds its page ready (no SVG parsing, scenery or project set-up at turn time).
 * Reduced motion: the still frame at STILL_T, no crossfade.
 */
import { useCallback, useEffect, useInsertionEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Easing, useFrameCallback, withTiming, useSharedValue } from 'react-native-reanimated';
import { Canvas, Group, Picture, Skia, type SkPicture } from 'react-native-skia';

import { bookArt } from '@/content';
import { PageRenderer, STILL_T } from '@/render/page';
import { useSkiaLoop } from '@/render/loop';
import { E2E, log, probeMode, report } from '@/e2e/probe';
import { EASE_OUT, PICTURE_FADE } from '@/reader/motion';
import type { BookScene } from '@/vendor/pastelki/bajki/book';

const EMPTY: SkPicture = (() => {
  const rec = Skia.PictureRecorder();
  rec.beginRecording(Skia.XYWHRect(0, 0, 1, 1));
  return rec.finishRecordingAsPicture();
})();
const layerPaint = Skia.Paint();

interface Shown { page: PageRenderer; born: number }

/**
 * Pages built ahead (the neighbours of the page on screen), by book and seed. A page is taken out when it is shown
 * (never shared: a renderer keeps its particles' state), and only the current neighbours are kept.
 */
const ahead = new Map<string, PageRenderer>();
const aheadKey = (book: string, seed: number) => `${book}#${seed}`;
/** after a turn the neighbours are built once the fade is over (the reader rests), one at a time */
const AHEAD_AFTER = PICTURE_FADE + 150;
const AHEAD_GAP = 120;

/** CSS ease-out on the JS side (the overlay's opacity at a given moment, without asking the UI thread) */
const easeOut = Easing.bezierFn(0, 0, 0.58, 1);

/** e2e timing: when the last turn was asked for (the reader calls it), to measure how long until the fade starts */
let turnAt = 0;
export const markTurn = () => {
  turnAt = performance.now();
};

export function StoryPicture({ book, scene, seed, width, height, still, paused, probe, near }: {
  book: string;
  scene: BookScene;
  /** the screen's number: the scenery's seed, like the site's page index */
  seed: number;
  width: number;
  height: number;
  still: boolean;
  paused?: boolean;
  /** e2e: report this picture's state (the reader's, not the library's covers) */
  probe?: boolean;
  /** the pages a turn can bring next (the same scene objects the reader will pass), built ahead while it rests */
  near?: { scene: BookScene; seed: number }[];
}) {
  const art = useMemo(() => bookArt(book), [book]);
  const page = useMemo(() => {
    const k = aheadKey(book, seed);
    const ready = ahead.get(k);
    if (ready && ready.scene === scene) {
      ahead.delete(k);
      return ready;
    }
    return new PageRenderer(scene, art, seed);
  }, [book, scene, art, seed]);
  // build the neighbours ahead, after this page's fade (a burst of turns cancels them: nothing piles up)
  useEffect(() => {
    const list = near ?? [];
    const want = new Set(list.map((n) => aheadKey(book, n.seed)));
    for (const k of [...ahead.keys()]) if (!want.has(k)) ahead.delete(k);
    const ids: ReturnType<typeof setTimeout>[] = [];
    let i = 0;
    for (const n of list) {
      const k = aheadKey(book, n.seed);
      if (ahead.get(k)?.scene === n.scene) continue;
      ids.push(
        setTimeout(() => {
          try {
            ahead.set(k, new PageRenderer(n.scene, art, n.seed));
          } catch {
            // built at turn time instead
          }
        }, AHEAD_AFTER + AHEAD_GAP * i++),
      );
    }
    return () => ids.forEach(clearTimeout);
  }, [book, art, page, near]);
  // a page is born at the loop time it arrived; the previous one is frozen over it and fades out
  const shown = useRef<{ cur: Shown | null; t: number }>({ cur: null, t: 0 });
  // e2e: UI-thread frames while the overlay fades ([frames, ms, frames over 20 ms, longest ms]), JS loop gaps
  const uiPerf = useSharedValue([0, 0, 0, 0]);
  const jsPerf = useRef({ frames: 0, last: 0, maxGap: 0, fadeAt: 0 });
  const perfTurn = useRef({ asked: 0, frozeAt: 0, freezeMs: 0 });
  // the overlay: the frozen frame (UI thread draws it at overOpacity). The JS side keeps its own copy and the fade's
  // start time, so it never reads a shared value back from the UI thread (a blocking call) in the frame loop.
  const over = useSharedValue<SkPicture>(EMPTY);
  const overOpacity = useSharedValue(0);
  const fade = useRef<{ pic: SkPicture; at: number; waiting: boolean; watchdog: ReturnType<typeof setTimeout> | null }>({ pic: EMPTY, at: 0, waiting: false, watchdog: null });
  /** the overlay gone: opacity 0, nothing to draw (the end of every fade, and the watchdog's way out) */
  const clear = () => {
    const f = fade.current;
    if (f.watchdog) clearTimeout(f.watchdog);
    f.watchdog = null;
    f.pic = EMPTY;
    f.at = 0;
    f.waiting = false;
    overOpacity.set(0);
    over.set(EMPTY);
  };
  // a new size (rotation) or leaving: no stale frame over the picture
  useEffect(() => clear, [width, height]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Freeze what is on screen now (the leaving page at its moment, and a fade still running over it) and fade it out
   * on the UI thread. Every way out ends with the overlay cleared: the animation's completion, a watchdog a little
   * after the fade's length (in case the completion never comes), a new size, unmounting. Never throws.
   */
  const freeze = (prev: Shown) => {
    const t0 = performance.now();
    const f = fade.current;
    try {
      const rec = Skia.PictureRecorder();
      const c = rec.beginRecording(Skia.XYWHRect(0, 0, width, height));
      const age = prev.born < 0 ? STILL_T : Math.max(0, shown.current.t - prev.born);
      prev.page.draw(c, age, width, height, prev.born < 0);
      // a fade still running: its frame over the leaving page, at the opacity it has now (computed here, not read)
      const o = f.waiting ? 1 : f.at ? 1 - easeOut(Math.min(1, (t0 - f.at) / PICTURE_FADE)) : 0;
      if (o > 0.01 && f.pic !== EMPTY) {
        layerPaint.setAlphaf(o);
        c.saveLayer(layerPaint, null, null);
        c.drawPicture(f.pic);
        c.restore();
      }
      f.pic = rec.finishRecordingAsPicture();
    } catch (e) {
      // no fade rather than a stuck picture
      if (E2E) log({ freezeError: String(e).slice(0, 120) });
      clear();
      return;
    }
    // hold the frozen frame fully over the picture until the new page has drawn its first frame (the JS work of the
    // turn happens behind it), then fade it out on the UI thread (start())
    f.at = 0;
    f.waiting = true;
    over.set(f.pic);
    overOpacity.set(1);
    if (f.watchdog) clearTimeout(f.watchdog);
    const mine = f.pic;
    f.watchdog = setTimeout(() => {
      f.watchdog = null;
      if (fade.current.pic === mine) clear();
    }, PICTURE_FADE + 1500);
    if (E2E && probe) {
      perfTurn.current = { asked: turnAt, frozeAt: t0, freezeMs: performance.now() - t0 };
      turnAt = 0;
    }
  };
  /** the new page drew its first frame: the frozen one fades out now (UI thread), and is dropped at the end */
  const start = () => {
    const f = fade.current;
    if (!f.waiting) return;
    f.waiting = false;
    f.at = performance.now();
    const mine = f.pic;
    overOpacity.set(
      withTiming(0, { duration: PICTURE_FADE, easing: EASE_OUT }, (done) => {
        if (done) over.set(EMPTY);
      }),
    );
    if (f.watchdog) clearTimeout(f.watchdog);
    f.watchdog = setTimeout(() => {
      f.watchdog = null;
      if (fade.current.pic === mine) clear();
    }, PICTURE_FADE + 400);
    if (E2E && probe) {
      // turn asked -> frozen -> fade starts; then the fade's frames on the UI thread and the JS loop's longest gap
      const now = performance.now();
      const p = jsPerf.current;
      const { asked, frozeAt, freezeMs } = perfTurn.current;
      p.fadeAt = now;
      p.maxGap = 0;
      p.last = 0; // the stall before the fade (behind the still frame) is fadeStartMs, not a gap in the fade
      uiPerf.set([0, 0, 0, 0]);
      setTimeout(() => {
        const [n, ms, slow, max] = uiPerf.get();
        log({ freezeAtMs: asked ? Math.round(frozeAt - asked) : -1, fadeStartMs: asked ? Math.round(now - asked) : -1, freezeMs: Math.round(freezeMs), jsMaxGapMs: Math.round(p.maxGap), uiFps: n ? Math.round((n! * 1000) / ms!) : 0, uiFrames: n, uiSlow: slow, uiMaxMs: Math.round(max!) });
      }, PICTURE_FADE + 150);
    }
  };
  // the leaving page is frozen as the new page commits (not a loop tick later)
  useInsertionEffect(() => {
    const s = shown.current;
    if (s.cur?.page === page) return;
    const prev = s.cur;
    shown.current = { ...s, cur: { page, born: -1 } };
    if (prev && !still && !paused && prev.born >= 0) freeze(prev);
  }, [page]);

  // the new page draws its first frame now (in this commit), so the frozen one starts fading at once
  const kick = useRef<(() => void) | null>(null);
  const setKick = useCallback((now: (() => void) | null) => {
    kick.current = now;
  }, []);
  useLayoutEffect(() => {
    if (fade.current.waiting) kick.current?.();
  }, [page]);

  const picture = useSkiaLoop(
    (c, t) => {
      const s = shown.current;
      if (!s.cur) return;
      if (t < 0 || still) {
        s.cur.page.draw(c, STILL_T, width, height, true);
        return;
      }
      // (a restarted loop, e.g. after rotating, counts from 0 again)
      if (s.cur.born < 0 || s.cur.born > t) s.cur.born = t;
      s.t = t;
      s.cur.page.draw(c, t - s.cur.born, width, height, false);
      if (fade.current.waiting) start();
      if (E2E) {
        const p = jsPerf.current;
        const now = performance.now();
        p.frames++;
        if (p.last && now - p.fadeAt < PICTURE_FADE) p.maxGap = Math.max(p.maxGap, now - p.last);
        p.last = now;
      }
    },
    width,
    height,
    { still, paused, version: still || paused ? page : undefined, kick: setKick },
  );

  // ── e2e (DEV): is the picture alive, and how smooth was the last fade ──────────────────────────────────────────
  useFrameCallback((f) => {
    const o = overOpacity.get();
    const dt = f.timeSincePreviousFrame ?? 0;
    if (o <= 0 || o >= 1 || dt <= 0 || dt > 500) return;
    const [n, ms, slow, max] = uiPerf.get();
    uiPerf.set([n! + 1, ms! + dt, slow! + (dt > 20 ? 1 : 0), Math.max(max!, dt)]);
  }, !!E2E);
  useEffect(() => {
    if (!E2E || !probe) return;
    let live = true;
    const id = setInterval(() => {
      if (probeMode.quiet) return;
      void pictureSig(picture.get(), over.get(), overOpacity.get(), width, height).catch(() => -1).then((sig) => {
        if (live) report('picture', { sig, clock: Math.round(shown.current.t * 100) / 100, over: Math.round(overOpacity.get() * 100) / 100, frames: jsPerf.current.frames });
      });
    }, 300);
    return () => {
      live = false;
      clearInterval(id);
      report('picture', null);
    };
  }, [picture, over, overOpacity, width, height, probe]);

  return (
    <View style={[styles.box, { width, height }]} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        <Picture picture={picture} />
        <Group opacity={overOpacity}>
          <Picture picture={over} />
        </Group>
      </Canvas>
    </View>
  );
}

/** e2e: a checksum of what the picture shows now (the live page, and the fading overlay over it), drawn at 1/8 size */
async function pictureSig(live: SkPicture, top: SkPicture, o: number, w: number, h: number): Promise<number> {
  // (drawn right away: the frames it reads are kept for 3 s by the loop, src/render/loop.ts)
  const k = 1 / 8;
  const surface = Skia.Surface.MakeRaster(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
  if (!surface) return -1;
  const c = surface.getCanvas();
  c.scale(k, k);
  c.drawPicture(live);
  if (o > 0.01) {
    layerPaint.setAlphaf(o);
    c.saveLayer(layerPaint, null, null);
    c.drawPicture(top);
    c.restore();
  }
  surface.flush();
  const px = await surface.makeImageSnapshot().readPixels();
  if (!px) return -1;
  let sig = 0;
  for (let i = 0; i < px.length; i += 4) sig = (sig * 31 + px[i]! + px[i + 1]! * 3 + px[i + 2]! * 7) % 1000003;
  return sig;
}

const styles = StyleSheet.create({ box: { overflow: 'hidden' } });
