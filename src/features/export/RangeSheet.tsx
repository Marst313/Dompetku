/** Pilih rentang tanggal ekspor (chip "Pilih" di 08 Ekspor; tidak ada di Figma → gaya sheet 02). */
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { PrimaryButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { formatDateShort, startOfDay } from '@/lib/date';
import { useTheme } from '@/theme/ThemeProvider';

const DAY = 86_400_000;

type Props = {
  visible: boolean;
  /** Rentang awal [from, to) — `to` eksklusif. */
  from: number;
  to: number;
  onSubmit: (from: number, to: number) => void;
  onClose: () => void;
  subtitle?: string;
  /** Tombol kedua opsional, mis. "Hapus rentang". */
  onClear?: () => void;
};

export function RangeSheet(props: Props) {
  return (
    <BottomSheet
      visible={props.visible}
      title="Pilih rentang"
      subtitle={props.subtitle ?? 'Tanggal awal & akhir ikut diekspor'}
      onClose={props.onClose}>
      {props.visible && <Body {...props} />}
    </BottomSheet>
  );
}

function Body({ from, to, onSubmit, onClear }: Props) {
  const { colors } = useTheme();
  const [start, setStart] = useState(startOfDay(from));
  // `to` eksklusif → tampilkan hari terakhir yang ikut.
  const [end, setEnd] = useState(startOfDay(to - 1));
  const invalid = end < start;

  const row = (label: string, value: number, onChange: (v: number) => void, min?: number) => (
    <View style={[styles.row, { borderColor: colors.border }]}>
      <Icon name="calendar" color={colors.textSecondary} />
      <AppText variant="labelRegular" color="textSecondary" style={styles.flex}>
        {label}
      </AppText>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          value={new Date(value)}
          mode="date"
          display="compact"
          locale="id-ID"
          minimumDate={min !== undefined ? new Date(min) : undefined}
          maximumDate={new Date()}
          accentColor={colors.primary}
          onChange={(_, d) => d && onChange(startOfDay(d.getTime()))}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            DateTimePickerAndroid.open({
              value: new Date(value),
              mode: 'date',
              maximumDate: new Date(),
              minimumDate: min !== undefined ? new Date(min) : undefined,
              onChange: (e, d) => e.type === 'set' && d && onChange(startOfDay(d.getTime())),
            })
          }>
          <AppText variant="labelMedium">{formatDateShort(value)}</AppText>
        </Pressable>
      )}
    </View>
  );

  return (
    <>
      <View style={[styles.card, { borderColor: colors.border }]}>
        {row('Dari', start, setStart)}
        {row('Sampai', end, setEnd, start)}
      </View>
      {invalid && (
        <AppText variant="caption" color="expense" style={styles.center}>
          Tanggal akhir sebelum tanggal awal.
        </AppText>
      )}
      <PrimaryButton label="Pakai rentang ini" disabled={invalid} onPress={() => onSubmit(start, end + DAY)} />
      {onClear && (
        <Pressable onPress={onClear} accessibilityRole="button" style={styles.clear}>
          <AppText variant="labelMedium" color="expense">
            Hapus rentang
          </AppText>
        </Pressable>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  clear: { alignSelf: 'center', paddingVertical: 8 },
});
