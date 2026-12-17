import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Safe-area insets for our own corner buttons and layouts (iOS 27 resizable windows):
 * - top: corner-adapted, so the corner buttons also clear an iPad window's controls (the coloured dots in its
 *   top-left corner) and the rounded corners of the folded iPhone Duo, where the regular top inset is 0;
 * - left/right: the regular ones, which on the iPhone Duo include the vertical status-bar rail (84 pt) on one side.
 */
export function useAppInsets() {
  const insets = useSafeAreaInsets();
  const corner = useSafeAreaInsets({ cornerAdaptation: 'vertical' });
  return { ...insets, top: Math.max(insets.top, corner.top) };
}
