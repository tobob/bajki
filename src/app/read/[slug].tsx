/**
 * The reader: the site's mobile reader (pastelki frontend/src/bajki/ReaderPage.tsx), native. Screens: the cover
 * (title, blurb, „Zacznij czytać”), the pages (moving picture + the text a grown-up reads aloud) and the
 * „Dobranoc” end (the characters asleep, read again, other stories, the checked facts).
 *  - portrait: the picture edge to edge (4:3 crop of the 16:10 stage, cropFocus), the text card under it, the arrows
 *    and page count at the bottom;
 *  - landscape (phones, iPad, the iPhone Duo's outer display): the picture on the left (up to 64 % of the width,
 *    16:10), the text column on the right;
 *  - night mode on by default (Bob 2026-12-10), the bar hidden on phones until the round button brings it back
 *    (remembered), swipe or tap the picture's edge to turn, crossfading pictures, a calm text fade;
 *  - music (story, lullaby on the last pages) starts with the first tap, off with the switch; the screen stays awake.
 *  - Apple TV (Siri Remote, no touch: no swipe gesture): left/right turn the pages, select reads on (the next page),
 *    play/pause is the music. On a page the focus rests on the text (no ring: it is the reading state); up moves it
 *    into the top bar (back, night, music), down back to the text. The cover and the end have focusable buttons
 *    (select = start / read again). Menu goes back (RemoteRoot).
 *  - keyboard (the Mac, an iPad with a keyboard): the arrows turn the pages, space or return reads (start, the next
 *    page), escape goes back.
 */
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureDetector, useExclusiveGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  interpolateColor,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withSpring,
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
import { fitText, LINE_HEIGHT } from '@/reader/fit';
import { StoryPicture } from '@/reader/StoryPicture';
import { E2E, log, usePressable, useReport } from '@/e2e/probe';
import { turn as turnFeel } from '@/feel';
import { useRemote, type RemoteKey, type RemoteSource } from '@/platform/remote';
import { TV } from '@/platform/tv';
import { setSettings, useSettings } from '@/state/settings';

