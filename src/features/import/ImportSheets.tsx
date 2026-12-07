/** Sheet pendukung layar Impor (tidak ada di Figma; gaya sheet 02). */
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import type { RowError } from '@/services/excel/parse';
import { useTheme } from '@/theme/ThemeProvider';

function ListCard({ items }: { items: { title: string; detail?: string }[] }) {
  const { colors } = useTheme();
  return (
    <ScrollView style={styles.scroll} bounces={false}>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {items.map((it, i) => (
          <View key={i}>
            {i > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
            <View style={styles.row}>
              <AppText variant="labelMedium">{it.title}</AppText>
              {it.detail ? (
                <AppText variant="caption" color="textSecondary">
                  {it.detail}
                </AppText>
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const MAX_SHOWN = 200;

export function ErrorsSheet({ visible, errors, onClose }: { visible: boolean; errors: RowError[]; onClose: () => void }) {
  const shown = errors.slice(0, MAX_SHOWN);
  return (
    <BottomSheet visible={visible} title={`${errors.length} baris gagal`} onClose={onClose}>
      <AppText variant="caption" color="textSecondary">
        Baris ini tidak ikut diimpor. Perbaiki di Excel lalu impor ulang — baris yang sudah masuk akan dilewati
        sebagai duplikat.
      </AppText>
      <ListCard items={shown.map((e) => ({ title: e.message }))} />
      {errors.length > MAX_SHOWN && (
        <AppText variant="caption" color="textSecondary">
          dan {errors.length - MAX_SHOWN} baris lainnya.
        </AppText>
      )}
    </BottomSheet>
  );
}

const COLUMN_GUIDE: { title: string; detail: string }[] = [
  { title: '1 · Tanggal', detail: 'Tanggal & jam, mis. 2026-11-25 12:30:00 (WIB)' },
  { title: '2 · Aset', detail: 'Nama aset sumber, mis. Tunai, Bca' },
  { title: '3 · Kategori', detail: 'Nama kategori. Untuk transfer: nama aset tujuan' },
  { title: '4 · Sub kategori', detail: 'Boleh kosong' },
  { title: '5 · Catatan', detail: 'Boleh kosong' },
  { title: '6 · IDR', detail: 'Nominal lebih dari 0. Untuk “Emas Per Gram”: jumlah gram' },
  { title: '7 · Pendapatan/Pengeluaran', detail: 'Pengeluaran, Pendapatan, atau Transfer keluar' },
  { title: '8 · Menandai', detail: 'Boleh kosong' },
  { title: '9 · Deskripsi', detail: 'Boleh kosong' },
  { title: '10 · Total', detail: 'Diabaikan saat impor' },
  { title: '11 · Mata uang', detail: 'Harus IDR' },
  { title: '12 · Aset', detail: 'Diabaikan saat impor' },
];

export function ColumnGuideSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <BottomSheet visible={visible} title="Isi data" onClose={onClose}>
      <AppText variant="caption" color="textSecondary">
        Satu baris = satu transaksi. Urutan kolom boleh berbeda selama judulnya sama.
      </AppText>
      <ListCard items={COLUMN_GUIDE} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
  row: { paddingVertical: 12, paddingHorizontal: 16, gap: 2 },
});
