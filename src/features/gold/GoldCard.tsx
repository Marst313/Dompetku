/**
 * Kartu Emas di layar Aset (§9: gram, harga buyback, nilai, untung/rugi, tanggal harga). Tidak ada di Figma —
 * gaya kartu r20 + IconChip + Label/Caption seperti baris `Cat · *` (06).
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import type { GoldPrice } from '@/db/schema';
import { formatDateShort } from '@/lib/date';
import { formatGram, formatPercent, formatRupiah } from '@/lib/money';
import { HIDDEN_AMOUNT } from '@/lib/useHideAmounts';
import type { AssetView } from '@/services/assets';
import { isPriceStale, priceDayStart, priceSourceLabel } from '@/services/gold';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  asset: AssetView;
  price: GoldPrice | null;
  now: number;
  hidden: boolean;
  onOpen: () => void;
  onBuy: () => void;
  onSell: () => void;
  onPrice: () => void;
};

export function GoldCard({ asset, price, now, hidden, onOpen, onBuy, onSell, onPrice }: Props) {
  const { colors, categoryColors } = useTheme();
  const holding = asset.gold!.holding;
  const valuation = asset.gold!.valuation;
  const money = (v: number) => (hidden ? HIDDEN_AMOUNT : formatRupiah(v));
  const stale = price ? isPriceStale(price, now) : false;
  const up = (valuation?.profit ?? 0) >= 0;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${asset.name}, ${formatGram(holding.milligrams)}, nilai ${valuation ? money(valuation.value) : 'belum ada harga'}`}
        style={({ pressed }) => [styles.top, pressed && { backgroundColor: colors.chip }]}>
        <View style={styles.head}>
          <IconChip icon="coins" color={categoryColors.orange} size={44} />
          <View style={styles.headText}>
            <AppText variant="bodyStrong" numberOfLines={1}>
              {asset.name}
            </AppText>
            <AppText variant="caption" color="textSecondary">
              Tabungan Emas · Pegadaian Digital
            </AppText>
          </View>
          <Icon name="chevronRight" color={colors.textSecondary} />
        </View>

        <View style={styles.figures}>
          <View style={styles.figure}>
            <AppText variant="overline" color="textSecondary">
              Saldo gram
            </AppText>
            <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit>
              {hidden ? '•••• g' : formatGram(holding.milligrams)}
            </AppText>
          </View>
          <View style={[styles.figure, styles.right]}>
            <AppText variant="overline" color="textSecondary">
              Nilai kini
            </AppText>
            <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit>
              {valuation ? money(valuation.value) : '—'}
            </AppText>
          </View>
        </View>

        <View style={styles.line}>
          <AppText variant="caption" color="textSecondary">
            Modal {money(holding.costBasis)}
          </AppText>
          {valuation && (
            <View style={styles.profit}>
              <Icon name={up ? 'arrowUp' : 'arrowDown'} color={up ? colors.income : colors.expense} size={14} />
              <AppText variant="captionStrong" color={up ? 'income' : 'expense'}>
                {hidden ? '••••' : formatRupiah(valuation.profit, { sign: 'always' })}
                {valuation.profitPct !== null ? ` (${formatPercent(valuation.profitPct)})` : ''}
              </AppText>
            </View>
          )}
        </View>
      </Pressable>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <Pressable
        onPress={onPrice}
        accessibilityRole="button"
        accessibilityLabel={price ? 'Ubah harga buyback' : 'Isi harga buyback'}
        style={({ pressed }) => [styles.priceRow, pressed && { backgroundColor: colors.chip }]}>
        <View style={styles.flex}>
          {price ? (
            <>
              <AppText variant="labelMedium">Buyback {formatRupiah(price.buybackPricePerGram)}/g</AppText>
              <AppText variant="caption" color={stale ? 'expense' : 'textSecondary'}>
                {stale ? 'Usang · ' : ''}Harga per {formatDateShort(priceDayStart(price))} ·{' '}
                {priceSourceLabel(price.source)}
              </AppText>
            </>
          ) : (
            <>
              <AppText variant="labelMedium">Belum ada harga buyback</AppText>
              <AppText variant="caption" color="textSecondary">
                Isi dari aplikasi Pegadaian Digital untuk menghitung nilai kini.
              </AppText>
            </>
          )}
        </View>
        <AppText variant="labelMedium" color="primary">
          {price ? (stale ? 'Perbarui' : 'Ubah') : 'Isi harga'}
        </AppText>
      </Pressable>

      {holding.incomplete > 0 && (
        <>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Pressable
            onPress={onOpen}
            accessibilityRole="button"
            style={({ pressed }) => [styles.priceRow, pressed && { backgroundColor: colors.chip }]}>
            <Icon name="alert" color={colors.expense} />
            <AppText variant="labelMedium" style={styles.flex}>
              {holding.incomplete} catatan emas perlu dilengkapi
            </AppText>
            <Icon name="chevronRight" color={colors.textSecondary} />
          </Pressable>
        </>
      )}

      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <View style={styles.actions}>
        <ActionButton label="Beli emas" icon="plusSm" onPress={onBuy} />
        <ActionButton label="Jual emas" icon="arrowUp" onPress={onSell} />
      </View>
    </View>
  );
}

function ActionButton({ label, icon, onPress }: { label: string; icon: 'plusSm' | 'arrowUp'; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.action, { backgroundColor: colors.primarySoft, opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={icon} color={colors.primary} size={icon === 'arrowUp' ? 16 : undefined} />
      <AppText variant="labelMedium" color="primary">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  top: { padding: 16, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headText: { flex: 1, gap: 2, marginRight: -2 },
  figures: { flexDirection: 'row', gap: 12 },
  figure: { flex: 1, gap: 2 },
  right: { alignItems: 'flex-end' },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  profit: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  divider: { height: 1 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', gap: 8, padding: 12 },
  action: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
