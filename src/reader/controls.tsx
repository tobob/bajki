/**
 * The reader's controls, as on the site's mobile reader (ReaderPage.tsx): a slim top bar (back to all stories,
 * the title, night mode, music, hide the bar), a round button that brings the bar back, and the bottom bar with the
 * arrows and the page count. Every control is at least 48 pt (grown-ups' fingers; the child only looks).
 * Apple TV: controls take the remote's focus (a calm ring, tv.ts), the page arrows are only a picture of the remote's
 * left/right (not focusable), there is no "hide the bar" (the bar is part of the TV layout), and `focusable` lets the
 * reader keep the top bar out of the way while pages are turned with left/right.
 */
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/app-text';
import { READER, RADIUS, type ReaderLook } from '@/constants/ui';
import { useTarget } from '@/intro/tour';
import type { Target } from '@/intro/script';
import { focusRing, TV, tvSize } from '@/platform/tv';

const nightOf = (look: ReaderLook) => look.bg === READER.night.bg;

export function IconButton({ glyph, label, onPress, look, active, target, style, testID, size: phoneSize = 48, focusable, preferredFocus, onFocusChange }: {
  glyph: string;
  label: string;
  onPress: () => void;
  look: ReaderLook;
  active?: boolean;
  target?: Target;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  size?: number;
  focusable?: boolean;
  preferredFocus?: boolean;
  onFocusChange?: (focused: boolean) => void;
}) {
  const t = useTarget(target);
  const size = tvSize(phoneSize);
  const focus = onFocusChange ? { onFocus: () => onFocusChange(true), onBlur: () => onFocusChange(false) } : {};
  return (
    <View {...t} style={style}>
      <Pressable
        onPress={onPress}
        focusable={focusable}
        hasTVPreferredFocus={preferredFocus}
        {...focus}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={active === undefined ? undefined : { selected: active }}
        testID={testID}
        hitSlop={6}
        style={({ pressed, focused }) => [
          styles.icon,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: active ? look.chip : 'transparent' },
          pressed && styles.pressed,
          focusRing(focused, nightOf(look)),
        ]}
      >
        <AppText style={[styles.glyph, { color: look.text, opacity: active === false ? 0.45 : 1 }]}>{glyph}</AppText>
      </Pressable>
    </View>
  );
}

export function TopBar({ title, look, night, music, onBack, onNight, onMusic, onHide, labels, onFocusChange }: {
  title: string;
  look: ReaderLook;
  night: boolean;
  music: boolean;
  onBack: () => void;
  onNight: () => void;
  onMusic: () => void;
  onHide: () => void;
  labels: { back: string; night: string; day: string; musicOn: string; musicOff: string; hide: string };
  /** TV: the remote's focus came into the bar (true) or left it */
  onFocusChange?: (focused: boolean) => void;
}) {
  const home = useTarget('home');
  const focus = onFocusChange ? { onFocus: () => onFocusChange(true), onBlur: () => onFocusChange(false) } : {};
  return (
    <View style={[styles.top, TV && styles.topTV]}>
      <View {...home}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel={labels.back} testID="reader-back" hitSlop={6} {...focus}
          style={({ pressed, focused }) => [styles.back, { backgroundColor: look.chip }, pressed && styles.pressed, focusRing(focused, nightOf(look))]}>
          <AppText style={[styles.backText, { color: look.text }]} numberOfLines={1}>‹ {labels.back}</AppText>
        </Pressable>
      </View>
      {/* TV: the narrow column keeps the room for the controls */}
      <AppText style={[styles.title, { color: look.soft }]} numberOfLines={1}>{TV ? '' : title}</AppText>
      <IconButton glyph="☾" label={night ? labels.day : labels.night} active={night} onPress={onNight} look={look} target="night" testID="reader-night"
        onFocusChange={onFocusChange} />
      <IconButton glyph="♪" label={music ? labels.musicOn : labels.musicOff} active={music} onPress={onMusic} look={look} target="music" testID="reader-music"
        onFocusChange={onFocusChange} />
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
        style={!canPrev && styles.hidden} focusable={TV ? false : undefined} />
      <AppText style={[styles.count, { color: look.soft }]} accessibilityLabel={labels.page}>{n > 0 && n <= total ? `${n} / ${total}` : ''}</AppText>
      <IconButton glyph="›" label={labels.next} onPress={onNext} look={look} target="next" testID="reader-next" size={56}
        style={!canNext && styles.hidden} focusable={TV ? false : undefined} />
    </View>
  );
}

export function Button({ label, onPress, look, primary, target, testID, focusable, preferredFocus }: {
  label: string;
  onPress: () => void;
  look: ReaderLook;
  primary?: boolean;
  target?: Target;
  testID?: string;
  /** TV: false = only a label inside a bigger focusable (a library card) */
  focusable?: boolean;
  preferredFocus?: boolean;
}) {
  const t = useTarget(target);
  return (
    <View {...t} style={styles.buttonWrap}>
      <Pressable onPress={onPress} accessibilityRole="button" testID={testID} focusable={focusable} hasTVPreferredFocus={preferredFocus}
        style={({ pressed, focused }) => [styles.button, { backgroundColor: primary ? look.button : look.chip }, pressed && styles.pressed, focusRing(focused, nightOf(look))]}>
        <AppText style={[styles.buttonText, { color: primary ? look.buttonText : look.text }]}>{label}</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { alignItems: 'center', justifyContent: 'center' },
  glyph: { fontSize: 24, lineHeight: 30, fontWeight: '700' },
  pressed: { opacity: 0.7, transform: [{ scale: 0.96 }] },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, minHeight: 56 },
  topTV: { gap: 16, minHeight: 90 },
  back: { minHeight: tvSize(44), paddingHorizontal: tvSize(14), borderRadius: RADIUS.pill, justifyContent: 'center', maxWidth: tvSize(220) },
  backText: { fontSize: 16, fontWeight: '700' },
  title: { flex: 1, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, minHeight: tvSize(60) },
  count: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  hidden: { opacity: 0, pointerEvents: 'none' },
  buttonWrap: { alignSelf: 'stretch' },
  button: { minHeight: tvSize(54), borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: tvSize(22) },
  buttonText: { fontSize: 18, fontWeight: '800' },
});
