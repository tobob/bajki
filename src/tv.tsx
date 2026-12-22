/**
 * Apple TV (react-native-tvos, `EXPO_TV=1`) and the Mac (Catalyst). Both report Platform.OS 'ios', so features branch
 * on these. TV: no touch (the remote moves a focus ring), no browser, no haptics, read from across the room.
 */
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Platform, Pressable, type StyleProp, type ViewStyle } from 'react-native';

export const TV = Platform.isTV;
export const MAC = Platform.OS === 'ios' && Platform.isMacCatalyst;
/** UI text is read from the sofa */
export const TV_SCALE = 1.5;
export const FOCUS_RING: ViewStyle = { outlineWidth: 5, outlineColor: '#FFF6D6', outlineOffset: 4 };

/** A block of text the remote can stop on, so that lists longer than the screen scroll (TV scrolls by focus only). */
export function Focusable({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable focusable={TV} accessible={false} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[style, focused && FOCUS_RING]}>
      {children}
    </Pressable>
  );
}
