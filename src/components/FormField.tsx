/**
 * Field isian di dalam kartu (pola form Kelola/Aset/Emas — tidak ada di Figma; gaya baris `Card · Detail`):
 * Overline label → input Body/Strong (prefix/suffix opsional) → keterangan Caption.
 */
import { useState } from 'react';
import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { AppText } from '@/components/AppText';
import { formatNumber, parseGramInput, parseRupiahInput } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';
import { fontFamily, typography } from '@/theme/tokens';

type BaseProps = {
  label: string;
  hint?: string;
  error?: string | null;
  autoFocus?: boolean;
};

type FieldProps = BaseProps & {
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  maxLength?: number;
  prefix?: string;
  suffix?: string;
};

export function FormField({
  label,
  hint,
  error,
  autoFocus,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  maxLength,
  prefix,
  suffix,
}: FieldProps) {
  const { colors } = useTheme();
  const affix = (t: string) => (
    <AppText variant="bodyStrong" color={value ? 'textPrimary' : 'textSecondary'}>
      {t}
    </AppText>
  );
  return (
    <View style={styles.field}>
      <AppText variant="overline" color="textSecondary">
        {label}
      </AppText>
      <View style={styles.inputRow}>
        {prefix && affix(prefix)}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          keyboardType={keyboardType}
          maxLength={maxLength}
          autoFocus={autoFocus}
          selectionColor={colors.primary}
          accessibilityLabel={label}
          style={[styles.input, { color: colors.textPrimary }]}
        />
        {suffix && affix(suffix)}
      </View>
      {error ? (
        <AppText variant="caption" color="expense" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color="textSecondary">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

/** Rupiah dengan pemisah ribuan saat diketik. 0 = kosong. */
export function MoneyField({
  value,
  onChange,
  ...rest
}: BaseProps & { value: number; onChange: (v: number) => void; placeholder?: string }) {
  return (
    <FormField
      {...rest}
      value={value ? formatNumber(value) : ''}
      onChangeText={(t) => onChange(Math.min(parseRupiahInput(t), 999_999_999_999))}
      keyboardType="number-pad"
      prefix="Rp"
      placeholder={rest.placeholder ?? '0'}
    />
  );
}

/** Gram (koma desimal, maks. 3 angka di belakang koma). Mengirim miligram, null bila kosong. */
export function GramField({
  initial,
  onChange,
  ...rest
}: BaseProps & { initial?: string; onChange: (mg: number | null) => void; placeholder?: string }) {
  const [text, setText] = useState(initial ?? '');
  return (
    <FormField
      {...rest}
      value={text}
      onChangeText={(t) => {
        const clean = t.replace('.', ',').replace(/[^\d,]/g, '');
        const [int, frac] = clean.split(',');
        const next = frac !== undefined ? `${int},${frac.slice(0, 3)}` : int;
        setText(next);
        onChange(parseGramInput(next));
      }}
      keyboardType="decimal-pad"
      suffix="g"
      placeholder={rest.placeholder ?? '0,000'}
    />
  );
}

const styles = StyleSheet.create({
  field: { gap: 4, paddingVertical: 12, paddingHorizontal: 16 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  input: {
    flex: 1,
    fontFamily: fontFamily[600],
    fontSize: typography.bodyStrong.fontSize,
    paddingVertical: 4,
    paddingHorizontal: 0,
  },
});
