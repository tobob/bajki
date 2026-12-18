/**
 * A page's text card: the words a grown-up reads aloud, fitted to the card (src/reader/fit.ts), justified (each line
 * edge to edge, the last one as usual; Android hyphenates, React Native has no hyphenation on iOS); left-aligned when a
 * big system font leaves too few words a line. The system font grows the text up to 2x (TEXT_SCALE_MAX).
 *  - the text fades in like the site's `.bk-text-in` (0.6 s ease-out after 0.1 s); the card itself stays put;
 *  - fit: `onFit` reports how many points the text is taller than its card (0 = it fits); the e2e suites read it;
 *  - when it does not fit (a big system font, Dynamic Type / Android font scale): the card scrolls by hand (no
 *    indicator), and AUTOSCROLL_DELAY ms after the page appears a slow autoscroll starts (UI thread, at about the pace
 *    of reading aloud, src/reader/motion.ts) and stops at the bottom. A touch on the text stops it for this page; a
 *    new page starts again from the top. Reduce Motion: no autoscroll. When the text fits nothing scrolls.
 *  - vertical drags scroll the card; horizontal swipes still turn the page (the reader's pan fails on vertical moves,
 *    the card's scroll on horizontal ones).
 */
import { useEffect, useRef, useState } from 'react';
import { PixelRatio, StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  interpolateColor,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { FONT, RADIUS, READER, type ReaderLook } from '@/constants/ui';
import { log, report, usePressable } from '@/e2e/probe';
import { useTarget } from '@/intro/tour';
import { LINE_HEIGHT } from '@/reader/fit';
import { AUTOSCROLL_DELAY, autoscrollMs, EASE_OUT, TEXT_DELAY, TEXT_FADE } from '@/reader/motion';

/** a big system font grows the story text at most this much (past it, a word or two a line and broken words) */
const TEXT_SCALE_MAX = 2;
const CJK = /[⺀-鿿　-ヿ]/;

export function PageText({ text, size, look, reduced, nightP, screen, onFit }: {
  text: string;
  screen: number;
  size: number;
  look: ReaderLook;
  reduced: boolean;
  nightP: SharedValue<number>;
  /** how many points the text is taller than its card (0 = it fits without scrolling) */
  onFit: (f: { page: number; over: number }) => void;
}) {
  const t = useTarget('text');
  const box = useRef({ h: 0, c: 0 });
  const born = useRef(0);
  useEffect(() => {
    born.current = Date.now();
  }, []);
  const [over, setOver] = useState(0);
  const [boxW, setBoxW] = useState(0);
  // justified when a line holds enough words (about 24 characters or more); a big system font with only a word or
  // two a line would show wide gaps (rivers), so there the text is left-aligned. CJK has no spaces: always justified.
  const scale = Math.min(PixelRatio.getFontScale(), TEXT_SCALE_MAX);
  const perLine = boxW > 0 ? (boxW - 44) / (size * scale * 0.54) : 99;
  const justify = CJK.test(text) || perLine >= 24;
  const fit = () => {
    if (!box.current.h || !box.current.c) return;
    const o = Math.max(0, Math.round(box.current.c - box.current.h));
    setOver(o);
    onFit({ page: screen, over: o });
  };

  // ── the autoscroll (UI thread): y drives the card's offset while it animates; a touch cancels it ──────────────
  const ref = useAnimatedRef<Animated.ScrollView>();
  const y = useSharedValue(0);
  const auto = useSharedValue(false);
  useAnimatedReaction(
    () => y.value,
    (v, was) => {
      if (auto.value && was !== null && v !== was) scrollTo(ref, 0, v, false);
    },
  );
  const stopped = useRef(false);
  const [state, setState] = useState<'off' | 'wait' | 'run' | 'stopped'>('off');
  useEffect(() => {
    if (over <= 2 || reduced || stopped.current) return;
    const ms = autoscrollMs(over, box.current.c, text.length);
    const wait = Math.max(0, AUTOSCROLL_DELAY - (Date.now() - (born.current || Date.now())));
    auto.set(true);
    y.set(withDelay(wait, withTiming(over, { duration: ms, easing: Easing.linear })));
    setState('wait');
    log({ autoscroll: ms, over, wait });
    const id = setTimeout(() => setState((s) => (s === 'wait' ? 'run' : s)), wait);
    return () => {
      clearTimeout(id);
      cancelAnimation(y);
    };
  }, [over, reduced, text, auto, y]);
  /** the grown-up's finger on the text: the autoscroll stops for this page (it never fights the finger) */
  const touched = () => {
    if (!auto.get() || stopped.current) return;
    stopped.current = true;
    auto.set(false);
    cancelAnimation(y);
    setState('stopped');
    log({ autoscroll: 'stopped' });
  };
  usePressable('reader-text-touch', touched);
  // e2e: where the text is scrolled to, and the autoscroll's state
  const scrolled = useRef(0);
  const sendReport = () => report('text', { screen, over, y: Math.round(scrolled.current), auto: state });
  useEffect(sendReport);
  useEffect(() => () => report('text', null), []);

  const card = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(nightP.value, [0, 1], [READER.day.card, READER.night.card]) }));
  const ink = useAnimatedStyle(() => ({ color: interpolateColor(nightP.value, [0, 1], [READER.day.text, READER.night.text]) }));
  return (
    <Animated.View {...t} style={[styles.card, { borderColor: look.ring }, card]}>
      <Animated.ScrollView
        ref={ref}
        contentContainerStyle={styles.cardBody}
        showsVerticalScrollIndicator={false}
        scrollEnabled={over > 2}
        bounces={over > 2}
        scrollEventThrottle={100}
        onScroll={(e) => {
          scrolled.current = e.nativeEvent.contentOffset.y;
          sendReport();
        }}
        onTouchStart={touched}
        onScrollBeginDrag={touched}
        onLayout={(e) => {
          box.current.h = e.nativeEvent.layout.height;
          setBoxW(Math.round(e.nativeEvent.layout.width));
          fit();
        }}
        onContentSizeChange={(_, h) => {
          box.current.c = h;
          fit();
        }}
      >
        <Animated.Text
          entering={reduced ? undefined : FadeIn.duration(TEXT_FADE).delay(TEXT_DELAY).easing(EASE_OUT)}
          style={[styles.text, { fontSize: size, lineHeight: size * LINE_HEIGHT, textAlign: justify ? 'justify' : 'left' }, ink]}
          maxFontSizeMultiplier={TEXT_SCALE_MAX}
          android_hyphenationFrequency="normal"
          testID="reader-text"
        >
          {text}
        </Animated.Text>
      </Animated.ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, margin: 12, borderRadius: RADIUS.card, borderWidth: 1, overflow: 'hidden' },
  cardBody: { flexGrow: 1, justifyContent: 'center', padding: 22 },
  text: { fontFamily: FONT, fontWeight: '500' },
});
