/** Baca/tulis .xlsx dengan SheetJS, langsung di HP (§3, §8.6–8.7). */
import * as XLSX from 'xlsx';

import { DAY_MS, fromWibParts, WIB_OFFSET_MS } from '@/lib/date';

import { EXCEL_COLUMNS, EXCEL_EPOCH_DAYS } from './format';

/**
 * SheetJS menulis `console.error("Bad uncompressed size …")` untuk zip yang memakai data descriptor
 * (file dari aplikasi Pengelola Keuangan). Isinya tetap terbaca benar; hanya pesan itu yang diredam
 * agar tidak muncul sebagai layar error di mode dev.
 */
function withQuietZipWarnings<T>(fn: () => T): T {
  const original = console.error;
  console.error = (...args: unknown[]) => {
    if (typeof args[0] === 'string' && args[0].startsWith('Bad uncompressed size')) return;
    original(...args);
  };
  try {
    return fn();
  } finally {
    console.error = original;
  }
}

/** Sheet "Transaksi" bila ada, selain itu sheet pertama → array of arrays (nilai mentah). */
export function readSheetRows(bytes: Uint8Array): unknown[][] {
  const wb = withQuietZipWarnings(() => XLSX.read(bytes, { type: 'array', cellDates: false }));
  const name = wb.SheetNames.find((n) => n.toLowerCase() === 'transaksi') ?? wb.SheetNames[0];
  const ws = name ? wb.Sheets[name] : undefined;
  if (!ws) return [];
  return XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' });
}

/** Epoch → serial Excel (jam lokal WIB). */
export function epochToExcelSerial(epochMs: number): number {
  return (epochMs + WIB_OFFSET_MS) / DAY_MS + EXCEL_EPOCH_DAYS;
}

/** Template impor: 12 kolom + 2 contoh baris (§9 08 Impor, langkah "1 Template"). */
export function templateBytes(): Uint8Array {
  const sample = fromWibParts(2026, 10, 25, 12, 30);
  const aoa: unknown[][] = [
    [...EXCEL_COLUMNS],
    [epochToExcelSerial(sample), 'Tunai', '🍜 Makanan', 'Makan', 'Makan siang', 45000, 'Pengeluaran', '', '', 45000, 'IDR', 45000],
    [epochToExcelSerial(sample), 'Bca', 'Tunai', '', 'Tarik tunai', 200000, 'Transfer keluar', '', '', 200000, 'IDR', 200000],
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  for (let r = 1; r < aoa.length; r++) {
    const date = ws[XLSX.utils.encode_cell({ r, c: 0 })];
    if (date) date.z = 'yyyy-mm-dd hh:mm:ss';
    for (const c of [5, 9, 11]) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (cell) cell.z = '#,##0';
    }
  }
  ws['!cols'] = [20, 12, 22, 16, 24, 12, 22, 10, 16, 12, 10, 12].map((wch) => ({ wch }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Transaksi');
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
}
