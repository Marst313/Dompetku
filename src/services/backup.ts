/**
 * Backup & pulihkan (§11) — logika database; berkas diurus `features/backup/files.ts`.
 * - Backup `.db` = `VACUUM INTO` (salinan utuh & konsisten, tanpa menutup koneksi).
 * - Pulihkan `.db` = baca berkas lewat koneksi terpisah → salin semua tabel dalam satu transaksi di koneksi
 *   utama (listener layar tetap hidup). Kolom dicocokkan per nama (backup versi lama tetap bisa).
 * - Pulihkan `.xlsx` = kosongkan data → kategori bawaan → impor (cocokkan otomatis).
 * Backup hanya manual (keputusan Fitur 8).
 */
import { sql } from 'drizzle-orm';

import { ensureDefaults } from '@/db/seed';
import type { Db } from '@/db/types';
import { getSetting, setSetting, SETTING } from '@/repositories/settings';
import { commitImport } from '@/services/excel/commit';
import { parseSheet } from '@/services/excel/parse';
import { planImport, validRowCount } from '@/services/excel/plan';
import { readSheetRows } from '@/services/excel/workbook';

export class BackupError extends Error {}

/** Urutan aman untuk FK: induk dulu saat menyalin; dibalik saat mengosongkan. */
const TABLES = [
  'assets',
  'categories',
  'import_batches',
  'transactions',
  'quick_templates',
  'gold_holdings',
  'gold_lots',
  'gold_prices',
  'settings',
] as const;

/** Pengingat backup setelah 30 hari (§11). */
export const BACKUP_REMIND_AFTER_MS = 30 * 86_400_000;

export function lastBackupAt(db: Db): number | null {
  const v = getSetting(db, SETTING.lastBackupAt);
  return v ? Number(v) : null;
}

/** Menjalankan `VACUUM INTO path`. Di HP lewat koneksi terpisah (koneksi utama punya statement aktif). */
export type VacuumRunner = (path: string) => void;

/** Tulis salinan database ke `path` (path berkas biasa, bukan `file://`). */
export function vacuumInto(
  db: Db,
  path: string,
  now = Date.now(),
  runVacuum: VacuumRunner = (p) => db.run(sql`VACUUM INTO ${p}`),
): void {
  // Catat waktu backup DULU agar ikut tersimpan di salinan; kembalikan bila gagal.
  const previous = getSetting(db, SETTING.lastBackupAt);
  setSetting(db, SETTING.lastBackupAt, String(now), now);
  try {
    runVacuum(path);
  } catch (e) {
    if (previous === null) db.run(sql`DELETE FROM settings WHERE key = ${SETTING.lastBackupAt}`);
    else setSetting(db, SETTING.lastBackupAt, previous, now);
    throw e;
  }
}

export type BackupSummary = {
  transactions: number;
  assets: number;
  categories: number;
  goldLots: number;
  first: number | null;
  last: number | null;
};

/**
 * Pembaca berkas backup `.db` lewat koneksi TERPISAH (di HP: expo-sqlite `useNewConnection`).
 * Koneksi utama tidak bisa ATTACH/VACUUM selama layar reaktif punya statement aktif.
 */
export type BackupReader = { all<T = Record<string, unknown>>(query: string): T[]; close(): void };

const mainColumns = (db: Db, table: string) =>
  db.all<{ name: string }>(sql.raw(`PRAGMA main.table_info(${table})`)).map((c) => c.name);

function readerTables(r: BackupReader): Set<string> {
  return new Set(r.all<{ name: string }>(`SELECT name FROM sqlite_master WHERE type = 'table'`).map((t) => t.name));
}

function checkDompetku(tables: Set<string>) {
  if (!['assets', 'transactions', 'categories'].every((t) => tables.has(t))) {
    throw new BackupError('Berkas ini bukan backup Dompetku.');
  }
}

function guarded<T>(fn: () => T): T {
  try {
    return fn();
  } catch (e) {
    if (e instanceof BackupError) throw e;
    throw new BackupError('Berkas tidak bisa dibaca sebagai backup Dompetku.', { cause: e });
  }
}

