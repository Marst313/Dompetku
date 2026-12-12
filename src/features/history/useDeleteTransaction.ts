import { useSnackbar } from '@/components/Snackbar';
import { db } from '@/db/client';
import { safely } from '@/lib/safely';
import { restoreTransaction, softDeleteTransaction } from '@/repositories/transactions';

/**
 * Hapus lunak sebuah transaksi + snackbar "Urungkan" 5 detik (§9 Riwayat).
 * Dipakai Riwayat (geser), detail kategori, dan layar Ubah transaksi.
 * @returns fungsi hapus; mengembalikan true bila berhasil (mis. untuk menutup layar).
 */
export function useDeleteTransaction(): (id: string) => boolean {
  const showSnackbar = useSnackbar();
  return (id) =>
    safely(
      () => {
        softDeleteTransaction(db, id);
        showSnackbar({ message: 'Transaksi dihapus', actionLabel: 'Urungkan', onAction: () => restoreTransaction(db, id) });
      },
      () => showSnackbar({ message: 'Transaksi belum terhapus. Coba sekali lagi.' }),
    );
}
