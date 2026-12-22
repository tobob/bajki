/**
 * The reader: the site's mobile reader (pastelki frontend/src/bajki/ReaderPage.tsx), native. Screens: the cover
 * (title, blurb, „Zacznij czytać”), the pages (moving picture + the text a grown-up reads aloud) and the
 * „Dobranoc” end (the characters asleep, read again, other stories, the checked facts).
 *  - portrait: the picture edge to edge (4:3 crop of the 16:10 stage, cropFocus), the text card under it, the arrows
 *    and page count at the bottom;
 *  - landscape (phones, iPad, the iPhone Duo's outer display): the picture on the left (up to 64 % of the width,
 *    16:10), the text column on the right;
 *  - night mode on by default (Bob 2026-12-10), the bar hidden on phones until the round button brings it back
 *    (remembered; the button sits at the far right of a slim empty strip, never over the picture);
 *  - turning like a calm e-book (src/reader/motion.ts): a swipe anywhere on the page, a double tap anywhere on the
 *    page (one page on), the arrows; a single tap never turns (little hands tap the picture all the time, Bob
 *    2026-12-19), so nothing waits to tell a single tap from a double one; the picture crossfades (0.7 s ease-out)
 *    and the text fades in (0.6 s ease-out after 0.1 s) as on the site, nothing slides; Reduce Motion: at once;
 *  - music (story, lullaby on the last pages) starts with the first tap, off with the switch; the screen stays awake.
 */
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useTVEventHandler, useWindowDimensions } from 'react-native';
import { GestureDetector, useExclusiveGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  interpolateColor,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { music, refreshMusic } from '@/audio';
import { AppText } from '@/components/app-text';
import { useAppInsets } from '@/components/insets';
import { FONT, READER, RADIUS, type ReaderLook } from '@/constants/ui';
import { BOOKS, textOf, type AppBook } from '@/content';
import { fill, useLang, useUi } from '@/i18n';
import { remeasure, tourStep, useTarget, useTourStep } from '@/intro/tour';
import { endScene } from '@/reader/end';
import { Button, IconButton, NavBar, TopBar } from '@/reader/controls';
import { FactsSheet } from '@/reader/FactsSheet';
import { fitText } from '@/reader/fit';
import { DOUBLE_DELAY, EASE_OUT, follow, followDim, SETTLE_MS, swipeDir, TEXT_DELAY, TEXT_FADE } from '@/reader/motion';
import { PageText } from '@/reader/PageText';
import { markTurn, StoryPicture } from '@/reader/StoryPicture';
import { E2E, log, probeMode, usePressable, useReport } from '@/e2e/probe';
import { turn as turnFeel } from '@/feel';
import { rememberQuietly, setSettings, useSettings } from '@/state/settings';
import { TV } from '@/tv';

/** the text card's fit only matters to the e2e report: no re-render for it in a real reader (mid-fade) */
const noFit = () => {};

/** the slim strip that holds the round button while the bar is hidden (44 pt button + 4 pt above and below) */
const STRIP = 52;

export default function Read() {
  const { slug, at } = useLocalSearchParams<{ slug: string; at?: string }>();
  const book = BOOKS[slug ?? ''];
  if (!book) return null;
  return <Reader key={`${slug}-${at ?? ''}`} book={book} at={at != null ? Number(at) : undefined} />;
}

function Reader({ book, at }: { book: AppBook; at?: number }) {
  useKeepAwake();
  const lang = useLang();
  const ui = useUi();
  const settings = useSettings();
  const insets = useAppInsets();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const { step } = useTourStep();
  const N = book.pages.length;
  const [own, setScreen] = useState(() => {
    // a link may name the screen (0 = cover … N + 1 = the end); else where this book was left
    if (at != null && Number.isFinite(at)) return Math.max(0, Math.min(N + 1, at));
    const left = settings.place[book.slug] ?? 0;
    return left > 0 && left <= N ? left : 0;
  });
  const tourAt = step && step.at !== 'library' ? (step.at === 'cover' ? 0 : step.at === 'end' ? N + 1 : (step.page ?? 1)) : null;
  const screen = tourAt ?? own;
  const [facts, setFacts] = useState(false);
  const [overflow, setOverflow] = useState<{ page: number; over: number } | null>(null);
  const started = useRef(false);

  const landscape = width > height;
  const tablet = Math.min(width, height) >= 600;
  const night = settings.night;
  const look = night ? READER.night : READER.day;
  // the bar: hidden on phones by default, shown on bigger screens; always shown while Bob explains it
  // TV: the pages have no bar (nothing to focus there, so left and right turn); the cover and the end card do
  const isPage = screen > 0 && screen <= N;
  const barHidden = TV ? isPage : !step && (settings.barHidden ?? !tablet);

  const go = useCallback(
    (to: number) => {
      const s = Math.max(0, Math.min(N + 1, to));
      setScreen(s);
      // the place: remembered quietly (no screen re-renders for it, nothing written mid-fade)
      rememberQuietly((x) => ({ ...x, place: { ...x.place, [book.slug]: s <= N ? s : 0 } }));
      started.current = true;
      if (s > 0) music(s >= N ? 'lullaby' : 'story');
    },
    [N, book.slug],
  );
  const next = useCallback(() => screen <= N && go(screen + 1), [go, screen, N]);
  const prev = useCallback(() => screen > 0 && go(screen - 1), [go, screen]);

  // the music leaves with the reader
  useEffect(() => () => music('off'), []);
  // Bob's intro drives the reader: the screen each step wants; back to the library when he goes there
  useEffect(() => {
    if (step?.at === 'library' && router.canGoBack()) router.back();
  }, [step]);
  useEffect(() => {
    const id = setTimeout(remeasure, 450);
    return () => clearTimeout(id);
  }, [screen, width, height, barHidden, step]);

  // ── turning (src/reader/motion.ts): the picture crossfades (StoryPicture, UI thread) and the text fades in, as on
  // the site; nothing slides. A swipe lets the page follow the finger a little (at most 24 pt) and drift back calmly.
  const drag = useSharedValue(0);
  const locked = useSharedValue(false);
  const canPrevSv = useSharedValue(false);
  const canNextSv = useSharedValue(false);
  const widthSv = useSharedValue(width);
  useEffect(() => {
    locked.set(!!step);
    canPrevSv.set(screen > 0);
    canNextSv.set(screen <= N);
    widthSv.set(width);
  }, [step, screen, N, width, locked, canPrevSv, canNextSv, widthSv]);
  // e2e only: UI-thread frames while a page moves ([frames, ms, frames over 20 ms, longest ms]), logged after each turn
  const perf = useSharedValue([0, 0, 0, 0]);
  useFrameCallback((f) => {
    const dt = f.timeSincePreviousFrame ?? 0;
    if (drag.get() === 0 || dt <= 0 || dt > 500) return;
    const [n, ms, slow, max] = perf.get();
    perf.set([n! + 1, ms! + dt, slow! + (dt > 20 ? 1 : 0), Math.max(max!, dt)]);
  }, !!E2E);
  const turnBy = useRef<(dir: number) => void>(() => {});
  useEffect(() => {
    turnBy.current = (dir: number) => {
      if (dir > 0) next();
      else prev();
    };
  });
  /** turn one page (every way of turning ends here): a light haptic tick (if on), the calm crossfade */
  const turn = useCallback(
    (dir: number, how: string) => {
      if ((dir > 0 && screen > N) || (dir < 0 && screen <= 0)) return;
      if (E2E) markTurn();
      turnBy.current(dir);
      turnFeel();
      log({ turn: dir, how });
      if (E2E)
        setTimeout(() => {
          const [n, ms, slow, max] = perf.get();
          if (n) log({ fps: Math.round((n! * 1000) / ms!), frames: n, slow, maxMs: Math.round(max!) });
          perf.set([0, 0, 0, 0]);
        }, 900);
    },
    [perf, screen, N],
  );
  const flip = useCallback((dir: number) => turn(dir, 'arrow'), [turn]);
  /** a swipe that turned (the pan's worklet calls it): the page drifts back from where the finger left it */
  const swiped = useCallback((dir: number) => turn(dir, 'swipe'), [turn]);
  // e2e: the same handlers a swipe and a double tap call
  usePressable('reader-swipe-next', () => {
    swiped(1);
    if (!reduced) drag.set(withSequence(withTiming(-60, { duration: 0 }), withTiming(0, { duration: SETTLE_MS, easing: EASE_OUT })));
  });
  usePressable('reader-swipe-prev', () => {
    swiped(-1);
    if (!reduced) drag.set(withSequence(withTiming(60, { duration: 0 }), withTiming(0, { duration: SETTLE_MS, easing: EASE_OUT })));
  });
  // night and day cross-fade (0.7 s) instead of flipping
  const nightP = useSharedValue(night ? 1 : 0);
  useEffect(() => {
    nightP.set(reduced ? (night ? 1 : 0) : withTiming(night ? 1 : 0, { duration: 700 }));
  }, [night, reduced, nightP]);
  const rootStyle = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(nightP.value, [0, 1], [READER.day.bg, READER.night.bg]) }));
  // the page follows the finger a little (the picture and its text together), dimming a touch
  const followStyle = useAnimatedStyle(() => ({ transform: [{ translateX: follow(drag.value) }], opacity: followDim(drag.value) }));

  // the scene of a screen (the same objects every time, so the pages StoryPicture built ahead are found again)
  const endOf = useMemo(() => endScene(book), [book]);
  const sceneOf = useCallback((s: number) => (s === 0 ? book.cover : s > N ? endOf : book.pages[s - 1]!), [book, N, endOf]);
  const scene = sceneOf(screen);
  const near = useMemo(() => [screen + 1, screen - 1].filter((s) => s >= 0 && s <= N + 1).map((s) => ({ scene: sceneOf(s), seed: s + 1 })), [screen, N, sceneOf]);

  // ── layout ──────────────────────────────────────────────────────────────────────────────────────────────────
  // the bar, or (hidden) a slim empty strip with the round button at its far right: never over the picture
  const barH = barHidden ? (TV ? 0 : STRIP) : TV ? 96 : 56;
  const navH = screen > 0 && screen <= N ? 60 : 0;
  let pic: { w: number; h: number };
  let col: { w: number; h: number };
  if (landscape) {
    const availH = height;
    // phones in landscape keep a readable text column (≥ 40 % of the width); tablets give the picture 64 %
    const w = Math.round(Math.min((width - insets.left - insets.right) * (tablet ? 0.64 : 0.58), availH * 1.6));
    pic = { w: w + insets.left, h: availH };
    col = { w: width - pic.w - insets.right, h: height - insets.top - insets.bottom - barH - navH };
  } else {
    const w = width;
    // the end card (three buttons) needs room on short screens (the iPhone Duo's outer display is 678 pt tall)
    const room = screen > N ? END_CARD : 0;
    const h = Math.round(Math.max(120, Math.min(w * 0.75, (height - insets.top) * (tablet ? 0.56 : 0.5), height - insets.top - insets.bottom - barH - navH - room)));
    pic = { w, h };
    col = { w: width - insets.left - insets.right, h: height - insets.top - h - barH - navH - insets.bottom };
  }

  // ── gestures (the whole page: the picture and the text card; not the bars) ──────────────────────────────────
  //  - a horizontal swipe anywhere on the page: left = next, right = back (vertical drags stay the text's scroll);
  //  - a double tap anywhere on the page = next, at the second tap (a single tap does nothing: Bob 2026-12-19);
  //  - on the cover and the end card the text card has buttons: there only the swipe works on it.
  const double = useCallback(() => {
    if (!tourStep()) turn(1, 'double');
  }, [turn]);
  const picGesture = usePageGestures({ drag, locked, canPrevSv, canNextSv, widthSv, swiped, onDouble: double, doubleOn: true });
  const bodyGesture = usePageGestures({ drag, locked, canPrevSv, canNextSv, widthSv, swiped, onDouble: double, doubleOn: isPage });
  usePressable('reader-double-tap', double);
  // e2e: a finger's pan on the same shared value and the same release rule as the pan's worklet (partial,
  // cancelled, flicked), since the suites cannot touch
  const simPan = (path: number[], vx: number) => {
    let t = 0;
    for (const x of path) {
      setTimeout(() => drag.set(withTiming(x, { duration: 60 })), t);
      t += 70;
    }
    setTimeout(() => {
      const dx = path[path.length - 1] ?? 0;
      const dir = swipeDir(dx, vx, width);
      if ((dir > 0 && screen <= N) || (dir < 0 && screen > 0)) swiped(dir);
      drag.set(withTiming(0, { duration: SETTLE_MS, easing: EASE_OUT }));
    }, t);
  };
  usePressable('reader-pan-partial', () => simPan([-20, -40, -50], 0));
  usePressable('reader-pan-cancelled', () => simPan([-60, -140, -90, -20], 100));
  usePressable('reader-pan-flick', () => simPan([-30, -60], -1400));
  const picTarget = useTarget('picture');


  const labels = {
    back: ui.back,
    night: ui.night,
    day: ui.day,
    musicOn: ui.musicOn,
    musicOff: ui.musicOff,
    hide: ui.hideBarLabel,
  };
  const toggleNight = () => setSettings((s) => ({ ...s, night: !s.night }));
  const toggleMusic = () => {
    setSettings((s) => ({ ...s, music: !s.music }));
    started.current = true;
    if (screen > 0) music(screen >= N ? 'lullaby' : 'story');
    else refreshMusic();
  };
  const setBar = (hidden: boolean) => setSettings((s) => ({ ...s, barHidden: hidden }));

  // ── Apple TV remote: right / left (click or swipe) turn the page, play/pause switches the music, Menu goes back ──
  const lastRemote = useRef(0);
  useTVEventHandler((e) => {
    if (!TV || facts) return;
    if (e.eventType === 'playPause') return toggleMusic();
    const dir = e.eventType === 'right' || e.eventType === 'swipeRight' ? 1 : e.eventType === 'left' || e.eventType === 'swipeLeft' ? -1 : 0;
    // one press can arrive as a click and a swipe
    if (!dir || !isPage || Date.now() - lastRemote.current < 350) return;
    lastRemote.current = Date.now();
    turn(dir, 'remote');
  });

  const title = textOf(book.title, lang);
  const textPad = 22;
  const cardW = col.w - (landscape ? 24 : 24);
  const cardH = col.h - 24;
  const maxSize = TV ? 52 : tablet ? 30 : 22;

  const body = (() => {
    if (screen === 0) return <Cover book={book} look={look} ui={ui} lang={lang} onStart={() => go(1)} />;
    if (screen > N)
      return (
        <End book={book} look={look} ui={ui} lang={lang} onAgain={() => go(1)} onMore={() => router.back()} onFacts={() => setFacts(true)} />
      );
    const text = textOf(book.pages[screen - 1]!.text, lang);
    const size = fitText(text, cardW - textPad * 2, cardH - textPad * 2, TV ? 30 : 14.5, maxSize);
    return <PageText key={screen} text={text} size={size} look={look} reduced={reduced} nightP={nightP} screen={screen} onFit={E2E && !probeMode.quiet ? setOverflow : noFit} />;
  })();

  const top = TV && barHidden ? null : !barHidden ? (
    <TopBar title={title} look={look} night={night} music={settings.music} onBack={() => router.back()} onNight={toggleNight}
      onMusic={toggleMusic} onHide={() => setBar(true)} labels={labels} />
  ) : (
    <View style={styles.strip}>
      <IconButton glyph="↓" label={ui.showBar} onPress={() => setBar(false)} look={look} filled target="show" testID="reader-show" size={44} />
    </View>
  );
  const nav = navH && TV ? (
    <AppText style={[styles.tvCount, { color: look.soft }]} accessibilityLabel={fill(ui.page, { n: screen, total: N })}>‹  {screen} / {N}  ›</AppText>
  ) : navH ? (
    <NavBar look={look} n={screen} total={N} canPrev={screen > 0} canNext={screen <= N} onPrev={() => flip(-1)} onNext={() => flip(1)}
      labels={{ prev: ui.prev, next: ui.next, page: fill(ui.page, { n: screen, total: N }) }} />
  ) : null;
  // the text (and the cover / end card) fades in like the site's `.bk-text-in`: 0.6 s ease-out after 0.1 s
  const bodyIn = reduced ? undefined : FadeIn.duration(TEXT_FADE).delay(TEXT_DELAY).easing(EASE_OUT);
  const bodyKey = screen === 0 ? 'cover' : screen > N ? 'end' : 'page';
  const bodyView = (
    <GestureDetector gesture={bodyGesture}>
      <Animated.View style={[styles.flex, followStyle]} collapsable={false}>
        <Animated.View key={bodyKey} entering={bodyIn} style={styles.flex}>{body}</Animated.View>
      </Animated.View>
    </GestureDetector>
  );

  const picture = (
    <GestureDetector gesture={picGesture}>
      <View {...picTarget} style={{ width: pic.w, height: pic.h, overflow: 'hidden' }}>
        <Animated.View style={followStyle}>
          <StoryPicture book={book.slug} scene={scene} seed={screen + 1} width={pic.w} height={pic.h} still={reduced} paused={facts} probe near={near} />
        </Animated.View>
      </View>
    </GestureDetector>
  );

  useReport('reader', {
    slug: book.slug,
    screen,
    pages: N,
    night,
    music: settings.music,
    bar: !barHidden,
    facts,
    over: overflow?.page === screen ? overflow.over : 0,
    landscape,
  });

  return (
    <Animated.View style={[styles.root, rootStyle]} testID="reader">
      {landscape ? (
        <View style={styles.row}>
          {picture}
          <View style={[styles.col, { width: col.w + insets.right, paddingTop: insets.top, paddingBottom: insets.bottom, paddingRight: insets.right }]}>
            {top}
            {bodyView}
            {nav}
          </View>
        </View>
      ) : (
        <View style={[styles.flex, { paddingBottom: insets.bottom }]}>
          <View style={{ height: insets.top + barH, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right, backgroundColor: look.bg }}>{top}</View>
          {picture}
          <View style={[styles.flex, { paddingLeft: insets.left, paddingRight: insets.right }]}>
            {bodyView}
            {nav}
          </View>
        </View>
      )}
      {TV && isPage ? (
        // the only focusable thing on a page: the select button turns it, left and right arrive as remote events
        <Pressable key="tv-page" hasTVPreferredFocus onPress={() => turn(1, 'remote')} accessibilityLabel={ui.next} style={StyleSheet.absoluteFill} />
      ) : null}
      <FactsSheet open={facts} onClose={() => setFacts(false)} book={book} lang={lang} title={ui.facts} />
    </Animated.View>
  );
}

