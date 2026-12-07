/**
 * Detail emas (§15.1, tidak ada di Figma): nilai kini di header, ringkasan (gram, modal, untung/rugi),
 * harga buyback, aksi Beli/Jual/Samakan saldo, daftar "Perlu dilengkapi", dan riwayat per lot
 * (tanggal, Rp, gram, harga/gram efektif).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Fragment, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { HeaderFigure } from '@/components/HeaderFigure';
import { Icon, type IconName } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { HeaderButton, ScreenHeader } from '@/components/ScreenHeader';
import { SectionHeader } from '@/components/SectionHeader';
import { db } from '@/db/client';
import type { GoldLot } from '@/db/schema';
import { useDbQuery } from '@/db/useDbQuery';
import { formatDateShort } from '@/lib/date';
import { formatGram, formatNumber, formatPercent, formatRupiah } from '@/lib/money';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { HIDDEN_AMOUNT, useHideAmounts } from '@/lib/useHideAmounts';
import { useNow } from '@/lib/useNow';
import type { AssetView } from '@/services/assets';
import { isIncomplete, isPriceStale, latestGoldPrice, listGoldLots, priceDayStart, priceSourceLabel } from '@/services/gold';
import { useBottomPadding } from '@/theme/insets';
import { useTheme } from '@/theme/ThemeProvider';

import { GoldCorrectionSheet, GoldLotSheet, GoldPriceSheet } from './sheets';

export function GoldDetail({ asset }: { asset: AssetView }) {
  const { colors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const now = useNow();
  const [hidden] = useHideAmounts();
  const paddingBottom = useBottomPadding(28);
  const [priceOpen, setPriceOpen] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const [picked, setPicked] = useState<GoldLot | null>(null);
  // Dev QA: `?devlot=<index perlu dilengkapi>` membuka sheet lot.
  const { devlot } = useLocalSearchParams<{ devlot?: string }>();
  const [devClosed, setDevClosed] = useState(false);

  const lots = useDbQuery(() => listGoldLots(db, asset.id), ['gold_lots'], [asset.id]);
  const price = useDbQuery(() => latestGoldPrice(db), ['gold_prices'], []);
  const holding = asset.gold!.holding;
  const valuation = asset.gold!.valuation;
  const incomplete = lots.filter(isIncomplete);
  const stale = price ? isPriceStale(price, now) : false;
  const money = (v: number) => (hidden ? HIDDEN_AMOUNT : formatRupiah(v));
  const up = (valuation?.profit ?? 0) >= 0;

  const devLot = __DEV__ && devlot !== undefined && !devClosed ? (incomplete[Number(devlot)] ?? null) : null;
  const shownLot = picked ? (lots.find((l) => l.id === picked.id) ?? null) : devLot;
  const trade = (side: 'buy' | 'sell') => router.push({ pathname: '/emas/transaksi', params: { side, asset: asset.id } });

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {statusBar.style && <StatusBar style={statusBar.style} />}
      <View style={[styles.overscroll, { backgroundColor: colors.header }]} />
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { backgroundColor: colors.canvas, paddingBottom }]}
        onScroll={statusBar.onScroll}
        scrollEventThrottle={32}>
        <ScreenHeader
          title={asset.name}
          onBack={() => router.back()}
          onLayout={statusBar.onHeaderLayout}
          right={
            <HeaderButton icon="edit" label="Ubah aset" onPress={() => router.push({ pathname: '/aset/ubah', params: { id: asset.id } })} />
          }>
          <HeaderFigure
            label={valuation ? 'Nilai kini' : 'Modal (belum ada harga)'}
            value={money(valuation ? valuation.value : holding.costBasis)}
          />
        </ScreenHeader>

        <View style={styles.body}>
          {/* Ringkasan */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Stat label="Saldo gram" value={hidden ? '•••• g' : formatGram(holding.milligrams)} />
            <Stat label="Modal" value={money(holding.costBasis)} />
            <Stat
              label="Untung / rugi"
              value={
                valuation
                  ? `${hidden ? '••••' : formatRupiah(valuation.profit, { sign: 'always' })}${valuation.profitPct !== null ? ` (${formatPercent(valuation.profitPct)})` : ''}`
                  : '—'
              }
              color={valuation ? (up ? 'income' : 'expense') : undefined}
            />
            <Pressable
              onPress={() => setPriceOpen(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.stat, styles.divided, { borderTopColor: colors.border }, pressed && { backgroundColor: colors.chip }]}>
              <View style={styles.flex}>
                <AppText variant="labelRegular" color="textSecondary">
                  Harga buyback
                </AppText>
                <AppText variant="caption" color={stale ? 'expense' : 'textSecondary'}>
                  {price
                    ? `${stale ? 'Usang · ' : ''}per ${formatDateShort(priceDayStart(price))} · ${priceSourceLabel(price.source)}`
                    : 'Belum diisi'}
                </AppText>
              </View>
              <AppText variant="labelMedium" color={price ? 'textPrimary' : 'primary'}>
                {price ? `${formatRupiah(price.buybackPricePerGram)}/g` : 'Isi harga'}
              </AppText>
              <Icon name="chevronRight" color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.actions}>
            <Action icon="plusSm" label="Beli" onPress={() => trade('buy')} />
            <Action icon="arrowUp" label="Jual" onPress={() => trade('sell')} />
            <Action icon="edit" label="Samakan" onPress={() => setCorrecting(true)} />
          </View>
          <AppText variant="caption" color="textSecondary" style={styles.note}>
            Hanya mencatat. Beli/jual sebenarnya tetap di aplikasi Pegadaian Digital.
          </AppText>

          {incomplete.length > 0 && (
            <View style={styles.section}>
              <SectionHeader title={`Perlu dilengkapi · ${formatNumber(incomplete.length)}`} icon="alert" />
              <AppText variant="caption" color="textSecondary" style={styles.note}>
                Dari impor Excel: ada Rupiah tanpa gram atau gram tanpa Rupiah. Ketuk untuk melengkapi.
              </AppText>
              <LotList lots={incomplete} hidden={hidden} onPress={setPicked} />
            </View>
          )}

          <View style={styles.section}>
            <SectionHeader title="Riwayat emas" action={`${formatNumber(lots.length)} catatan`} />
            {lots.length ? (
              <LotList lots={lots} hidden={hidden} onPress={setPicked} />
            ) : (
              <EmptyState
                icon="coins"
                title="Belum ada catatan emas"
                message="Catat pembelian emas agar gram dan modal terhitung."
                actionLabel="Beli emas"
                onAction={() => trade('buy')}
              />
            )}
          </View>
        </View>
      </ScrollView>

      <GoldPriceSheet visible={priceOpen} last={price} onClose={() => setPriceOpen(false)} />
      <GoldCorrectionSheet assetId={correcting ? asset.id : null} current={holding.milligrams} onClose={() => setCorrecting(false)} />
      <GoldLotSheet
        lot={shownLot}
        onClose={() => {
          setPicked(null);
          setDevClosed(true);
        }}
      />
    </View>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: 'income' | 'expense' }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, label !== 'Saldo gram' && [styles.divided, { borderTopColor: colors.border }]]}>
      <AppText variant="labelRegular" color="textSecondary" style={styles.flex}>
        {label}
      </AppText>
      <AppText variant="labelMedium" color={color ?? 'textPrimary'}>
        {value}
      </AppText>
    </View>
  );
}

