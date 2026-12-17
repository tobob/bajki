/**
 * Soft haptics (expo-haptics): a light tick on a button, a light tap when a page turns, a firmer one when the
 * parental gate opens. Only ever after the grown-up's own touch (nothing plays by itself), and never when the
 * grown-ups switched them off (settings.haptics). A no-op where the device has none (simulators, tvOS).
 */
import * as Haptics from 'expo-haptics';

import { TV } from '@/platform/tv';
import { getSettings } from '@/state/settings';

// Apple TV has no haptics: never call into expo-haptics there
const ok = () => !TV && getSettings().haptics !== false;
const quiet = (p: Promise<unknown>) => void p.catch(() => {});

/** a button */
export const tick = () => ok() && quiet(Haptics.selectionAsync());
/** a page turned */
export const turn = () => ok() && quiet(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
/** the gate opened */
export const unlock = () => ok() && quiet(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
