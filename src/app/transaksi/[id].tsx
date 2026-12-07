/** Ubah Transaksi — layout 03 Tambah Transaksi, terisi data transaksi + tombol hapus. */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { ScreenHeader } from '@/components/ScreenHeader';
import { db } from '@/db/client';
import { TransactionFormScreen } from '@/features/transaction-form/TransactionFormScreen';
import { getTransaction } from '@/repositories/transactions';
import { useTheme } from '@/theme/ThemeProvider';

export default function UbahTransaksiScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const [tx] = useState(() => getTransaction(db, id));

  if (!tx || tx.type === 'adjustment') {
    return (
      <View style={[styles.root, { backgroundColor: colors.canvas }]}>
        <ScreenHeader title="Ubah Transaksi" onBack={() => router.back()} />
        <View style={styles.body}>
          <EmptyState
            icon="note"
            title={tx ? 'Penyesuaian saldo' : 'Transaksi tidak ditemukan'}
            message={
              tx
                ? 'Penyesuaian saldo dari impor Excel belum bisa diubah di sini.'
                : 'Transaksi ini mungkin sudah dihapus.'
            }
            actionLabel="Kembali"
            onAction={() => router.back()}
          />
        </View>
      </View>
    );
  }

  return (
    <TransactionFormScreen
      title="Ubah Transaksi"
      editing={tx}
      autoFocus={false}
      initial={{
        type: tx.type,
        amount: tx.amount,
        note: tx.note,
        occurredAt: tx.occurredAt,
        assetId: tx.assetId,
        toAssetId: tx.toAssetId,
        categoryId: tx.categoryId,
        subcategoryId: tx.subcategoryId,
      }}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { padding: 20 },
});
