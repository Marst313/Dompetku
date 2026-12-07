/**
 * Layar Tambah / Ubah Transaksi — Figma 03 (8:202 Light / 8:336 Dark).
 * Mode Pemasukan & Transfer serta mode Ubah mengikuti pola frame yang sama (belum ada di Figma).
 */
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { PrimaryButton } from '@/components/Button';
import { CategoryTile } from '@/components/CategoryTile';
import { AddChip, Chip } from '@/components/Chip';
import { DetailCard, DetailRow } from '@/components/DetailCard';
import { Icon, type IconName } from '@/components/Icon';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useSnackbar } from '@/components/Snackbar';
import { SegmentedControl } from '@/components/SegmentedControl';
import { StickyFooter } from '@/components/StickyFooter';
import { ToggleCard } from '@/components/ToggleCard';
import { db } from '@/db/client';
import type { Transaction } from '@/db/schema';
import { AmountInput } from '@/features/transaction-form/AmountInput';
import {
  AssetList,
  DateTimeForm,
  TextFieldForm,
  openAndroidDateTime,
} from '@/features/transaction-form/pickers';
import { useTransactionForm, type FormInitial, type FormType } from '@/features/transaction-form/useTransactionForm';
import { formatDateTime } from '@/lib/date';
import { formatRupiah } from '@/lib/money';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { useKeyboardVisible } from '@/lib/useKeyboardVisible';
import { AssetError, createAsset } from '@/repositories/assets';
import { categoryLabel, CategoryError, createSubcategory, type CategoryNode } from '@/repositories/categories';
import { restoreTransaction, softDeleteTransaction } from '@/repositories/transactions';
import { TransactionValidationError } from '@/services/transactions';
import { useTheme } from '@/theme/ThemeProvider';
import { withAlpha, type CategoryColor } from '@/theme/tokens';

const TYPE_OPTIONS: { value: FormType; label: string }[] = [
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'income', label: 'Pemasukan' },
  { value: 'transfer', label: 'Transfer' },
];

type Sheet = 'asset' | 'toAsset' | 'newAsset' | 'newToAsset' | 'date' | 'note' | 'newSub';

const SHEET_TITLE: Record<Sheet, string> = {
  asset: 'Pilih aset',
  toAsset: 'Ke aset',
  newAsset: 'Aset baru',
  newToAsset: 'Aset baru',
  date: 'Tanggal',
  note: 'Catatan',
  newSub: 'Sub kategori baru',
};

/** Figma: pad bawah Form 120 = tombol sticky 97 + 23. Sticky di sini bukan overlay, jadi sisanya 23. */
const FORM_BOTTOM_GAP = 23;

function chunk<T>(list: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < list.length; i += size) rows.push(list.slice(i, i + size));
  return rows;
}

type Props = {
  title: string;
  initial?: FormInitial;
  /** Diisi saat mengubah transaksi yang ada. */
  editing?: Transaction;
  autoFocus?: boolean;
};

