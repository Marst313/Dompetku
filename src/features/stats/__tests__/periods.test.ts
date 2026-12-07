import { fromWibParts } from '@/lib/date';
import type { DayTotals } from '@/services/stats';

import {
  buildInsights,
  buildWindow,
  fillBuckets,
  formatAxis,
  formatTooltipAmount,
  niceScale,
  rangeLabel,
  stepAnchor,
} from '../periods';

// "Sekarang" = Selasa 24 Nov 2026 13:00 WIB (seperti frame Figma)
const NOW = fromWibParts(2026, 10, 24, 13);
const FIRST = fromWibParts(2025, 8, 3, 7);

describe('rangeLabel', () => {
  it('format Figma & lintas bulan/tahun', () => {
    expect(rangeLabel(fromWibParts(2026, 10, 18), fromWibParts(2026, 10, 24))).toBe('18–24 Nov');
    expect(rangeLabel(fromWibParts(2026, 8, 28), fromWibParts(2026, 9, 4))).toBe('28 Sep – 4 Okt');
    expect(rangeLabel(fromWibParts(2025, 11, 29), fromWibParts(2026, 0, 4))).toBe('29 Des 2025 – 4 Jan 2026');
  });
});

describe('buildWindow', () => {
  it('Harian: 7 hari berakhir hari ini (Figma 05)', () => {
    const w = buildWindow('day', NOW, NOW, FIRST);
    expect(w.buckets.map((b) => b.label)).toEqual(['Rab', 'Kam', 'Jum', 'Sab', 'Min', 'Sen', 'Sel']);
    expect(w.pill).toBe('18–24 Nov');
    expect(w.chartTitle).toBe('7 hari terakhir');
    expect(w.buckets[6].tooltip).toBe('Sel, 24 Nov');
    expect([w.canPrev, w.canNext]).toEqual([true, false]);
  });
  it('Harian periode lampau', () => {
    const w = buildWindow('day', stepAnchor('day', NOW, -1), NOW, FIRST);
    expect(w.pill).toBe('11–17 Nov');
    expect(w.chartTitle).toBe('11–17 Nov 2026');
    expect(w.canNext).toBe(true);
  });
  it('Bulanan: Jan – Nov tahun ini (Figma 04)', () => {
    const w = buildWindow('month', NOW, NOW, FIRST);
    expect(w.buckets.map((b) => b.label)).toEqual(['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov']);
    expect([w.pill, w.chartTitle]).toEqual(['2026', 'Jan – Nov 2026']);
    expect(w.buckets[7].tooltip).toBe('Agustus');
    const prev = buildWindow('month', stepAnchor('month', NOW, -1), NOW, FIRST);
    expect([prev.buckets.length, prev.chartTitle, prev.canPrev, prev.canNext]).toEqual([12, 'Jan – Des 2025', false, true]);
  });
  it('Mingguan: 8 minggu, Senin pertama', () => {
    const w = buildWindow('week', NOW, NOW, FIRST);
    expect(w.buckets).toHaveLength(8);
    expect(w.buckets[7].label).toBe('23/11');
    expect(w.buckets[7].tooltip).toBe('23–29 Nov');
    expect(w.pill).toBe('5 Okt – 29 Nov');
    expect(w.chartTitle).toBe('8 minggu terakhir');
  });
  it('Tahunan & Total', () => {
    const y = buildWindow('year', NOW, NOW, FIRST);
    expect([y.buckets.map((b) => b.label), y.chartTitle, y.steppable]).toEqual([['2025', '2026'], '2025 – 2026', false]);
    const a = buildWindow('all', NOW, NOW, FIRST);
    expect(a.buckets.map((b) => b.label)).toEqual(["Q3'25", "Q4'25", "Q1'26", "Q2'26", "Q3'26", "Q4'26"]);
    expect(a.buckets[0].tooltip).toBe('Jul–Sep 2025');
  });
  it('tanpa data: tidak bisa mundur', () => {
    expect(buildWindow('day', NOW, NOW, null).canPrev).toBe(false);
  });
});

describe('skala & format', () => {
  it('skala rapi seperti Figma', () => {
    expect(niceScale(21_100_000)).toEqual({ top: 25_000_000, step: 5_000_000, steps: 5 });
    expect(niceScale(144_000)).toEqual({ top: 150_000, step: 50_000, steps: 3 });
    expect(niceScale(100_000)).toEqual({ top: 100_000, step: 20_000, steps: 5 });
    expect(niceScale(0)).toEqual({ top: 0, step: 0, steps: 0 });
    // 11,1 jt → 15 jt (bukan 12,5 jt yang labelnya tidak muat)
    expect(niceScale(11_100_000)).toEqual({ top: 15_000_000, step: 5_000_000, steps: 3 });
  });
  it('label sumbu & tooltip', () => {
    expect([0, 50_000, 100_000, 5_000_000, 2_500_000, 1_200_000_000].map(formatAxis)).toEqual(['0', '50rb', '100rb', '5jt', '2,5jt', '1,2M']);
    expect(formatTooltipAmount(144_000)).toBe('Rp144.000');
    expect(formatTooltipAmount(21_100_000)).toBe('Rp21,1 jt');
  });
});

describe('insight', () => {
  const daily = new Map<string, DayTotals>([
    ['2026-11-18', { income: 0, expense: 33_000, count: 2 }],
    ['2026-11-19', { income: 0, expense: 83_000, count: 3 }],
    ['2026-11-20', { income: 0, expense: 24_000, count: 1 }],
    ['2026-11-21', { income: 0, expense: 49_000, count: 2 }],
    ['2026-11-24', { income: 0, expense: 144_000, count: 4 }],
  ]);
  it('Harian (Figma 05)', () => {
    const w = buildWindow('day', NOW, NOW, FIRST);
    const b = fillBuckets(w, daily);
    expect(b.reduce((s, x) => s + x.expense, 0)).toBe(333_000);
    expect(buildInsights('day', b, NOW, FIRST)).toEqual([
      { label: 'Rata-rata keluar / hari', value: 'Rp47.571' },
      { label: 'Hari paling boros', value: 'Sel 24 Nov · Rp144.000' },
      { label: 'Hari tanpa pengeluaran', value: '2 hari' },
    ]);
  });
  it('Bulanan: hemat tidak memakai bulan berjalan', () => {
    const w = buildWindow('month', NOW, NOW, FIRST);
    const m = new Map<string, DayTotals>([
      ['2026-02-10', { income: 0, expense: 2_969_200, count: 1 }],
      ['2026-08-10', { income: 0, expense: 4_794_139, count: 1 }],
      ['2026-11-10', { income: 0, expense: 1_000_000, count: 1 }],
    ]);
    const ins = buildInsights('month', fillBuckets(w, m), NOW, FIRST);
    expect(ins[1].value).toBe('Agu · Rp4.794.139');
    // Jan, Mar–Jul, Sep, Okt = 0 → bulan paling hemat = bulan lengkap dengan pengeluaran terkecil
    expect(ins[2].value).toBe('Jan · Rp0');
  });
  it('Total: transaksi, rentang hari, rata-rata', () => {
    const w = buildWindow('all', NOW, NOW, FIRST);
    const ins = buildInsights('all', fillBuckets(w, daily), NOW, FIRST);
    expect(ins.map((i) => i.label)).toEqual(['Transaksi', 'Rentang hari', 'Rata-rata keluar / hari']);
    expect(ins[0].value).toBe('12');
    expect(ins[1].value).toBe('448 hari');
  });
});