/** a swipe turns the page past a quarter of the picture's width, or when flicked */
const SWIPE_SHARE = 0.25;
const FLICK = 650;
/** the page settling back or arriving: soft, no bounce to speak of */
const SETTLE = { damping: 22, stiffness: 180, mass: 0.9 };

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
  // Apple TV: the remote's focus is in the top bar (left/right move along it), else left/right turn the pages
  const [barFocus, setBarFocus] = useState(false);
  const started = useRef(false);

  const landscape = width > height;
  const tablet = Math.min(width, height) >= 600;
  const night = settings.night;
  const look = night ? READER.night : READER.day;
  // the bar: hidden on phones by default, shown on bigger screens; always shown while Bob explains it
  const barHidden = !TV && !step && (settings.barHidden ?? !tablet);

  const go = useCallback(
    (to: number) => {
      const s = Math.max(0, Math.min(N + 1, to));
      setScreen(s);
      setSettings((x) => ({ ...x, place: { ...x.place, [book.slug]: s <= N ? s : 0 } }));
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

  // ── the page follows the finger (UI thread): it slides with the swipe, the picture a little ahead of the text
  // (parallax), fades as it leaves, and the next one springs in from the other side. Arrows and taps do the same.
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
  const arrive = useCallback(
    (dir: number) => {
      turnBy.current(dir);
      turnFeel();
      log({ turn: dir });
      if (E2E)
        setTimeout(() => {
          const [n, ms, slow, max] = perf.get();
          if (n) log({ fps: Math.round((n! * 1000) / ms!), frames: n, slow, maxMs: Math.round(max!) });
          perf.set([0, 0, 0, 0]);
        }, 900);
      if (reduced) return drag.set(0);
      drag.set(dir * width * 0.22);
      drag.set(withSpring(0, SETTLE));
    },
    [drag, perf, reduced, width],
  );
  const flip = useCallback(
    (dir: number) => {
      if ((dir > 0 && screen > N) || (dir < 0 && screen <= 0)) return;
      if (reduced) return arrive(dir);
      drag.set(
        withTiming(-dir * width * 0.32, { duration: 170 }, (done) => {
          if (done) scheduleOnRN(arrive, dir);
        }),
      );
    },
    [arrive, drag, reduced, screen, N, width],
  );
  // night and day cross-fade (0.7 s) instead of flipping
  const nightP = useSharedValue(night ? 1 : 0);
  useEffect(() => {
    nightP.set(reduced ? (night ? 1 : 0) : withTiming(night ? 1 : 0, { duration: 700 }));
  }, [night, reduced, nightP]);
  const rootStyle = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(nightP.value, [0, 1], [READER.day.bg, READER.night.bg]) }));
  const leave = (k: number) => {
    'worklet';
    const w = Math.max(1, widthSv.value);
    return 1 - Math.min(1, Math.abs(drag.value) / (w * 0.45)) * 0.85 * k;
  };
  const picStyle = useAnimatedStyle(() => ({ transform: [{ translateX: drag.value }], opacity: leave(0.6) }));
  const bodyStyle = useAnimatedStyle(() => ({ transform: [{ translateX: drag.value * 0.7 }], opacity: leave(1) }));
  // e2e: the same turns a swipe makes
  usePressable('reader-swipe-next', () => flip(1));
  usePressable('reader-swipe-prev', () => flip(-1));

  const scene = useMemo(() => (screen === 0 ? book.cover : screen > N ? endScene(book) : book.pages[screen - 1]!), [screen, book, N]);

  // ── layout ──────────────────────────────────────────────────────────────────────────────────────────────────
  const barH = barHidden ? 0 : 56;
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

  // ── turning: swipe the picture, or tap its edges ────────────────────────────────────────────────────────────
  const pan = usePanGesture({
    activeOffsetX: [-14, 14],
    failOffsetY: [-24, 24],
    onUpdate: (e) => {
      'worklet';
      if (locked.value) return;
      const x = e.translationX;
      // no page that way: it only gives a little (rubber band)
      const blocked = (x < 0 && !canNextSv.value) || (x > 0 && !canPrevSv.value);
      drag.set(blocked ? x * 0.18 : x);
    },
    onDeactivate: (e) => {
      'worklet';
      if (locked.value) return;
      const w = Math.max(1, widthSv.value);
      const dir = e.translationX < -w * SWIPE_SHARE || e.velocityX < -FLICK ? 1 : e.translationX > w * SWIPE_SHARE || e.velocityX > FLICK ? -1 : 0;
      const ok = dir > 0 ? canNextSv.value : dir < 0 ? canPrevSv.value : false;
      if (!ok) {
        drag.set(withSpring(0, SETTLE));
        return;
      }
      drag.set(
        withTiming(-dir * w * 0.45, { duration: 160 }, (done) => {
          if (done) scheduleOnRN(arrive, dir);
        }),
      );
    },
  });
  const tap = useTapGesture({
    runOnJS: true,
    onActivate: (e) => {
      if (tourStep()) return;
      if (e.x > pic.w * 0.7) flip(1);
      else if (e.x < pic.w * 0.3) flip(-1);
    },
  });
  const gesture = useExclusiveGestures(pan, tap);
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

  const title = textOf(book.title, lang);
  const textPad = 22;
  const cardW = col.w - (landscape ? 24 : 24);
  const cardH = col.h - 24;
  const maxSize = TV ? 48 : tablet ? 30 : 22;
  const minSize = TV ? 26 : 14.5;
  const isPage = screen > 0 && screen <= N;

  // ── the Siri Remote and the keyboard (the same turns as the arrows) ──────────────────────────────────────────
  useRemote((key: RemoteKey, from: RemoteSource) => {
    if (facts) return false;
    if (from === 'tv' && barFocus) return false;
    const read = key === 'space' || (key === 'select' && (from === 'keyboard' || isPage));
    if (key === 'right' || read) {
      if (screen === 0) go(1);
      else if (isPage) flip(1);
      else return false;
      return true;
    }
    if (key === 'left' && screen > 0) {
      flip(-1);
      return true;
    }
    if (key === 'playPause') {
      toggleMusic();
      return true;
    }
    return false;
  });
  const tvFirst = TV && !step;

  const body = (() => {
    if (screen === 0) return <Cover book={book} look={look} ui={ui} lang={lang} onStart={() => go(1)} tvFirst={tvFirst} />;
    if (screen > N)
      return (
        <End book={book} look={look} ui={ui} lang={lang} onAgain={() => go(1)} onMore={() => router.back()} onFacts={() => setFacts(true)}
          tvFirst={tvFirst && !facts} />
      );
    const text = textOf(book.pages[screen - 1]!.text, lang);
    const size = fitText(text, cardW - textPad * 2, cardH - textPad * 2, minSize, maxSize);
    return <PageText key={screen} text={text} size={size} look={look} reduced={reduced} nightP={nightP} screen={screen} onFit={setOverflow} tvFirst={tvFirst} />;
  })();

  const top = !barHidden ? (
    <TopBar title={title} look={look} night={night} music={settings.music} onBack={() => router.back()} onNight={toggleNight}
      onMusic={toggleMusic} onHide={() => setBar(true)} labels={labels} onFocusChange={TV ? setBarFocus : undefined} />
  ) : null;
  const nav = navH ? (
    <NavBar look={look} n={screen} total={N} canPrev={screen > 0} canNext={screen <= N} onPrev={() => flip(-1)} onNext={() => flip(1)}
      labels={{ prev: ui.prev, next: ui.next, page: fill(ui.page, { n: screen, total: N }) }} />
  ) : null;
  const showBar = barHidden ? (
    <IconButton glyph="↓" label={ui.showBar} onPress={() => setBar(false)} look={READER.night} testID="reader-show"
      style={[styles.show, { top: insets.top + 8, right: insets.right + 10 }]} />
  ) : null;

  const pictureView = (
    <View {...picTarget} style={{ width: pic.w, height: pic.h, overflow: 'hidden' }}>
      <Animated.View style={picStyle}>
        <StoryPicture book={book.slug} scene={scene} seed={screen + 1} width={pic.w} height={pic.h} still={reduced} paused={facts} />
      </Animated.View>
    </View>
  );
  // Apple TV has no touch: no swipe or tap gesture there, the remote turns the pages (useRemote above)
  const picture = TV ? pictureView : <GestureDetector gesture={gesture}>{pictureView}</GestureDetector>;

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
            <Animated.View style={[styles.flex, bodyStyle]}>{body}</Animated.View>
            {nav}
          </View>
        </View>
      ) : (
        <View style={[styles.flex, { paddingBottom: insets.bottom }]}>
          <View style={{ height: insets.top + barH, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right, backgroundColor: look.bg }}>{top}</View>
          {picture}
          <View style={[styles.flex, { paddingLeft: insets.left, paddingRight: insets.right }]}>
            <Animated.View style={[styles.flex, bodyStyle]}>{body}</Animated.View>
            {nav}
          </View>
        </View>
      )}
      {showBar}
      <FactsSheet open={facts} onClose={() => setFacts(false)} book={book} lang={lang} title={ui.facts} />
    </Animated.View>
  );
}

