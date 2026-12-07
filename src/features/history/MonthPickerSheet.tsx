/** Pilih bulan untuk Riwayat (tidak ada di Figma; gaya sheet 02 + Chip Figma). */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { MONTH_NAMES_SHORT, fromWibParts, toWibParts } from '@/lib/date';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { visible: boolean; value: number; onChange: (monthStart: number) => void; onClose: () => void };

export function MonthPickerSheet(props: Props) {
  return props.visible ? <Body key={props.value} {...props} /> : null;
}

function Body({ visible, value, onChange, onClose }: Props) {
  const { colors } = useTheme();
  const [now] = useState(() => toWibParts(Date.now()));
  const sel = toWibParts(value);
  const [year, setYear] = useState(sel.year);

  const yearBtn = (dir: -1 | 1, disabled: boolean) => (
    <Pressable
      onPress={() => setYear((y) => y + dir)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={dir < 0 ? 'Tahun sebelumnya' : 'Tahun berikutnya'}
      style={({ pressed }) => [
        styles.yearBtn,
        { backgroundColor: colors.chip, opacity: disabled ? 0.35 : pressed ? 0.7 : 1 },
      ]}>
      <Icon name={dir < 0 ? 'chevronLeft' : 'chevronRight'} color={colors.textPrimary} size={18} />
    </Pressable>
  );

  return (
    <BottomSheet visible={visible} title="Pilih bulan" onClose={onClose}>
      <View style={styles.yearRow}>
        {yearBtn(-1, false)}
        <AppText variant="heading">{year}</AppText>
        {yearBtn(1, year >= now.year)}
      </View>
      <View style={styles.grid}>
        {MONTH_NAMES_SHORT.map((m, i) => {
          const future = year > now.year || (year === now.year && i > now.month);
          const selected = year === sel.year && i === sel.month;
          return (
            <View key={m} style={[styles.cell, future && styles.disabled]} pointerEvents={future ? 'none' : 'auto'}>
              <Chip
                block
                label={m}
                selected={selected}
                onPress={() => {
                  onChange(fromWibParts(year, i, 1));
                  onClose();
                }}
              />
            </View>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  yearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  yearBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, columnGap: 8 },
  cell: { width: '23%', flexGrow: 1 },
  disabled: { opacity: 0.35 },
});
