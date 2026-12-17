/**
* Parental gate (copied from Dobranoc/Kolorowanki, same as Pasujki — keep the three in step): (1) press and hold for 3 s, then (2) answer a multiplication
 * written out in words in the UI language, using big number buttons. Pre-readers can't decode the
 * words and the task is new every time. A wrong answer quietly leaves the gate (no hint, no buzzer).
 *
 * API: `<ParentalGate onPass onFail />` inline (the grown-ups screen and the sheet before a fact's source opens).
 *
 * testIDs (E2E, keep stable): gate, gate-hold, gate-question, gate-answer-<n> (n = the number on the button), gate-cancel.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Tap } from '@/components/tap';
import { log, usePressable } from '@/e2e/probe';
import { unlock } from '@/feel';
import { ACCENTS, NIGHT, RADIUS } from '@/constants/ui';
import { numberWord, useLang, useT } from '@/i18n';
import { focusRing } from '@/platform/tv';

const HOLD_MS = 3000;

type Question = { a: number; b: number; answer: number; options: number[] };

export function makeQuestion(): Question {
  const a = 3 + Math.floor(Math.random() * 7); // 3..9
  const b = 2 + Math.floor(Math.random() * 8); // 2..9
  const answer = a * b;
  // Distractors are plausible neighbours so guessing rarely works.
  const near = [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, answer + 2, answer - 2].filter((n) => n > 0 && n !== answer);
  const options = new Set<number>([answer]);
  for (const n of near.sort(() => Math.random() - 0.5)) {
    if (options.size >= 4) break;
    options.add(n);
  }
  return { a, b, answer, options: [...options].sort(() => Math.random() - 0.5) };
}

export function ParentalGate({ onPass, onFail }: { onPass: () => void; onFail: () => void }) {
  const t = useT();
  const lang = useLang();
  const [stage, setStage] = useState<'hold' | 'question'>('hold');
  const [question] = useState<Question>(makeQuestion);
  const hold = useSharedValue(0);

  const startHold = () => {
    hold.set(
      withTiming(1, { duration: HOLD_MS * (1 - hold.get()), easing: Easing.linear, reduceMotion: ReduceMotion.Never }),
    );
  };
  // The question appears when the finger lifts after a full hold, not while it is still down: unmounting the
  // pressed hold button mid-touch left the responder stuck, so the first tap on an answer did nothing.
  const stopHold = () => {
    if (hold.get() >= 1) {
      setStage('question');
      return;
    }
    cancelAnimation(hold);
    hold.set(withTiming(0, { duration: 300, reduceMotion: ReduceMotion.Never }));
  };
  const fillStyle = useAnimatedStyle(() => ({ width: `${hold.value * 100}%` }));
  const answer = (n: number) => {
    log({ gateAnswer: n === question.answer ? 'right' : 'wrong' });
    if (n === question.answer) {
      unlock();
      onPass();
    } else onFail();
  };
  // e2e: a full 3 s hold (the suites cannot hold a finger down)
  usePressable(stage === 'hold' ? 'gate-hold' : undefined, () => setStage('question'));
  usePressable(stage === 'question' ? 'gate-right' : undefined, () => answer(question.answer));
  usePressable(stage === 'question' ? 'gate-wrong' : undefined, () => answer(question.options.find((n) => n !== question.answer) ?? -1));

  const cancel = (
    <Tap onPress={onFail} accessibilityLabel={t('gate.cancel')} testID="gate-cancel" style={styles.cancel}>
      <AppText style={styles.cancelText}>{t('gate.cancel')}</AppText>
    </Tap>
  );

  if (stage === 'hold') {
    return (
      <View style={styles.box} testID="gate">
        <AppText style={styles.title}>{t('gate.title')}</AppText>
        <AppText style={styles.body}>{t('gate.hold')}</AppText>
        <Pressable onPressIn={startHold} onPressOut={stopHold} accessibilityRole="button" accessibilityLabel={t('gate.holdButton')} testID="gate-hold"
          hasTVPreferredFocus style={({ focused }) => [styles.holdWrap, focusRing(focused)]}>
          <View style={styles.holdButton}>
            <Animated.View style={[styles.holdFill, fillStyle]} />
            <AppText style={styles.holdText}>{t('gate.holdButton')}</AppText>
          </View>
        </Pressable>
        {cancel}
      </View>
    );
  }

  return (
    <View style={styles.box} testID="gate">
      <AppText style={styles.title}>{t('gate.title')}</AppText>
      <AppText style={styles.body} testID="gate-question">{t('gate.question', { a: numberWord(lang, question.a), b: numberWord(lang, question.b) })}</AppText>
      <View style={styles.options}>
        {question.options.map((n) => (
          <Tap key={n} testID={`gate-answer-${n}`} onPress={() => answer(n)} accessibilityLabel={String(n)} haptic={false} scale={0.92} style={styles.option}>
            <AppText style={styles.optionText}>{n}</AppText>
          </Tap>
        ))}
      </View>
      {cancel}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 22, paddingHorizontal: 24, width: '100%', maxWidth: 520, alignSelf: 'center' },
  title: { fontSize: 28, fontWeight: '700', textAlign: 'center', color: NIGHT.text },
  body: { fontSize: 20, textAlign: 'center', lineHeight: 28, color: NIGHT.soft },
  holdWrap: { borderRadius: RADIUS.pill },
  holdButton: {
    minWidth: 260,
    paddingHorizontal: 24,
    height: 76,
    borderRadius: RADIUS.pill,
    backgroundColor: NIGHT.card,
    borderWidth: 1,
    borderColor: NIGHT.line,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    boxShadow: '0px 4px 14px rgba(0, 0, 0, 0.25)',
  },
  holdFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: ACCENTS.leaf.DEFAULT, opacity: 0.55 },
  holdText: { fontSize: 20, fontWeight: '600', color: NIGHT.text },
  options: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  option: {
    width: 78,
    height: 88,
    borderRadius: 28,
    backgroundColor: NIGHT.card,
    borderWidth: 1,
    borderColor: NIGHT.line,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 4px 14px rgba(0, 0, 0, 0.25)',
  },
  cancel: { paddingHorizontal: 24, paddingVertical: 12, minHeight: 48, justifyContent: 'center' },
  cancelText: { fontSize: 18, fontWeight: '600', color: NIGHT.faint },
  optionText: { fontSize: 34, fontWeight: '700', color: NIGHT.text },
});
