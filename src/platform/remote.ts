/**
 * One way in for the Siri Remote (Apple TV) and a hardware keyboard (the Mac, an iPad with a keyboard):
 *  - Apple TV: react-native-tvos' remote events (arrows, select, play/pause). The Menu button is the system's
 *    back (BackHandler, see TvBack in RemoteRoot.tsx).
 *  - keyboard: the local native module `BajkiKeys` (modules/keys) reports the arrows, space, return and escape.
 * Screens register a handler with `useRemote`; the latest mounted screen gets the keys. While Bob's intro is on,
 * the keyboard drives the intro (space/return/right = next, escape = skip) and screens get nothing.
 * Touch and mouse do not go through here: everything still works with taps and clicks.
 */
import { requireOptionalNativeModule, type EventSubscription } from 'expo';
import { useEffect, useRef } from 'react';

export type RemoteKey = 'left' | 'right' | 'up' | 'down' | 'select' | 'space' | 'back' | 'playPause';
export type RemoteSource = 'tv' | 'keyboard';
/** return true when the key was used */
export type RemoteHandler = (key: RemoteKey, from: RemoteSource) => boolean | void;

const stack: { current: RemoteHandler }[] = [];

/** the top screen's handler gets the key; returns whether something used it */
export function dispatchRemote(key: RemoteKey, from: RemoteSource): boolean {
  const top = stack[stack.length - 1];
  return top ? top.current(key, from) === true : false;
}

/** Listen to the remote/keyboard while this screen is mounted (and `enabled`). */
export function useRemote(handler: RemoteHandler, enabled = true): void {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    if (!enabled) return;
    const entry = { current: ((k, f) => ref.current(k, f)) as RemoteHandler };
    stack.push(entry);
    return () => {
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [enabled]);
}

// ── the hardware keyboard (modules/keys) ─────────────────────────────────────────────────────────────────────
type KeyEvent = { key: 'left' | 'right' | 'up' | 'down' | 'space' | 'enter' | 'escape' };
interface KeysModule {
  addListener(event: 'onKey', listener: (e: KeyEvent) => void): EventSubscription;
}
const Keys = requireOptionalNativeModule<KeysModule>('BajkiKeys');

/** keyboard keys as remote keys (return = select, escape = back) */
export function keyOf(key: KeyEvent['key']): RemoteKey {
  return key === 'enter' ? 'select' : key === 'escape' ? 'back' : key;
}

export function listenKeyboard(listener: (key: RemoteKey) => void): () => void {
  if (!Keys) return () => {};
  const sub = Keys.addListener('onKey', (e) => listener(keyOf(e.key)));
  return () => sub.remove();
}
