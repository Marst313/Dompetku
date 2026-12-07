/**
 * Kelola kategori (link "Kelola" di 06) — tidak ada di Figma; pola header 08 (segmen di header hijau),
 * kartu daftar gaya `Card · Transaksi`. Urutan di sini = urutan tile di Tambah Transaksi.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Fragment, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SectionHeader } from '@/components/SectionHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { db } from '@/db/client';
import type { CategoryKind } from '@/db/schema';
import { useDbQuery } from '@/db/useDbQuery';
import { formatNumber } from '@/lib/money';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { listManagedCategories, reorderCategories, type ManagedCategory } from '@/repositories/categories';
import { useBottomPadding } from '@/theme/insets';
import { useTheme } from '@/theme/ThemeProvider';
import type { CategoryColor } from '@/theme/tokens';

const KINDS: { value: CategoryKind; label: string }[] = [
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'income', label: 'Pemasukan' },
];

function meta(c: ManagedCategory): string {
  const subs = c.subCount ? `${formatNumber(c.subCount)} sub kategori` : 'Tanpa sub kategori';
  return c.shortName ? `Tile “${c.shortName}” · ${subs}` : subs;
}

export default function KelolaKategoriScreen() {
  const { colors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const params = useLocalSearchParams<{ kind?: string }>();
  const [kind, setKind] = useState<CategoryKind>(params.kind === 'income' ? 'income' : 'expense');
  const [sorting, setSorting] = useState(false);
  const paddingBottom = useBottomPadding(28);

  const all = useDbQuery(() => listManagedCategories(db, kind), ['categories'], [kind]);
  const active = all.filter((c) => !c.isArchived);
  const archived = all.filter((c) => c.isArchived);

  const move = (index: number, dir: -1 | 1) => {
    const ids = active.map((c) => c.id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    reorderCategories(db, ids);
  };

  const open = (c?: ManagedCategory) =>
    router.push({ pathname: '/kategori/ubah', params: c ? { id: c.id } : { kind } });

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {statusBar.style && <StatusBar style={statusBar.style} />}
      <View style={[styles.overscroll, { backgroundColor: colors.header }]} />
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { backgroundColor: colors.canvas }]}
        onScroll={statusBar.onScroll}
        scrollEventThrottle={32}>
        <ScreenHeader title="Kelola Kategori" onBack={() => router.back()} onLayout={statusBar.onHeaderLayout}>
          <SegmentedControl
            options={KINDS}
            value={kind}
            onChange={(k) => {
              setKind(k);
              setSorting(false);
            }}
          />
        </ScreenHeader>

        <View style={[styles.body, { paddingBottom }]}>
          <View>
            <SectionHeader
              title={`Aktif · ${formatNumber(active.length)}`}
              action={active.length > 1 ? (sorting ? 'Selesai' : 'Ubah urutan') : undefined}
              onAction={() => setSorting((s) => !s)}
            />
            <AppText variant="caption" color="textSecondary" style={styles.note}>
              {sorting
                ? 'Geser dengan tombol panah. Urutan ini dipakai di grid kategori Tambah Transaksi.'
                : 'Ketuk untuk mengubah nama, ikon, warna, dan sub kategori.'}
            </AppText>
          </View>

          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {active.map((c, i) => (
              <Fragment key={c.id}>
                {i > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
                <Row
                  category={c}
                  onPress={sorting ? undefined : () => open(c)}
                  right={
                    sorting ? (
                      <View style={styles.arrows}>
                        <ArrowButton icon="chevronUp" label={`Naikkan ${c.name}`} disabled={i === 0} onPress={() => move(i, -1)} />
                        <ArrowButton
                          icon="chevronDownLg"
                          label={`Turunkan ${c.name}`}
                          disabled={i === active.length - 1}
                          onPress={() => move(i, 1)}
                        />
                      </View>
                    ) : (
                      <Icon name="chevronRight" color={colors.textSecondary} />
                    )
                  }
                />
              </Fragment>
            ))}
            {!sorting && (
              <>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <Pressable
                  onPress={() => open()}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.addRow, pressed && { backgroundColor: colors.chip }]}>
                  <View style={[styles.addIcon, { backgroundColor: colors.primarySoft }]}>
                    <Icon name="plusSm" color={colors.primary} />
                  </View>
                  <AppText variant="labelMedium" color="primary">
                    Tambah kategori {kind === 'expense' ? 'pengeluaran' : 'pemasukan'}
                  </AppText>
                </Pressable>
              </>
            )}
          </View>

          {archived.length > 0 && !sorting && (
            <>
              <View>
                <SectionHeader title={`Diarsipkan · ${formatNumber(archived.length)}`} />
                <AppText variant="caption" color="textSecondary" style={styles.note}>
                  Tidak muncul saat mencatat. Transaksi lamanya tetap tersimpan dan terhitung di statistik.
                </AppText>
              </View>
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                {archived.map((c, i) => (
                  <Fragment key={c.id}>
                    {i > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
                    <Row category={c} dim onPress={() => open(c)} right={<Icon name="chevronRight" color={colors.textSecondary} />} />
                  </Fragment>
                ))}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Row({
  category: c,
  onPress,
  right,
  dim = false,
}: {
  category: ManagedCategory;
  onPress?: () => void;
  right: ReactNode;
  dim?: boolean;
}) {
  const { colors, categoryColors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${c.name}${dim ? ', diarsipkan' : ''}, ${meta(c)}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chip }]}>
      <View style={dim && styles.dim}>
        <IconChip icon={c.icon as IconName} color={categoryColors[c.color as CategoryColor] ?? categoryColors.slate} size={44} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong" color={dim ? 'textSecondary' : 'textPrimary'} numberOfLines={1}>
          {c.name}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {meta(c)}
        </AppText>
      </View>
      {right}
    </Pressable>
  );
}

function ArrowButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: IconName;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={2}
      style={({ pressed }) => [
        styles.arrow,
        { backgroundColor: colors.chip, opacity: disabled ? 0.35 : pressed ? 0.7 : 1 },
      ]}>
      <Icon name={icon} color={colors.textPrimary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  content: { flexGrow: 1 },
  body: { paddingTop: 12, paddingHorizontal: 20, gap: 12 },
  note: { paddingHorizontal: 4 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  text: { flex: 1, gap: 2, marginRight: -2 },
  dim: { opacity: 0.5 },
  arrows: { flexDirection: 'row', gap: 8 },
  arrow: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  addIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
