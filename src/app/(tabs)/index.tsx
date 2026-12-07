/**
 * 01 Beranda — Figma frame 5:2 (Light) / 5:169 (Dark).
 * Total aset, ringkasan bulan ini, chip Catat Cepat, transaksi terbaru.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BrandHeader } from '@/components/BrandHeader';
import { CardChip } from '@/components/CardChip';
import { EmptyState } from '@/components/EmptyState';
import { SectionHeader } from '@/components/SectionHeader';
import { TransactionCard, TransactionItem } from '@/components/TransactionItem';
import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { HeroCard } from '@/features/home/HeroCard';
import { RemindersSheet, useReminderCount } from '@/features/home/RemindersSheet';
import { QuickEntrySheet, templateIcon } from '@/features/quick-entry/QuickEntrySheet';
import { TemplateActionsSheet } from '@/features/quick-entry/TemplateActionsSheet';
import { formatDayMonth, formatMonthYear, greeting, periodRange } from '@/lib/date';
import { formatRupiah } from '@/lib/money';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { useHideAmounts } from '@/lib/useHideAmounts';
import { useNow } from '@/lib/useNow';
import { topQuickTemplates, type QuickTemplateItem } from '@/repositories/quickTemplates';
import { listTransactions, TX_LIST_TABLES, type TxListItem } from '@/repositories/transactions';
import { ASSET_TABLES } from '@/services/assets';
import { assetsSummary, incomeExpense } from '@/services/stats';
import { useTheme } from '@/theme/ThemeProvider';

const RECENT_LIMIT = 5;
/** Figma: pad bawah Body 120 termasuk Bottom Nav 84 (di sini nav tidak menimpa konten). */
const BODY_BOTTOM = 36;

/** Meta baris Beranda: `Transportasi · Tunai · 24 Nov`. */
function homeMeta(t: TxListItem): string {
  const date = formatDayMonth(t.occurredAt);
  if (t.type === 'transfer') return `${t.assetName} → ${t.toAssetName ?? '—'} · ${date}`;
  return `${t.categoryName ?? 'Edit saldo'} · ${t.assetName} · ${date}`;
}

