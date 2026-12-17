/**
 * The library: every bundled story in the site's sections (BooksSection.tsx: the series groups of stories.json,
 * then the rest), each a card with its still cover, title, blurb, reading time and "Read". Below: how to read with
 * a child, and Bob the pheasant's intro again. The grown-ups' corner (behind the gate) is the small button on top.
 * Follows night mode like the reader (night by default).
 * Apple TV: every card is one focusable tile (select = Read), the first one has the focus; the grown-ups' button and
 * Bob's replay take the focus too. The focus ring is calm and still (platform/tv.ts), the covers do not breathe.
 */
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, TVFocusGuideView, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Tap } from '@/components/tap';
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
import { tourFilter, TV } from '@/platform/tv';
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

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      const id = setTimeout(remeasure, 400);
      return () => {
        focused.current = false;
        clearTimeout(id);
      };
    }, []),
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
      const id = setTimeout(() => startTour(tourFilter, at ?? 0), 900);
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

  return (
    <View style={[styles.root, { backgroundColor: look.bg }]} testID="library">
      <ScrollView ref={scroll} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 28, paddingLeft: insets.left + pad, paddingRight: insets.right + pad, gap: 18 }}
        onMomentumScrollEnd={remeasure} onScrollEndDrag={remeasure}>
        {/* TV: the whole header row is a focus guide, so "up" from any tile reaches the grown-ups' button */}
        <TVFocusGuideView autoFocus style={styles.head}>
          <View style={styles.flex}>
            <AppText style={[styles.kicker, { color: look.soft }]}>{ui.kicker}</AppText>
            <AppText style={[styles.h1, { color: look.text }]} accessibilityRole="header">{ui.h}</AppText>
          </View>
          <Tap onPress={() => router.push('/grown-ups')} testID="library-grownups" hitSlop={6} style={[styles.grown, { backgroundColor: look.chip }]} night={settings.night}>
            <AppText style={[styles.grownText, { color: look.text }]}>{t('grownups.title')}</AppText>
          </Tap>
        </TVFocusGuideView>
        <AppText style={[styles.lead, { color: look.soft }]}>{ui.homeLead ?? ui.lead}</AppText>
        {groups.map((g, gi) => {
          const shelf = gi === 0;
          return (
            <Section key={g.id} title={g.title} look={look} shelf={shelf}>
              {g.books.map((b, i) => (
                <Card key={b.slug} book={b} width={cardW} look={look} lang={lang} ui={ui} target={shelf && i === 0} order={order++}
                  night={settings.night} first={TV && !step && shelf && i === 0} />
              ))}
            </Section>
          );
        })}
        <View style={[styles.how, { backgroundColor: look.card, borderColor: look.ring }]}>
          <AppText style={[styles.h2, { color: look.text }]} accessibilityRole="header">{ui.howT}</AppText>
          {how.map((h, i) => (
            <AppText key={i} style={[styles.lead, { color: look.soft }]}>{h}</AppText>
          ))}
          <Button label={tourUi(lang).replay} onPress={() => startTour(tourFilter)} look={look} target="replay" testID="library-intro" />
          <AppText style={[styles.small, { color: look.soft }]}>{t('about.promise')}</AppText>
        </View>
      </ScrollView>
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

function Card({ book, width, look, lang, ui, target, order, night, first }: {
  book: AppBook;
  width: number;
  look: ReaderLook;
  lang: string;
  ui: ReturnType<typeof useUi>;
  target: boolean;
  order: number;
  night: boolean;
  first: boolean;
}) {
  const reduced = useReducedMotion() || TV;
  // the cover breathes very gently (a 1 % swell over 7 s, each card in its own phase), on the UI thread
  const breath = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    breath.set(withDelay(order * 900, withRepeat(withTiming(1, { duration: 3500, easing: Easing.inOut(Easing.sin) }), -1, true)));
  }, [reduced, order, breath]);
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: 1.012 + 0.012 * breath.value }, { translateY: -2 * breath.value }] }));
  const h = Math.round(width / 1.6);
  const open = () => router.push(`/read/${book.slug}`);
  const meta = [book.minutes ? fill(ui.minutes, { n: book.minutes }) : null, fill(ui.pages, { n: book.pages.length })].filter(Boolean).join(' · ');
  if (TV) {
    // one tile for the remote: select opens the story; "Read" is its label
    return (
      <Tap onPress={open} hasTVPreferredFocus={first} accessibilityLabel={textOf(book.title, lang)} testID={`card-${book.slug}`} night={night}
        style={[styles.card, { width, backgroundColor: look.card, borderColor: look.ring }]}>
        <StoryPicture book={book.slug} scene={book.cover} seed={1} width={width} height={h} still />
        <View style={styles.cardBody}>
          <AppText style={[styles.cardTitle, { color: look.text }]}>{textOf(book.title, lang)}</AppText>
          <AppText style={[styles.cardBlurb, { color: look.soft }]} numberOfLines={3}>{textOf(book.blurb, lang)}</AppText>
          <AppText style={[styles.small, { color: look.soft }]}>{meta}</AppText>
          <Button label={ui.read} onPress={open} look={look} primary target={target ? 'read' : undefined} testID={`read-${book.slug}`} focusable={false} />
        </View>
      </Tap>
    );
  }
  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.delay(120 + order * 110).duration(600).easing(Easing.out(Easing.cubic))}
      style={[styles.card, { width, backgroundColor: look.card, borderColor: look.ring }]}
      testID={`card-${book.slug}`}
    >
      <Tap onPress={open} accessibilityRole="imagebutton" accessibilityLabel={textOf(book.title, lang)} scale={0.98} testID={`cover-${book.slug}`}>
        <View style={{ width, height: h, overflow: 'hidden' }}>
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
