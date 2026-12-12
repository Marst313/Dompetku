/**
 * Utilitas tanggal Asia/Jakarta (WIB, UTC+7, tanpa DST).
 * Penyimpanan: epoch milidetik UTC. Tampilan & bucket statistik: WIB.
 * Minggu dimulai Senin (Spesifikasi §7).
 */

export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

export const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;
export const DAY_NAMES_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;
export const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;
export const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export type WibParts = {
  year: number;
  /** 0–11 */
  month: number;
  day: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** 0 = Minggu … 6 = Sabtu */
  weekday: number;
};

export function toWibParts(epochMs: number): WibParts {
  const d = new Date(epochMs + WIB_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    hours: d.getUTCHours(),
    minutes: d.getUTCMinutes(),
    seconds: d.getUTCSeconds(),
    weekday: d.getUTCDay(),
  };
}

/** Komponen WIB → epoch ms UTC. `month` 0–11. */
export function fromWibParts(year: number, month: number, day = 1, hours = 0, minutes = 0, seconds = 0): number {
  return Date.UTC(year, month, day, hours, minutes, seconds) - WIB_OFFSET_MS;
}

/** `7` → `07`. */
export const pad2 = (n: number) => n.toString().padStart(2, '0');

/** `YYYY-MM-DD` (WIB) — kunci grup harian & `gold_prices.price_date`. */
export function dayKey(epochMs: number): string {
  const p = toWibParts(epochMs);
  return `${p.year}-${pad2(p.month + 1)}-${pad2(p.day)}`;
}

/** `Rab, 25 Nov · 12:30` */
export function formatDateTime(epochMs: number): string {
  const p = toWibParts(epochMs);
  return `${DAY_NAMES_SHORT[p.weekday]}, ${p.day} ${MONTH_NAMES_SHORT[p.month]} · ${pad2(p.hours)}:${pad2(p.minutes)}`;
}

/** `Selasa, 24 Nov` — header grup Riwayat. */
export function formatDayHeader(epochMs: number): string {
  const p = toWibParts(epochMs);
  return `${DAY_NAMES[p.weekday]}, ${p.day} ${MONTH_NAMES_SHORT[p.month]}`;
}

/** `17 Nov 2026` */
export function formatDateShort(epochMs: number): string {
  const p = toWibParts(epochMs);
  return `${p.day} ${MONTH_NAMES_SHORT[p.month]} ${p.year}`;
}

/** `November 2026` */
export function formatMonthYear(epochMs: number): string {
  const p = toWibParts(epochMs);
  return `${MONTH_NAMES[p.month]} ${p.year}`;
}

/** `12:30` */
export function formatTime(epochMs: number): string {
  const p = toWibParts(epochMs);
  return `${pad2(p.hours)}:${pad2(p.minutes)}`;
}

export function startOfDay(epochMs: number): number {
  const p = toWibParts(epochMs);
  return fromWibParts(p.year, p.month, p.day);
}

/** Senin 00:00 WIB pada minggu yang sama. */
export function startOfWeek(epochMs: number): number {
  const p = toWibParts(epochMs);
  const offset = (p.weekday + 6) % 7; // Senin = 0
  return fromWibParts(p.year, p.month, p.day) - offset * DAY_MS;
}

export function startOfMonth(epochMs: number): number {
  const p = toWibParts(epochMs);
  return fromWibParts(p.year, p.month, 1);
}

export function startOfYear(epochMs: number): number {
  return fromWibParts(toWibParts(epochMs).year, 0, 1);
}

export type Granularity = 'day' | 'week' | 'month' | 'year';

/** Rentang setengah terbuka [from, to) yang memuat `epochMs`. */
export function periodRange(g: Granularity, epochMs: number): { from: number; to: number } {
  switch (g) {
    case 'day': {
      const from = startOfDay(epochMs);
      return { from, to: from + DAY_MS };
    }
    case 'week': {
      const from = startOfWeek(epochMs);
      return { from, to: from + 7 * DAY_MS };
    }
    case 'month': {
      const p = toWibParts(epochMs);
      return { from: fromWibParts(p.year, p.month, 1), to: fromWibParts(p.year, p.month + 1, 1) };
    }
    case 'year': {
      const y = toWibParts(epochMs).year;
      return { from: fromWibParts(y, 0, 1), to: fromWibParts(y + 1, 0, 1) };
    }
  }
}

/** Geser periode sebanyak `step` (negatif = mundur). */
export function shiftPeriod(g: Granularity, epochMs: number, step: number): number {
  const p = toWibParts(epochMs);
  switch (g) {
    case 'day':
      return epochMs + step * DAY_MS;
    case 'week':
      return epochMs + step * 7 * DAY_MS;
    case 'month': {
      // Jepit ke hari terakhir bulan tujuan (31 Jan + 1 bulan → 28/29 Feb).
      const lastDay = new Date(Date.UTC(p.year, p.month + step + 1, 0)).getUTCDate();
      return fromWibParts(p.year, p.month + step, Math.min(p.day, lastDay), p.hours, p.minutes, p.seconds);
    }
    case 'year': {
      const lastDay = new Date(Date.UTC(p.year + step, p.month + 1, 0)).getUTCDate();
      return fromWibParts(p.year + step, p.month, Math.min(p.day, lastDay), p.hours, p.minutes, p.seconds);
    }
  }
}

/** `24 Nov` */
export function formatDayMonth(epochMs: number): string {
  const p = toWibParts(epochMs);
  return `${p.day} ${MONTH_NAMES_SHORT[p.month]}`;
}

/** `Nov 2026` */
export function formatMonthShort(epochMs: number): string {
  const p = toWibParts(epochMs);
  return `${MONTH_NAMES_SHORT[p.month]} ${p.year}`;
}

/** Sapaan menurut jam WIB: pagi 04–10, siang 11–14, sore 15–17, malam 18–03. */
export function greeting(epochMs: number): string {
  const h = toWibParts(epochMs).hours;
  if (h >= 4 && h < 11) return 'Selamat pagi,';
  if (h >= 11 && h < 15) return 'Selamat siang,';
  if (h >= 15 && h < 18) return 'Selamat sore,';
  return 'Selamat malam,';
}

/** `Hari ini, 12:30` · `Kemarin, 08:15` · selain itu `Rab, 25 Nov · 12:30`. */
export function formatRelativeDateTime(epochMs: number, now: number): string {
  const day = dayKey(epochMs);
  if (day === dayKey(now)) return `Hari ini, ${formatTime(epochMs)}`;
  if (day === dayKey(now - DAY_MS)) return `Kemarin, ${formatTime(epochMs)}`;
  return formatDateTime(epochMs);
}

/**
 * Rentang tanggal [from, to) untuk teks: `1 Nov – 15 Des 2026`, `3 – 9 Nov 2026`, atau
 * `20 Des 2025 – 5 Jan 2026` bila beda tahun. `to` eksklusif (awal hari setelah tanggal terakhir).
 */
export function formatDateRange(from: number, toExclusive: number): string {
  const a = toWibParts(from);
  const b = toWibParts(toExclusive - 1);
  if (a.year !== b.year) return `${formatDateShort(from)} – ${formatDateShort(toExclusive - 1)}`;
  if (a.month === b.month) {
    return a.day === b.day ? formatDateShort(from) : `${a.day} – ${b.day} ${MONTH_NAMES_SHORT[b.month]} ${b.year}`;
  }
  return `${a.day} ${MONTH_NAMES_SHORT[a.month]} – ${b.day} ${MONTH_NAMES_SHORT[b.month]} ${b.year}`;
}
