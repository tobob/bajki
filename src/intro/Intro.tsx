/**
 * Bob the pheasant's intro on top of the app (root layout): the screen dims softly except for a lit, rounded hole
 * around the control of the step; Bob stands by his speech bubble on the other half of the screen, turned to the
 * control, and says the line (recorded voice in pl/en, the bubble in every language). Now and then he leaves his spot
 * for a big moment right in front of the camera (stage.ts: too close, a peeking eye, a slide, his tail, a huge yawn,
 * a bow). Layers: the dim, then Bob on a full-screen canvas (he never takes a tap), then the bubble, so "Next" and
 * "Skip" are always on top and reachable. Pages never turn by themselves; nothing flashes. Reduced motion: Bob stays
 * by his bubble, still. Replay: the library's how-to card, or the grown-ups' corner.
 */
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { Canvas, FillType, Group, PaintStyle, Picture, Rect as SkRect, Skia, type SkPicture } from 'react-native-skia';

import { say, stopVoice } from '@/audio';
import { AppText } from '@/components/app-text';
import { Tap } from '@/components/tap';
import { E2E, report, useReport } from '@/e2e/probe';
import { useAppInsets } from '@/components/insets';
import { ACCENTS, CREAM, INK, RADIUS } from '@/constants/ui';
import { useLang, useUi } from '@/i18n';
import { useSkiaLoop } from '@/render/loop';
import { devIntroT } from '@/state/dev';

import { BobActor } from './actor';
import { lineOf, tourUi } from './script';
import { boxAt, CAMEOS, darkAt, FEATURE, type StageCtx } from './stage';
import { endTour, nextStep, rectOf, remeasure, useTargetRect, useTourStep, type Rect } from './tour';
import { VOICE, VOICE_MS } from './voice';

