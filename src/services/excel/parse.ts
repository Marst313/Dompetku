/**
 * Baca sheet Excel → baris mentah tervalidasi (§8.6 langkah 2). Murni, tanpa database.
 * Header toleran urutan & huruf besar/kecil; kolom "Aset" kedua (Aset.1) diabaikan.
 */
import { WIB_OFFSET_MS } from '@/lib/date';
import { MAX_NAME, MAX_NOTE } from '@/lib/limits';

import { EXCEL_EPOCH_DAYS, TYPE_LABELS } from './format';

export type RawRow = {
  /** Nomor baris di Excel (1 = header). */
  row: number;
  occurredAt: number;
  asset: string;
  category: string;
  subcategory: string;
  note: string;
  /** Nilai kolom IDR apa adanya (Rupiah, atau gram untuk baris emas). */
  value: number;
  typeLabel: (typeof TYPE_LABELS)[keyof typeof TYPE_LABELS];
  flagged: boolean;
  description: string;
};

export type RowError = { row: number; message: string };

export type ParseResult = {
  /** Masalah tingkat file (header tidak cocok, sheet kosong). */
  fileError?: string;
  rows: RawRow[];
  errors: RowError[];
  /** Jumlah baris data (tidak termasuk header & baris kosong). */
  totalRows: number;
};

type Key = 'tanggal' | 'aset' | 'kategori' | 'sub' | 'catatan' | 'idr' | 'jenis' | 'menandai' | 'deskripsi' | 'mata';

const HEADER_ALIASES: Record<string, Key> = {
  tanggal: 'tanggal',
  aset: 'aset',
  kategori: 'kategori',
  'sub kategori': 'sub',
  subkategori: 'sub',
  catatan: 'catatan',
  idr: 'idr',
  nominal: 'idr',
  'pendapatan/pengeluaran': 'jenis',
  jenis: 'jenis',
  menandai: 'menandai',
  deskripsi: 'deskripsi',
  'mata uang': 'mata',
};

const REQUIRED: { key: Key; label: string }[] = [
  { key: 'tanggal', label: 'Tanggal' },
  { key: 'aset', label: 'Aset' },
  { key: 'kategori', label: 'Kategori' },
  { key: 'idr', label: 'IDR' },
  { key: 'jenis', label: 'Pendapatan/Pengeluaran' },
];

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());

/** Serial tanggal Excel (hari sejak 1899-12-30, jam lokal WIB) → epoch ms UTC, dibulatkan ke detik. */
export function excelSerialToEpoch(serial: number): number {
  return Math.round((serial - EXCEL_EPOCH_DAYS) * 86400) * 1000 - WIB_OFFSET_MS;
}

/** Tanggal teks: `yyyy-mm-dd[ hh:mm[:ss]]` atau `dd/mm/yyyy[ hh:mm[:ss]]` (WIB). */
function parseDateText(s: string): number | null {
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  let y: number, mo: number, d: number;
  if (m) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else {
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?: (\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
    if (!m) return null;
    [d, mo, y] = [+m[1], +m[2], +m[3]];
  }
  const [h, mi, se] = [+(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)];
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || se > 59) return null;
  return Date.UTC(y, mo - 1, d, h, mi, se) - WIB_OFFSET_MS;
}

function parseDate(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return excelSerialToEpoch(v);
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v.getTime();
  const s = str(v);
  return s ? parseDateText(s) : null;
}

/** Angka dari sel: number, atau teks "50000", "50.000", "50000,5", "Rp 50.000". */
function parseNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = str(v).replace(/^rp\.?\s*/i, '').replace(/\s/g, '');
  if (!s) return null;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const TRUTHY = new Set(['1', 'true', 'ya', 'y', 'x', 'yes', '✓']);

