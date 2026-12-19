/**
 * End-to-end hooks (docs/E2E.md; DEV builds on iOS only, as Dobranoc's src/story/e2e.ts): with `-bajkiE2E <suite>`
 * the app runs that suite by itself (src/e2e/suites.ts) and writes what it sees to a history in its key-value store
 * (`bajki.e2e.log`, lines `<ms> k=v k=v`), which tools/e2e/run.mjs reads from the simulator's app container.
 *
 *  - every Tap with a testID registers its press here, so a suite presses the very handler a finger would;
 *  - the screens report their state (`report('reader', {...})`): route, page, night, music, the bar, facts, the
 *    gate, the intro step, the text card's fit;
 *  - console errors are counted (`errors=<n>` fails every suite).
 * In a release build `E2E` is null and every hook does nothing.
 */
import Storage from 'expo-sqlite/kv-store';
import { useEffect, useRef } from 'react';
import { Platform, Settings as IOSSettings } from 'react-native';

export const LOG_KEY = 'bajki.e2e.log';

function arg(k: string): string | null {
  if (!__DEV__ || Platform.OS !== 'ios') return null;
  try {
    const v = IOSSettings.get(k) as unknown;
    return v == null || v === '' ? null : String(v);
  } catch {
    return null;
  }
}

/** the suite to run, or null (no e2e) */
export const E2E: string | null = arg('bajkiE2E');
/** this launch's id (the runner tells launches apart by it) */
export const RUN: string = arg('bajkiRun') ?? Date.now().toString(36);

const t0 = Date.now();
let lines: string[] = [];
const fmt = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v));

/** append a line to the history (persisted at once: the runner reads it while the app runs) */
export function log(fields: Record<string, unknown>): void {
  if (!E2E) return;
  const line = `${Date.now() - t0} ${Object.entries(fields).map(([k, v]) => `${k}=${fmt(v)}`).join(' ')}`;
  lines.push(line);
  try {
    Storage.setItemSync(LOG_KEY, lines.join('\n'));
  } catch {
    // the history is best effort
  }
}

/** a new history for this launch (the runner waits for `launch run=<id>`) */
export function startLog(): void {
  if (!E2E) return;
  lines = [];
  log({ launch: '', run: RUN, suite: E2E });
}

// ── presses ────────────────────────────────────────────────────────────────────────────────────────────────────
const presses = new Map<string, () => void>();

/** register a control's press under its testID (Tap does this) */
export function usePressable(id: string | undefined, fn: (() => void) | undefined): void {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    if (!E2E || !id) return;
    const call = () => ref.current?.();
    presses.set(id, call);
    return () => {
      if (presses.get(id) === call) presses.delete(id);
    };
  }, [id]);
}
export const canPress = (id: string) => presses.has(id);
export function press(id: string): boolean {
  const f = presses.get(id);
  f?.();
  return !!f;
}
export const pressIds = () => [...presses.keys()];

// ── links out ─────────────────────────────────────────────────────────────────────────────────────────────────
let url: string | null = null;
/** a link that would open in the browser (the facts' sources, after the gate): e2e notes it instead */
export function noteUrl(u: string): void {
  url = u;
  log({ openUrl: u });
}
export const openedUrl = () => url;

// ── state ──────────────────────────────────────────────────────────────────────────────────────────────────────
const state: Record<string, Record<string, unknown>> = {};
/** a screen's current state (the suites read it with `seen`) */
export function report(part: string, s: Record<string, unknown> | null): void {
  if (!E2E) return;
  if (s) state[part] = s;
  else delete state[part];
}
export const seen = (part: string): Record<string, unknown> | undefined => state[part];

/** a hook: report while mounted, and whenever the values change */
export function useReport(part: string, s: Record<string, unknown>): void {
  const key = E2E ? JSON.stringify(s) : '';
  useEffect(() => {
    if (!E2E) return;
    report(part, JSON.parse(key) as Record<string, unknown>);
    return () => report(part, null);
  }, [part, key]);
}

// ── errors ─────────────────────────────────────────────────────────────────────────────────────────────────────
let errors = 0;
export const errorCount = () => errors;
if (E2E) {
  const orig = console.error;
  console.error = (...a: unknown[]) => {
    errors++;
    log({ lastError: String(a[0]).slice(0, 200).replace(/\s+/g, ' ') });
    orig(...a);
  };
}

/** e2e: a performance run keeps the probes quiet (no picture checksums in the background while frames are timed) */
export const probeMode = { quiet: false };
