/**
 * Detail kategori (tidak ada di Figma) — dibuka dari Statistik › Kategori teratas dan dari 06 Kategori.
 * Pola header Statistik (judul + pill periode + tab Harian…Total) dengan tombol kembali, lalu:
 * ringkasan, grafik batang satu seri (warna kategori), rincian sub kategori, dan daftar transaksinya per hari.
 * Periode awal ikut halaman asal (`?g=<tab>&at=<anchor>`), bisa diganti di sini.
 */
import { FlashList } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import type { IconName } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { PeriodHeader } from '@/components/PeriodHeader';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SectionHeader } from '@/components/SectionHeader';
import { useSnackbar } from '@/components/Snackbar';
import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { SubcategoryShares } from '@/features/categories/SubcategoryShares';
import { groupByDay } from '@/features/history/grouping';
import { buildTxRows, txRowType, TxRowView, type TxRow } from '@/features/history/TxRows';
import { BarChart, type Selection } from '@/features/stats/BarChart';
import { percent } from '@/features/stats/CategoryShares';
import { PeriodSheet } from '@/features/stats/PeriodSheet';
import { buildWindow, fillBuckets, STATS_TABS, stepAnchor, type StatsTab } from '@/features/stats/periods';
import { formatDayHeader, formatTime, toWibParts } from '@/lib/date';
import { formatNumber, formatRupiah } from '@/lib/money';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { useNow } from '@/lib/useNow';
import { getCategoryWithSubs } from '@/repositories/categories';
import {
  listTransactions,
  restoreTransaction,
  softDeleteTransaction,
  TX_LIST_TABLES,
  type TxListItem,
} from '@/repositories/transactions';
import { categoryDailyTotals, categoryFirstAt, incomeExpense, subcategoryBreakdown } from '@/services/stats';
import { useTheme } from '@/theme/ThemeProvider';
import type { CategoryColor } from '@/theme/tokens';

const BODY_BOTTOM = 36;

/** `Sewa · Rekening Bank · 09:00` — nama kategori tidak diulang (sudah di judul halaman). */
function detailMeta(t: TxListItem): string {
  return [t.subcategoryName, t.assetName, formatTime(t.occurredAt)].filter(Boolean).join(' · ');
}

export default function CategoryDetailScreen() {
  const params = useLocalSearchParams<{ id: string; g?: string; at?: string }>();
  const category = useDbQuery(() => getCategoryWithSubs(db, params.id), ['categories'], [params.id]);
  if (!category) return <Missing />;
  return <Detail params={params} category={category} />;
}

function Missing() {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      <ScreenHeader title="Kategori" onBack={() => router.back()} />
      <EmptyState icon="other" title="Kategori tidak ditemukan" message="Kategori ini sudah dihapus." />
    </View>
  );
}

