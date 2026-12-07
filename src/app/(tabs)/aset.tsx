/**
 * Aset — tidak ada di Figma (§9). Pola header tab 04/06 (judul + pill → Transfer), Total Aset di header,
 * kartu Emas, lalu daftar aset per kelompok dengan gaya `Card · Transaksi`.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Fragment, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { PeriodHeader } from '@/components/PeriodHeader';
import { SectionHeader } from '@/components/SectionHeader';
import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { ASSET_GROUPS, ASSET_TYPE_META } from '@/features/assets/meta';
import { GoldCard } from '@/features/gold/GoldCard';
import { GoldPriceSheet } from '@/features/gold/sheets';
import { formatNumber, formatRupiah } from '@/lib/money';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { HIDDEN_AMOUNT, useHideAmounts } from '@/lib/useHideAmounts';
import { useNow } from '@/lib/useNow';
import { reorderAssets } from '@/repositories/assets';
import { ASSET_TABLES, assetOverview, type AssetView } from '@/services/assets';
import { useTheme } from '@/theme/ThemeProvider';

/** Pad bawah konten (bottom nav tidak menimpa konten). */
const BODY_BOTTOM = 36;

export default function AsetScreen() {
  const { colors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const now = useNow();
  const [hidden, toggleHidden] = useHideAmounts();
  const [sorting, setSorting] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  // Dev QA: `?devprice=1` membuka sheet harga.
  const { devprice } = useLocalSearchParams<{ devprice?: string }>();
  const [devClosed, setDevClosed] = useState(false);

  const overview = useDbQuery(() => assetOverview(db), ASSET_TABLES, []);
  const active = overview.items.filter((a) => !a.isArchived);
  const archived = overview.items.filter((a) => a.isArchived);
  // Aset emas pertama tampil sebagai kartu Emas; aset emas lain masuk daftar Investasi.
  const gold = active.find((a) => a.type === 'gold');
  const listed = active.filter((a) => a !== gold);
  const money = (v: number) => (hidden ? HIDDEN_AMOUNT : formatRupiah(v));

  const move = (index: number, dir: -1 | 1) => {
    const ids = active.map((a) => a.id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    reorderAssets(db, ids);
  };
  const open = (a: AssetView) => router.push({ pathname: '/aset/[id]', params: { id: a.id } });
  const trade = (side: 'buy' | 'sell') =>
    gold && router.push({ pathname: '/emas/transaksi', params: { side, asset: gold.id } });

  const caption = [
    `${formatNumber(overview.count)} aset`,
    gold?.gold?.valuation ? 'emas dinilai harga buyback' : gold ? 'emas dinilai modal (belum ada harga)' : null,
  ]
    .filter(Boolean)
    .join(' · ');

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
          title="Aset"
          pill="Transfer"
          pillIcon="transfer"
          pillChevron={false}
          onPill={() => router.push({ pathname: '/transaksi/baru', params: { type: 'transfer' } })}
          onLayout={statusBar.onHeaderLayout}>
          <View style={styles.figure}>
            <View style={styles.figureLabel}>
              <AppText variant="labelRegular" color="textOnHeaderSecondary">
                Total Aset
              </AppText>
              <Pressable
                onPress={toggleHidden}
                accessibilityRole="button"
                accessibilityLabel={hidden ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
                hitSlop={12}>
                <Icon name={hidden ? 'eyeOff' : 'eye'} color={colors.textOnHeaderSecondary} size={20} />
              </Pressable>
            </View>
            <AppText
              variant="displayXL"
              color="textOnHeader"
              numberOfLines={1}
              adjustsFontSizeToFit
              accessibilityLabel={hidden ? 'Total aset disembunyikan' : `Total aset ${formatRupiah(overview.total)}`}>
              {money(overview.total)}
            </AppText>
            <AppText variant="caption" color="textOnHeaderSecondary">
              {caption}
            </AppText>
          </View>
        </PeriodHeader>

        <View style={[styles.body, { paddingBottom: BODY_BOTTOM }]}>
          {gold?.gold && !sorting && (
            <GoldCard
              asset={gold}
              price={overview.price}
              now={now}
              hidden={hidden}
              onOpen={() => open(gold)}
              onBuy={() => trade('buy')}
              onSell={() => trade('sell')}
              onPrice={() => setPriceOpen(true)}
            />
          )}

          {sorting ? (
            <View style={styles.section}>
              <SectionHeader title="Ubah urutan" action="Selesai" onAction={() => setSorting(false)} />
              <AppText variant="caption" color="textSecondary" style={styles.note}>
                Urutan ini dipakai di daftar dan pilihan aset saat mencatat.
              </AppText>
              <Card>
                {active.map((a, i) => (
                  <AssetRow
                    key={a.id}
                    asset={a}
                    money={money}
                    right={
                      <View style={styles.arrows}>
                        <ArrowButton icon="chevronUp" label={`Naikkan ${a.name}`} disabled={i === 0} onPress={() => move(i, -1)} />
                        <ArrowButton
                          icon="chevronDownLg"
                          label={`Turunkan ${a.name}`}
                          disabled={i === active.length - 1}
                          onPress={() => move(i, 1)}
                        />
                      </View>
                    }
                  />
                ))}
              </Card>
            </View>
          ) : (
            <>
              {ASSET_GROUPS.map((g) => {
                const items = listed.filter((a) => g.types.includes(a.type));
                if (!items.length) return null;
                const subtotal = items.reduce((s, a) => s + a.display, 0);
                return (
                  <View key={g.title} style={styles.section}>
                    <SectionHeader title={g.title} action={money(subtotal)} />
                    <Card>
                      {items.map((a) => (
                        <AssetRow key={a.id} asset={a} money={money} onPress={() => open(a)} />
                      ))}
                    </Card>
                  </View>
                );
              })}

              <Card>
                <LinkRow icon="plusSm" label="Tambah aset" onPress={() => router.push('/aset/ubah')} />
                {active.length > 1 && <LinkRow icon="arrowUpDown" label="Ubah urutan" onPress={() => setSorting(true)} />}
              </Card>

              {archived.length > 0 && (
                <View style={styles.section}>
                  <SectionHeader title={`Diarsipkan · ${formatNumber(archived.length)}`} />
                  <Card>
                    {archived.map((a) => (
                      <AssetRow key={a.id} asset={a} money={money} dim onPress={() => open(a)} />
                    ))}
                  </Card>
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>

      <GoldPriceSheet
        visible={priceOpen || (__DEV__ && devprice === '1' && !devClosed)}
        last={overview.price}
        onClose={() => {
          setPriceOpen(false);
          setDevClosed(true);
        }}
      />
    </View>
  );
}

function Card({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const rows = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {rows.map((row, i) => (
        <Fragment key={i}>
          {i > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

function assetMeta(a: AssetView): string {
  const type = ASSET_TYPE_META[a.type].label;
  if (a.type === 'gold' && a.gold) return `${type} · ${(a.gold.holding.milligrams / 1000).toLocaleString('id-ID')} g`;
  return `${type} · ${formatNumber(a.txCount)} transaksi`;
}

function AssetRow({
  asset: a,
  money,
  onPress,
  right,
  dim = false,
}: {
  asset: AssetView;
  money: (v: number) => string;
  onPress?: () => void;
  right?: ReactNode;
  dim?: boolean;
}) {
  const { colors, categoryColors } = useTheme();
  const meta = ASSET_TYPE_META[a.type];
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${a.name}${dim ? ', diarsipkan' : ''}, ${money(a.display)}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chip }]}>
      <View style={dim && styles.dim}>
        <IconChip icon={meta.icon} color={categoryColors[meta.color]} size={44} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong" color={dim ? 'textSecondary' : 'textPrimary'} numberOfLines={1}>
          {a.name}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {assetMeta(a)}
        </AppText>
      </View>
      {right ?? (
        <AppText variant="labelMedium" color={a.display < 0 ? 'expense' : dim ? 'textSecondary' : 'textPrimary'}>
          {money(a.display)}
        </AppText>
      )}
    </Pressable>
  );
}

function LinkRow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chip }]}>
      <View style={[styles.linkIcon, { backgroundColor: colors.primarySoft }]}>
        <Icon name={icon} color={colors.primary} size={20} />
      </View>
      <AppText variant="labelMedium" color="primary">
        {label}
      </AppText>
    </Pressable>
  );
}

function ArrowButton({ icon, label, disabled, onPress }: { icon: IconName; label: string; disabled: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={2}
      style={({ pressed }) => [styles.arrow, { backgroundColor: colors.chip, opacity: disabled ? 0.35 : pressed ? 0.7 : 1 }]}>
      <Icon name={icon} color={colors.textPrimary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  content: { flexGrow: 1 },
  figure: { paddingHorizontal: 20, gap: 4 },
  figureLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  body: { paddingTop: 20, paddingHorizontal: 20, gap: 16 },
  section: { gap: 4 },
  note: { paddingHorizontal: 4, marginBottom: 8 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  text: { flex: 1, gap: 2, marginRight: -2 },
  dim: { opacity: 0.5 },
  linkIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  arrows: { flexDirection: 'row', gap: 8 },
  arrow: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
