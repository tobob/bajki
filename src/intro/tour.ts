/**
 * The intro's state: which step is on, and where the real controls are on screen. Screens mark their controls with
 * `useTarget('next')` (a ref + onLayout that measures in window coordinates); the overlay (Intro.tsx) shines a light
 * on the current step's target. The library and the reader follow `step.at` / `step.page` (the tour drives the app;
 * the grown-up only taps "Next").
 */
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import type { HostInstance } from 'react-native';

import { setSettings } from '@/state/settings';

import { STEPS, type Step, type Target } from './script';

export interface Rect { x: number; y: number; width: number; height: number }

/** the story the intro reads (every book has Bob in it; this one is his own) */
export const TOUR_BOOK = 'bob-i-jajeczko';

let index = -1;
let steps: Step[] = STEPS;
const rects = new Map<Target, Rect>();
const measurers = new Map<Target, () => void>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function startTour(only?: (s: Step) => boolean, at = 0): void {
  steps = only ? STEPS.filter(only) : STEPS;
  index = Math.max(0, Math.min(steps.length - 1, at));
  emit();
}

export function nextStep(): void {
  if (index < 0) return;
  index++;
  if (index >= steps.length) return endTour();
  emit();
}

export function endTour(): void {
  index = -1;
  setSettings((s) => ({ ...s, introSeen: true }));
  emit();
}

const snapshot = () => index;
export function useTourStep(): { step: Step | null; n: number; total: number } {
  const i = useSyncExternalStore(subscribe, snapshot, snapshot);
  return { step: i >= 0 ? steps[i]! : null, n: i, total: steps.length };
}
export const tourStep = () => (index >= 0 ? steps[index]! : null);

/** a control's last measured rectangle (window coordinates), if it is on screen */
export const rectOf = (t: Target): Rect | null => rects.get(t) ?? null;

/** the current target's rectangle in window coordinates (null = not on screen yet) */
export function useTargetRect(t: Target | undefined): Rect | null {
  // the rect is the store's snapshot (a new object on every change), so React (and its compiler) sees each move
  const snap = useCallback(() => (t ? rects.get(t) ?? null : null), [t]);
  const rect = useSyncExternalStore(subscribe, snap, snap);
  useEffect(() => {
    if (t) measurers.get(t)?.();
  }, [t]);
  return rect;
}

/** Mark a control as a tour target: spread the result on the View (`ref`, `onLayout`, `collapsable`). */
export function useTarget(t: Target | undefined) {
  const ref = useRef<HostInstance>(null);
  const measure = useCallback(() => {
    if (!t || t === 'none') return;
    ref.current?.measureInWindow((x, y, width, height) => {
      if (!width && !height) return;
      const old = rects.get(t);
      if (old && old.x === x && old.y === y && old.width === width && old.height === height) return;
      rects.set(t, { x, y, width, height });
      emit();
    });
  }, [t]);
  useEffect(() => {
    if (!t || t === 'none') return;
    measurers.set(t, measure);
    return () => {
      if (measurers.get(t) === measure) {
        measurers.delete(t);
        rects.delete(t);
      }
    };
  }, [t, measure]);
  return { ref, onLayout: () => setTimeout(measure, 0), collapsable: false } as const;
}

/** Re-measure every target (after scrolling, a layout change or a page change). */
export function remeasure(): void {
  measurers.forEach((m) => m());
}