function Detail({
  params,
  category,
}: {
  params: { id: string; g?: string; at?: string };
  category: NonNullable<ReturnType<typeof getCategoryWithSubs>>;
}) {
  const { colors, categoryColors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const showSnackbar = useSnackbar();
  const now = useNow();
  const tint = categoryColors[category.color as CategoryColor] ?? categoryColors.slate;
  const series = category.kind === 'income' ? 'income' : 'expense';
  const kindWord = category.kind === 'income' ? 'pemasukan' : 'pengeluaran';

  const initialTab = STATS_TABS.find((t) => t.value === params.g)?.value ?? 'month';
  const initialAnchor = params.at ? Number(params.at) : undefined;
  const [tab, setTab] = useState<StatsTab>(initialTab);
  const [anchors, setAnchors] = useState<Partial<Record<StatsTab, number>>>(
    initialAnchor ? { [initialTab]: initialAnchor } : {},
  );
  const [picked, setPicked] = useState<{ key: string; sel: Selection } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const id = category.id;
  const first = useDbQuery(() => categoryFirstAt(db, id), ['transactions'], [id]);
  const anchor = anchors[tab] ?? now;
  const win = buildWindow(tab, anchor, now, first);
  const daily = useDbQuery(() => categoryDailyTotals(db, id, win.from, win.to), ['transactions'], [id, win.from, win.to]);
  const buckets = useMemo(() => fillBuckets(win, daily), [win.from, win.to, daily]); // eslint-disable-line react-hooks/exhaustive-deps
  const subs = useDbQuery(() => subcategoryBreakdown(db, id, win.from, win.to), ['transactions', 'categories'], [
    id,
    win.from,
    win.to,
  ]);
  const items = useDbQuery(
    () => listTransactions(db, { categoryId: id, from: win.from, to: win.to }),
    TX_LIST_TABLES,
    [id, win.from, win.to],
  );
  const kindTotal = useDbQuery(() => incomeExpense(db, win.from, win.to)[series], ['transactions'], [win.from, win.to]);

  const total = buckets.reduce((s, b) => s + b[series], 0);
  const count = items.length;
  const share = kindTotal ? (total / kindTotal) * 100 : 0;

  // Riwayat bisa lintas tahun (tab Tahunan/Total) → tahun ditulis bila bukan tahun ini.
  const thisYear = toWibParts(now).year;
  const rows = useMemo(
    () =>
      buildTxRows(groupByDay(items), {
        dayTitle: (d) => {
          const y = toWibParts(d).year;
          return y === thisYear ? formatDayHeader(d) : `${formatDayHeader(d)} ${y}`;
        },
      }),
    [items, thisYear],
  );

  // Batang terpilih per jendela; default = batang tertinggi.
  const windowKey = `${tab}|${win.from}`;
  const tallestIndex = buckets.reduce((best, b, i) => (b[series] > (buckets[best]?.[series] ?? 0) ? i : best), 0);
  const selection: Selection | null =
    picked?.key === windowKey ? picked.sel : total > 0 ? { index: tallestIndex, series } : null;

  const step = (dir: -1 | 1) => {
    if ((dir < 0 && !win.canPrev) || (dir > 0 && !win.canNext)) return;
    setAnchors((a) => ({ ...a, [tab]: stepAnchor(tab, anchor, dir) }));
  };
  const swipe = usePanGesture({
    activeOffsetX: [-24, 24],
    failOffsetY: [-12, 12],
    runOnJS: true,
    enabled: win.steppable,
    onDeactivate: (e) => {
      if (e.translationX < -60) step(1);
      else if (e.translationX > 60) step(-1);
    },
  });

  const onDelete = (t: TxListItem) => {
    softDeleteTransaction(db, t.id);
    showSnackbar({ message: 'Transaksi dihapus', actionLabel: 'Urungkan', onAction: () => restoreTransaction(db, t.id) });
  };

  const header = (
    <>
      <PeriodHeader
        title={category.name}
        onBack={() => router.back()}
        segments={{ options: STATS_TABS, value: tab, onChange: setTab, size: 'compact' }}
        pill={win.pill}
        onPill={win.steppable ? () => setSheetOpen(true) : null}
        onLayout={statusBar.onHeaderLayout}
      />
      <View style={styles.body}>
        {/* Ringkasan */}
        <View style={[styles.card, styles.summary, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.summaryTop}>
            <IconChip icon={category.icon as IconName} color={tint} size={44} />
            <View style={styles.flex}>
              <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                Total {kindWord} · {win.chartTitle}
              </AppText>
              <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit>
                {formatRupiah(total)}
              </AppText>
            </View>
          </View>
          <View style={[styles.stats, { borderTopColor: colors.border }]}>
            <Stat label="Transaksi" value={formatNumber(count)} />
            <Stat label="Rata-rata" value={count ? formatRupiah(Math.round(total / count)) : '—'} />
            <Stat label="Dari total" value={kindTotal ? percent(share) : '—'} />
          </View>
        </View>

        {/* Grafik */}
        <GestureDetector gesture={swipe}>
          <View style={[styles.card, styles.chart, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.chartHead}>
              <AppText variant="labelMedium" numberOfLines={1} style={styles.flex}>
                {win.chartTitle}
              </AppText>
              <View style={styles.legend}>
                <View style={[styles.dot, { backgroundColor: tint }]} />
                <AppText variant="caption" color="textSecondary">
                  {category.kind === 'income' ? 'Masuk' : 'Keluar'}
                </AppText>
              </View>
            </View>
            {total > 0 ? (
              <BarChart
                buckets={buckets}
                selected={selection}
                onSelect={(sel) => setPicked({ key: windowKey, sel })}
                single={{ series, color: tint }}
              />
            ) : (
              <EmptyState
                plain
                icon="chart"
                title={`Belum ada ${kindWord}`}
                message={`Tidak ada transaksi ${category.name} di periode ini.`}
              />
            )}
          </View>
        </GestureDetector>

        {subs.some((s) => s.subcategoryId !== null) && (
          <View style={styles.section}>
            <SectionHeader title="Sub kategori" />
            <SubcategoryShares items={subs} tint={tint} />
          </View>
        )}

        {count > 0 && <SectionHeader title="Transaksi" action={`${formatNumber(count)} transaksi`} />}
      </View>
    </>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {statusBar.style && <StatusBar style={statusBar.style} />}
      <View style={[styles.overscroll, { backgroundColor: colors.header }]} />
      <FlashList<TxRow>
        style={styles.root}
        contentContainerStyle={{ backgroundColor: colors.canvas }}
        data={rows}
        keyExtractor={(r) => r.key}
        getItemType={txRowType}
        renderItem={({ item }) => <TxRowView row={item} meta={detailMeta} onDelete={onDelete} />}
        ListHeaderComponent={header}
        ListFooterComponent={<View style={{ height: BODY_BOTTOM }} />}
        onScroll={statusBar.onScroll}
        scrollEventThrottle={32}
      />
      <PeriodSheet
        visible={sheetOpen}
        win={win}
        onStep={step}
        onLatest={() => {
          setAnchors((a) => ({ ...a, [tab]: undefined }));
          setSheetOpen(false);
        }}
        onClose={() => setSheetOpen(false)}
      />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <AppText variant="overline" color="textSecondary" numberOfLines={1}>
        {label}
      </AppText>
      <AppText variant="labelMedium" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  flex: { flex: 1 },
  body: { paddingTop: 20, paddingHorizontal: 20, gap: 16 },
  card: { borderWidth: 1, borderRadius: 20 },
  summary: { padding: 16, gap: 14 },
  summaryTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stats: { flexDirection: 'row', gap: 12, borderTopWidth: 1, paddingTop: 12 },
  stat: { flex: 1, gap: 2 },
  chart: { padding: 16, gap: 12 },
  chartHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  section: { gap: 4 },
});
