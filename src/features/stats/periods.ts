/**
 * Periode Statistik — pola Figma 04/05: tab = ukuran batang.
 * Harian: 7 hari · Mingguan: 8 minggu · Bulanan: 1 tahun per bulan ·
 * Tahunan: semua tahun · Total: sepanjang waktu per kuartal. Minggu dimulai Senin (WIB).
 * Modul murni (tanpa database) agar mudah diuji.
 */
import {
  DAY_NAMES_SHORT,
  MONTH_NAMES,
  MONTH_NAMES_SHORT,
  dayKey,
  fromWibParts,
  startOfDay,
  startOfWeek,
  toWibParts,
} from '@/lib/date';
import { formatNumber, formatRupiah, formatRupiahCompact } from '@/lib/money';
import type { DayTotals } from '@/services/stats';

export type StatsTab = 'day' | 'week' | 'month' | 'year' | 'all';

export const STATS_TABS: { value: StatsTab; label: string }[] = [
  { value: 'day', label: 'Harian' },
  { value: 'week', label: 'Mingguan' },
  { value: 'month', label: 'Bulanan' },
  { value: 'year', label: 'Tahunan' },
  { value: 'all', label: 'Total' },
];

/** `short`: label 1 huruf bila slot terlalu sempit (mis. 12 bulan). */
export type Bucket = { key: string; from: number; to: number; label: string; short?: string; tooltip: string };

export type StatsWindow = {
  tab: StatsTab;
  from: number;
  to: number;
  buckets: Bucket[];
  /** Teks pill periode di header. */
  pill: string;
  /** Judul kartu grafik. */
  chartTitle: string;
  steppable: boolean;
  canPrev: boolean;
  canNext: boolean;
};

const DAY = 86_400_000;
const DAYS = 7;
const WEEKS = 8;

/** `18–24 Nov` · `28 Sep – 4 Okt` · `29 Des 2025 – 4 Jan 2026` (`withYear` menambah tahun). */
export function rangeLabel(from: number, lastDay: number, withYear = false): string {
  const a = toWibParts(from);
  const b = toWibParts(lastDay);
  const yb = withYear ? ` ${b.year}` : '';
  if (a.year !== b.year) return `${a.day} ${MONTH_NAMES_SHORT[a.month]} ${a.year} – ${b.day} ${MONTH_NAMES_SHORT[b.month]} ${b.year}`;
  if (a.month !== b.month) return `${a.day} ${MONTH_NAMES_SHORT[a.month]} – ${b.day} ${MONTH_NAMES_SHORT[b.month]}${yb}`;
  return `${a.day}–${b.day} ${MONTH_NAMES_SHORT[b.month]}${yb}`;
}

const dayBucket = (from: number): Bucket => {
  const p = toWibParts(from);
  return {
    key: dayKey(from),
    from,
    to: from + DAY,
    label: DAY_NAMES_SHORT[p.weekday],
    tooltip: `${DAY_NAMES_SHORT[p.weekday]}, ${p.day} ${MONTH_NAMES_SHORT[p.month]}`,
  };
};

const weekBucket = (from: number): Bucket => {
  const p = toWibParts(from);
  return {
    key: dayKey(from),
    from,
    to: from + 7 * DAY,
    label: `${p.day}/${p.month + 1}`,
    tooltip: rangeLabel(from, from + 6 * DAY),
  };
};

const monthBucket = (year: number, month: number): Bucket => ({
  key: `${year}-${month + 1}`,
  from: fromWibParts(year, month, 1),
  to: fromWibParts(year, month + 1, 1),
  label: MONTH_NAMES_SHORT[month],
  short: MONTH_NAMES_SHORT[month][0],
  tooltip: MONTH_NAMES[month],
});

const yearBucket = (year: number): Bucket => ({
  key: String(year),
  from: fromWibParts(year, 0, 1),
  to: fromWibParts(year + 1, 0, 1),
  label: String(year),
  tooltip: String(year),
});

const quarterBucket = (year: number, q: number): Bucket => ({
  key: `${year}-Q${q + 1}`,
  from: fromWibParts(year, q * 3, 1),
  to: fromWibParts(year, q * 3 + 3, 1),
  label: `Q${q + 1}'${String(year).slice(2)}`,
  tooltip: `${MONTH_NAMES_SHORT[q * 3]}–${MONTH_NAMES_SHORT[q * 3 + 2]} ${year}`,
});

/**
 * @param anchor     tanggal acuan periode (hari terakhir / minggu terakhir / tahun)
 * @param firstData  waktu transaksi pertama (null bila belum ada data)
 */