export function TransactionFormScreen({ title, initial, editing, autoFocus = true }: Props) {
  const f = useTransactionForm(initial, editing);
  const keyboardOpen = useKeyboardVisible();
  const { colors } = useTheme();
  const showSnackbar = useSnackbar();
  const statusBar = useHeaderStatusBar();

  const [sheet, setSheet] = useState<Sheet>('asset');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetKey, setSheetKey] = useState(0);
  const openSheet = (s: Sheet) => {
    setSheet(s);
    setSheetKey((k) => k + 1);
    setSheetOpen(true);
  };
  const closeSheet = () => setSheetOpen(false);

  const isTransfer = f.type === 'transfer';

  const onSave = () => {
    try {
      if (f.save()) router.back();
    } catch (e) {
      const message = e instanceof TransactionValidationError ? e.message : 'Coba simpan sekali lagi.';
      Alert.alert('Transaksi belum tersimpan', message);
    }
  };

  const onDelete = () => {
    if (!editing) return;
    softDeleteTransaction(db, editing.id);
    router.back();
    showSnackbar({
      message: 'Transaksi dihapus',
      actionLabel: 'Urungkan',
      onAction: () => restoreTransaction(db, editing.id),
    });
  };

  const openDate = () =>
    Platform.OS === 'android' ? openAndroidDateTime(f.occurredAt, f.setOccurredAt) : openSheet('date');

  const addAsset = (name: string, target: 'from' | 'to') => {
    try {
      const a = createAsset(db, name);
      if (target === 'from') f.setAssetId(a.id);
      else f.setToAssetId(a.id);
      closeSheet();
      return null;
    } catch (e) {
      return e instanceof AssetError ? e.message : 'Aset belum bisa ditambahkan';
    }
  };

  const renderSheet = () => {
    switch (sheet) {
      case 'asset':
      case 'toAsset': {
        const from = sheet === 'asset';
        return (
          <AssetList
            assets={from ? f.assetList : f.toCandidates}
            selectedId={from ? f.asset?.id : f.toAsset?.id}
            onSelect={(id) => {
              if (from) f.setAssetId(id);
              else f.setToAssetId(id);
              closeSheet();
            }}
            onAddNew={() => openSheet(from ? 'newAsset' : 'newToAsset')}
          />
        );
      }
      case 'newAsset':
      case 'newToAsset':
        return (
          <TextFieldForm
            key={sheetKey}
            label="Nama aset"
            placeholder="mis. BRI, Mandiri, GoPay"
            maxLength={40}
            submitLabel="Tambah aset"
            onSubmit={(v) => addAsset(v, sheet === 'newAsset' ? 'from' : 'to')}
          />
        );
      case 'date':
        return (
          <DateTimeForm
            key={sheetKey}
            value={f.occurredAt}
            onSubmit={(ms) => {
              f.setOccurredAt(ms);
              closeSheet();
            }}
          />
        );
      case 'note':
        return (
          <TextFieldForm
            key={sheetKey}
            label="Catatan"
            initial={f.note}
            placeholder="mis. Makan siang dan malam"
            maxLength={200}
            submitLabel="Simpan catatan"
            allowEmpty
            onSubmit={(v) => {
              f.setNote(v);
              closeSheet();
              return null;
            }}
          />
        );
      case 'newSub':
        return (
          <TextFieldForm
            key={sheetKey}
            label={`Nama sub kategori · ${f.category ? categoryLabel(f.category) : ''}`}
            placeholder="mis. Kopi"
            maxLength={40}
            submitLabel="Tambah sub kategori"
            onSubmit={(v) => {
              if (!f.category) return 'Pilih kategori dulu';
              try {
                const sub = createSubcategory(db, f.category.id, v);
                f.toggleSubcategory(sub.id);
                closeSheet();
                return null;
              } catch (e) {
                return e instanceof CategoryError ? e.message : 'Sub kategori belum bisa ditambahkan';
              }
            }}
          />
        );
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {statusBar.style && <StatusBar style={statusBar.style} />}
      {/* Latar hijau di balik area overscroll atas. */}
      <View style={[styles.overscroll, { backgroundColor: colors.header }]} />

      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.root}
          contentContainerStyle={[styles.content, { backgroundColor: colors.canvas }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onScroll={statusBar.onScroll}
          scrollEventThrottle={32}>
          <ScreenHeader
            title={title}
            onBack={() => router.back()}
            onLayout={statusBar.onHeaderLayout}
            right={
              editing ? (
                <Pressable
                  onPress={onDelete}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus transaksi"
                  style={({ pressed }) => [
                    styles.headerBtn,
                    { backgroundColor: withAlpha(colors.textOnHeader, 0.16), opacity: pressed ? 0.7 : 1 },
                  ]}>
                  <Icon name="trash" color={colors.textOnHeader} size={20} />
                </Pressable>
              ) : undefined
            }>
            <SegmentedControl options={TYPE_OPTIONS} value={f.type} onChange={f.setType} />
            <AmountInput value={f.amount} onChange={f.setAmount} autoFocus={autoFocus} />
          </ScreenHeader>

          <View style={[styles.form, { paddingBottom: FORM_BOTTOM_GAP }]}>
            {!isTransfer && (
              <View style={styles.field}>
                <View style={styles.fieldHeader}>
                  <AppText variant="labelMedium">Kategori</AppText>
                  <Pressable onPress={() => router.push('/kategori')} accessibilityRole="link" hitSlop={12}>
                    <AppText variant="labelMedium" color="primary">
                      Kelola
                    </AppText>
                  </Pressable>
                </View>
                <View accessibilityRole="radiogroup" style={styles.grid}>
                  {chunk(f.tree, 4).map((row, i) => (
                    <View key={i} style={styles.gridRow}>
                      {row.map((c: CategoryNode) => (
                        <CategoryTile
                          key={c.id}
                          label={categoryLabel(c)}
                          icon={c.icon as IconName}
                          color={c.color as CategoryColor}
                          selected={c.id === f.category?.id}
                          onPress={() => f.selectCategory(c.id)}
                        />
                      ))}
                      {/* Pengisi agar lebar tile di baris terakhir tetap sama. */}
                      {Array.from({ length: 4 - row.length }, (_, k) => (
                        <View key={`pad-${k}`} style={styles.gridPad} />
                      ))}
                    </View>
                  ))}
                </View>
              </View>
            )}

            {!isTransfer && f.category && (
              <View style={styles.field}>
                <AppText variant="labelMedium">Sub kategori</AppText>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.chips}>
                  {f.category.children.map((s) => (
                    <Chip
                      key={s.id}
                      label={s.name}
                      selected={s.id === f.subcategory?.id}
                      onPress={() => f.toggleSubcategory(s.id)}
                    />
                  ))}
                  <AddChip label="Baru" onPress={() => openSheet('newSub')} />
                </ScrollView>
              </View>
            )}

            <View style={styles.cardGroup}>
              <DetailCard>
                <DetailRow
                  key="asset"
                  icon="walletSm"
                  label={isTransfer ? 'Dari aset' : 'Aset'}
                  value={f.asset?.name}
                  placeholder="Pilih aset"
                  onPress={() => openSheet('asset')}
                />
                {isTransfer && (
                  <DetailRow
                    key="toAsset"
                    icon="walletSm"
                    label="Ke aset"
                    value={f.toAsset?.name}
                    placeholder="Tambah aset tujuan"
                    onPress={() => openSheet(f.toCandidates.length ? 'toAsset' : 'newToAsset')}
                  />
                )}
                <DetailRow
                  key="date"
                  icon="calendar"
                  label="Tanggal"
                  value={formatDateTime(f.occurredAt)}
                  onPress={openDate}
                />
                <DetailRow
                  key="note"
                  icon="note"
                  label="Catatan"
                  value={f.note}
                  placeholder="Opsional"
                  onPress={() => openSheet('note')}
                />
              </DetailCard>
              {f.balanceAfter !== null && f.asset && (
                <AppText variant="caption" color="expense" style={styles.warning} accessibilityLiveRegion="polite">
                  Saldo {f.asset.name} jadi {formatRupiah(f.balanceAfter)} setelah transaksi ini.
                </AppText>
              )}
            </View>

            <ToggleCard
              icon="zap"
              title="Simpan ke Catat Cepat"
              subtitle="Jadi tombol 1-klik di Beranda"
              value={f.saveAsQuick}
              onValueChange={f.setSaveAsQuick}
            />
          </View>
        </ScrollView>

        <StickyFooter keyboardOpen={keyboardOpen}>
          <PrimaryButton label="Simpan Transaksi" onPress={onSave} disabled={!f.canSave} />
        </StickyFooter>
      </KeyboardAvoidingView>

      <BottomSheet visible={sheetOpen} title={SHEET_TITLE[sheet]} onClose={closeSheet}>
        {renderSheet()}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  content: { flexGrow: 1 },
  form: { paddingTop: 20, paddingHorizontal: 20, gap: 20 },
  field: { gap: 10 },
  fieldHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  grid: { gap: 10 },
  gridRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  // Pengisi baris terakhir: padding & garis sama dengan tile agar pembagian lebar identik.
  gridPad: { flex: 1, paddingHorizontal: 4, borderWidth: 1, borderColor: 'transparent' },
  chips: { gap: 8, alignItems: 'flex-start' },
  cardGroup: { gap: 8 },
  warning: { paddingHorizontal: 4 },
});
