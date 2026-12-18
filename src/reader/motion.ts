/**
 * How the reader moves between pages, copied from the site's reader (pastelki frontend/src/bajki/bajki.css):
 *  - the new picture fades in over the old one: `.bk-in` = opacity 0 -> 1, 0.7 s, CSS `ease-out`;
 *  - the new text fades in a moment later: `.bk-text-in` = 0.6 s `ease-out`, 0.1 s delay;
 *  - nothing slides, zooms or bounces. A swipe only lets the page follow the finger a little (at most 24 pt, ever
 *    softer) and it drifts back calmly (ease-out, no spring).
 *  - Reduce Motion: the page changes at once (the site's `prefers-reduced-motion` turns both animations off).
 * Pure numbers and worklets only (unit-tested in tests/unit/motion.test.ts).
 */
import { Easing } from 'react-native-reanimated';

/** the picture's crossfade (ms) */
export const PICTURE_FADE = 700;
/** the text's fade in (ms) and its delay */
export const TEXT_FADE = 600;
export const TEXT_DELAY = 100;
/** the page drifting back after a swipe (ms) */
export const SETTLE_MS = 420;
/** CSS `ease-out` = cubic-bezier(0, 0, 0.58, 1): a Reanimated easing (UI thread) */
export const EASE_OUT = Easing.bezier(0, 0, 0.58, 1);

/** how far the page follows the finger: at most FOLLOW_MAX pt, ever softer (no 1:1 slide) */
export const FOLLOW_MAX = 24;
const FOLLOW_SOFT = 110;
export function follow(x: number): number {
  'worklet';
  const a = Math.abs(x);
  return Math.sign(x) * FOLLOW_MAX * (1 - Math.exp(-a / FOLLOW_SOFT));
}
/** the page dims a touch while it follows the finger (1 -> 0.88 at the most) */
export function followDim(x: number): number {
  'worklet';
  return 1 - 0.12 * (Math.abs(follow(x)) / FOLLOW_MAX);
}

/** a swipe turns the page past this share of the width, or when flicked faster than FLICK pt/s (and 40 pt at least) */
export const SWIPE_SHARE = 0.18;
export const FLICK = 600;
export const FLICK_MIN = 40;
export function swipeDir(dx: number, vx: number, width: number): -1 | 0 | 1 {
  'worklet';
  const w = Math.max(1, width);
  if (dx < -w * SWIPE_SHARE || (vx < -FLICK && dx < -FLICK_MIN)) return 1;
  if (dx > w * SWIPE_SHARE || (vx > FLICK && dx > FLICK_MIN)) return -1;
  return 0;
}

/** a single tap on the picture: its outer quarters turn (left = back, right = on), the middle does nothing */
export const EDGE_SHARE = 0.25;
export function edgeTap(x: number, width: number): -1 | 0 | 1 {
  if (width <= 0) return 0;
  if (x > width * (1 - EDGE_SHARE)) return 1;
  if (x < width * EDGE_SHARE) return -1;
  return 0;
}

/** taps: a double tap is two taps within DOUBLE_DELAY ms, a single tap waits that long for a second one */
export const DOUBLE_DELAY = 280;

/**
 * The text's slow autoscroll when it does not fit its card (a big system font): it starts AUTOSCROLL_DELAY ms after
 * the page appears and moves at about the pace of reading aloud, never faster than SCROLL_MAX pt/s, so the line the
 * grown-up reads stays on screen; it stops at the bottom (no loop). Pace: the text's height over the time it takes
 * to read it aloud (READ_CPS characters a second, a slow, calm voice), times 0.85 so the scroll stays behind the reader.
 */
export const AUTOSCROLL_DELAY = 3500;
export const READ_CPS = 13;
export const SCROLL_MIN = 10;
export const SCROLL_MAX = 18;
export function autoscrollMs(over: number, contentH: number, chars: number): number {
  if (over <= 2 || contentH <= 0) return 0;
  const readS = Math.max(4, chars / READ_CPS);
  const pace = Math.max(SCROLL_MIN, Math.min(SCROLL_MAX, (0.85 * contentH) / readS));
  return Math.round((over / pace) * 1000);
}
