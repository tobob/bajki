/**
 * Bob the pheasant's intro on top of the app (root layout): the screen dims softly except for a lit, rounded hole
 * around the control of the step; Bob stands by his speech bubble on the other half of the screen, turned to the
 * control, and says the line (recorded voice in pl/en, the bubble in every language). "Next" goes on, "Skip" ends it;
 * nothing moves by itself, nothing flashes. Replay: the library's how-to card, or the grown-ups' corner.
 * Apple TV: "Next" takes the remote's focus and the focus stays in the bubble (Menu skips, RemoteRoot.tsx).
 */
import { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, TVFocusGuideView, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { Canvas, FillType, PaintStyle, Picture, Skia } from 'react-native-skia';

import { say, stopVoice } from '@/audio';
import { AppText } from '@/components/app-text';
import { useAppInsets } from '@/components/insets';
import { ACCENTS, CREAM, INK, RADIUS } from '@/constants/ui';
import { useLang, useUi } from '@/i18n';
import { focusRing } from '@/platform/tv';
import { useSkiaLoop } from '@/render/loop';

import { BobActor } from './actor';
import { lineOf, tourUi } from './script';
import { endTour, nextStep, remeasure, useTargetRect, useTourStep, type Rect } from './tour';
import { VOICE, VOICE_MS } from './voice';

const BOB = 132;
const PAD = 10;

export function Intro() {
  const { step, n, total } = useTourStep();
  const lang = useLang();
  const ui = useUi();
  const insets = useAppInsets();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const rect = useTargetRect(step && step.target !== 'none' ? step.target : undefined);
  const actor = useMemo(() => new BobActor(), []);
  const clock = useRef(0);

  const text = step ? lineOf(lang, step.id, { read: ui.read, start: ui.start, goodnight: ui.goodnight }) : '';
  const words = tourUi(lang);

  // the bubble goes to the half of the screen away from the lit control
  const targetMid = rect ? rect.y + rect.height / 2 : height / 2;
  const atTop = !!rect && targetMid > height * 0.5;
  const targetX = rect ? rect.x + rect.width / 2 : width / 2;
  const panelW = Math.min(width - insets.left - insets.right - 24, 560);
  const panelLeft = Math.max(insets.left + 12, Math.min(width - insets.right - 12 - panelW, targetX - panelW / 2));
  const bobRight = targetX < width / 2; // Bob stands on the far side and looks at the control
  const bobX = bobRight ? panelLeft + panelW - BOB : panelLeft;

  useEffect(() => {
    if (!step) return;
    actor.face(rect ? targetX > bobX + BOB / 2 : true);
    const ms = VOICE_MS[lang]?.[step.id];
    const talk = ms ? ms / 1000 - 0.3 : estimate(text, lang);
    actor.act(step.act, clock.current, talk);
    say(VOICE[lang]?.[step.id]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, lang]);
  useEffect(() => {
    if (!step) stopVoice();
  }, [step]);
  useEffect(() => () => stopVoice(), []);
  // screens slide in (navigation, scrolling): measure the target again until it has settled
  useEffect(() => {
    if (!step) return;
    const ids = [150, 450, 900, 1500].map((ms) => setTimeout(remeasure, ms));
    return () => ids.forEach(clearTimeout);
  }, [step]);

  const bob = useSkiaLoop(
    (c, t) => {
      clock.current = Math.max(0, t);
      actor.draw(c, t < 0 ? 1 : t, BOB);
    },
    BOB,
    BOB,
    { paused: !step, still: reduced, version: reduced ? step : undefined },
  );

  if (!step) return null;
  const last = n === total - 1;
  const hole = rect ? grow(rect, PAD) : null;

  return (
    <View style={StyleSheet.absoluteFill} testID="intro">
      <Animated.View key={`dim-${step.id}`} entering={reduced ? undefined : FadeIn.duration(400)} exiting={reduced ? undefined : FadeOut.duration(250)} style={StyleSheet.absoluteFill}>
        <Dim width={width} height={height} hole={hole} />
      </Animated.View>
      <Animated.View
        key={`panel-${step.id}`}
        entering={reduced ? undefined : FadeIn.duration(400)}
        style={[
          styles.panel,
          { width: panelW, left: panelLeft },
          !rect ? { top: height / 2 - 140 } : atTop ? { top: insets.top + 12 } : { bottom: insets.bottom + 12 },
        ]}
      >
        <View style={[styles.bob, { alignSelf: bobRight ? 'flex-end' : 'flex-start' }]}>
          <Canvas style={{ width: BOB, height: BOB }} pointerEvents="none">
            <Picture picture={bob} />
          </Canvas>
        </View>
        <View style={styles.bubble} accessibilityLiveRegion="polite">
          <AppText style={styles.name}>{words.name}</AppText>
          <AppText style={styles.line} testID="intro-line">{text}</AppText>
          <TVFocusGuideView style={styles.row} autoFocus trapFocusUp trapFocusDown trapFocusLeft trapFocusRight>
            <Pressable onPress={endTour} accessibilityRole="button" testID="intro-skip" hitSlop={6} style={({ pressed, focused }) => [styles.skip, pressed && styles.pressed, focusRing(focused, false)]}>
              <AppText style={styles.skipText}>{words.skip}</AppText>
            </Pressable>
            <AppText style={styles.count}>{`${n + 1} / ${total}`}</AppText>
            <Pressable onPress={last ? endTour : nextStep} accessibilityRole="button" testID="intro-next" hitSlop={6} hasTVPreferredFocus
              style={({ pressed, focused }) => [styles.next, pressed && styles.pressed, focusRing(focused, false)]}>
              <AppText style={styles.nextText}>{last ? words.done : words.next}</AppText>
            </Pressable>
          </TVFocusGuideView>
        </View>
      </Animated.View>
    </View>
  );
}


/** seconds Bob's beak moves for a line (≈ the recorded voice: 13 letters a second; CJK 6 glyphs) */
function estimate(text: string, lang: string): number {
  const per = lang === 'ja' || lang === 'zh' ? 6 : 13;
  return Math.min(9, Math.max(1.2, text.replace(/\s+/g, '').length / per));
}

const grow = (r: Rect, d: number): Rect => ({ x: r.x - d, y: r.y - d, width: r.width + 2 * d, height: r.height + 2 * d });

function Dim({ width, height, hole }: { width: number; height: number; hole: Rect | null }) {
  const pic = useMemo(() => {
    const rec = Skia.PictureRecorder();
    const c = rec.beginRecording(Skia.XYWHRect(0, 0, width, height));
    const dim = Skia.Paint();
    dim.setColor(Skia.Color('rgba(20, 17, 39, 0.62)'));
    const b = Skia.PathBuilder.Make();
    b.addRect(Skia.XYWHRect(0, 0, width, height));
    if (hole) {
      const r = Math.min(28, Math.min(hole.width, hole.height) / 2);
      b.addRRect(Skia.RRectXY(Skia.XYWHRect(hole.x, hole.y, hole.width, hole.height), r, r));
    }
    b.setFillType(FillType.EvenOdd);
    c.drawPath(b.detach(), dim);
    if (hole) {
      const ring = Skia.Paint();
      ring.setAntiAlias(true);
      ring.setStyle(PaintStyle.Stroke);
      ring.setStrokeWidth(3);
      ring.setColor(Skia.Color(ACCENTS.sun.DEFAULT));
      const r = Math.min(28, Math.min(hole.width, hole.height) / 2);
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(hole.x, hole.y, hole.width, hole.height), r, r), ring);
    }
    return rec.finishRecordingAsPicture();
  }, [width, height, hole]);
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Picture picture={pic} />
    </Canvas>
  );
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', gap: 0 },
  bob: { width: BOB, height: BOB, marginBottom: -18, zIndex: 1 },
  bubble: { backgroundColor: CREAM[50], borderRadius: RADIUS.card, padding: 18, gap: 10, boxShadow: '0px 6px 22px rgba(0, 0, 0, 0.28)' },
  name: { fontSize: 13, fontWeight: '800', color: ACCENTS.peach.deep, textTransform: 'uppercase', letterSpacing: 0.6 },
  line: { fontSize: 19, lineHeight: 27, color: INK.DEFAULT, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  skip: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  skipText: { fontSize: 16, fontWeight: '700', color: INK.soft },
  count: { fontSize: 13, fontWeight: '700', color: INK.faint, fontVariant: ['tabular-nums'] },
  next: { minHeight: 48, paddingHorizontal: 22, borderRadius: RADIUS.pill, justifyContent: 'center', backgroundColor: INK.DEFAULT },
  nextText: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  pressed: { opacity: 0.7 },
});
