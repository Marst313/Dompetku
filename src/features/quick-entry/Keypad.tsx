/** Keypad angka — Figma `Keypad` (6:266): tombol 52 tinggi, r14, surface/chip, gap 8, angka Title/Screen. */
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';

export type KeypadKey = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '000' | '0' | 'back';

const ROWS: KeypadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['000', '0', 'back'],
];

type Props = { onKey: (k: KeypadKey) => void; onClear: () => void };

export function Keypad({ onKey, onClear }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.pad}>
      {ROWS.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((k) => (
            <Pressable
              key={k}
              onPress={() => onKey(k)}
              onLongPress={k === 'back' ? onClear : undefined}
              accessibilityRole="keyboardkey"
              accessibilityLabel={k === 'back' ? 'Hapus angka (tahan untuk hapus semua)' : k}
              style={({ pressed }) => [
                styles.key,
                { backgroundColor: pressed ? colors.primarySoft : colors.chip },
              ]}>
              {k === 'back' ? (
                <Icon name="backspace" color={colors.textPrimary} />
              ) : (
                <AppText variant="title">{k}</AppText>
              )}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Terapkan tombol ke nominal (maks. 15 digit). */
export function applyKey(amount: number, k: KeypadKey, maxDigits = 15): number {
  const s = amount > 0 ? String(amount) : '';
  if (k === 'back') return Number(s.slice(0, -1)) || 0;
  if (k === '000' && !s) return 0;
  const next = (s + k).slice(0, maxDigits);
  return Number(next) || 0;
}

const styles = StyleSheet.create({
  pad: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  key: { flex: 1, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
