/**
 * A book's moving picture (the site's Picture.tsx): the page scene drawn by PageRenderer every frame, its clock
 * starting when the page opens. A new page crossfades in over 0.7 s (bajki.css `.bk-pic` transition), the old
 * one still moving underneath. Reduced motion: the still frame at STILL_T, no crossfade.
 */
import { useInsertionEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Picture, Skia } from 'react-native-skia';

import { bookArt } from '@/content';
import { PageRenderer, STILL_T } from '@/render/page';
import { useSkiaLoop } from '@/render/loop';
import type { BookScene } from '@/vendor/pastelki/bajki/book';

const FADE = 0.7;
const fadePaint = Skia.Paint();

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
  // a page is born at the loop time it arrived; the previous one keeps moving under the fade
  const shown = useRef<{ cur: Shown | null; prev: Shown | null }>({ cur: null, prev: null });
  useInsertionEffect(() => {
    if (shown.current.cur?.page !== page) shown.current = { prev: shown.current.cur, cur: { page, born: -1 } };
  }, [page]);

  const picture = useSkiaLoop(
    (c, t) => {
      const s = shown.current;
      if (!s.cur) return;
      if (t < 0 || still) {
        s.prev = null;
        s.cur?.page.draw(c, STILL_T, width, height, true);
        return;
      }
      // (a restarted loop, e.g. after rotating, counts from 0 again)
      if (s.cur!.born < 0 || s.cur!.born > t) s.cur!.born = t;
      const age = t - s.cur!.born;
      const prev = s.prev;
      if (prev && age < FADE) {
        if (prev.born < 0 || prev.born > t) prev.born = t;
        prev.page.draw(c, t - prev.born, width, height, false);
        fadePaint.setAlphaf(Math.max(0, Math.min(1, age / FADE)));
        c.saveLayer(fadePaint, null, null);
        s.cur!.page.draw(c, age, width, height, false);
        c.restore();
      } else {
        s.prev = null;
        s.cur!.page.draw(c, age, width, height, false);
      }
    },
    width,
    height,
    { still, paused, version: still || paused ? page : undefined },
  );

  return (
    <View style={[styles.box, { width, height }]} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        <Picture picture={picture} />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({ box: { overflow: 'hidden' } });
