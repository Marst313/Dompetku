import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { typography, type ThemeColors, type TypographyVariant } from '@/theme/tokens';

export type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  /** Nama token warna; default `textPrimary`. */
  color?: keyof ThemeColors;
};

/** Teks dengan text style Figma + token warna tema. */
export function AppText({ variant = 'labelRegular', color = 'textPrimary', style, ...rest }: AppTextProps) {
  const { colors } = useTheme();
  return <Text {...rest} style={[styles.base, typography[variant], { color: colors[color] }, style]} />;
}

const styles = StyleSheet.create({
  base: Platform.select({
    // Hilangkan padding font bawaan Android agar line box = lineHeight Figma.
    android: { includeFontPadding: false, textAlignVertical: 'center' },
    default: {},
  }),
});
