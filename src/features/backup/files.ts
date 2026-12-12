/**
 * Berkas backup di folder dokumen aplikasi (`backups/`, ikut backup iCloud/Android) — simpan 5 terakhir (§11).
 * Tiap backup = pasangan `.db` (utuh) + `.xlsx` (12 kolom, bisa dibuka di Excel/Sheets).
 */
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { openDatabaseSync } from 'expo-sqlite';

import { db, DATABASE_NAME } from '@/db/client';
import { shareFile, shareXlsx } from '@/features/import/files';
import { dayKey, pad2, toWibParts } from '@/lib/date';
import { formatMegabytes, MAX_RESTORE_BYTES } from '@/lib/limits';
import { BackupError, vacuumInto, type BackupReader } from '@/services/backup';
import { exportWorkbook } from '@/services/excel/export';

export const KEEP_BACKUPS = 5;
const PREFIX = 'Dompetku_backup_';
const DB_MIME = 'application/x-sqlite3';

const dir = () => new Directory(Paths.document, 'backups');

/** `VACUUM` ditolak bila koneksi masih punya statement aktif → pakai koneksi kedua (WAL: melihat data tersimpan). */
const vacuumOnSecondConnection = (path: string) => {
  // useNewConnection: tanpa ini expo-sqlite memakai koneksi utama dari cache (dan closeSync menutupnya).
  const conn = openDatabaseSync(DATABASE_NAME, { useNewConnection: true });
  try {
    conn.execSync(`VACUUM INTO '${path.replace(/'/g, "''")}'`);
  } finally {
    conn.closeSync();
  }
};

/**
 * Baca berkas `.db` lewat koneksi baru (hanya SELECT), lalu tutup.
 * Berkas wajib sudah ada: `openDatabaseSync` membuat database kosong baru bila path-nya tidak ada.
 */
export function withBackupReader<T>(uri: string, fn: (r: BackupReader) => T): T {
  const f = new File(uri);
  if (!f.exists) throw new BackupError('Berkas backup tidak ditemukan. Mungkin sudah dihapus atau dipindah.');
  let conn;
  try {
    conn = openDatabaseSync(f.name, { useNewConnection: true }, toPath(f.parentDirectory.uri));
  } catch (e) {
    throw new BackupError('Berkas tidak bisa dibuka sebagai database.', { cause: e });
  }
  let open = true;
  const close = () => {
    if (!open) return;
    open = false;
    conn.closeSync();
  };
  try {
    return fn({ all: (q) => conn.getAllSync(q), close });
  } finally {
    close();
  }
}

/** `file:///…/a%20b.db` → `/…/a b.db` (untuk VACUUM INTO). */
export const toPath = (uri: string) => decodeURIComponent(uri.replace(/^file:\/\//, ''));

/** `2026-12-11_093005` (WIB) — bagian nama berkas backup. */
const stamp = (ms: number) => {
  const p = toWibParts(ms);
  return `${dayKey(ms)}_${pad2(p.hours)}${pad2(p.minutes)}${pad2(p.seconds)}`;
};

export type BackupEntry = { name: string; at: number; size: number; db: File; xlsx: File | null; beforeRestore: boolean };

export function listBackups(): BackupEntry[] {
  const d = dir();
  if (!d.exists) return [];
  const files = d.list().filter((f): f is File => f instanceof File);
  return files
    .filter((f) => f.name.startsWith(PREFIX) && f.name.endsWith('.db'))
    .map((f) => {
      const base = f.name.slice(0, -3);
      const xlsx = files.find((x) => x.name === `${base}.xlsx`) ?? null;
      return {
        name: base,
        at: f.modificationTime ?? 0,
        size: f.size + (xlsx?.size ?? 0),
        db: f,
        xlsx,
        beforeRestore: base.endsWith('_sebelum-pulihkan'),
      };
    })
    .sort((a, b) => b.name.localeCompare(a.name));
}

/**
 * Buat backup sekarang; backup lama di luar 5 terakhir dihapus (kecuali `rotate: false`).
 * Pulihkan memakai `rotate: false` lalu `rotateBackups()` setelah sukses — agar berkas yang sedang
 * dipulihkan (bisa jadi yang paling lama) tidak terhapus sebelum dibaca.
 */
export function createBackup(now = Date.now(), suffix = '', { rotate = true }: { rotate?: boolean } = {}): BackupEntry {
  const d = dir();
  d.create({ intermediates: true, idempotent: true });
  const base = `${PREFIX}${stamp(now)}${suffix}`;
  const dbFile = new File(d, `${base}.db`);
  if (dbFile.exists) dbFile.delete();
  vacuumInto(db, toPath(dbFile.uri), now, vacuumOnSecondConnection);
  const xlsx = new File(d, `${base}.xlsx`);
  if (xlsx.exists) xlsx.delete();
  xlsx.create();
  xlsx.write(exportWorkbook(db, { includeTransfers: true }));

  if (rotate) rotateBackups();
  const entry = listBackups().find((b) => b.name === base);
  if (!entry) throw new BackupError('Backup belum tersimpan.');
  return entry;
}

/** Hapus backup di luar `KEEP_BACKUPS` terbaru. */
export function rotateBackups(): void {
  for (const old of listBackups().slice(KEEP_BACKUPS)) deleteBackup(old);
}

export function deleteBackup(b: BackupEntry): void {
  if (b.db.exists) b.db.delete();
  if (b.xlsx?.exists) b.xlsx.delete();
}

export const shareBackupDb = (b: BackupEntry) =>
  shareFile(b.db.uri, DB_MIME, 'public.database', 'Simpan backup Dompetku');

export async function shareBackupXlsx(b: BackupEntry) {
  if (b.xlsx?.exists) {
    await shareFile(b.xlsx.uri, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'org.openxmlformats.spreadsheetml.sheet', 'Simpan backup Excel');
  } else {
    await shareXlsx(exportWorkbook(db, { includeTransfers: true }), `${b.name}.xlsx`, 'Simpan backup Excel');
  }
}

export type PickedBackup = { name: string; kind: 'db' | 'xlsx'; file: File };

/** Pilih berkas `.db` / `.xlsx` untuk dipulihkan. null = dibatalkan. */
export async function pickBackupFile(): Promise<PickedBackup | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.length) return null;
  const a = res.assets[0];
  const kind = /\.(db|sqlite3?)$/i.test(a.name) ? 'db' : /\.xlsx?$/i.test(a.name) ? 'xlsx' : null;
  if (!kind) throw new BackupError(`“${a.name}” bukan backup Dompetku (.db) atau file Excel (.xlsx).`);
  if (a.size && a.size > MAX_RESTORE_BYTES) {
    throw new BackupError(`Berkas terlalu besar (maks. ${formatMegabytes(MAX_RESTORE_BYTES)}).`);
  }
  return { name: a.name, kind, file: new File(a.uri) };
}
