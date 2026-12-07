/**
 * Beli / Jual Emas (§9 `/emas/transaksi`, tidak ada di Figma): segmen di header (pola 08), Rupiah & gram
 * wajib keduanya (§15.1), harga/gram efektif dihitung langsung, aset sumber/tujuan, tanggal, catatan.
 * Hanya mencatat — transaksi sebenarnya di aplikasi Pegadaian Digital.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { PrimaryButton } from '@/components/Button';
import { DetailCard, DetailRow } from '@/components/DetailCard';
import { GramField, MoneyField } from '@/components/FormField';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useSnackbar } from '@/components/Snackbar';
import { StickyFooter } from '@/components/StickyFooter';
import { db } from '@/db/client';
import type { GoldSide } from '@/db/schema';
import { useDbQuery } from '@/db/useDbQuery';
import { AssetList, DateTimeForm, openAndroidDateTime, TextFieldForm } from '@/features/transaction-form/pickers';
import { formatRelativeDateTime } from '@/lib/date';
import { formatGram, formatRupiah } from '@/lib/money';
import { PREF, prefs } from '@/lib/prefs';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { useKeyboardVisible } from '@/lib/useKeyboardVisible';
import { activeAssetsQuery } from '@/repositories/assets';
import { GoldError, goldHolding, pricePerGram, primaryGoldAsset, recordGoldTrade } from '@/services/gold';
import { useTheme } from '@/theme/ThemeProvider';

const SIDES: { value: GoldSide; label: string }[] = [
  { value: 'buy', label: 'Beli' },
  { value: 'sell', label: 'Jual' },
];

type Sheet = 'asset' | 'date' | 'note' | null;

export default function GoldTradeScreen() {
  const { colors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const showSnackbar = useSnackbar();
  const keyboardOpen = useKeyboardVisible();
  const params = useLocalSearchParams<{ side?: string; asset?: string }>();
  const [side, setSide] = useState<GoldSide>(params.side === 'sell' ? 'sell' : 'buy');
  const [amount, setAmount] = useState(0);
  const [mg, setMg] = useState<number | null>(null);
  const [counterId, setCounterId] = useState<string | null>(null);
  const [occurredAt, setOccurredAt] = useState(() => Date.now());
  const [note, setNote] = useState('');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  const goldId = params.asset ?? primaryGoldAsset(db)?.id ?? null;
  const all = useDbQuery(() => activeAssetsQuery(db).all(), ['assets'], []);
  const others = all.filter((a) => a.type !== 'gold');
  const holding = useDbQuery(() => (goldId ? goldHolding(db, goldId) : null), ['gold_lots'], [goldId]);
  const counter =
    others.find((a) => a.id === counterId) ?? others.find((a) => a.id === prefs.get(PREF.lastAsset)) ?? others[0];

  const buy = side === 'buy';
  const ppg = pricePerGram(amount, mg ?? 0);
  const overSell = !buy && holding !== null && (mg ?? 0) > holding.milligrams;
  const canSave = !!goldId && !!counter && amount > 0 && (mg ?? 0) > 0 && !overSell;

  const save = () => {
    if (!goldId || !counter) return;
    try {
      recordGoldTrade(db, { side, goldAssetId: goldId, counterAssetId: counter.id, amount, milligrams: mg ?? 0, occurredAt, note });
      prefs.set(PREF.lastAsset, counter.id);
      router.back();
      showSnackbar({ message: `${buy ? 'Beli' : 'Jual'} emas ${formatGram(mg ?? 0)} dicatat` });
    } catch (e) {
      setError(e instanceof GoldError ? e.message : 'Belum tersimpan. Coba sekali lagi.');
    }
  };

  const sheetTitle = sheet === 'asset' ? (buy ? 'Bayar dari' : 'Uang masuk ke') : sheet === 'date' ? 'Tanggal' : 'Catatan';

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {statusBar.style && <StatusBar style={statusBar.style} />}
      <View style={[styles.overscroll, { backgroundColor: colors.header }]} />
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.root}
          contentContainerStyle={[styles.content, { backgroundColor: colors.canvas }]}
          keyboardShouldPersistTaps="handled"
          onScroll={statusBar.onScroll}
          scrollEventThrottle={32}>
          <ScreenHeader title={buy ? 'Beli Emas' : 'Jual Emas'} onBack={() => router.back()} onLayout={statusBar.onHeaderLayout}>
            <SegmentedControl
              options={SIDES}
              value={side}
              onChange={(s) => {
                setSide(s);
                setError(null);
              }}
            />
          </ScreenHeader>

          <View style={styles.body}>
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MoneyField
                label={buy ? 'Rupiah dibayar' : 'Rupiah diterima'}
                value={amount}
                onChange={(v) => {
                  setAmount(v);
                  setError(null);
                }}
                autoFocus
              />
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <GramField
                key={side}
                label={buy ? 'Gram didapat' : 'Gram dijual'}
                onChange={(v) => {
                  setMg(v);
                  setError(null);
                }}
                error={overSell ? `Melebihi saldo gram (${formatGram(holding!.milligrams)})` : null}
                hint={!buy && holding ? `Saldo gram: ${formatGram(holding.milligrams)}` : 'Lihat di aplikasi Pegadaian Digital.'}
              />
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <View style={styles.ppg}>
                <AppText variant="labelRegular" color="textSecondary">
                  Harga/gram efektif
                </AppText>
                <AppText variant="labelMedium" color={ppg ? 'textPrimary' : 'textSecondary'}>
                  {ppg ? formatRupiah(ppg) : '—'}
                </AppText>
              </View>
            </View>

            <DetailCard>
              <DetailRow
                icon="walletSm"
                label={buy ? 'Bayar dari' : 'Uang masuk ke'}
                value={counter?.name}
                placeholder="Pilih aset"
                onPress={() => setSheet('asset')}
              />
              <DetailRow
                icon="calendar"
                label="Tanggal"
                value={formatRelativeDateTime(occurredAt, now)}
                onPress={() => (Platform.OS === 'android' ? openAndroidDateTime(occurredAt, setOccurredAt) : setSheet('date'))}
              />
              <DetailRow icon="note" label="Catatan" value={note} placeholder="Opsional" onPress={() => setSheet('note')} />
            </DetailCard>

            <AppText variant="caption" color="textSecondary" style={styles.note}>
              {buy
                ? 'Dicatat sebagai transfer Rupiah ke aset emas + gram yang didapat.'
                : 'Dicatat sebagai transfer Rupiah dari aset emas; modal berkurang sebanding gram yang dijual.'}{' '}
              Hanya mencatat, beli/jual sebenarnya tetap di aplikasi Pegadaian Digital.
            </AppText>
          </View>
        </ScrollView>

        <StickyFooter keyboardOpen={keyboardOpen}>
          {error && (
            <AppText variant="caption" color="expense" style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </AppText>
          )}
          <PrimaryButton label={buy ? 'Simpan Pembelian' : 'Simpan Penjualan'} onPress={save} disabled={!canSave} />
        </StickyFooter>
      </KeyboardAvoidingView>

      <BottomSheet visible={sheet !== null} title={sheetTitle} onClose={() => setSheet(null)}>
        {sheet === 'asset' && (
          <AssetList
            assets={others}
            selectedId={counter?.id}
            onSelect={(id) => {
              setCounterId(id);
              setSheet(null);
            }}
            onAddNew={() => {
              setSheet(null);
              router.push('/aset/ubah');
            }}
          />
        )}
        {sheet === 'date' && (
          <DateTimeForm
            value={occurredAt}
            onSubmit={(ms) => {
              setOccurredAt(ms);
              setSheet(null);
            }}
          />
        )}
        {sheet === 'note' && (
          <TextFieldForm
            label="Catatan"
            initial={note}
            placeholder={buy ? 'mis. Nabung bulanan' : 'mis. Tarik tunai'}
            maxLength={100}
            submitLabel="Simpan catatan"
            allowEmpty
            onSubmit={(t) => {
              setNote(t);
              setSheet(null);
              return null;
            }}
          />
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  content: { flexGrow: 1 },
  body: { padding: 20, gap: 16 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
  ppg: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 16 },
  note: { paddingHorizontal: 4 },
  error: { marginBottom: 8, textAlign: 'center' },
});
