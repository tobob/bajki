import { StyleSheet, Text, type TextProps } from 'react-native';

import { FONT, INK } from '@/constants/ui';

/** Text in the Pastelki voice: rounded system font, soft charcoal ink (never black). */
export function AppText({ style, ...rest }: TextProps) {
  return <Text {...rest} style={[styles.text, style]} />;
}

const styles = StyleSheet.create({ text: { color: INK.DEFAULT, fontFamily: FONT, fontSize: 18 } });
