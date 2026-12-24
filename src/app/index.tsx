/**
 * The library: every bundled story in the site's sections (BooksSection.tsx: the series groups of stories.json,
 * then the rest), each a card with its still cover, title, blurb, reading time and "Read". Below: how to read with
 * a child, and Bob the pheasant's intro again. The grown-ups' corner (behind the gate) is the small button on top.
 * Follows night mode like the reader (night by default).
 */
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type ScrollViewInstance, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Tap } from '@/components/tap';
import { BreathClock, CoverViewport, CoverViewportContext, useWatchCover, type CoverNode } from '@/components/cover-viewport';
import { useAppInsets } from '@/components/insets';
import { READER, RADIUS, type ReaderLook } from '@/constants/ui';
import { sections, textOf, type AppBook } from '@/content';
import { fill, useLang, useT, useUi } from '@/i18n';
import { tourUi } from '@/intro/script';
import { devOpen, devTourStep } from '@/state/dev';
import { remeasure, startTour, TOUR_BOOK, useTarget, useTourStep } from '@/intro/tour';
import { Button } from '@/reader/controls';
import { StoryPicture } from '@/reader/StoryPicture';
import { useReport } from '@/e2e/probe';
import { useSettings } from '@/state/settings';

export default function Library() {
  const lang = useLang();
  const ui = useUi();
  const t = useT();
  const settings = useSettings();
  const insets = useAppInsets();
  const { width } = useWindowDimensions();
  const look = settings.night ? READER.night : READER.day;
  const { step } = useTourStep();
  const focused = useRef(true);
  const scroll = useRef<ScrollViewInstance>(null);
  const [viewport] = useState(() => new CoverViewport());
  // one shared breathing clock for every cover (see Card), ticking at 20 Hz while a cover is in view
  const clock = useSharedValue(0);
  const lastTick = useSharedValue(-1000);
  const tick = useFrameCallback((f) => {
    if (f.timeSinceFirstFrame - lastTick.get() < TICK_MS) return;
    lastTick.set(f.timeSinceFirstFrame);
    clock.set(f.timeSinceFirstFrame);
  }, false);
  useEffect(() => {
    viewport.listen((busy) => tick.setActive(busy));
  }, [viewport, tick]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      viewport.setActive(true);
      const id = setTimeout(remeasure, 400);
      return () => {
        focused.current = false;
        viewport.setActive(false);
        clearTimeout(id);
      };
    }, [viewport]),
  );
  // the first launch: Bob introduces himself
  useEffect(() => {
    const open = devOpen();
    if (open) {
      const id = setTimeout(() => router.push(open as Href), 300);
      return () => clearTimeout(id);
    }
    const at = devTourStep();
    if ((!settings.introSeen || at != null) && !step) {
      const id = setTimeout(() => startTour(undefined, at ?? 0), 900);
      return () => clearTimeout(id);
    }
    // only on launch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // the intro goes into the reader when a step is there; back here, the bye step shows the replay button
  useEffect(() => {
    if (!step) return;
    if (step.at !== 'library' && focused.current) router.push(`/read/${TOUR_BOOK}`);
    if (step.id === 'bye') setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 300);
    if (step.id === 'hello' || step.id === 'shelf') scroll.current?.scrollTo({ y: 0, animated: false });
    const id = setTimeout(remeasure, 700);
    return () => clearTimeout(id);
  }, [step]);

  const cols = width >= 1000 ? 3 : width >= 640 ? 2 : 1;
  const pad = 16;
  const inner = width - insets.left - insets.right - pad * 2;
  const cardW = (inner - (cols - 1) * 14) / cols;
  const groups = sections(lang);
  const how = [ui.how[1], ui.how[3]].filter(Boolean) as string[];
  useReport('library', { lang, night: settings.night, books: groups.flatMap((g) => g.books.map((b) => b.slug)), h: ui.h });
  let order = 0;
  // a long word (German "Vorlesegeschichten") must not break in the middle of the header: shrink until it fits
  const [shrink, setShrink] = useState({ text: '', by: 0 });
  const small = shrink.text === ui.h ? shrink.by : 0;

  return (
    <View style={[styles.root, { backgroundColor: look.bg }]} testID="library">
      <CoverViewportContext.Provider value={viewport}>
      <BreathClock.Provider value={clock}>
      <ScrollView ref={scroll} scrollEventThrottle={100} onScroll={() => viewport.update()} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 28, paddingLeft: insets.left + pad, paddingRight: insets.right + pad, gap: 18 }}
        onMomentumScrollEnd={remeasure} onScrollEndDrag={remeasure}>
        <View style={styles.head}>
          <View style={styles.flex}>
            <AppText style={[styles.kicker, { color: look.soft }]}>{ui.kicker}</AppText>
            <AppText
              style={[styles.h1, { color: look.text }, small > 0 && { fontSize: 28 - small, lineHeight: 34 - small }]}
              accessibilityRole="header"
              onTextLayout={(e) => {
                if (lang === 'ja' || lang === 'zh') return;
                const cut = e.nativeEvent.lines.slice(0, -1).some((l) => !/[\s-]$/.test(l.text));
                if (cut && small < 10) setShrink({ text: ui.h, by: small + 2 });
              }}>
              {ui.h}
            </AppText>
          </View>
          <Tap onPress={() => router.push('/grown-ups')} testID="library-grownups" hitSlop={6} style={[styles.grown, { backgroundColor: look.chip }]}>
            <AppText style={[styles.grownText, { color: look.text }]}>{t('grownups.title')}</AppText>
          </Tap>
        </View>
        <AppText style={[styles.lead, { color: look.soft }]}>{ui.homeLead ?? ui.lead}</AppText>
        {groups.map((g, gi) => {
          const shelf = gi === 0;
          return (
            <Section key={g.id} title={g.title} look={look} shelf={shelf}>
              {g.books.map((b, i) => (
                <Card key={b.slug} book={b} width={cardW} look={look} lang={lang} ui={ui} target={shelf && i === 0} order={order++} />
              ))}
            </Section>
          );
        })}
        <View style={[styles.how, { backgroundColor: look.card, borderColor: look.ring }]}>
          <AppText style={[styles.h2, { color: look.text }]} accessibilityRole="header">{ui.howT}</AppText>
          {how.map((h, i) => (
            <AppText key={i} style={[styles.lead, { color: look.soft }]}>{h}</AppText>
          ))}
          <Button label={tourUi(lang).replay} onPress={() => startTour()} look={look} target="replay" testID="library-intro" />
          <AppText style={[styles.small, { color: look.soft }]}>{t('about.promise')}</AppText>
        </View>
      </ScrollView>
      </BreathClock.Provider>
      </CoverViewportContext.Provider>
    </View>
  );
}

