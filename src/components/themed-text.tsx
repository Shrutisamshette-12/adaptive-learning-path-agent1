import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return (
    <Text
      style={[
        { color: theme[themeColor ?? 'text'] },
        type === 'default' && styles.default,
        type === 'title' && styles.title,
        type === 'small' && styles.small,
        type === 'smallBold' && styles.smallBold,
        type === 'subtitle' && styles.subtitle,
        type === 'link' && styles.link,
        type === 'linkPrimary' && styles.linkPrimary,
        type === 'code' && styles.code,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  small: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: 500,
  },
  smallBold: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: 700,
  },
  default: {
    fontSize: 19,
    lineHeight: 28,
    fontWeight: 500,
  },
  title: {
    fontSize: 56,
    fontWeight: 600,
    lineHeight: 60,
  },
  subtitle: {
    fontSize: 37,
    lineHeight: 51,
    fontWeight: 600,
  },
  link: {
    lineHeight: 35,
    fontSize: 16,
  },
  linkPrimary: {
    lineHeight: 35,
    fontSize: 16,
    color: '#0A8F84',
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 14,
  },
});
