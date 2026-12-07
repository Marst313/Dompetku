/**
 * Format nominal Rupiah (Spesifikasi §10.5).
 * Nominal selalu INTEGER Rupiah; gram emas INTEGER miligram.
 */

/** U+2212 MINUS SIGN, sesuai desain (`−Rp45.000`), bukan tanda hubung. */
export const MINUS = '−';

function groupThousands(n: number): string {
  return Math.trunc(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function formatDecimal(value: number, maxFractionDigits: number): string {
  const fixed = value.toFixed(maxFractionDigits);
  const [int, frac = ''] = fixed.split('.');
  const trimmed = frac.replace(/0+$/, '');
  return trimmed ? `${groupThousands(Number(int))},${trimmed}` : groupThousands(Number(int));
}

/** Angka dengan titik ribuan: `12.500`. */
export function formatNumber(n: number): string {
  return (n < 0 ? MINUS : '') + groupThousands(Math.abs(n));
}

export type SignMode = 'auto' | 'always' | 'never';

/**
 * `Rp45.000`; negatif → `−Rp45.000`.
 * `sign: 'always'` → `+Rp45.000` untuk positif (pemasukan).
 */
export function formatRupiah(amount: number, opts: { sign?: SignMode } = {}): string {
  const { sign = 'auto' } = opts;
  const abs = groupThousands(Math.abs(amount));
  if (sign === 'never') return `Rp${abs}`;
  if (amount < 0) return `${MINUS}Rp${abs}`;
  if (sign === 'always' && amount > 0) return `+Rp${abs}`;
  return `Rp${abs}`;
}

/** Nominal bertanda menurut jenis transaksi: pengeluaran `−Rp…`, pemasukan `+Rp…`. */
export function formatSignedByType(amount: number, type: 'expense' | 'income' | string): string {
  const abs = Math.abs(amount);
  if (type === 'expense') return `${MINUS}Rp${groupThousands(abs)}`;
  if (type === 'income') return `+Rp${groupThousands(abs)}`;
  return formatRupiah(amount);
}

/**
 * Singkatan untuk grafik & kartu ringkas: `Rp600 rb`, `Rp2,3 jt`, `Rp1,2 M`.
 * `maxFractionDigits` default 1 (mis. harga buyback memakai 3 → `Rp2,292 jt`).
 */
export function formatRupiahCompact(
  amount: number,
  opts: { maxFractionDigits?: number; withPrefix?: boolean } = {},
): string {
  const { maxFractionDigits = 1, withPrefix = true } = opts;
  const prefix = withPrefix ? 'Rp' : '';
  const sign = amount < 0 ? MINUS : '';
  const abs = Math.abs(amount);

  let body: string;
  if (abs >= 1_000_000_000) body = `${formatDecimal(abs / 1_000_000_000, maxFractionDigits)} M`;
  else if (abs >= 1_000_000) body = `${formatDecimal(abs / 1_000_000, maxFractionDigits)} jt`;
  else if (abs >= 1_000) body = `${formatDecimal(abs / 1_000, maxFractionDigits)} rb`;
  else body = groupThousands(abs);

  return `${sign}${prefix}${body}`;
}

/** Miligram → `5,2500 g` (4 desimal, sama dengan desain kartu emas). */
export function formatGram(milligrams: number, fractionDigits = 4): string {
  const grams = milligrams / 1000;
  const [int, frac = ''] = Math.abs(grams).toFixed(fractionDigits).split('.');
  const sign = grams < 0 ? MINUS : '';
  return `${sign}${groupThousands(Number(int))}${frac ? `,${frac}` : ''} g`;
}

/** Persen dengan koma desimal: `+6,70%`, `−2,18%`. */
export function formatPercent(value: number, fractionDigits = 2): string {
  const [int, frac = ''] = Math.abs(value).toFixed(fractionDigits).split('.');
  const sign = value > 0 ? '+' : value < 0 ? MINUS : '';
  return `${sign}${int}${frac ? `,${frac}` : ''}%`;
}

/** Ambil digit dari input keypad → integer Rupiah (`"45.000"` → 45000). */
export function parseRupiahInput(text: string): number {
  const digits = text.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

/**
 * Input gram → miligram (`"5,25"` / `"5.25"` → 5250, `"0,1"` → 100). Maks. 3 desimal (dibulatkan).
 * null bila kosong/tidak valid.
 */
export function parseGramInput(text: string): number | null {
  const t = text.trim().replace(/\s|g$/gi, '').replace(',', '.');
  if (!/^\d*\.?\d*$/.test(t) || !/\d/.test(t)) return null;
  return Math.round(Number(t) * 1000);
}

/** Miligram → teks input (`5250` → `"5,25"`), tanpa nol di belakang. */
export function gramInputText(milligrams: number): string {
  return String(milligrams / 1000).replace('.', ',');
}
