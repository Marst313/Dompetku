/**
 * Nominal besar di header — Figma `Nominal`: Overline "Nominal" + Display/Amount XL, gap 2, pad atas 8.
 * Diisi lewat keypad kalkulator (bukan keyboard HP): ketuk untuk membuka keypad.
 * Bila ada operator, ekspresinya (`35.000 + 12.500`) tampil kecil di atas hasil.
 * Caret 2px berkedip di baris yang sedang diketik saat keypad terbuka (pola `Amount field` frame 02).
 */
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { formatExpression, hasOperator } from '@/lib/calc';
import { formatRupiah } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  expr: string;
  /** Hasil hitungan `expr`; null bila tidak bisa dihitung (dibagi 0 / terlalu besar). */
  result: number | null;
  /** Keypad sedang terbuka. */
  active: boolean;
  onPress: () => void;
};

export function AmountInput({ expr, result, active, onPress }: Props) {
  const showExpr = hasOperator(expr);
  const problem = result === null ? 'Hitungan tidak valid' : result < 0 ? 'Nominal harus lebih dari Rp0' : null;
  const amountText = result === null ? '—' : formatRupiah(result);

  return (
    <Pressable
      style={styles.wrap}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Nominal, ${amountText}${showExpr ? `, dari ${formatExpression(expr)}` : ''}`}
      accessibilityHint="Buka kalkulator nominal">
      <AppText variant="overline" color="textOnHeaderSecondary">
        Nominal
      </AppText>
      {showExpr && (
        <View style={styles.row}>
          <AppText variant="bodyStrong" color="textOnHeaderSecondary" numberOfLines={1} ellipsizeMode="head">
            {formatExpression(expr)}
          </AppText>
          {active && <Caret height={20} top={2} />}
        </View>
      )}
      <View style={styles.row}>
        <AppText variant="displayXL" color={result !== null && result > 0 ? 'textOnHeader' : 'textOnHeaderSecondary'}>
          {amountText}
        </AppText>
        {active && !showExpr && <Caret height={34} top={4} />}
      </View>
      {problem && (
        <AppText variant="caption" color="textOnHeaderSecondary" accessibilityLiveRegion="polite">
          {problem}
        </AppText>
      )}
    </Pressable>
  );
}

function Caret({ height, top }: { height: number; top: number }) {
  const { colors } = useTheme();
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(0, { duration: 530 }), -1, true);
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.caret, { height, top, backgroundColor: colors.textOnHeader }, style]} />;
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 2, paddingTop: 8, paddingHorizontal: 20 },
  row: { flexDirection: 'row', maxWidth: '100%' },
  // Absolut agar nominal tetap tepat di tengah seperti Figma (caret: gap 2, lebar 2).
  caret: { position: 'absolute', right: -4, width: 2 },
});
