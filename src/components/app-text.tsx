import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { FONT, INK } from '@/constants/ui';
import { TV, TV_SCALE } from '@/tv';

/** Text in the Pastelki voice: rounded system font, soft charcoal ink (never black). */
export function AppText({ style, ...rest }: TextProps) {
  if (!TV) return <Text {...rest} style={[styles.text, style]} />;
  const flat = StyleSheet.flatten([styles.text, style]) as TextStyle;
  return <Text {...rest} style={[flat, { fontSize: flat.fontSize! * TV_SCALE, lineHeight: flat.lineHeight && flat.lineHeight * TV_SCALE }]} />;
}

const styles = StyleSheet.create({ text: { color: INK.DEFAULT, fontFamily: FONT, fontSize: 18 } });
