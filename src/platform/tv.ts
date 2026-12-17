/**
 * Apple TV (tvOS, react-native-tvos) and the Mac (the iPad app on Apple Silicon, "Designed for iPad"): the few
 * sizes and colours that differ from the phone. Phones and tablets get exactly the old values (TV = false there).
 *
 * - Text read from about 3 m: every AppText is scaled by TV_TEXT on TV (the phone's 18 pt body becomes 29 pt, the
 *   tvOS body size); the page text has its own TV range in the reader.
 * - The tvOS safe area: 60 pt top and bottom, 80 pt left and right (TV screens may crop their edges).
 * - The focus ring: a calm, still 3 pt outline 3 pt away from the control (pastelki BRAND.md: focus = sky-deep ring
 *   with a 3 px gap; on the dark night pages the admin's light focus tone). No scaling, no pulsing, no parallax.
 */
import { Platform, type ViewStyle } from 'react-native';

import { FOCUS } from '@/constants/ui';

export const TV = Platform.isTV;

/** text scale on TV (18 pt body -> 29 pt, Apple's tvOS body size) */
export const TV_TEXT = 1.6;
export const tvSize = (n: number) => (TV ? Math.round(n * TV_TEXT) : n);

/** tvOS overscan-safe margins (Apple HIG: 60 pt top/bottom, 80 pt sides) */
export const TV_SAFE = { top: 60, bottom: 60, left: 80, right: 80 } as const;

/** the focused control's ring (a still outline: nothing grows, moves or flashes) */
export function focusRing(focused: boolean | undefined, night = true): ViewStyle | null {
  if (!focused) return null;
  return { outlineWidth: 3, outlineStyle: 'solid', outlineOffset: 3, outlineColor: night ? FOCUS.night : FOCUS.day };
}

/**
 * Bob's intro on Apple TV: the steps about touch (swiping the picture) and the bar's hide button (no such button on
 * TV) are left out; the rest points at controls that are on the TV screen too.
 */
export const tvTourStep = (s: { id: string }) => s.id !== 'swipe' && s.id !== 'hide';
export const tourFilter = TV ? tvTourStep : undefined;
