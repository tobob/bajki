/**
 * A book's moving picture (the site's Picture.tsx): the page scene drawn by PageRenderer every frame, its clock
 * starting when the page opens. A new page crossfades in like the site's `.bk-in` (0.7 s, CSS ease-out,
 * src/reader/motion.ts): the old page's last frame is frozen into a picture laid over the new one, and its opacity
 * goes 1 -> 0 on the UI thread (Reanimated withTiming), so the fade stays smooth even while the JS thread is busy
 * laying out the new page. A turn in the middle of a fade freezes what is on screen (both pages), so nothing pops.
 * Reduced motion: the still frame at STILL_T, no crossfade (the page changes at once).
 */
import { useEffect, useInsertionEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { withSequence, withTiming, useSharedValue } from 'react-native-reanimated';
import { Canvas, Group, Picture, Skia, type SkPicture } from 'react-native-skia';

import { bookArt } from '@/content';
import { PageRenderer, STILL_T } from '@/render/page';
import { useSkiaLoop } from '@/render/loop';
import { EASE_OUT, PICTURE_FADE } from '@/reader/motion';
import type { BookScene } from '@/vendor/pastelki/bajki/book';

const EMPTY: SkPicture = (() => {
  const rec = Skia.PictureRecorder();
  rec.beginRecording(Skia.XYWHRect(0, 0, 1, 1));
  return rec.finishRecordingAsPicture();
})();
const layerPaint = Skia.Paint();

interface Shown { page: PageRenderer; born: number }

export function StoryPicture({ book, scene, seed, width, height, still, paused }: {
  book: string;
  scene: BookScene;
  /** the screen's number: the scenery's seed, like the site's page index */
  seed: number;
  width: number;
  height: number;
  still: boolean;
  paused?: boolean;
}) {
  const art = useMemo(() => bookArt(book), [book]);
  const page = useMemo(() => new PageRenderer(scene, art, seed), [scene, art, seed]);
  // a page is born at the loop time it arrived; the previous one is frozen over it and fades out
  const shown = useRef<{ cur: Shown | null; prev: Shown | null; t: number }>({ cur: null, prev: null, t: 0 });
  useInsertionEffect(() => {
    if (shown.current.cur?.page !== page) shown.current = { ...shown.current, prev: shown.current.cur, cur: { page, born: -1 } };
  }, [page]);
  const over = useSharedValue<SkPicture>(EMPTY);
  const overOpacity = useSharedValue(0);
  // a new size (rotation): no stale frame over the new layout
  useEffect(() => {
    overOpacity.set(0);
    over.set(EMPTY);
  }, [width, height, over, overOpacity]);

  /** freeze what is on screen now (the leaving page at its moment, and a fade still running over it) */
  const freeze = (prev: Shown) => {
    const rec = Skia.PictureRecorder();
    const c = rec.beginRecording(Skia.XYWHRect(0, 0, width, height));
    const age = prev.born < 0 ? STILL_T : Math.max(0, shown.current.t - prev.born);
    prev.page.draw(c, age, width, height, prev.born < 0);
    const o = overOpacity.get();
    if (o > 0.01) {
      layerPaint.setAlphaf(o);
      c.saveLayer(layerPaint, null, null);
      c.drawPicture(over.get());
      c.restore();
    }
    over.set(rec.finishRecordingAsPicture());
    overOpacity.set(withSequence(withTiming(1, { duration: 0 }), withTiming(0, { duration: PICTURE_FADE, easing: EASE_OUT })));
  };

  const picture = useSkiaLoop(
    (c, t) => {
      const s = shown.current;
      if (!s.cur) return;
      if (t < 0 || still) {
        s.prev = null;
        s.cur.page.draw(c, STILL_T, width, height, true);
        return;
      }
      // (a restarted loop, e.g. after rotating, counts from 0 again)
      if (s.cur.born < 0 || s.cur.born > t) s.cur.born = t;
      if (s.prev) {
        freeze(s.prev);
        s.prev = null;
      }
      s.t = t;
      s.cur.page.draw(c, t - s.cur.born, width, height, false);
    },
    width,
    height,
    { still, paused, version: still || paused ? page : undefined },
  );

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

const styles = StyleSheet.create({ box: { overflow: 'hidden' } });
