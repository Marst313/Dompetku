/**
 * Detail aset (tidak ada di Figma): header 03/08 + saldo, aksi, lalu riwayat transaksi aset per hari
 * (gaya 07 Riwayat). Aset emas memakai layar detail emas.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { HeaderFigure } from '@/components/HeaderFigure';
import { Icon, type IconName } from '@/components/Icon';
import { HeaderButton, ScreenHeader } from '@/components/ScreenHeader';
import { SectionHeader } from '@/components/SectionHeader';
import { TransactionCard, TransactionItem } from '@/components/TransactionItem';
import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { ASSET_TYPE_META } from '@/features/assets/meta';
import { GoldDetail } from '@/features/gold/GoldDetail';
import { groupByDay, historyMeta, type DayGroup } from '@/features/history/grouping';
import { formatDayHeader, toWibParts } from '@/lib/date';
import { formatNumber, formatRupiah } from '@/lib/money';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { HIDDEN_AMOUNT, useHideAmounts } from '@/lib/useHideAmounts';
import { useNow } from '@/lib/useNow';
import { listTransactions, TX_LIST_TABLES } from '@/repositories/transactions';
import { ASSET_TABLES, assetOverview } from '@/services/assets';
import { useBottomPadding } from '@/theme/insets';
import { useTheme } from '@/theme/ThemeProvider';

export default function AssetDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const asset = useDbQuery(() => assetOverview(db).items.find((a) => a.id === id) ?? null, ASSET_TABLES, [id]);
  if (!asset) return <Missing />;
  if (asset.type === 'gold') return <GoldDetail asset={asset} />;
  return <PlainDetail id={asset.id} />;
}

function Missing() {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      <ScreenHeader title="Aset" onBack={() => router.back()} />
      <EmptyState icon="walletSm" title="Aset tidak ditemukan" message="Aset ini sudah dihapus." />
    </View>
  );
}

/** Subtotal hari dari sudut pandang aset ini: pemasukan & transfer masuk +, pengeluaran & transfer keluar −. */
function dayNetFor(assetName: string, g: DayGroup): number {
  return g.items.reduce((s, t) => {
    if (t.type === 'transfer') return s + (t.toAssetName === assetName ? t.amount : -t.amount);
    return s + (t.type === 'expense' ? -t.amount : t.amount);
  }, 0);
}

/** Riwayat aset lintas tahun: tambahkan tahun bila bukan tahun ini (`Selasa, 30 Des 2025`). */
function dayTitle(date: number, now: number): string {
  const y = toWibParts(date).year;
  return y === toWibParts(now).year ? formatDayHeader(date) : `${formatDayHeader(date)} ${y}`;
}

function PlainDetail({ id }: { id: string }) {
  const now = useNow();
  const { colors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const [hidden] = useHideAmounts();
  const paddingBottom = useBottomPadding(28);
  const asset = useDbQuery(() => assetOverview(db).items.find((a) => a.id === id)!, ASSET_TABLES, [id]);
  const items = useDbQuery(() => listTransactions(db, { assetId: id }), TX_LIST_TABLES, [id]);
  const groups = useMemo(() => groupByDay(items), [items]);
  const meta = ASSET_TYPE_META[asset.type];

  const header = (
    <>
      <ScreenHeader
        title={asset.name}
        onBack={() => router.back()}
        onLayout={statusBar.onHeaderLayout}
        right={<HeaderButton icon="edit" label="Ubah aset" onPress={() => router.push({ pathname: '/aset/ubah', params: { id } })} />}>
        <HeaderFigure
          label={`Saldo ${meta.label}${asset.isArchived ? ' · diarsipkan' : ''}`}
          value={hidden ? HIDDEN_AMOUNT : formatRupiah(asset.balance)}
        />
      </ScreenHeader>
      <View style={styles.actions}>
        <Action
          icon="transfer"
          label="Transfer"
          onPress={() => router.push({ pathname: '/transaksi/baru', params: { type: 'transfer', asset: id } })}
        />
        <Action icon="plusSm" label="Catat" onPress={() => router.push({ pathname: '/transaksi/baru', params: { asset: id } })} />
      </View>
      {items.length > 0 && (
        <AppText variant="caption" color="textSecondary" style={styles.caption}>
          {formatNumber(items.length)} transaksi · saldo awal {formatRupiah(asset.openingBalance)}
        </AppText>
      )}
    </>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {statusBar.style && <StatusBar style={statusBar.style} />}
      <View style={[styles.overscroll, { backgroundColor: colors.header }]} />
      <FlatList
        style={styles.root}
        contentContainerStyle={[styles.content, { backgroundColor: colors.canvas, paddingBottom }]}
        data={groups}
        keyExtractor={(g) => g.key}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={styles.group}>
            <EmptyState icon="list" title="Belum ada transaksi" message="Transaksi yang memakai aset ini akan muncul di sini." />
          </View>
        }
        renderItem={({ item: g }) => (
          <View style={styles.group}>
            <SectionHeader title={dayTitle(g.date, now)} action={hidden ? undefined : formatRupiah(dayNetFor(asset.name, g), { sign: 'always' })} />
            <TransactionCard>
              {g.items.map((t) => (
                <TransactionItem
                  key={t.id}
                  item={t}
                  meta={historyMeta(t)}
                  onPress={() => router.push({ pathname: '/transaksi/[id]', params: { id: t.id } })}
                />
              ))}
            </TransactionCard>
          </View>
        )}
        onScroll={statusBar.onScroll}
        scrollEventThrottle={32}
        initialNumToRender={6}
        windowSize={7}
      />
    </View>
  );
}

function Action({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.action, { backgroundColor: colors.primarySoft, opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={icon} color={colors.primary} size={20} />
      <AppText variant="labelMedium" color="primary">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  content: { flexGrow: 1 },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingTop: 20 },
  action: { flex: 1, height: 44, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  caption: { paddingHorizontal: 24, paddingTop: 12 },
  group: { paddingHorizontal: 20, paddingTop: 12 },
});