type UiT = ReturnType<typeof useUi>;

function Cover({ book, look, ui, lang, onStart }: { book: AppBook; look: ReaderLook; ui: UiT; lang: string; onStart: () => void }) {
  const meta = [book.minutes ? fill(ui.minutes, { n: book.minutes }) : null, fill(ui.pages, { n: book.pages.length }), book.age ? fill(ui.age, { age: book.age }) : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <View style={[styles.card, { backgroundColor: look.card, borderColor: look.ring }]}>
      <ScrollView contentContainerStyle={[styles.cardBody, styles.gap]}>
        <AppText style={[styles.h1, { color: look.text }]} accessibilityRole="header">{textOf(book.title, lang)}</AppText>
        <AppText style={[styles.lead, { color: look.soft }]}>{textOf(book.blurb, lang)}</AppText>
        <AppText style={[styles.meta, { color: look.soft }]}>{meta}</AppText>
        <Button label={ui.start} onPress={onStart} look={look} primary preferred target="start" testID="reader-start" />
      </ScrollView>
    </View>
  );
}

function End({ book, look, ui, lang, onAgain, onMore, onFacts }: {
  book: AppBook;
  look: ReaderLook;
  ui: UiT;
  lang: string;
  onAgain: () => void;
  onMore: () => void;
  onFacts: () => void;
}) {
  const good = useTarget('goodnight');
  return (
    <View style={[styles.card, { backgroundColor: look.card, borderColor: look.ring }]}>
      <ScrollView contentContainerStyle={[styles.cardBody, styles.gap]}>
        <View {...good}>
          <AppText style={[styles.h1, styles.center, { color: look.text }]} accessibilityRole="header">{ui.goodnight}</AppText>
          <AppText style={[styles.lead, styles.center, { color: look.soft }]}>{textOf(book.end, lang)}</AppText>
        </View>
        <Button label={ui.again} onPress={onAgain} look={look} primary preferred testID="reader-again" />
        <Button label={ui.more} onPress={onMore} look={look} testID="reader-more" />
        {book.facts_checked?.length ? <Button label={ui.facts} onPress={onFacts} look={look} target="facts" testID="reader-facts" /> : null}
      </ScrollView>
    </View>
  );
}

