/**
 * Layar Tambah / Ubah Transaksi — Figma 03 (8:202 Light / 8:336 Dark).
 * Mode Pemasukan & Transfer serta mode Ubah mengikuti pola frame yang sama (belum ada di Figma).
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { PrimaryButton } from '@/components/Button';
import { AddChip, Chip } from '@/components/Chip';
import { DetailCard, DetailRow } from '@/components/DetailCard';
import { FormScreen } from '@/components/FormScreen';
import { HeaderButton, ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { ToggleCard } from '@/components/ToggleCard';
import type { Transaction } from '@/db/schema';
import { useDeleteTransaction } from '@/features/history/useDeleteTransaction';
import { AmountInput } from '@/features/transaction-form/AmountInput';
import { CalculatorKeypad } from '@/features/transaction-form/CalculatorKeypad';
import { CategoryPills } from '@/features/transaction-form/CategoryPills';
import { openAndroidDateTime } from '@/features/transaction-form/pickers';
import { SHEET_TITLE, TransactionSheetContent, type TransactionSheet } from '@/features/transaction-form/TransactionSheets';
import { useAmountCalculator } from '@/features/transaction-form/useAmountCalculator';
import { useTransactionForm, type FormInitial, type FormType } from '@/features/transaction-form/useTransactionForm';
import { formatDateTime } from '@/lib/date';
import { formatRupiah } from '@/lib/money';
import { userMessage } from '@/lib/safely';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { TransactionValidationError } from '@/services/transactions';

const TYPE_OPTIONS: { value: FormType; label: string }[] = [
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'income', label: 'Pemasukan' },
  { value: 'transfer', label: 'Transfer' },
];

/** Figma: pad bawah Form 120 = tombol sticky 97 + 23. Sticky di sini bukan overlay, jadi sisanya 23. */
const FORM_BOTTOM_GAP = 23;

type Props = {
  title: string;
  initial?: FormInitial;
  /** Diisi saat mengubah transaksi yang ada. */
  editing?: Transaction;
  autoFocus?: boolean;
};

export function TransactionFormScreen({ title, initial, editing, autoFocus = true }: Props) {
  const f = useTransactionForm(initial, editing);
  const statusBar = useHeaderStatusBar();
  const deleteTransaction = useDeleteTransaction();
  const calc = useAmountCalculator(f.amount, f.setAmount, autoFocus);

  // `sheet` tetap terisi saat sheet menutup agar judul tidak berubah selama animasi tutup.
  const [sheet, setSheet] = useState<TransactionSheet>('asset');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetKey, setSheetKey] = useState(0);
  const openSheet = (s: TransactionSheet) => {
    calc.hide();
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
      Alert.alert('Transaksi belum tersimpan', userMessage(e, [TransactionValidationError], 'Coba simpan sekali lagi.'));
    }
  };

  const onDelete = () => {
    if (editing && deleteTransaction(editing.id)) router.back();
  };

  const openDate = () => {
    calc.hide();
    if (Platform.OS === 'android') openAndroidDateTime(f.occurredAt, f.setOccurredAt);
    else openSheet('date');
  };

  return (
    <FormScreen
      statusBar={statusBar}
      dismissKeyboardOnDrag
      onDragStart={calc.hide}
      footer={
        <View style={styles.footer}>
          {calc.open && <CalculatorKeypad onKey={calc.press} onDone={calc.hide} />}
          <PrimaryButton label="Simpan Transaksi" onPress={onSave} disabled={!f.canSave} />
        </View>
      }
      overlay={
        <BottomSheet
          visible={sheetOpen}
          title={SHEET_TITLE[sheet]}
          onClose={closeSheet}
          // AssetList punya ScrollView sendiri.
          scrollable={sheet !== 'asset' && sheet !== 'toAsset'}>
          <TransactionSheetContent sheet={sheet} sheetKey={sheetKey} form={f} onOpen={openSheet} onClose={closeSheet} />
        </BottomSheet>
      }>
      <ScreenHeader
        title={title}
        onBack={() => router.back()}
        onLayout={statusBar.onHeaderLayout}
        right={editing ? <HeaderButton icon="trash" label="Hapus transaksi" iconSize={20} onPress={onDelete} /> : undefined}>
        <SegmentedControl options={TYPE_OPTIONS} value={f.type} onChange={f.setType} />
        <AmountInput expr={calc.expr} result={calc.result} active={calc.open} onPress={calc.show} />
      </ScreenHeader>

      <View style={styles.form}>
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
            <CategoryPills categories={f.tree} selectedId={f.category?.id} onSelect={f.selectCategory} />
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
                  size="small"
                  label={s.name}
                  selected={s.id === f.subcategory?.id}
                  onPress={() => f.toggleSubcategory(s.id)}
                />
              ))}
              <AddChip label="Baru" size="small" onPress={() => openSheet('newSub')} />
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
            <DetailRow key="date" icon="calendar" label="Tanggal" value={formatDateTime(f.occurredAt)} onPress={openDate} />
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
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: 12 },
  form: { paddingTop: 20, paddingHorizontal: 20, paddingBottom: FORM_BOTTOM_GAP, gap: 20 },
  field: { gap: 10 },
  fieldHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chips: { gap: 8, alignItems: 'flex-start' },
  cardGroup: { gap: 8 },
  warning: { paddingHorizontal: 4 },
});
