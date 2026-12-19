/**
 * What the app remembers, on this device only (expo-sqlite/kv-store; nothing ever leaves it): the grown-ups' language
 * choice, night mode (the reader opens at night, like the site: Bob 2026-12-10), music on/off, whether the reader's
 * top bar is hidden, the page each book was left at and whether Bob's intro was seen. Read synchronously, observed with useSyncExternalStore.
 */
import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

export interface Settings {
  /** the grown-ups' language, or 'auto' = the device's */
  lang: string;
  night: boolean;
  music: boolean;
  /** the reader's bars hidden (null = default: hidden on phones, shown on bigger screens) */
  barHidden: boolean | null;
  /** book slug -> the screen it was left at (0 = cover) */
  place: Record<string, number>;
  /** Bob the pheasant's intro was seen (or skipped) */
  introSeen: boolean;
  /** soft haptics on buttons and page turns */
  haptics: boolean;
}

const KEY = 'bajki.settings.v1';
const DEFAULTS: Settings = { lang: 'auto', night: true, music: true, barHidden: null, place: {}, introSeen: false, haptics: true };
let current: Settings | null = null;
const listeners = new Set<() => void>();

function read(): Settings {
  if (!current) {
    try {
      const raw = Storage.getItemSync(KEY);
      current = raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) } : { ...DEFAULTS };
    } catch {
      current = { ...DEFAULTS };
    }
  }
  return current;
}

export function setSettings(change: (s: Settings) => Settings): void {
  current = change(read());
  if (pending) clearTimeout(pending);
  pending = null;
  try {
    Storage.setItemSync(KEY, JSON.stringify(current));
  } catch {
    // storage failing must never break reading; the choice still applies until the app restarts
  }
  listeners.forEach((l) => l());
}

/**
 * Remember something no screen shows (the page a book was left at) without re-rendering every screen: the change
 * applies at once, it is written a moment later (not in the middle of a page's fade) and when the app goes away.
 */
let pending: ReturnType<typeof setTimeout> | null = null;
const flush = () => {
  if (pending) clearTimeout(pending);
  pending = null;
  try {
    Storage.setItemSync(KEY, JSON.stringify(read()));
  } catch {
    // as above
  }
};
export function rememberQuietly(change: (s: Settings) => Settings): void {
  current = change(read());
  if (pending) clearTimeout(pending);
  pending = setTimeout(flush, 1200);
}
AppState.addEventListener('change', (s) => {
  if (s !== 'active' && pending) flush();
});

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const getSettings = read;
export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, read, read);
}