function PageText({ text, size, look, reduced, nightP, screen, onFit, tvFirst }: {
  text: string;
  screen: number;
  size: number;
  look: ReaderLook;
  reduced: boolean;
  nightP: SharedValue<number>;
  /** how many points the text is taller than its card (0 = it fits without scrolling) */
  onFit: (f: { page: number; over: number }) => void;
  /** Apple TV: the text takes the remote's focus (no ring: select and left/right are handled by the reader) */
  tvFirst: boolean;
}) {
  const t = useTarget('text');
  const box = useRef({ h: 0, c: 0 });
  const fit = () => {
    if (box.current.h && box.current.c) onFit({ page: screen, over: Math.max(0, Math.round(box.current.c - box.current.h)) });
  };
  const card = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(nightP.value, [0, 1], [READER.day.card, READER.night.card]) }));
  const ink = useAnimatedStyle(() => ({ color: interpolateColor(nightP.value, [0, 1], [READER.day.text, READER.night.text]) }));
  const page = (
    <Animated.View {...t} style={[styles.card, { borderColor: look.ring }, card]}>
      <ScrollView contentContainerStyle={styles.cardBody} showsVerticalScrollIndicator={false}
        onLayout={(e) => { box.current.h = e.nativeEvent.layout.height; fit(); }}
        onContentSizeChange={(_, h) => { box.current.c = h; fit(); }}>
        <Animated.Text
          entering={reduced ? undefined : FadeIn.duration(700)}
          style={[styles.text, { fontSize: size, lineHeight: size * LINE_HEIGHT }, ink]}
          testID="reader-text"
        >
          {text}
        </Animated.Text>
      </ScrollView>
    </Animated.View>
  );
  if (!TV) return page;
  return (
    <Pressable hasTVPreferredFocus={tvFirst} accessibilityRole="text" style={styles.flex}>
      {page}
    </Pressable>
  );
}

type UiT = ReturnType<typeof useUi>;

function Cover({ book, look, ui, lang, onStart, tvFirst }: { book: AppBook; look: ReaderLook; ui: UiT; lang: string; onStart: () => void; tvFirst: boolean }) {
  const meta = [book.minutes ? fill(ui.minutes, { n: book.minutes }) : null, fill(ui.pages, { n: book.pages.length }), book.age ? fill(ui.age, { age: book.age }) : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <View style={[styles.card, { backgroundColor: look.card, borderColor: look.ring }]}>
      <ScrollView contentContainerStyle={[styles.cardBody, styles.gap]}>
        <AppText style={[styles.h1, { color: look.text }]} accessibilityRole="header">{textOf(book.title, lang)}</AppText>
        <AppText style={[styles.lead, { color: look.soft }]}>{textOf(book.blurb, lang)}</AppText>
        <AppText style={[styles.meta, { color: look.soft }]}>{meta}</AppText>
        <Button label={ui.start} onPress={onStart} look={look} primary target="start" testID="reader-start" preferredFocus={tvFirst} />
      </ScrollView>
    </View>
  );
}

function End({ book, look, ui, lang, onAgain, onMore, onFacts, tvFirst }: {
  book: AppBook;
  look: ReaderLook;
  ui: UiT;
  lang: string;
  onAgain: () => void;
  onMore: () => void;
  onFacts: () => void;
  tvFirst: boolean;
}) {
  const good = useTarget('goodnight');
  return (
    <View style={[styles.card, { backgroundColor: look.card, borderColor: look.ring }]}>
      <ScrollView contentContainerStyle={[styles.cardBody, styles.gap]}>
        <View {...good}>
          <AppText style={[styles.h1, styles.center, { color: look.text }]} accessibilityRole="header">{ui.goodnight}</AppText>
          <AppText style={[styles.lead, styles.center, { color: look.soft }]}>{textOf(book.end, lang)}</AppText>
        </View>
        <Button label={ui.again} onPress={onAgain} look={look} primary testID="reader-again" preferredFocus={tvFirst} />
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
  show: { position: 'absolute', backgroundColor: 'rgba(29, 25, 52, 0.55)', borderRadius: 28 },
});

