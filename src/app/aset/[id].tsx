/**
 * Detail aset (tidak ada di Figma): header 03/08 + saldo, aksi, lalu riwayat transaksi aset per hari
 * (gaya 07 Riwayat, infinite scroll). Aset emas memakai layar detail emas.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { HeaderFigure } from '@/components/HeaderFigure';
import { HeaderScreen } from '@/components/HeaderScreen';
import { AssetNotFound } from '@/components/NotFoundScreen';
import { HeaderButton, ScreenHeader } from '@/components/ScreenHeader';
import { SoftActionButton } from '@/components/SoftActionButton';
import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { ASSET_TYPE_META } from '@/features/assets/meta';
import { GoldDetail } from '@/features/gold/GoldDetail';
import { dayTitleWithYear, groupByDay, type DayGroup } from '@/features/history/grouping';
import { buildTxRows, LIST_BOTTOM_GAP, TxRowsList } from '@/features/history/TxRows';
import { usePagedTransactions } from '@/features/history/usePagedTransactions';
import { formatNumber, formatRupiah } from '@/lib/money';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { HIDDEN_AMOUNT, useHideAmounts } from '@/lib/useHideAmounts';
import { useNow } from '@/lib/useNow';
import { txEffectOn } from '@/repositories/assets';
import { countTransactions } from '@/repositories/transactions';
import { ASSET_TABLES, assetOverview, type AssetView } from '@/services/assets';

export default function AssetDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const asset = useDbQuery(() => assetOverview(db).items.find((a) => a.id === id) ?? null, ASSET_TABLES, [id]);
  if (!asset) return <AssetNotFound />;
  if (asset.type === 'gold') return <GoldDetail asset={asset} />;
  return <PlainDetail asset={asset} />;
}

/** Subtotal hari dari sudut pandang aset ini: pemasukan & transfer masuk +, pengeluaran & transfer keluar −. */
const dayNetFor = (assetId: string, g: DayGroup) => g.items.reduce((s, t) => s + txEffectOn(assetId, t), 0);

function PlainDetail({ asset }: { asset: AssetView }) {
  const { id } = asset;
  const now = useNow();
  const statusBar = useHeaderStatusBar();
  const [hidden] = useHideAmounts();
  const insets = useSafeAreaInsets();
  const { items, hasMore, loadMore } = usePagedTransactions({ assetId: id });
  // Daftar dimuat per halaman → jumlah dihitung terpisah.
  const count = useDbQuery(() => countTransactions(db, { assetId: id }), ['transactions'], [id]);
  const rows = useMemo(
    () =>
      buildTxRows(groupByDay(items), {
        dayTitle: dayTitleWithYear(now),
        total: (g) => (hidden ? '' : formatRupiah(dayNetFor(id, g), { sign: 'always' })),
      }),
    [items, now, hidden, id],
  );
  const meta = ASSET_TYPE_META[asset.type];

  const header = (
    <View style={styles.listHeader}>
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
        <SoftActionButton
          icon="transfer"
          label="Transfer"
          onPress={() => router.push({ pathname: '/transaksi/baru', params: { type: 'transfer', asset: id } })}
        />
        <SoftActionButton
          icon="plusSm"
          label="Catat"
          onPress={() => router.push({ pathname: '/transaksi/baru', params: { asset: id } })}
        />
      </View>
      {count > 0 && (
        <AppText variant="caption" color="textSecondary" style={styles.caption}>
          {formatNumber(count)} transaksi · saldo awal {formatRupiah(asset.openingBalance)}
        </AppText>
      )}
    </View>
  );

  return (
    <HeaderScreen statusBar={statusBar}>
      <TxRowsList
        rows={rows}
        header={header}
        empty={
          <View style={styles.group}>
            <EmptyState icon="list" title="Belum ada transaksi" message="Transaksi yang memakai aset ini akan muncul di sini." />
          </View>
        }
        footerHeight={insets.bottom + LIST_BOTTOM_GAP}
        onScroll={statusBar.onScroll}
        onLoadMore={loadMore}
        hasMore={hasMore}
      />
    </HeaderScreen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingTop: 20 },
  caption: { paddingHorizontal: 24, paddingTop: 12 },
  group: { paddingHorizontal: 20, paddingTop: 12 },
  listHeader: { paddingBottom: 12 },
});
