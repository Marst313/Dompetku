import { Children, Fragment, isValidElement, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';

/** Kartu berisi baris-baris dengan divider — Figma `Card · Detail` (r20, garis 1). */
export function DetailCard({ children }: PropsWithChildren) {
  const { colors } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {rows.map((row, i) => (
        <Fragment key={row.key ?? i}>
          {i > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

type RowProps = {
  icon: IconName;
  label: string;
  value?: string;
  /** Nilai belum diisi → ditampilkan dengan warna sekunder. */
  placeholder?: string;
  onPress: () => void;
};

/** Baris detail — Figma `Row · *`: tinggi 48, pad 14/16, gap 12, ikon 20, chevron 18. */
export function DetailRow({ icon, label, value, placeholder, onPress }: RowProps) {
  const { colors } = useTheme();
  const shown = value || placeholder || '';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value || placeholder || 'kosong'}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chip }]}>
      <Icon name={icon} color={colors.textSecondary} />
      <AppText variant="labelRegular" color="textSecondary" style={styles.label}>
        {label}
      </AppText>
      <AppText variant="labelMedium" color={value ? 'textPrimary' : 'textSecondary'} numberOfLines={1} style={styles.value}>
        {shown}
      </AppText>
      <Icon name="chevronRight" color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  label: { flexGrow: 1, flexShrink: 0 },
  value: { flexShrink: 1, textAlign: 'right' },
});
