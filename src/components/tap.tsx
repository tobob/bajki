/**
 * Every button of the app: a Pressable that sinks in softly under the finger (a spring on the UI thread, Reanimated)
 * and comes back, with a light haptic tick (src/feel.ts, the grown-ups can switch it off). Reduced motion: only a
 * gentle dim, no scale. With a testID it is also pressable by the end-to-end suites (src/e2e/probe.ts).
 */
import { useState, type ReactNode } from 'react';
import { Pressable, type AccessibilityRole, type AccessibilityState, type Insets, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { usePressable } from '@/e2e/probe';
import { tick } from '@/feel';
import { FOCUS_RING, TV } from '@/tv';

const APressable = Animated.createAnimatedComponent(Pressable);
const IN = { damping: 18, stiffness: 420, mass: 0.6 };
const OUT = { damping: 12, stiffness: 260, mass: 0.6 };

export function Tap({ onPress, onPressIn, onPressOut, style, children, testID, accessibilityRole = 'button', accessibilityLabel, accessibilityState, hitSlop, haptic = true, scale = 0.95, disabled, focusable, preferred }: {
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
  /** TV: false = the remote skips it */
  focusable?: boolean;
  /** TV: where the remote starts on this screen */
  preferred?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const reduced = useReducedMotion();
  const down = useSharedValue(0);
  const anim = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - (1 - scale) * down.value }],
    opacity: 1 - (reduced ? 0.3 : 0.12) * down.value,
  }));
  const press = onPress
    ? () => {
        if (haptic) tick();
        onPress();
      }
    : undefined;
  usePressable(testID, press);
  return (
    <APressable
      onPress={press}
      onPressIn={() => {
        down.set(reduced ? withTiming(1, { duration: 80 }) : withSpring(1, IN));
        onPressIn?.();
      }}
      onPressOut={() => {
        down.set(reduced ? withTiming(0, { duration: 160 }) : withSpring(0, OUT));
        onPressOut?.();
      }}
      disabled={disabled}
      focusable={focusable}
      hasTVPreferredFocus={preferred}
      onFocus={TV ? () => setFocused(true) : undefined}
      onBlur={TV ? () => setFocused(false) : undefined}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      testID={testID}
      hitSlop={hitSlop}
      style={[style, anim, focused && FOCUS_RING]}
    >
      {children}
    </APressable>
  );
}
