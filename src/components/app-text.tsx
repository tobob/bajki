import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { FONT, INK } from '@/constants/ui';
import { TV, TV_TEXT } from '@/platform/tv';

/** Text in the Pastelki voice: rounded system font, soft charcoal ink (never black). On Apple TV: sized for 3 m. */
export function AppText({ style, ...rest }: TextProps) {
  if (TV) return <Text {...rest} style={tvText([styles.text, style])} />;
  return <Text {...rest} style={[styles.text, style]} />;
}

/** the same style with its font size and line height scaled for reading from the sofa */
export function tvText(style: TextProps['style']): TextStyle {
  const s = StyleSheet.flatten(style) ?? {};
  return {
    ...s,
    ...(typeof s.fontSize === 'number' ? { fontSize: Math.round(s.fontSize * TV_TEXT) } : {}),
    ...(typeof s.lineHeight === 'number' ? { lineHeight: Math.round(s.lineHeight * TV_TEXT) } : {}),
  };
}

const styles = StyleSheet.create({ text: { color: INK.DEFAULT, fontFamily: FONT, fontSize: 18 } });
