import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

type Props = Omit<PressableProps, 'children' | 'style'> & { label: string };

/** Tombol utama — Figma `Btn · Simpan Transaksi`: tinggi 56, radius 16, Body/Strong. */
export function PrimaryButton({ label, disabled, ...rest }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: colors.primary, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 },
      ]}
      {...rest}>
      <AppText variant="bodyStrong" color="textOnPrimary">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { height: 56, borderRadius: radius.card, alignItems: 'center', justifyContent: 'center' },
});
