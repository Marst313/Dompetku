/** Utilitas galat untuk aksi pengguna: tidak ada crash, pesan teknis tidak ditampilkan apa adanya. */

type ErrorClass = abstract new (...args: any[]) => Error;

/**
 * Pesan untuk pengguna: pesan galat domain (mis. `AssetError`, berisi kalimat yang memang untuk pengguna)
 * dipakai apa adanya; galat lain (SQLite, berkas) diganti `fallback`.
 */
export function userMessage(e: unknown, known: readonly ErrorClass[], fallback: string): string {
  return e instanceof Error && known.some((K) => e instanceof K) ? e.message : fallback;
}

/**
 * Jalankan aksi sinkron (hapus, urungkan, …); bila melempar, `onError` dipanggil alih-alih crash.
 * @returns true bila berhasil.
 */
export function safely(fn: () => void, onError: (e: unknown) => void): boolean {
  try {
    fn();
    return true;
  } catch (e) {
    if (__DEV__) console.warn('[safely]', e);
    onError(e);
    return false;
  }
}