const FREEZE = devIntroT();
const NIGHT_TINT = '#141127';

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
  const [laid, setLaid] = useState<{ key: string; y: number } | null>(null);
  const cameo = step && !reduced ? CAMEOS[step.id] : undefined;

  const text = step ? lineOf(lang, step.id, { read: ui.read, start: ui.start, goodnight: ui.goodnight }) : '';
  const words = tourUi(lang);

  // the bubble goes to the half of the screen away from the lit control (no control: at the bottom, so Bob's big
  // entrance has the screen)
  const targetMid = rect ? rect.y + rect.height / 2 : height / 2;
  const atTop = !!rect && targetMid > height * 0.5;
  const targetX = rect ? rect.x + rect.width / 2 : width / 2;
  const panelW = Math.min(width - insets.left - insets.right - 24, 560);
  const panelLeft = Math.max(insets.left + 12, Math.min(width - insets.right - 12 - panelW, targetX - panelW / 2));
  const bobRight = targetX < width / 2; // Bob stands on the far side and looks at the control
  const bobX = bobRight ? panelLeft + panelW - BOB : panelLeft;

  const faceRight = rect ? targetX > bobX + BOB / 2 : true;
  // where Bob stands by the bubble (the empty square at the top of the panel, once the panel has laid out)
  const stepKey = step ? `${n}-${step.id}` : '';
  const panelY = laid?.key === stepKey ? laid.y : null;
  const homeY = panelY ?? (!rect ? height - insets.bottom - 220 : atTop ? insets.top + 12 : height / 2);
  const ctx: StageCtx = { W: width, H: height, home: { x: bobX + BOB / 2, y: homeY + BOB / 2, s: BOB, flip: faceRight }, picture: rectOf('picture'), target: rect };

  useEffect(() => {
    if (!step) return;
    actor.face(faceRight);
    const ms = VOICE_MS[lang]?.[step.id];
    const talk = ms ? ms / 1000 - 0.3 : estimate(text, lang);
    if (cameo) actor.cameo(cameo.moves, cameo.voice, talk, cameo.done);
    else actor.act(step.act, 0, talk);
    if (!cameo?.voice) {
      say(VOICE[lang]?.[step.id]);
      return;
    }
    const id = setTimeout(() => say(VOICE[lang]?.[step.id]), cameo.voice * 1000);
    return () => clearTimeout(id);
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

  // Bob on the whole screen: by his bubble, or right in front of the camera in a big moment; t = seconds of the step.
  // Two clocks: the engine's poses (beak, eyes, head, tail, walks; the vendored Pastelki engine is plain JS) are
  // recorded into a picture 30 times a second on the JS thread; his breath and a slow sway are a transform on the
  // UI thread (Reanimated frame clock), so he keeps breathing even while JS is busy. Reduced motion: no cameos, no
  // sway; he still breathes, blinks and talks, softly by his bubble.
  const box = useSharedValue([0, 0, 0]);
  const dark = useSharedValue(0);
  const stage = useSkiaLoop(
    (c, t) => {
      const tt = FREEZE ?? (t < 0 ? 1 : t);
      dark.set(darkAt(cameo, tt));
      const b = boxAt(cameo, ctx, tt);
      box.set([b.x, b.y, b.s]);
      actor.drawAt(c, tt, b);
    },
    width,
    height,
    // a still frame is drawn again once the bubble has laid out (his spot is known then)
    { paused: !step, still: FREEZE != null, version: step ? `${n}-${step.id}-${lang}${FREEZE != null ? `-${panelY}` : ''}` : undefined },
  );
  const clock = useSharedValue(0);
  const ticking = !!step && FREEZE == null;
  // (its second argument only counts at mount: the intro mounts before any step, so start and stop it here)
  const frames = useFrameCallback((f) => {
    clock.set(f.timeSinceFirstFrame / 1000);
  }, false);
  useEffect(() => {
    frames.setActive(ticking);
  }, [frames, ticking]);
  const sway = reduced ? 0 : 1;
  const idle = useDerivedValue(() => {
    const t = clock.get();
    const [x, y, s] = box.get();
    // about his feet; the breath lifts his chest (3.2 s), the sway is slow (5.3 s) and smaller when he is huge
    const fx = x!, fy = y! + (FEATURE.feet.y - 0.5) * s!;
    const b = Math.sin((2 * Math.PI * t) / 3.2) * 0.022;
    const r = sway * Math.sin((2 * Math.PI * t) / 5.3) * (s! > 300 ? 0.008 : 0.03);
    return [{ translateX: fx }, { translateY: fy }, { rotate: r }, { scaleX: 1 - b * 0.5 }, { scaleY: 1 + b }, { translateX: -fx }, { translateY: -fy }];
  });

  useReport('intro', { step: step?.id ?? null, n, total, cameo: !!cameo, reduced });
  // e2e: is Bob really on screen? Twice a second the stage's current frame is drawn small and his pixels counted
  // (his orange and green; not the night tint), with the canvas' laid-out size (bob: share of the screen he covers)
  const [canvasSize, setCanvasSize] = useState('');
  useEffect(() => {
    if (!E2E || !step) return;
    let live = true;
    let busy = false;
    const id = setInterval(async () => {
      if (busy) return;
      busy = true;
      const [share, sig, area] = await bobShare(stage.get(), width, height).finally(() => (busy = false));
      // a frame measured for the step before must not land after this step's report was cleared
      if (live) report('bob', { step: step.id, share, area, sig, clock: Math.round(clock.get() * 100) / 100, canvas: canvasSize, window: `${Math.round(width)}x${Math.round(height)}` });
    }, 500);
    return () => {
      live = false;
      clearInterval(id);
      report('bob', null);
    };
  }, [step, stage, clock, width, height, canvasSize]);
  if (!step) return null;
  const last = n === total - 1;
  const hole = rect ? grow(rect, PAD) : null;

  return (
    <View style={StyleSheet.absoluteFill} testID="intro">
      <Animated.View key={`dim-${step.id}`} entering={reduced ? undefined : FadeIn.duration(400)} exiting={reduced ? undefined : FadeOut.duration(250)} style={StyleSheet.absoluteFill}>
        <Dim width={width} height={height} hole={hole} />
      </Animated.View>
      <Canvas
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
        onLayout={E2E ? (e) => setCanvasSize(`${Math.round(e.nativeEvent.layout.width)}x${Math.round(e.nativeEvent.layout.height)}`) : undefined}
      >
        <SkRect x={0} y={0} width={width} height={height} color={NIGHT_TINT} opacity={dark} />
        <Group transform={idle}>
          <Picture picture={stage} />
        </Group>
      </Canvas>
      <Animated.View
        key={`panel-${step.id}`}
        entering={reduced ? undefined : FadeIn.duration(400)}
        onLayout={(e) => setLaid({ key: stepKey, y: Math.round(e.nativeEvent.layout.y) })}
        style={[
          styles.panel,
          { width: panelW, left: panelLeft },
          !rect && step.target !== 'none' ? { top: height / 2 - 140 } : atTop ? { top: insets.top + 12 } : { bottom: insets.bottom + 12 },
        ]}
      >
        {/* Bob's spot: he is drawn on the stage canvas behind the bubble, standing here */}
        <View style={[styles.bob, { alignSelf: bobRight ? 'flex-end' : 'flex-start' }]} />
        <View style={styles.bubble} accessibilityLiveRegion="polite">
          <AppText style={styles.name}>{words.name}</AppText>
          <AppText style={styles.line} testID="intro-line">{text}</AppText>
          <View style={styles.row}>
            <Tap onPress={endTour} testID="intro-skip" hitSlop={6} style={styles.skip}>
              <AppText style={styles.skipText}>{words.skip}</AppText>
            </Tap>
            <AppText style={styles.count}>{`${n + 1} / ${total}`}</AppText>
            <Tap onPress={last ? endTour : nextStep} testID="intro-next" hitSlop={6} style={styles.next}>
              <AppText style={styles.nextText}>{last ? words.done : words.next}</AppText>
            </Tap>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}


/** e2e: the share of the screen Bob's colours cover in this frame (drawn at 1/8 size on the CPU), and a checksum of
 * the frame (two frames a second apart differ when he moves) */
async function bobShare(p: SkPicture, w: number, h: number): Promise<[number, number, number]> {
  const k = 1 / 8;
  const sw = Math.max(1, Math.round(w * k)), sh = Math.max(1, Math.round(h * k));
  const surface = Skia.Surface.MakeRaster(sw, sh);
  if (!surface) return [-1, 0, 0];
  const c = surface.getCanvas();
  c.scale(k, k);
  c.drawPicture(p);
  surface.flush();
  const px = await surface.makeImageSnapshot().readPixels();
  if (!px) return [-1, 0, 0];
  let n = 0;
  let sig = 0;
  for (let i = 0; i < px.length; i += 4) {
    // something bright and coloured: not empty
    if (px[i + 3]! > 120 && Math.max(px[i]!, px[i + 1]!, px[i + 2]!) > 90) n++;
    sig = (sig * 31 + px[i]! + px[i + 1]! * 3 + px[i + 3]! * 7) % 1000003;
  }
  // share of the screen, checksum, and his area in pt² (each sample pixel is 8 × 8 pt)
  return [Math.round((n / (sw * sh)) * 1000) / 1000, sig, n * 64];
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
  bob: { width: BOB, height: BOB, marginBottom: -18 },
  bubble: { backgroundColor: CREAM[50], borderRadius: RADIUS.card, padding: 18, gap: 10, boxShadow: '0px 6px 22px rgba(0, 0, 0, 0.28)' },
  name: { fontSize: 13, fontWeight: '800', color: ACCENTS.peach.deep, textTransform: 'uppercase', letterSpacing: 0.6 },
  line: { fontSize: 19, lineHeight: 27, color: INK.DEFAULT, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  skip: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  skipText: { fontSize: 16, fontWeight: '700', color: INK.soft },
  count: { fontSize: 13, fontWeight: '700', color: INK.faint, fontVariant: ['tabular-nums'] },
  next: { minHeight: 48, paddingHorizontal: 22, borderRadius: RADIUS.pill, justifyContent: 'center', backgroundColor: INK.DEFAULT },
  nextText: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
});