/** `Beli · 2,2000 g` + `25 Agu 2026 · Rp2.727.273/g · catatan` | nominal. */
function LotList({ lots, hidden, onPress }: { lots: GoldLot[]; hidden: boolean; onPress: (l: GoldLot) => void }) {
  const { colors, categoryColors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {lots.map((l, i) => {
        const missing = isIncomplete(l);
        const sell = l.side === 'sell';
        const icon: IconName = l.kind === 'correction' ? 'edit' : sell ? 'arrowUp' : 'coins';
        const gram = hidden ? '•••• g' : formatGram(l.milligrams);
        const title =
          l.kind === 'correction'
            ? `Koreksi ${sell ? '−' : '+'}${gram}`
            : `${sell ? 'Jual' : 'Beli'}${l.milligrams > 0 ? ` · ${gram}` : ' emas'}`;
        const gap = l.kind === 'trade' && (l.milligrams === 0 ? 'Gram belum diisi' : l.amount === 0 ? 'Rp belum diisi' : null);
        const meta = [formatDateShort(l.occurredAt), l.pricePerGram > 0 ? `${formatRupiah(l.pricePerGram)}/g` : null, l.note || null]
          .filter(Boolean)
          .join(' · ');
        const amount = l.amount > 0 ? `${sell ? '+' : ''}${hidden ? HIDDEN_AMOUNT : formatRupiah(l.amount)}` : '';
        return (
          <Fragment key={l.id}>
            {i > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
            <Pressable
              onPress={() => onPress(l)}
              accessibilityRole="button"
              accessibilityLabel={`${title}, ${amount || (gap ?? '')}, ${meta}`}
              style={({ pressed }) => [styles.lot, pressed && { backgroundColor: colors.chip }]}>
              <IconChip icon={icon} color={sell ? colors.expense : l.kind === 'correction' ? categoryColors.slate : categoryColors.orange} size={44} />
              <View style={styles.lotText}>
                <AppText variant="bodyStrong" numberOfLines={1}>
                  {title}
                </AppText>
                <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                  {gap ? (
                    <AppText variant="captionStrong" color={missing ? 'expense' : 'textSecondary'}>
                      {gap} ·{' '}
                    </AppText>
                  ) : null}
                  {meta}
                </AppText>
              </View>
              <View style={styles.lotRight}>
                {amount ? (
                  <AppText variant="labelMedium" color={sell ? 'income' : 'textPrimary'}>
                    {amount}
                  </AppText>
                ) : null}
                {missing && <Icon name="alert" color={colors.expense} size={16} />}
              </View>
            </Pressable>
          </Fragment>
        );
      })}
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
      <Icon name={icon} color={colors.primary} size={icon === 'arrowUp' ? 16 : 20} />
      <AppText variant="labelMedium" color="primary" numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  content: { flexGrow: 1 },
  body: { padding: 20, gap: 16 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 12, paddingHorizontal: 16 },
  divided: { borderTopWidth: 1 },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', gap: 8, marginBottom: -8 },
  action: { flex: 1, height: 44, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  note: { paddingHorizontal: 4 },
  section: { gap: 4 },
  divider: { height: 1 },
  lot: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  lotText: { flex: 1, gap: 2, marginRight: -2 },
  lotRight: { alignItems: 'flex-end', gap: 2 },
});