export function buildWindow(tab: StatsTab, anchor: number, now: number, firstData: number | null): StatsWindow {
  const today = startOfDay(now);
  const first = firstData ?? now;
  let buckets: Bucket[];
  let pill: string;
  let chartTitle: string;
  let steppable = true;

  switch (tab) {
    case 'day': {
      const end = Math.min(startOfDay(anchor), today);
      buckets = Array.from({ length: DAYS }, (_, i) => dayBucket(end - (DAYS - 1 - i) * DAY));
      pill = rangeLabel(buckets[0].from, end);
      chartTitle = end === today ? '7 hari terakhir' : rangeLabel(buckets[0].from, end, true);
      break;
    }
    case 'week': {
      const end = Math.min(startOfWeek(anchor), startOfWeek(now));
      buckets = Array.from({ length: WEEKS }, (_, i) => weekBucket(end - (WEEKS - 1 - i) * 7 * DAY));
      pill = rangeLabel(buckets[0].from, end + 6 * DAY);
      chartTitle = end === startOfWeek(now) ? '8 minggu terakhir' : rangeLabel(buckets[0].from, end + 6 * DAY, true);
      break;
    }
    case 'month': {
      const nowP = toWibParts(now);
      const year = Math.min(toWibParts(anchor).year, nowP.year);
      const last = year === nowP.year ? nowP.month : 11;
      buckets = Array.from({ length: last + 1 }, (_, m) => monthBucket(year, m));
      pill = String(year);
      chartTitle = `Jan – ${MONTH_NAMES_SHORT[last]} ${year}`;
      break;
    }
    case 'year': {
      const a = toWibParts(first).year;
      const b = toWibParts(now).year;
      buckets = Array.from({ length: b - a + 1 }, (_, i) => yearBucket(a + i));
      pill = 'Semua tahun';
      chartTitle = a === b ? String(a) : `${a} – ${b}`;
      steppable = false;
      break;
    }
    case 'all': {
      const f = toWibParts(first);
      const n = toWibParts(now);
      const startQ = f.year * 4 + Math.floor(f.month / 3);
      const endQ = n.year * 4 + Math.floor(n.month / 3);
      buckets = Array.from({ length: endQ - startQ + 1 }, (_, i) => {
        const q = startQ + i;
        return quarterBucket(Math.floor(q / 4), q % 4);
      });
      pill = 'Sepanjang waktu';
      chartTitle = 'Per kuartal';
      steppable = false;
      break;
    }
  }

  const from = buckets[0].from;
  const to = buckets[buckets.length - 1].to;
  return {
    tab,
    from,
    to,
    buckets,
    pill,
    chartTitle,
    steppable,
    canPrev: steppable && firstData !== null && from > startOfDay(firstData),
    canNext: steppable && to <= today,
  };
}

/** Geser acuan satu jendela (7 hari / 8 minggu / 1 tahun). */
export function stepAnchor(tab: StatsTab, anchor: number, dir: -1 | 1): number {
  if (tab === 'day') return anchor + dir * DAYS * DAY;
  if (tab === 'week') return anchor + dir * WEEKS * 7 * DAY;
  if (tab === 'month') {
    const p = toWibParts(anchor);
    return fromWibParts(p.year + dir, p.month, 1, 12);
  }
  return anchor;
}

export type BucketTotals = Bucket & DayTotals;

/** Jumlahkan total harian ke dalam ember. */
export function fillBuckets(win: StatsWindow, daily: Map<string, DayTotals>): BucketTotals[] {
  return win.buckets.map((b) => {
    const t = { income: 0, expense: 0, count: 0 };
    for (let d = b.from; d < b.to; d += DAY) {
      const v = daily.get(dayKey(d));
      if (v) {
        t.income += v.income;
        t.expense += v.expense;
        t.count += v.count;
      }
    }
    return { ...b, ...t };
  });
}

/**
 * Skala "rapi" (1/2/5 × 10ⁿ), maks. 5 langkah — Figma: 21,1 jt → 25 jt; 144 rb → 150 rb.
 * (Tanpa 2,5 agar label sumbu jarang berkoma dan muat di kolom 32pt.)
 */
export function niceScale(max: number): { top: number; step: number; steps: number } {
  if (max <= 0) return { top: 0, step: 0, steps: 0 };
  const k = Math.floor(Math.log10(max)) - 1;
  for (let e = k; e <= k + 2; e++) {
    for (const m of [1, 2, 5]) {
      const step = m * 10 ** e;
      const steps = Math.ceil(max / step);
      if (steps <= 5) return { top: steps * step, step, steps };
    }
  }
  return { top: max, step: max, steps: 1 };
}

