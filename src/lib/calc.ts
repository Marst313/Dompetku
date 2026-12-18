/**
 * Kalkulator nominal (keypad Tambah Transaksi): ekspresi bilangan bulat dengan + − × ÷.
 *
 * Ekspresi disimpan sebagai string ASCII ringkas (`"35000+12500*2"`): hanya digit dan `+-*\/`,
 * tidak pernah diawali operator dan tidak punya dua operator berurutan. `pressKey` menjaga aturan
 * itu, jadi `evaluate` cukup menangani bentuk yang sudah valid (ditambah operator di ujung).
 * × dan ÷ dihitung lebih dulu; hasil dibulatkan ke Rupiah terdekat.
 */
import { MAX_AMOUNT } from '@/lib/limits';
import { formatNumber } from '@/lib/money';

export type CalcOperator = '+' | '-' | '*' | '/';
export type CalcKey =
  | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
  | '000'
  | CalcOperator
  | 'back'
  | 'clear'
  | '=';

/** Digit maksimal per angka = digit MAX_AMOUNT. */
const MAX_DIGITS = String(MAX_AMOUNT).length;
/** Batas panjang ekspresi agar tetap muat di layar. */
const MAX_LENGTH = 64;

const OPERATORS = new Set<string>(['+', '-', '*', '/']);
const isOperator = (c: string | undefined): c is CalcOperator => !!c && OPERATORS.has(c);

/** Angka yang sedang diketik (digit di ujung ekspresi). */
const currentNumber = (expr: string) => /\d*$/.exec(expr)![0];

export function hasOperator(expr: string): boolean {
  return /[+\-*/]\d/.test(expr);
}

/** Terapkan satu tombol keypad ke ekspresi. Tombol yang tidak berlaku diabaikan. */
export function pressKey(expr: string, key: CalcKey): string {
  if (key === 'clear') return '';
  if (key === 'back') return expr.slice(0, -1);
  if (key === '=') {
    const value = evaluate(expr);
    if (value === null || value < 0) return expr;
    return value === 0 ? '' : String(value);
  }

  if (isOperator(key)) {
    if (!expr) return expr; // nominal tidak diawali operator
    if (isOperator(expr.at(-1))) return expr.slice(0, -1) + key; // ganti operator terakhir
    return expr.length < MAX_LENGTH ? expr + key : expr;
  }

  const current = currentNumber(expr);
  if (key === '000') {
    if (!current || current === '0') return expr;
    return current.length + 3 <= MAX_DIGITS && expr.length + 3 <= MAX_LENGTH ? expr + '000' : expr;
  }
  if (current === '0') return expr.slice(0, -1) + key; // "0" lalu "5" → "5"
  return current.length < MAX_DIGITS && expr.length < MAX_LENGTH ? expr + key : expr;
}

/**
 * Hitung ekspresi. Operator di ujung diabaikan (`"35000+"` → 35000) agar hasil tampil sambil mengetik.
 * null bila dibagi nol atau hasilnya di atas MAX_AMOUNT. Ekspresi kosong → 0.
 */
export function evaluate(expr: string): number | null {
  const body = isOperator(expr.at(-1)) ? expr.slice(0, -1) : expr;
  if (!body) return 0;

  const tokens = body.match(/\d+|[+\-*/]/g) ?? [];
  // Lewat 1: × dan ÷ → daftar suku yang dijumlahkan.
  const terms: number[] = [];
  let sign = 1;
  let term = Number(tokens[0]);
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i];
    const n = Number(tokens[i + 1]);
    if (op === '*') term *= n;
    else if (op === '/') {
      if (n === 0) return null;
      term /= n;
    } else {
      terms.push(sign * term);
      sign = op === '-' ? -1 : 1;
      term = n;
    }
  }
  terms.push(sign * term);

  const total = Math.round(terms.reduce((a, b) => a + b, 0));
  return Math.abs(total) > MAX_AMOUNT ? null : total;
}

const OPERATOR_LABEL: Record<CalcOperator, string> = { '+': '+', '-': '−', '*': '×', '/': '÷' };

/** Ekspresi untuk dibaca: `"35000+12500*2"` → `"35.000 + 12.500 × 2"`. */
export function formatExpression(expr: string): string {
  return (expr.match(/\d+|[+\-*/]/g) ?? [])
    .map((t) => (isOperator(t) ? OPERATOR_LABEL[t] : formatNumber(Number(t))))
    .join(' ');
}
