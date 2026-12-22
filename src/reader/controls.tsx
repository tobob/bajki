/**
 * The reader's controls, as on the site's mobile reader (ReaderPage.tsx): a slim top bar (back to all stories,
 * the title, night mode, music, hide the bar), a round button that brings the bar back (at the far right of a slim
 * empty strip where the bar was, never over the picture), and the bottom bar with the
 * arrows and the page count. The round glyphs keep their size with a big system font (their buttons do not grow);
 * the labels grow up to 1.4 times. Every control is at least 48 pt (grown-ups' fingers; the child only looks).
 */
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/app-text';
import { Tap } from '@/components/tap';
import { RADIUS, type ReaderLook } from '@/constants/ui';
import { useTarget } from '@/intro/tour';
import { TV } from '@/tv';
import type { Target } from '@/intro/script';

export function IconButton({ glyph, label, onPress, look, active, filled, target, style, testID, size = 48 }: {
  glyph: string;
  label: string;
  onPress: () => void;
  look: ReaderLook;
  active?: boolean;
  /** a soft round chip behind the glyph (the button that brings the bar back) */
  filled?: boolean;
  target?: Target;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  size?: number;
}) {
  const t = useTarget(target);
  return (
    <View {...t} style={style}>
      <Tap
        onPress={onPress}
        accessibilityLabel={label}
        accessibilityState={active === undefined ? undefined : { selected: active }}
        testID={testID}
        hitSlop={6}
        scale={0.88}
        style={[styles.icon, { width: size, height: size, borderRadius: size / 2, backgroundColor: active || filled ? look.chip : 'transparent' }]}
      >
        <AppText style={[styles.glyph, { color: look.text, opacity: active === false ? 0.45 : 1 }]} maxFontSizeMultiplier={1}>{glyph}</AppText>
      </Tap>
    </View>
  );
}

export function TopBar({ title, look, night, music, onBack, onNight, onMusic, onHide, labels }: {
  title: string;
  look: ReaderLook;
  night: boolean;
  music: boolean;
  onBack: () => void;
  onNight: () => void;
  onMusic: () => void;
  onHide: () => void;
  labels: { back: string; night: string; day: string; musicOn: string; musicOff: string; hide: string };
}) {
  const home = useTarget('home');
  return (
    <View style={styles.top}>
      <View {...home}>
        <Tap onPress={onBack} accessibilityLabel={labels.back} testID="reader-back" hitSlop={6} style={[styles.back, { backgroundColor: look.chip }]}>
          <AppText style={[styles.backText, { color: look.text }]} numberOfLines={1} maxFontSizeMultiplier={1.4}>‹ {labels.back}</AppText>
        </Tap>
      </View>
      <AppText style={[styles.title, { color: look.soft }]} numberOfLines={1} maxFontSizeMultiplier={1.4}>{title}</AppText>
      <IconButton glyph="☾" label={night ? labels.day : labels.night} active={night} onPress={onNight} look={look} target="night" testID="reader-night" />
      <IconButton glyph="♪" label={music ? labels.musicOn : labels.musicOff} active={music} onPress={onMusic} look={look} target="music" testID="reader-music" />
      {TV ? null : <IconButton glyph="↑" label={labels.hide} onPress={onHide} look={look} target="hide" testID="reader-hide" />}
    </View>
  );
}

export function NavBar({ look, n, total, onPrev, onNext, labels, canPrev, canNext }: {
  look: ReaderLook;
  n: number;
  total: number;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  labels: { prev: string; next: string; page: string };
}) {
  return (
    <View style={styles.nav}>
      <IconButton glyph="‹" label={labels.prev} onPress={onPrev} look={look} target="prev" testID="reader-prev" size={56}
        style={!canPrev && styles.hidden} />
      <AppText style={[styles.count, { color: look.soft }]} accessibilityLabel={labels.page} maxFontSizeMultiplier={1.4}>{n > 0 && n <= total ? `${n} / ${total}` : ''}</AppText>
      <IconButton glyph="›" label={labels.next} onPress={onNext} look={look} target="next" testID="reader-next" size={56}
        style={!canNext && styles.hidden} />
    </View>
  );
}

export function Button({ label, onPress, look, primary, target, testID, preferred }: {
  label: string;
  onPress: () => void;
  look: ReaderLook;
  primary?: boolean;
  target?: Target;
  testID?: string;
  preferred?: boolean;
}) {
  const t = useTarget(target);
  return (
    <View {...t} style={styles.buttonWrap}>
      <Tap onPress={onPress} testID={testID} preferred={preferred} scale={0.97} style={[styles.button, { backgroundColor: primary ? look.button : look.chip }]}>
        <AppText style={[styles.buttonText, { color: primary ? look.buttonText : look.text }]}>{label}</AppText>
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { alignItems: 'center', justifyContent: 'center' },
  glyph: { fontSize: 24, lineHeight: 30, fontWeight: '700' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, minHeight: 56 },
  back: { minHeight: 44, paddingHorizontal: 14, borderRadius: RADIUS.pill, justifyContent: 'center', maxWidth: 220 },
  backText: { fontSize: 16, fontWeight: '700' },
  title: { flex: 1, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, minHeight: 60 },
  count: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  hidden: { opacity: 0, pointerEvents: 'none' },
  buttonWrap: { alignSelf: 'stretch' },
  button: { minHeight: 54, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  buttonText: { fontSize: 18, fontWeight: '800' },
});
