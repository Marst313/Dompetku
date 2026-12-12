import { useState } from 'react';

import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { listTransactionsPage, TX_LIST_TABLES, type TxFilter } from '@/repositories/transactions';

/** Jumlah transaksi minimal per halaman (dibulatkan ke hari utuh oleh `listTransactionsPage`). */
export const PAGE_SIZE = 50;

/**
 * Infinite scroll daftar transaksi: mulai 50 transaksi terbaru, +50 tiap `loadMore`.
 * - Tetap reaktif (hapus/urungkan/impor langsung terlihat) karena memakai `useDbQuery`.
 * - Kembali ke halaman 1 setiap filter berubah (tanpa efek: halaman disimpan bersama kunci filternya).
 */
export function usePagedTransactions(filter: TxFilter) {
  const filterKey = JSON.stringify(filter);
  const [paging, setPaging] = useState({ key: filterKey, pages: 1 });
  const pages = paging.key === filterKey ? paging.pages : 1;

  const page = useDbQuery(
    () => listTransactionsPage(db, filter, pages * PAGE_SIZE),
    TX_LIST_TABLES,
    [filterKey, pages],
  );

  const loadMore = () => {
    if (page.hasMore) setPaging({ key: filterKey, pages: pages + 1 });
  };

  return { items: page.items, hasMore: page.hasMore, loadMore };
}
