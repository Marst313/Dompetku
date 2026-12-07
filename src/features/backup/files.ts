/**
 * Berkas backup di folder dokumen aplikasi (`backups/`, ikut backup iCloud/Android) — simpan 5 terakhir (§11).
 * Tiap backup = pasangan `.db` (utuh) + `.xlsx` (12 kolom, bisa dibuka di Excel/Sheets).
 */
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { openDatabaseSync } from 'expo-sqlite';

import { db, DATABASE_NAME } from '@/db/client';
import { shareFile, shareXlsx } from '@/features/import/files';
import { toWibParts } from '@/lib/date';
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

/** Baca berkas `.db` lewat koneksi baru (read-only), lalu tutup. */
export function withBackupReader<T>(uri: string, fn: (r: BackupReader) => T): T {
  const f = new File(uri);
  let conn;
  try {
    conn = openDatabaseSync(f.name, { useNewConnection: true }, toPath(f.parentDirectory.uri));
  } catch (e) {
    throw new BackupError('Berkas tidak bisa dibuka sebagai database.', { cause: e });
  }
  try {
    return fn({ all: (q) => conn.getAllSync(q), close: () => conn.closeSync() });
  } finally {
    conn.closeSync();
  }
}

/** `file:///…/a%20b.db` → `/…/a b.db` (untuk VACUUM INTO). */
export const toPath = (uri: string) => decodeURIComponent(uri.replace(/^file:\/\//, ''));

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (ms: number) => {
  const p = toWibParts(ms);
  return `${p.year}-${pad(p.month + 1)}-${pad(p.day)}_${pad(p.hours)}${pad(p.minutes)}${pad(p.seconds)}`;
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

/** Buat backup sekarang; backup lama di luar 5 terakhir dihapus. */
export function createBackup(now = Date.now(), suffix = ''): BackupEntry {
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

  for (const old of listBackups().slice(KEEP_BACKUPS)) deleteBackup(old);
  const entry = listBackups().find((b) => b.name === base);
  if (!entry) throw new BackupError('Backup belum tersimpan.');
  return entry;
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
  return { name: a.name, kind, file: new File(a.uri) };
}
