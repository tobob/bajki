/**
 * DEV-only launch arguments for simulator screenshots and checks (never in release builds):
 *   -bajkiReset 1       forget everything at launch (a first launch: intro not seen, night, music, no places)
 *   -bajkiNight 0|1     night mode off/on
 *   -bajkiIntro 0       skip Bob's intro          -bajkiBar 1   show the reader's bar
 *   -bajkiTour <n>      start the intro at step n (0-based)
 *   -bajkiIntroT <s>    hold the intro still at that second of every step (screenshots of Bob's big moments)
 *   -bajkiOpen <slug> -bajkiAt <screen>   open a story at a screen (0 = cover, pages + 1 = the end); the same as
 *                       the link bajki:///read/<slug>?at=<screen>
 *   -bajkiScreen grown-ups [-bajkiScroll end] [-bajkiSite support]   the grown-ups' corner, gate skipped, at its last
 *                       cards, with a pastelki.club link's browser notice up
 */
import { Platform, Settings as IOSSettings } from 'react-native';

import { setSettings } from './settings';

export function applyDevArgs(): void {
  if (!__DEV__ || Platform.OS !== 'ios') return;
  try {
    const night = IOSSettings.get('bajkiNight');
    const intro = IOSSettings.get('bajkiIntro');
    const bar = IOSSettings.get('bajkiBar');
    // -bajkiReset 1: forget everything first (a first launch)
    const reset = String(IOSSettings.get('bajkiReset') ?? '') === '1';
    setSettings((old) => {
      const s = reset ? { ...old, lang: 'auto', night: true, music: true, barHidden: null, place: {}, introSeen: false, haptics: true } : old;
      return {
      ...s,
      ...(night != null ? { night: String(night) === '1' } : {}),
      ...(String(intro) === '0' ? { introSeen: true } : {}),
      ...(bar != null ? { barHidden: String(bar) !== '1' } : {}),
      };
    });
  } catch {
    // not on a simulator with arguments
  }
}

/** DEV: the intro step to start at (`-bajkiTour 5`), or null */
export function devTourStep(): number | null {
  if (!__DEV__ || Platform.OS !== 'ios') return null;
  try {
    const v = IOSSettings.get('bajkiTour');
    return v != null && Number.isFinite(Number(v)) ? Number(v) : null;
  } catch {
    return null;
  }
}

/** DEV: the story to open on launch (`-bajkiOpen <slug> -bajkiAt <screen>`), as a route, or null */
export function devOpen(): string | null {
  if (!__DEV__ || Platform.OS !== 'ios') return null;
  try {
    // `-bajkiScreen grown-ups`: straight to the grown-ups' corner (its gate is skipped there)
    if (IOSSettings.get('bajkiScreen') === 'grown-ups') return '/grown-ups';
    const slug = IOSSettings.get('bajkiOpen');
    const at = IOSSettings.get('bajkiAt');
    return slug ? `/read/${String(slug)}${at != null ? `?at=${String(at)}` : ''}` : null;
  } catch {
    return null;
  }
}

/** DEV: the second of an intro step to hold still at (`-bajkiIntroT 2.5`), or null */
export function devIntroT(): number | null {
  if (!__DEV__ || Platform.OS !== 'ios') return null;
  try {
    const v = IOSSettings.get('bajkiIntroT');
    return v != null && Number.isFinite(Number(v)) ? Number(v) : null;
  } catch {
    return null;
  }
}