export function parseSheet(aoa: unknown[][]): ParseResult {
  const headerIndex = aoa.findIndex((r, i) => i < 5 && r.some((c) => str(c).toLowerCase() === 'tanggal'));
  if (headerIndex < 0) {
    return {
      fileError: 'Baris judul tidak ditemukan. Baris pertama harus berisi kolom seperti Tanggal, Aset, Kategori, IDR.',
      rows: [],
      errors: [],
      totalRows: 0,
    };
  }

  const col: Partial<Record<Key, number>> = {};
  aoa[headerIndex].forEach((c, i) => {
    const label = str(c).toLowerCase().replace(/\s+/g, ' ');
    // hasOwn: judul kolom seperti "constructor" tidak boleh terbaca sebagai properti prototipe.
    const key = Object.hasOwn(HEADER_ALIASES, label) ? HEADER_ALIASES[label] : undefined;
    if (key && col[key] === undefined) col[key] = i; // kolom "Aset" kedua diabaikan
  });
  const missing = REQUIRED.filter((r) => col[r.key] === undefined).map((r) => r.label);
  if (missing.length) {
    return {
      fileError: `Kolom ${missing.join(', ')} tidak ditemukan. Gunakan template 12 kolom.`,
      rows: [],
      errors: [],
      totalRows: 0,
    };
  }

  const get = (r: unknown[], k: Key) => (col[k] === undefined ? undefined : r[col[k]!]);
  const labels = Object.values(TYPE_LABELS) as string[];
  const rows: RawRow[] = [];
  const errors: RowError[] = [];
  let totalRows = 0;

  for (let i = headerIndex + 1; i < aoa.length; i++) {
    const r = aoa[i] ?? [];
    if (r.every((c) => str(c) === '')) continue;
    totalRows++;
    const row = i + 1;
    const fail = (message: string) => errors.push({ row, message: `Baris ${row}: ${message}` });

    const occurredAt = parseDate(get(r, 'tanggal'));
    if (occurredAt === null) {
      fail('tanggal tidak terbaca');
      continue;
    }
    const asset = str(get(r, 'aset'));
    if (!asset) {
      fail('kolom Aset kosong');
      continue;
    }
    const typeRaw = str(get(r, 'jenis'));
    const typeLabel = labels.find((l) => l.toLowerCase() === typeRaw.toLowerCase());
    if (!typeLabel) {
      fail(typeRaw ? `jenis “${typeRaw}” tidak dikenal` : 'kolom Pendapatan/Pengeluaran kosong');
      continue;
    }
    const category = str(get(r, 'kategori'));
    if (!category) {
      fail(typeLabel === TYPE_LABELS.transfer ? 'aset tujuan (kolom Kategori) kosong' : 'kolom Kategori kosong');
      continue;
    }
    const rawValue = get(r, 'idr');
    const value = parseNumber(rawValue);
    if (value === null) {
      fail(str(rawValue) ? 'kolom IDR bukan angka' : 'kolom IDR kosong');
      continue;
    }
    if (value <= 0) {
      fail(`IDR harus lebih dari 0 (tertulis ${str(rawValue)})`);
      continue;
    }
    const subcategory = str(get(r, 'sub'));
    const tooLong = [asset, category, subcategory].find((n) => n.length > MAX_NAME);
    if (tooLong) {
      fail(`nama “${tooLong.slice(0, 20)}…” lebih dari ${MAX_NAME} karakter`);
      continue;
    }
    const currency = str(get(r, 'mata'));
    if (currency && currency.toUpperCase() !== 'IDR') {
      fail(`mata uang “${currency}” belum didukung`);
      continue;
    }

    rows.push({
      row,
      occurredAt,
      asset,
      category,
      subcategory,
      // Dipotong ke batas catatan aplikasi (sama dengan form).
      note: str(get(r, 'catatan')).slice(0, MAX_NOTE),
      value,
      typeLabel: typeLabel as RawRow['typeLabel'],
      flagged: TRUTHY.has(str(get(r, 'menandai')).toLowerCase()),
      description: str(get(r, 'deskripsi')).slice(0, MAX_NOTE),
    });
  }

  if (totalRows === 0) return { fileError: 'Sheet tidak berisi transaksi.', rows, errors, totalRows };
  return { rows, errors, totalRows };
}
