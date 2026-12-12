import { Children, Fragment, isValidElement, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import type { IconName } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { MINUS, formatRupiah } from '@/lib/money';
import type { TxListItem } from '@/repositories/transactions';
import { useTheme } from '@/theme/ThemeProvider';
import type { CategoryColor, ThemeColors } from '@/theme/tokens';

/** Judul baris: catatan → sub kategori → kategori → keterangan transfer. */
export function txTitle(t: TxListItem): string {
  if (t.note) return t.note;
  if (t.type === 'transfer') return `Transfer ke ${t.toAssetName ?? '—'}`;
  if (t.type === 'adjustment') return 'Edit saldo';
  return t.subcategoryName || t.categoryName || 'Transaksi';
}

/** Ikon & warna: kategori; transfer & penyesuaian memakai ikon netral (slate). */
export function txIcon(t: TxListItem): { name: IconName; color: CategoryColor } {
  if (t.type === 'transfer') return { name: 'transfer', color: 'slate' };
  if (!t.categoryIcon) return { name: 'other', color: 'slate' };
  return { name: t.categoryIcon as IconName, color: (t.categoryColor ?? 'slate') as CategoryColor };
}

/** Nominal bertanda + warna token. */
export function txAmount(t: TxListItem): { text: string; color: keyof ThemeColors } {
  switch (t.type) {
    case 'expense':
      return { text: `${MINUS}${formatRupiah(t.amount)}`, color: 'expense' };
    case 'income':
      return { text: `+${formatRupiah(t.amount)}`, color: 'income' };
    case 'adjustment':
      return { text: formatRupiah(t.amount, { sign: 'always' }), color: 'textPrimary' };
    default:
      return { text: formatRupiah(t.amount), color: 'textPrimary' };
  }
}

type Props = {
  item: TxListItem;
  meta: string;
  onPress: () => void;
  /** Baris ringkas (Riwayat & daftar panjang): ±52dp, IconChip 32, judul Label/Medium — muat lebih banyak per layar. */
  compact?: boolean;
};

/**
 * Baris transaksi — Figma `Tx · *`: tinggi 68, pad 12/16, gap 12, IconChip 44,
 * judul Body/Strong + meta Caption (gap 2), nominal Label/Medium.
 */
export function TransactionItem({ item, meta, onPress, compact = false }: Props) {
  const { colors, categoryColors } = useTheme();
  const icon = txIcon(item);
  const amount = txAmount(item);
  const title = txTitle(item);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${meta}, ${amount.text}`}
      style={({ pressed }) => [
        styles.row,
        compact && styles.rowCompact,
        { backgroundColor: pressed ? colors.chip : colors.card },
      ]}>
      <IconChip icon={icon.name} color={categoryColors[icon.color]} size={compact ? 32 : 44} />
      <View style={[styles.text, compact && styles.textCompact]}>
        <AppText variant={compact ? 'labelMedium' : 'bodyStrong'} numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {meta}
        </AppText>
      </View>
      <AppText variant="labelMedium" color={amount.color}>
        {amount.text}
      </AppText>
    </Pressable>
  );
}

/** Kartu berisi baris transaksi dengan divider — Figma `Card · Transaksi` (r20, garis 1). */
export function TransactionCard({ children }: PropsWithChildren) {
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

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  // marginRight −2: iOS membulatkan lebar teks ke atas (166 → 166,33pt) sehingga teks yang
  // pas di Figma terpotong "…". Toleransi 2pt masuk ke celah 12 (tak terlihat); nominal tidak bergeser.
  text: { flex: 1, gap: 2, marginRight: -2 },
  // Tetap ≥ 48dp untuk sentuhan (8 + 32+ + 8, teks dua baris ±36).
  rowCompact: { gap: 10, paddingVertical: 8, paddingHorizontal: 12 },
  textCompact: { gap: 0 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
});