/** the height the end card needs: the title, the goodnight line and three buttons */
const END_CARD = 360;

const styles = StyleSheet.create({
  root: { flex: 1 },
  row: { flex: 1, flexDirection: 'row' },
  col: { flex: 0 },
  flex: { flex: 1 },
  card: { flex: 1, margin: 12, borderRadius: RADIUS.card, borderWidth: 1, overflow: 'hidden' },
  cardBody: { flexGrow: 1, justifyContent: 'center', padding: 22 },
  gap: { gap: 14 },
  text: { fontFamily: FONT, fontWeight: '500' },
  h1: { fontSize: 26, lineHeight: 32, fontWeight: '800' },
  lead: { fontSize: 17, lineHeight: 25 },
  meta: { fontSize: 14, fontWeight: '600' },
  center: { textAlign: 'center' },
  tvCount: { fontSize: 18, fontWeight: '700', textAlign: 'center', paddingBottom: 12, fontVariant: ['tabular-nums'] },
  strip: { height: STRIP, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 10 },
});

/**
 * The page's gestures (UI-thread worklets): a horizontal swipe and a double tap. Exclusive, in this order: the swipe
 * wins once the finger moves sideways. No single-tap gesture competes, so the double tap turns the moment the second
 * tap lifts (its worklet hands the turn to JS at once), nothing waits for a recogniser to fail. Outside the React Compiler
 * ('use no memo'): compiled, the shared values the worklets read were touched while the reader rendered
 * (Reanimated's "Reading from value during render" warning).
 */
