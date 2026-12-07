/**
 * 06 Kategori — Figma 10:380 (Light) / 10:594 (Dark).
 * Dibuka dari Statistik ("Lihat semua"); bottom nav tetap tampil dengan Statistik aktif.
 */
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { PeriodHeader } from '@/components/PeriodHeader';
import { db } from '@/db/client';
import type { CategoryKind } from '@/db/schema';
import { useDbQuery } from '@/db/useDbQuery';
import { CategoryDetailSheet } from '@/features/categories/CategoryDetailSheet';
import { DonutCard } from '@/features/categories/DonutCard';
import { MonthPickerSheet } from '@/features/history/MonthPickerSheet';
import { CategoryShares } from '@/features/stats/CategoryShares';
import { formatMonthShort, fromWibParts, periodRange, startOfMonth } from '@/lib/date';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { useNow } from '@/lib/useNow';
import { categoryBreakdown, type CategoryShare } from '@/services/stats';
import { useTheme } from '@/theme/ThemeProvider';

const KINDS: { value: CategoryKind; label: string }[] = [
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'income', label: 'Pemasukan' },
];

/** Figma: pad bawah Body 120 termasuk Bottom Nav 84. */
const BODY_BOTTOM = 36;

export default function KategoriScreen() {
  const { colors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const now = useNow();
  const [chosenKind, setKind] = useState<CategoryKind | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [monthOpen, setMonthOpen] = useState(false);
  const [detail, setDetail] = useState<CategoryShare | null>(null);

  // `?bulan=YYYY-MM&jenis=income` membuka bulan/jenis tertentu. (Dev: `devdetail=<nama>` membuka sheet rincian.)
  const { bulan, jenis, devdetail } = useLocalSearchParams<{ bulan?: string; jenis?: string; devdetail?: string }>();
  const kind: CategoryKind = chosenKind ?? (jenis === 'income' ? 'income' : 'expense');
  const [devClosed, setDevClosed] = useState(false);
  const m = /^(\d{4})-(\d{2})$/.exec(bulan ?? '');
  const fromParam = m ? fromWibParts(Number(m[1]), Number(m[2]) - 1, 1) : null;
  const month = picked ?? fromParam ?? startOfMonth(now);
  const { from, to } = periodRange('month', month);
  const isCurrent = month === startOfMonth(now);
  const label = formatMonthShort(month);

  const items = useDbQuery(() => categoryBreakdown(db, from, to, kind), ['transactions', 'categories'], [from, to, kind]);
  const shown = detail ?? (__DEV__ && devdetail && !devClosed ? (items.find((c) => c.name === devdetail) ?? null) : null);

  // Tombol kembali Android → ke Statistik (layar ini tab tersembunyi, bukan tumpukan).
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.navigate('/statistik');
        return true;
      });
      return () => sub.remove();
    }, []),
  );

  const kindWord = kind === 'expense' ? 'pengeluaran' : 'pemasukan';

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {statusBar.style && <StatusBar style={statusBar.style} />}
      <View style={[styles.overscroll, { backgroundColor: colors.header }]} />
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { backgroundColor: colors.canvas }]}
        onScroll={statusBar.onScroll}
        scrollEventThrottle={32}>
        <PeriodHeader
          title="Kategori"
          segments={{ options: KINDS, value: kind, onChange: setKind }}
          pill={label}
          onPill={() => setMonthOpen(true)}
          onLayout={statusBar.onHeaderLayout}
        />

        <View style={[styles.body, { paddingBottom: BODY_BOTTOM }]}>
          {items.length > 0 ? (
            <DonutCard items={items} legendTitle={isCurrent ? 'Terbesar bulan ini' : `Terbesar ${label}`} />
          ) : (
            <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <EmptyState
                plain
                icon="chart"
                title={`Belum ada ${kindWord}`}
                message={`Belum ada ${kindWord} di ${label}.`}
                actionLabel="Catat transaksi"
                onAction={() =>
                  router.push({ pathname: '/transaksi/baru', params: kind === 'income' ? { type: 'income' } : {} })
                }
              />
            </View>
          )}

          <View style={styles.sectionHead}>
            <AppText variant="heading" accessibilityRole="header">
              Semua kategori
            </AppText>
            <Pressable
              onPress={() => router.push({ pathname: '/kategori/kelola', params: { kind } })}
              accessibilityRole="button"
              accessibilityLabel="Kelola kategori"
              hitSlop={{ left: 8, right: 8 }}
              style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
              <Icon name="settings" color={colors.primary} />
              <AppText variant="labelMedium" color="primary">
                Kelola
              </AppText>
            </Pressable>
          </View>

          {items.length > 0 && <CategoryShares items={items} onPress={setDetail} />}
        </View>
      </ScrollView>

      <MonthPickerSheet
        visible={monthOpen}
        value={month}
        onChange={(m) => {
          setPicked(m);
          setMonthOpen(false);
        }}
        onClose={() => setMonthOpen(false)}
      />
      <CategoryDetailSheet
        category={shown}
        from={from}
        to={to}
        periodLabel={label}
        onClose={() => {
          setDetail(null);
          setDevClosed(true);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  content: { flexGrow: 1 },
  body: { paddingTop: 20, paddingHorizontal: 20, gap: 16 },
  emptyCard: { borderWidth: 1, borderRadius: 20, padding: 16 },
  // Figma `Frame` 10:439: tinggi 44; link Kelola pad vertikal 12, ikon 16 + gap 4.
  sectionHead: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 12 },
});
