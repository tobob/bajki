/**
 * Mounted once in the root layout: routes the Siri Remote and the hardware keyboard to the screens (remote.ts) and
 * runs the Menu button on Apple TV.
 *
 * Apple TV Menu button: in the library (the app's root) it is left to the system, so Menu goes back to the Apple TV
 * home screen (App Review expects that); everywhere else it is the app's back (expo-router's BackHandler: the reader
 * and the grown-ups' corner go back to the library). While Bob's intro is on, Menu ends the intro.
 * Phones and tablets: nothing here does anything without a hardware keyboard.
 */
import { router, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, TVEventControl, useTVEventHandler, type TVRemoteEvent } from 'react-native';

import { endTour, nextStep, tourStep, useTourStep } from '@/intro/tour';

import { runDevShots } from './devshots';
import { dispatchRemote, listenKeyboard, type RemoteKey } from './remote';
import { TV } from './tv';

/** a keyboard key: Bob's intro first (space/return/right = next, escape = skip), then the screen, else escape = back */
export function onKeyboard(key: RemoteKey): void {
  if (tourStep()) {
    if (key === 'space' || key === 'select' || key === 'right') nextStep();
    else if (key === 'back') endTour();
    return;
  }
  if (dispatchRemote(key, 'keyboard')) return;
  if (key === 'back' && router.canGoBack()) router.back();
}

const TV_KEYS: Record<string, RemoteKey> = { left: 'left', right: 'right', up: 'up', down: 'down', select: 'select', playPause: 'playPause' };

export function RemoteRoot() {
  const path = usePathname();
  const { step } = useTourStep();

  // Apple TV: the remote's arrows, select and play/pause (the intro uses focus and its own buttons instead)
  useTVEventHandler((e: TVRemoteEvent) => {
    if (!TV || e.eventKeyAction === 0) return; // act once, when the button comes up
    const key = TV_KEYS[e.eventType];
    if (!key || tourStep()) return;
    dispatchRemote(key, 'tv');
  });

  // Apple TV: Menu is the app's back away from the library, and ends Bob's intro
  useEffect(() => {
    if (!TV) return;
    if (path === '/' && !step) TVEventControl.disableTVMenuKey();
    else TVEventControl.enableTVMenuKey();
  }, [path, step]);
  useEffect(() => {
    if (!TV) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!tourStep()) return false;
      endTour();
      return true;
    });
    return () => sub.remove();
  }, []);

  // a hardware keyboard (the Mac, an iPad with a keyboard)
  useEffect(() => listenKeyboard(onKeyboard), []);
  // DEBUG: scripted Mac screenshots (-bajkiShots 1)
  useEffect(() => {
    if (__DEV__) runDevShots(onKeyboard);
  }, []);

  return null;
}
