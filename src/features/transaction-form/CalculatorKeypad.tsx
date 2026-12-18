/**
 * Keypad kalkulator nominal (pengganti keyboard HP di Tambah Transaksi), 4 kolom × 5 baris:
 *
 *   C    ÷   ×   ⌫
 *   7    8   9   −
 *   4    5   6   +
 *   1    2   3   =
 *   000  0   Selesai
 *
 * Tahan ⌫ untuk menghapus semua. "Selesai" menutup keypad.
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import type { CalcKey } from '@/lib/calc';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { onKey: (key: CalcKey) => void; onDone: () => void };

type KeyKind = 'digit' | 'operator' | 'muted';
type Face = { label: string; a11y: string; kind: KeyKind; icon?: IconName };
type KeySpec = Face & { key: CalcKey };

const digit = (d: CalcKey): KeySpec => ({ key: d, label: d, a11y: d, kind: 'digit' });
const op = (key: CalcKey, label: string, a11y: string): KeySpec => ({ key, label, a11y, kind: 'operator' });

const ROWS: KeySpec[][] = [
  [
    { key: 'clear', label: 'C', a11y: 'Hapus semua', kind: 'muted' },
    op('/', '÷', 'Bagi'),
    op('*', '×', 'Kali'),
    { key: 'back', label: '', a11y: 'Hapus', kind: 'muted', icon: 'backspace' },
  ],
  [digit('7'), digit('8'), digit('9'), op('-', '−', 'Kurang')],
  [digit('4'), digit('5'), digit('6'), op('+', '+', 'Tambah')],
  [digit('1'), digit('2'), digit('3'), op('=', '=', 'Sama dengan')],
];

export function CalculatorKeypad({ onKey, onDone }: Props) {
  return (
    <View style={styles.pad}>
      {ROWS.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((k) => (
            <Key
              key={k.key}
              spec={k}
              onPress={() => onKey(k.key)}
              onLongPress={k.key === 'back' ? () => onKey('clear') : undefined}
            />
          ))}
        </View>
      ))}
      <View style={styles.row}>
        <Key spec={{ label: '000', a11y: 'Tiga nol', kind: 'digit' }} onPress={() => onKey('000')} />
        <Key spec={digit('0')} onPress={() => onKey('0')} />
        <Key
          spec={{ label: 'Selesai', a11y: 'Tutup kalkulator', kind: 'muted', icon: 'chevronDownLg' }}
          onPress={onDone}
          wide
        />
      </View>
    </View>
  );
}

function Key({
  spec,
  onPress,
  onLongPress,
  wide,
}: {
  spec: Face;
  onPress: () => void;
  onLongPress?: () => void;
  wide?: boolean;
}) {
  const { colors } = useTheme();
  const isOperator = spec.kind === 'operator';
  const textColor = isOperator ? 'primary' : spec.kind === 'muted' ? 'textSecondary' : 'textPrimary';
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={spec.a11y}
      style={({ pressed }) => [
        styles.key,
        wide ? styles.wide : styles.unit,
        { backgroundColor: isOperator ? colors.primarySoft : colors.canvas },
        pressed && { opacity: 0.6 },
      ]}>
      {spec.icon && <Icon name={spec.icon} size={spec.label ? 18 : 22} color={colors[textColor]} />}
      {spec.label ? (
        <AppText variant={spec.label.length > 3 ? 'labelMedium' : 'title'} color={textColor}>
          {spec.label}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const KEY_HEIGHT = 46;

const styles = StyleSheet.create({
  pad: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  key: {
    height: KEY_HEIGHT,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  unit: { flex: 1 },
  // Tepat 2 kolom + 1 celah (8): basis 8 + bagian 2.
  wide: { flexGrow: 2, flexShrink: 1, flexBasis: 8 },
});
