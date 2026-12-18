import { describe, expect, it, jest } from '@jest/globals';

jest.mock('react-native-reanimated', () => ({ Easing: { bezier: () => (t: number) => t } }));

import { autoscrollMs, edgeTap, follow, FOLLOW_MAX, followDim, SCROLL_MAX, swipeDir } from '@/reader/motion';

describe('page motion', () => {
  it('lets the page follow the finger only a little, ever softer', () => {
    expect(follow(0)).toBe(0);
    expect(Math.abs(follow(40))).toBeLessThan(40);
    expect(follow(-2000)).toBeGreaterThan(-FOLLOW_MAX - 0.001);
    expect(follow(300)).toBeGreaterThan(follow(100));
    expect(followDim(2000)).toBeGreaterThanOrEqual(0.88);
  });
  it('turns on a long enough swipe or a real flick, not on a twitch', () => {
    expect(swipeDir(-100, 0, 400)).toBe(1);
    expect(swipeDir(100, 0, 400)).toBe(-1);
    expect(swipeDir(-30, -2000, 400)).toBe(0); // a fast twitch of 30 pt
    expect(swipeDir(-50, -900, 400)).toBe(1);
    expect(swipeDir(-50, 0, 400)).toBe(0);
  });
  it('turns on the picture edges only (quarters), not in the middle', () => {
    expect(edgeTap(390, 400)).toBe(1);
    expect(edgeTap(10, 400)).toBe(-1);
    expect(edgeTap(200, 400)).toBe(0);
    expect(edgeTap(110, 400)).toBe(0);
  });
  it('autoscrolls only an overflowing text, never faster than reading aloud allows', () => {
    expect(autoscrollMs(0, 500, 200)).toBe(0);
    expect(autoscrollMs(2, 500, 200)).toBe(0);
    const ms = autoscrollMs(600, 1400, 300);
    expect(600 / (ms / 1000)).toBeLessThanOrEqual(SCROLL_MAX + 0.01);
    expect(autoscrollMs(100, 400, 300)).toBeGreaterThan(0);
  });
});
