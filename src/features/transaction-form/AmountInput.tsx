/**
 * Nominal besar di header — Figma `Nominal`: Overline "Nominal" + Display/Amount XL, gap 2, pad atas 8.
 * Teks digambar dengan AppText (tipografi persis Figma); input asli tersembunyi di atasnya
 * dan membuka keypad angka. Caret 2px muncul saat fokus (pola `Amount field` frame 02).
 */
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { formatRupiah } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';
import { MAX_AMOUNT } from '@/services/transactions';

type Props = { value: number; onChange: (v: number) => void; autoFocus?: boolean };

const MAX_DIGITS = String(MAX_AMOUNT).length;

export function AmountInput({ value, onChange, autoFocus }: Props) {
  const { colors } = useTheme();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);

  const caret = useSharedValue(1);
  useEffect(() => {
    caret.value = focused ? withRepeat(withTiming(0, { duration: 530 }), -1, true) : 1;
  }, [focused, caret]);
  const caretStyle = useAnimatedStyle(() => ({ opacity: caret.value }));

  return (
    <Pressable
      style={styles.wrap}
      onPress={() => inputRef.current?.focus()}
      accessibilityRole="none"
      importantForAccessibility="no-hide-descendants">
      <AppText variant="overline" color="textOnHeaderSecondary">
        Nominal
      </AppText>
      <View style={styles.row}>
        <AppText variant="displayXL" color={value > 0 ? 'textOnHeader' : 'textOnHeaderSecondary'}>
          {formatRupiah(value)}
        </AppText>
        {focused && <Animated.View style={[styles.caret, { backgroundColor: colors.textOnHeader }, caretStyle]} />}
      </View>
      <TextInput
        ref={inputRef}
        value={value > 0 ? String(value) : ''}
        onChangeText={(t) => onChange(Number(t.replace(/\D/g, '').slice(0, MAX_DIGITS)) || 0)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoFocus={autoFocus}
        keyboardType="number-pad"
        maxLength={MAX_DIGITS}
        caretHidden
        contextMenuHidden
        accessibilityLabel={`Nominal, ${formatRupiah(value)}`}
        style={styles.hiddenInput}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 2, paddingTop: 8, paddingHorizontal: 20 },
  row: { flexDirection: 'row' },
  // Absolut agar nominal tetap tepat di tengah seperti Figma (caret: gap 2, lebar 2, y 4, tinggi 34).
  caret: { position: 'absolute', right: -4, top: 4, width: 2, height: 34 },
  // Tetap bisa difokus & dibaca screen reader, tapi tidak terlihat.
  hiddenInput: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0, color: 'transparent' },
});