/** Ringkasan isi berkas backup `.db` (ditampilkan sebelum menimpa). */
export function inspectDbBackup(r: BackupReader): BackupSummary {
  return guarded(() => {
    const tables = readerTables(r);
    checkDompetku(tables);
    const one = (q: string) => r.all<{ n: number | null }>(q)[0]?.n ?? 0;
    const range = r.all<{ first: number | null; last: number | null }>(
      'SELECT min(occurred_at) AS first, max(occurred_at) AS last FROM transactions WHERE deleted_at IS NULL',
    )[0];
    return {
      transactions: one('SELECT count(*) AS n FROM transactions WHERE deleted_at IS NULL'),
      assets: one('SELECT count(*) AS n FROM assets WHERE deleted_at IS NULL'),
      categories: one('SELECT count(*) AS n FROM categories WHERE deleted_at IS NULL AND parent_id IS NULL'),
      goldLots: tables.has('gold_lots') ? one('SELECT count(*) AS n FROM gold_lots WHERE deleted_at IS NULL') : 0,
      first: range?.first ?? null,
      last: range?.last ?? null,
    };
  });
}

function wipe(db: Db) {
  for (const t of [...TABLES].reverse()) db.run(sql.raw(`DELETE FROM main.${t}`));
}

/**
 * Timpa semua data dengan isi berkas backup `.db` (satu transaksi; gagal = tidak ada yang berubah).
 * Kolom dicocokkan per nama → backup dari versi skema lama tetap bisa dipulihkan (kolom baru memakai default).
 */
export function restoreDbBackup(db: Db, r: BackupReader): number {
  // Baca semua dulu (di luar transaksi utama), baru tulis.
  const data = guarded(() => {
    const tables = readerTables(r);
    checkDompetku(tables);
    return TABLES.filter((t) => tables.has(t)).map((t) => ({ table: t, rows: r.all(`SELECT * FROM ${t}`) }));
  });
  return db.transaction((tx) => {
    tx.run(sql`PRAGMA defer_foreign_keys = ON`);
    wipe(tx);
    let n = 0;
    for (const { table, rows } of data) {
      if (!rows.length) continue;
      const cols = mainColumns(tx, table).filter((c) => c in rows[0]);
      const list = sql.raw(cols.map((c) => `"${c}"`).join(', '));
      for (const row of rows) {
        const values = sql.join(
          cols.map((c) => sql`${row[c] as string | number | null}`),
          sql`, `,
        );
        tx.run(sql`INSERT INTO ${sql.raw(`main.${table}`)} (${list}) VALUES (${values})`);
        n++;
      }
    }
    return n;
  });
}

export type XlsxRestorePreview = { rows: number; failed: number; plan: ReturnType<typeof planImport> };

/** Rencana pulihkan dari `.xlsx` (dihitung terhadap database kosong). */
export function inspectXlsxBackup(db: Db, bytes: Uint8Array, fileName: string): XlsxRestorePreview {
  const parsed = parseSheet(readSheetRows(bytes));
  if (parsed.fileError) throw new BackupError(parsed.fileError);
  // Pratinjau di dalam transaksi yang dibatalkan: kosongkan → rencanakan → rollback.
  let preview: XlsxRestorePreview | null = null;
  try {
    db.transaction((tx) => {
      wipe(tx);
      ensureDefaults(tx);
      const plan = planImport(tx, parsed, { fileName, autoMatch: true });
      preview = { rows: validRowCount(plan), failed: plan.errors.length, plan };
      tx.rollback();
    });
  } catch {
    // rollback() melempar untuk membatalkan transaksi — diharapkan.
  }
  if (!preview) throw new BackupError('Berkas tidak bisa dibaca.');
  return preview;
}

/** Timpa semua data dengan isi `.xlsx`. */
export function restoreXlsxBackup(db: Db, bytes: Uint8Array, fileName: string, now = Date.now()): number {
  const parsed = parseSheet(readSheetRows(bytes));
  if (parsed.fileError) throw new BackupError(parsed.fileError);
  return db.transaction((tx) => {
    tx.run(sql`PRAGMA defer_foreign_keys = ON`);
    wipe(tx);
    ensureDefaults(tx, now);
    const plan = planImport(tx, parsed, { fileName, autoMatch: true });
    commitImport(tx, plan, now);
    return validRowCount(plan);
  });
}
