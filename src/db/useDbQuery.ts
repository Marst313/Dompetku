/**
 * Query reaktif sinkron.
 *
 * Kenapa bukan `useLiveQuery` Drizzle: ia hanya mendengar tabel utama (join diabaikan)
 * dan menjalankan ulang query untuk SETIAP perubahan baris — impor ratusan baris berarti
 * ratusan kali query. Hook ini mendengar daftar tabel yang disebut dan menggabungkan
 * perubahan beruntun menjadi satu kali hitung ulang per frame.
 */
import { addDatabaseChangeListener } from 'expo-sqlite';
import { useMemo, useSyncExternalStore } from 'react';

const versions = new Map<string, number>();
const subscribers = new Set<() => void>();
let pending: ReturnType<typeof setTimeout> | null = null;
let listening = false;

function ensureListener() {
  if (listening) return;
  listening = true;
  addDatabaseChangeListener(({ tableName }) => {
    versions.set(tableName, (versions.get(tableName) ?? 0) + 1);
    if (pending) return;
    pending = setTimeout(() => {
      pending = null;
      subscribers.forEach((fn) => fn());
    }, 16);
  });
}

function subscribe(fn: () => void) {
  ensureListener();
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}

/**
 * Versi gabungan tabel-tabel; berubah bila salah satunya berubah.
 * Dipakai langsung sebagai dependensi memo yang membaca database dengan cara lain.
 */
export function useDbVersion(tables: readonly string[]): string {
  const key = tables.join('|');
  return useSyncExternalStore(subscribe, () => key + ':' + tables.map((t) => versions.get(t) ?? 0).join(','));
}

/**
 * @param run    query sinkron (API sync Drizzle / repository)
 * @param tables tabel yang memengaruhi hasil
 * @param deps   nilai lain yang dipakai `run` (filter, tanggal, …)
 */
export function useDbQuery<T>(run: () => T, tables: readonly string[], deps: readonly unknown[]): T {
  const version = useDbVersion(tables);
  // Satu kunci gabungan: versi tabel + nilai filter (deps berupa nilai primitif / serialisable).
  const key = `${version}|${JSON.stringify(deps)}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => run(), [key]);
}
