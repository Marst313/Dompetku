/**
 * Filter kategori Riwayat (tidak ada di Figma; gaya sheet 02): pilih satu atau beberapa kategori induk,
 * dikelompokkan Pengeluaran/Pemasukan, dengan jumlah transaksi di periode terpilih.
 */
import { Fragment, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { PrimaryButton } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { db } from '@/db/client';
import type { CategoryKind } from '@/db/schema';
import { useDbQuery } from '@/db/useDbQuery';
import { formatNumber } from '@/lib/money';
import { activeCategoriesQuery } from '@/repositories/categories';
import { countByCategory } from '@/repositories/transactions';
import { useTheme } from '@/theme/ThemeProvider';
import type { CategoryColor } from '@/theme/tokens';

type Props = {
  visible: boolean;
  selected: string[];
  from: number;
  to: number;
  onApply: (ids: string[]) => void;
  onClose: () => void;
};

const KINDS: { kind: CategoryKind; label: string }[] = [
  { kind: 'expense', label: 'Pengeluaran' },
  { kind: 'income', label: 'Pemasukan' },
];

export function CategoryFilterSheet(props: Props) {
  return (
    <BottomSheet
      visible={props.visible}
      title="Filter kategori"
      subtitle="Pilih satu atau beberapa kategori"
      onClose={props.onClose}>
      {props.visible && <Body {...props} />}
    </BottomSheet>
  );
}

function Body({ selected, from, to, onApply }: Props) {
  const { colors, categoryColors } = useTheme();
  const { height } = useWindowDimensions();
  const [draft, setDraft] = useState<string[]>(selected);
  const cats = useDbQuery(
    () =>
      KINDS.map((k) => ({
        ...k,
        items: activeCategoriesQuery(db, k.kind, selected)
          .all()
          .filter((c) => c.parentId === null),
      })),
    ['categories'],
    [selected.join()],
  );
  const counts = useDbQuery(() => countByCategory(db, from, to), ['transactions'], [from, to]);

  const toggle = (id: string) => setDraft((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));

  return (
    <>
      <ScrollView style={{ maxHeight: height * 0.55 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {cats.map((group) => (
          <View key={group.kind} style={styles.section}>
            <AppText variant="overline" color="textSecondary" style={styles.label}>
              {group.label}
            </AppText>
            <View style={[styles.card, { borderColor: colors.border }]}>
              {group.items.map((c, i) => {
                const on = draft.includes(c.id);
                const n = counts.get(c.id) ?? 0;
                return (
                  <Fragment key={c.id}>
                    {i > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
                    <Pressable
                      onPress={() => toggle(c.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={`${c.name}, ${n} transaksi`}
                      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chip }]}>
                      <IconChip icon={c.icon as IconName} color={categoryColors[c.color as CategoryColor] ?? categoryColors.slate} />
                      <View style={styles.text}>
                        <AppText variant="labelMedium" numberOfLines={1}>
                          {c.name}
                        </AppText>
                        <AppText variant="caption" color="textSecondary">
                          {formatNumber(n)} transaksi
                        </AppText>
                      </View>
                      <View
                        style={[
                          styles.box,
                          { borderColor: on ? colors.primary : colors.borderStrong },
                          on && { backgroundColor: colors.primary },
                        ]}>
                        {on && <Icon name="check" color={colors.textOnPrimary} size={16} />}
                      </View>
                    </Pressable>
                  </Fragment>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>
      <PrimaryButton
        label={draft.length ? `Tampilkan ${formatNumber(draft.length)} kategori` : 'Tampilkan semua kategori'}
        onPress={() => onApply(draft)}
      />
      {draft.length > 0 && (
        <Pressable onPress={() => setDraft([])} accessibilityRole="button" style={styles.clear}>
          <AppText variant="labelMedium" color="expense">
            Hapus pilihan
          </AppText>
        </Pressable>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  section: { gap: 8 },
  label: { paddingHorizontal: 4 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 16 },
  text: { flex: 1, gap: 2 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  clear: { alignSelf: 'center', paddingVertical: 8 },
});