export default function BerandaScreen() {
  const { colors, categoryColors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const [hidden, toggleHidden] = useHideAmounts();
  const [remindersOpen, setRemindersOpen] = useState(false);
  const reminderCount = useReminderCount();
  // QA mode dev: `?devquick=Bensin&devamount=22000` membuka sheet Catat Cepat untuk template itu.
  const dev = useLocalSearchParams<{ devquick?: string; devamount?: string }>();
  const devQuick = __DEV__ ? dev.devquick : undefined;
  const devAmount = __DEV__ && dev.devamount ? Number(dev.devamount) : undefined;
  const [picked, setPicked] = useState<QuickTemplateItem | null>(null);
  const [devDismissed, setDevDismissed] = useState<string | null>(null);
  const devTemplate =
    devQuick && devDismissed !== devQuick
      ? (topQuickTemplates(db, 100).find((x) => x.label === devQuick) ?? null)
      : null;
  const quick = picked ?? devTemplate;
  const setQuick = (t: QuickTemplateItem | null) => {
    setPicked(t);
    if (!t && devQuick) setDevDismissed(devQuick);
  };
  const [actions, setActions] = useState<QuickTemplateItem | null>(null);

  const now = useNow();
  const month = periodRange('month', now);
  const summary = useDbQuery(() => assetsSummary(db), ASSET_TABLES, []);
  const thisMonth = useDbQuery(() => incomeExpense(db, month.from, month.to), ['transactions'], [month.from]);
  const templates = useDbQuery(() => topQuickTemplates(db), ['quick_templates', 'categories'], []);
  const recent = useDbQuery(() => listTransactions(db, { limit: RECENT_LIMIT }), TX_LIST_TABLES, []);



  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {statusBar.style && <StatusBar style={statusBar.style} />}
      <View style={[styles.overscroll, { backgroundColor: colors.header }]} />
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { backgroundColor: colors.canvas }]}
        onScroll={statusBar.onScroll}
        scrollEventThrottle={32}>
        <BrandHeader
          caption={greeting(now)}
          title="Dompetku"
          onBell={() => setRemindersOpen(true)}
          onSettings={() => router.push('/pengaturan')}
          hasReminder={reminderCount > 0}
          onLayout={statusBar.onHeaderLayout}>
          <HeroCard
            total={summary.total}
            caption={`${summary.count} aset · ${formatMonthYear(now)}`}
            income={thisMonth.income}
            expense={thisMonth.expense}
            hidden={hidden}
            onToggleHidden={toggleHidden}
          />
        </BrandHeader>

        <View style={[styles.body, { paddingBottom: BODY_BOTTOM }]}>
          <View style={styles.section}>
            <View style={styles.padRight}>
              <SectionHeader title="Catat Cepat" icon="zap" action="Atur" onAction={() => router.push('/catat-cepat/atur')} />
            </View>
            <AppText variant="caption" color="textSecondary">
              Ketuk sekali, tinggal ubah nominal
            </AppText>
            {templates.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipsScroll}
                contentContainerStyle={styles.chips}>
                {templates.map((t) => {
                  const icon = templateIcon(t);
                  return (
                    <CardChip
                      key={t.id}
                      title={t.label}
                      subtitle={formatRupiah(t.defaultAmount)}
                      icon={{ name: icon.name, color: categoryColors[icon.color] }}
                      onPress={() => setQuick(t)}
                      onLongPress={() => setActions(t)}
                    />
                  );
                })}
              </ScrollView>
            ) : (
              <Pressable
                onPress={() => router.push('/transaksi/baru')}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.emptyChip,
                  { borderColor: colors.borderStrong, opacity: pressed ? 0.7 : 1 },
                ]}>
                <AppText variant="labelMedium">Belum ada Catat Cepat</AppText>
                <AppText variant="caption" color="textSecondary">
                  Nyalakan “Simpan ke Catat Cepat” saat mencatat transaksi.
                </AppText>
              </Pressable>
            )}
          </View>

          <View style={[styles.section, styles.padRight]}>
            <SectionHeader
              title="Transaksi Terbaru"
              action={recent.length ? 'Lihat semua' : undefined}
              onAction={() => router.navigate('/riwayat')}
            />
            {recent.length > 0 ? (
              <TransactionCard>
                {recent.map((t) => (
                  <TransactionItem
                    key={t.id}
                    item={t}
                    meta={homeMeta(t)}
                    onPress={() => router.push({ pathname: '/transaksi/[id]', params: { id: t.id } })}
                  />
                ))}
              </TransactionCard>
            ) : (
              <EmptyState
                icon="list"
                title="Belum ada transaksi"
                message="Catat pengeluaran atau pemasukan pertamamu."
                actionLabel="Catat transaksi"
                onAction={() => router.push('/transaksi/baru')}
              />
            )}
          </View>
        </View>
      </ScrollView>

      <RemindersSheet visible={remindersOpen} onClose={() => setRemindersOpen(false)} />
      <QuickEntrySheet template={quick} onClose={() => setQuick(null)} initialAmount={devAmount} />
      <TemplateActionsSheet template={actions} onClose={() => setActions(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  content: { flexGrow: 1 },
  // Figma `Body`: pad 20 atas, 20 kiri, 0 kanan (chip menggulir sampai tepi), gap 24.
  body: { paddingTop: 20, paddingLeft: 20, gap: 24 },
  section: { gap: 4 },
  padRight: { paddingRight: 20 },
  // Figma `Chips (scroll)`: pad atas 8 (ruang bayangan), gap 10.
  // Pad bawah/kiri + margin negatif: bayangan chip tidak terpotong, tata letak tetap sama dengan Figma.
  chipsScroll: { marginBottom: -12, marginLeft: -20 },
  chips: { gap: 10, paddingTop: 8, paddingLeft: 20, paddingRight: 20, paddingBottom: 12 },
  emptyChip: {
    marginTop: 8,
    marginRight: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 2,
  },
});
