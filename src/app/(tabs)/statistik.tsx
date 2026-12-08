/**
 * 04 Statistik – Bulanan (9:220) / 05 Statistik – Harian (9:574), Light & Dark.
 * Mingguan, Tahunan, Total mengikuti pola yang sama (tab = ukuran batang).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { SectionHeader } from '@/components/SectionHeader';
import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { DonutCard } from '@/features/categories/DonutCard';
import { BarChart, tallest, type Selection } from '@/features/stats/BarChart';
import { CategoryShares } from '@/features/stats/CategoryShares';
import { InsightCard } from '@/features/stats/InsightCard';
import { PeriodSheet } from '@/features/stats/PeriodSheet';
import { buildInsights, buildWindow, fillBuckets, STATS_TABS, stepAnchor, type StatsTab } from '@/features/stats/periods';
import { StatsHeader } from '@/features/stats/StatsHeader';
import { SummaryCard } from '@/features/stats/SummaryCard';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { useNow } from '@/lib/useNow';
import { historyRange } from '@/repositories/transactions';
import { categoryBreakdown, dailyTotals } from '@/services/stats';
import { useTheme } from '@/theme/ThemeProvider';

/** Figma: pad bawah Body 120 termasuk Bottom Nav 84. */
const BODY_BOTTOM = 36;
const TOP_CATEGORIES = 5;

export default function StatistikScreen() {
  const { colors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const now = useNow();

  // §9: `/(tabs)/statistik?g=day|week|month|year|all` memilih tab awal.
  const { g } = useLocalSearchParams<{ g?: string }>();
  const fromParam = STATS_TABS.find((t) => t.value === g)?.value;
  const [chosen, setTab] = useState<StatsTab | null>(null);
  const tab: StatsTab = chosen ?? fromParam ?? 'month';
  const [anchors, setAnchors] = useState<Partial<Record<StatsTab, number>>>({});
  const [picked, setPicked] = useState<{ key: string; sel: Selection } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const range = useDbQuery(() => historyRange(db), ['transactions'], []);
  const anchor = anchors[tab] ?? now;
  const win = buildWindow(tab, anchor, now, range.first);
  const daily = useDbQuery(() => dailyTotals(db, win.from, win.to), ['transactions'], [win.from, win.to]);
  const buckets = useMemo(() => fillBuckets(win, daily), [win.from, win.to, daily]); // eslint-disable-line react-hooks/exhaustive-deps
  // Semua kategori untuk donat (proporsi benar); daftar di bawahnya hanya 5 teratas.
  const allCategories = useDbQuery(
    () => categoryBreakdown(db, win.from, win.to),
    ['transactions', 'categories'],
    [win.from, win.to],
  );
  const categories = allCategories.slice(0, TOP_CATEGORIES);

  const income = buckets.reduce((s, b) => s + b.income, 0);
  const expense = buckets.reduce((s, b) => s + b.expense, 0);
  const insights = buildInsights(tab, buckets, now, range.first);

  // Pilihan tooltip berlaku per jendela; default = batang tertinggi.
  const windowKey = `${tab}|${win.from}`;
  const selection = picked?.key === windowKey ? picked.sel : tallest(buckets);

  const step = (dir: -1 | 1) => {
    if ((dir < 0 && !win.canPrev) || (dir > 0 && !win.canNext)) return;
    setAnchors((a) => ({ ...a, [tab]: stepAnchor(tab, anchor, dir) }));
  };

  // Geser grafik untuk pindah periode (§9).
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

  const empty = income === 0 && expense === 0;

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {statusBar.style && <StatusBar style={statusBar.style} />}
      <View style={[styles.overscroll, { backgroundColor: colors.header }]} />
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { backgroundColor: colors.canvas }]}
        onScroll={statusBar.onScroll}
        scrollEventThrottle={32}>
        <StatsHeader
          tab={tab}
          onTab={setTab}
          pill={win.pill}
          onPill={win.steppable ? () => setSheetOpen(true) : null}
          onLayout={statusBar.onHeaderLayout}
        />

        <View style={[styles.body, { paddingBottom: BODY_BOTTOM }]}>
          <SummaryCard income={income} expense={expense} />

          <GestureDetector gesture={swipe}>
            <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.chartHead}>
                <AppText variant="labelMedium" numberOfLines={1} style={styles.shrink}>
                  {win.chartTitle}
                </AppText>
                <View style={styles.legend}>
                  <Legend color={colors.chartIncome} label="Masuk" />
                  <Legend color={colors.chartExpense} label="Keluar" />
                </View>
              </View>
              {empty ? (
                <EmptyState
                  plain
                  icon="chart"
                  title="Belum ada transaksi"
                  message="Belum ada pemasukan atau pengeluaran di periode ini."
                  actionLabel="Catat transaksi"
                  onAction={() => router.push('/transaksi/baru')}
                />
              ) : (
                <BarChart buckets={buckets} selected={selection} onSelect={(sel) => setPicked({ key: windowKey, sel })} />
              )}
            </View>
          </GestureDetector>

          {!empty && <InsightCard items={insights} />}

          {categories.length > 0 && (
            <View style={styles.section}>
              <SectionHeader title="Kategori teratas" action="Lihat semua" onAction={() => router.push('/kategori')} />
              <View style={styles.donut}>
                <DonutCard items={allCategories} legendTitle="Pengeluaran terbesar" />
              </View>
              <CategoryShares
                items={categories}
                onPress={(c) =>
                  router.push({
                    pathname: '/kategori/[id]',
                    params: { id: c.categoryId, g: tab, at: String(anchor) },
                  })
                }
              />
            </View>
          )}
        </View>
      </ScrollView>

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

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <AppText variant="caption" color="textSecondary">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  content: { flexGrow: 1 },
  body: { paddingTop: 20, paddingHorizontal: 20, gap: 16 },
  chartCard: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  chartHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  shrink: { flexShrink: 1 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  section: { gap: 4 },
  donut: { marginBottom: 8 },
});