const trimDecimal = (n: number) => {
  const s = (Math.round(n * 10) / 10).toString().replace('.', ',');
  return s;
};

/** Label sumbu Y tanpa "Rp": `0`, `50rb`, `2,5jt`, `1,2M`. */
export function formatAxis(v: number): string {
  if (v === 0) return '0';
  if (v >= 1e9) return `${trimDecimal(v / 1e9)}M`;
  if (v >= 1e6) return `${trimDecimal(v / 1e6)}jt`;
  if (v >= 1e3) return `${trimDecimal(v / 1e3)}rb`;
  return String(v);
}

/** Nominal tooltip: `Rp144.000` · `Rp21,1 jt` (≥ 1 juta disingkat). */
export const formatTooltipAmount = (v: number) => (v >= 1e6 ? formatRupiahCompact(v) : formatRupiah(v));

export type Insight = { label: string; value: string };

const NOUN: Record<StatsTab, string> = { day: 'hari', week: 'minggu', month: 'bulan', year: 'tahun', all: 'hari' };

/** Baris "Card · Insight" per tab (Figma 04/05; tab lain mengikuti pola yang sama). */
export function buildInsights(
  tab: StatsTab,
  buckets: BucketTotals[],
  now: number,
  firstData: number | null,
): Insight[] {
  const first = firstData ?? now;
  // Ember yang sudah berjalan & setelah data pertama; "lengkap" = sudah selesai.
  const elapsed = buckets.filter((b) => b.from <= now && b.to > startOfDay(first));
  const complete = elapsed.filter((b) => b.to <= now);
  const totalExpense = elapsed.reduce((s, b) => s + b.expense, 0);
  const dash = '—';
  const money = (v: number) => formatRupiah(Math.round(v));
  const best = (list: BucketTotals[], pick: 'max' | 'min') => {
    if (!list.length || totalExpense === 0) return null;
    return list.reduce((a, b) => (pick === 'max' ? (b.expense > a.expense ? b : a) : b.expense < a.expense ? b : a));
  };
  const describe = (b: BucketTotals | null, label: (b: BucketTotals) => string) =>
    b ? `${label(b)} · ${money(b.expense)}` : dash;

  if (tab === 'all') {
    const days = Math.max(1, Math.round((startOfDay(now) - startOfDay(first)) / DAY) + 1);
    const count = buckets.reduce((s, b) => s + b.count, 0);
    return [
      { label: 'Transaksi', value: formatNumber(count) },
      { label: 'Rentang hari', value: `${formatNumber(days)} hari` },
      { label: 'Rata-rata keluar / hari', value: count ? money(totalExpense / days) : dash },
    ];
  }

  if (tab === 'year') {
    const f = toWibParts(first);
    const n = toWibParts(now);
    const months = (n.year - f.year) * 12 + (n.month - f.month) + 1;
    const count = buckets.reduce((s, b) => s + b.count, 0);
    return [
      { label: 'Rata-rata keluar / bulan', value: totalExpense ? money(totalExpense / months) : dash },
      { label: 'Tahun paling boros', value: describe(best(elapsed, 'max'), (b) => b.label) },
      { label: 'Jumlah transaksi', value: formatNumber(count) },
    ];
  }

  const avg = elapsed.length && totalExpense ? money(totalExpense / elapsed.length) : dash;
  const noun = NOUN[tab];
  const avgRow = { label: `Rata-rata keluar / ${noun}`, value: avg };
  const Noun = noun[0].toUpperCase() + noun.slice(1);

  if (tab === 'day') {
    const zero = elapsed.filter((b) => b.expense === 0).length;
    return [
      avgRow,
      { label: 'Hari paling boros', value: describe(best(elapsed, 'max'), (b) => b.tooltip.replace(',', '')) },
      { label: 'Hari tanpa pengeluaran', value: `${zero} hari` },
    ];
  }

  // Minggu ditulis dengan tanggal Senin-nya ("26 Okt") agar baris insight tidak terpotong.
  const label = (b: BucketTotals) => {
    if (tab !== 'week') return b.label;
    const p = toWibParts(b.from);
    return `${p.day} ${MONTH_NAMES_SHORT[p.month]}`;
  };
  return [
    avgRow,
    { label: `${Noun} paling boros`, value: describe(best(elapsed, 'max'), label) },
    { label: `${Noun} paling hemat`, value: describe(best(complete.length ? complete : elapsed, 'min'), label) },
  ];
}