function Section({ title, look, shelf, children }: { title: string | null; look: ReaderLook; shelf: boolean; children: React.ReactNode }) {
  const t = useTarget(shelf ? 'shelf' : undefined);
  return (
    <View {...t} style={styles.section}>
      {title ? <AppText style={[styles.h2, { color: look.text }]} accessibilityRole="header">{title}</AppText> : null}
      <View style={styles.grid}>{children}</View>
    </View>
  );
}

const TICK_MS = 50;

function Card({ book, width, look, lang, ui, target, order }: {
  book: AppBook;
  width: number;
  look: ReaderLook;
  lang: string;
  ui: ReturnType<typeof useUi>;
  target: boolean;
  order: number;
}) {
  const reduced = useReducedMotion();
  // The cover breathes very gently (a 1 % swell over 7 s, each card in its own phase). One animation per cover meant a
  // ShadowTree commit per cover per frame, also for covers far off screen: now one shared clock (ticking at 20 Hz,
  // far finer than a 1 % swell shows) drives every cover, and only a cover in view moves (cover-viewport.ts).
  const clock = useContext(BreathClock);
  const on = useSharedValue(false);
  const lastStyle = useSharedValue<ViewStyle | null>(null);
  const cover = useRef<CoverNode>(null);
  useWatchCover({ ref: cover, set: (v) => on.set(v) });
  const swell = useAnimatedStyle(() => {
    const keep = lastStyle.get();
    if (reduced || !clock || (!on.get() && keep)) return keep ?? { transform: [{ scale: 1.012 }, { translateY: 0 }] };
    // the former withRepeat(withTiming(1, 3500 ms, Easing.inOut(Easing.sin)), -1, reverse), after a delay of order × 0.9 s
    const u = Math.max(0, (clock.get() - order * 900) / 3500) % 2;
    const b = 0.5 - 0.5 * Math.cos(Math.PI * (u < 1 ? u : 2 - u));
    const style: ViewStyle = { transform: [{ scale: 1.012 + 0.012 * b }, { translateY: -2 * b }] };
    lastStyle.set(style);
    return style;
  });
  const h = Math.round(width / 1.6);
  const open = () => router.push(`/read/${book.slug}`);
  const meta = [book.minutes ? fill(ui.minutes, { n: book.minutes }) : null, fill(ui.pages, { n: book.pages.length })].filter(Boolean).join(' · ');
  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.delay(120 + order * 110).duration(600).easing(Easing.out(Easing.cubic))}
      style={[styles.card, { width, backgroundColor: look.card, borderColor: look.ring }]}
      testID={`card-${book.slug}`}
    >
      <Tap onPress={open} accessibilityRole="imagebutton" accessibilityLabel={textOf(book.title, lang)} scale={0.98} testID={`cover-${book.slug}`}>
        <View ref={cover} style={{ width, height: h, overflow: 'hidden' }}>
          <Animated.View style={swell}>
            <StoryPicture book={book.slug} scene={book.cover} seed={1} width={width} height={h} still />
          </Animated.View>
        </View>
      </Tap>
      <View style={styles.cardBody}>
        <AppText style={[styles.cardTitle, { color: look.text }]}>{textOf(book.title, lang)}</AppText>
        <AppText style={[styles.cardBlurb, { color: look.soft }]} numberOfLines={4}>{textOf(book.blurb, lang)}</AppText>
        <AppText style={[styles.small, { color: look.soft }]}>{meta}</AppText>
        <Button label={ui.read} onPress={open} look={look} primary target={target ? 'read' : undefined} testID={`read-${book.slug}`} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  kicker: { fontSize: 14, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: '800' },
  h2: { fontSize: 21, lineHeight: 27, fontWeight: '800' },
  lead: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  grown: { minHeight: 44, paddingHorizontal: 14, borderRadius: RADIUS.pill, justifyContent: 'center' },
  grownText: { fontSize: 14, fontWeight: '700' },
  section: { gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  card: { borderRadius: RADIUS.card, borderWidth: 1, overflow: 'hidden' },
  cardBody: { padding: 16, gap: 8 },
  cardTitle: { fontSize: 19, lineHeight: 24, fontWeight: '800' },
  cardBlurb: { fontSize: 15, lineHeight: 21 },
  how: { borderRadius: RADIUS.card, borderWidth: 1, padding: 18, gap: 12 },
});