function usePageGestures(o: {
  drag: SharedValue<number>;
  locked: SharedValue<boolean>;
  canPrevSv: SharedValue<boolean>;
  canNextSv: SharedValue<boolean>;
  widthSv: SharedValue<number>;
  swiped: (dir: number) => void;
  onDouble: () => void;
  doubleOn: boolean;
}) {
  'use no memo';
  const { drag, locked, canPrevSv, canNextSv, widthSv, swiped, onDouble, doubleOn } = o;
  const pan = usePanGesture({
    // sideways only: a vertical drag fails it at once (the text card's own scroll), one finger only (a palm, two
    // little hands: nothing turns)
    activeOffsetX: [-16, 16],
    failOffsetY: [-14, 14],
    maxPointers: 1,
    onUpdate: (e) => {
      'worklet';
      if (locked.value) return;
      const x = e.translationX;
      // no page that way: it barely gives
      const blocked = (x < 0 && !canNextSv.value) || (x > 0 && !canPrevSv.value);
      drag.set(blocked ? x * 0.3 : x);
    },
    onDeactivate: (e) => {
      'worklet';
      if (locked.value) return;
      const dir = swipeDir(e.translationX, e.velocityX, widthSv.value);
      const ok = dir > 0 ? canNextSv.value : dir < 0 ? canPrevSv.value : false;
      if (ok) scheduleOnRN(swiped, dir);
      // the page drifts back from where the finger left it (the new one crossfades in meanwhile): no spring
      drag.set(withTiming(0, { duration: SETTLE_MS, easing: EASE_OUT }));
    },
  });
  const twice = useTapGesture({
    numberOfTaps: 2,
    maxDelay: DOUBLE_DELAY,
    maxDistance: 40,
    enabled: doubleOn,
    onActivate: () => {
      'worklet';
      if (!locked.value) scheduleOnRN(onDouble);
    },
  });
  return useExclusiveGestures(pan, twice);
}
