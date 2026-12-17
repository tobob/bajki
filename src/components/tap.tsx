/**
 * Every button of the app: a Pressable that sinks in softly under the finger (a spring on the UI thread, Reanimated)
 * and comes back, with a light haptic tick (src/feel.ts, the grown-ups can switch it off). Reduced motion: only a
 * gentle dim, no scale. With a testID it is also pressable by the end-to-end suites (src/e2e/probe.ts).
 * Apple TV: no spring and no haptics (there is no finger); the Siri Remote's focus shows as a calm, still ring
 * (platform/tv.ts), and `focusable` / `hasTVPreferredFocus` / `onFocus` / `onBlur` steer the focus.
 */
import { useState, type ReactNode } from 'react';
import { Pressable, type AccessibilityRole, type AccessibilityState, type Insets, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { usePressable } from '@/e2e/probe';
import { tick } from '@/feel';
import { focusRing, TV } from '@/platform/tv';

const APressable = Animated.createAnimatedComponent(Pressable);
const IN = { damping: 18, stiffness: 420, mass: 0.6 };
const OUT = { damping: 12, stiffness: 260, mass: 0.6 };

export function Tap({ onPress, onPressIn, onPressOut, style, children, testID, accessibilityRole = 'button', accessibilityLabel, accessibilityState, hitSlop, haptic = true, scale = 0.95, disabled,
  focusable, hasTVPreferredFocus, onFocus, onBlur, night = true }: {
  onPress?: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  testID?: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityState?: AccessibilityState;
  hitSlop?: number | Insets;
  haptic?: boolean;
  /** how far it sinks in (1 = not at all) */
  scale?: number;
  disabled?: boolean;
  /** TV: false = not a focus stop (e.g. a label inside a bigger focusable tile) */
  focusable?: boolean;
  hasTVPreferredFocus?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  /** the focus ring's tone: light on the dark night pages, sky-deep on day pages */
  night?: boolean;
}) {
  const reduced = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const down = useSharedValue(0);
  const anim = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - (1 - scale) * down.value }],
    opacity: 1 - (reduced ? 0.3 : 0.12) * down.value,
  }));
  const press = onPress
    ? () => {
        if (haptic && !TV) tick();
        onPress();
      }
    : undefined;
  usePressable(testID, press);
  return (
    <APressable
      onPress={press}
      onPressIn={() => {
        if (!TV) down.set(reduced ? withTiming(1, { duration: 80 }) : withSpring(1, IN));
        onPressIn?.();
      }}
      onPressOut={() => {
        if (!TV) down.set(reduced ? withTiming(0, { duration: 160 }) : withSpring(0, OUT));
        onPressOut?.();
      }}
      disabled={disabled}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      testID={testID}
      hitSlop={hitSlop}
      focusable={focusable}
      hasTVPreferredFocus={hasTVPreferredFocus}
      onFocus={TV ? () => (setFocused(true), onFocus?.()) : onFocus}
      onBlur={TV ? () => (setFocused(false), onBlur?.()) : onBlur}
      style={[style, anim, TV ? focusRing(focused, night) : null]}
    >
      {children}
    </APressable>
  );
}
