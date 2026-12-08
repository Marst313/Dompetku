import {
  dayKey,
  formatDateRange,
  formatDateShort,
  formatDateTime,
  formatDayHeader,
  formatMonthYear,
  formatRelativeDateTime,
  fromWibParts,
  periodRange,
  shiftPeriod,
  startOfMonth,
  startOfWeek,
  toWibParts,
} from '../date';

// Rabu, 25 Nov 2026 12:30 WIB = 05:30 UTC
const WED_1230 = Date.UTC(2026, 10, 25, 5, 30);

describe('format tanggal WIB', () => {
  it('contoh dari spesifikasi §10.5', () => {
    expect(formatDateTime(WED_1230)).toBe('Rab, 25 Nov · 12:30');
    expect(formatDayHeader(fromWibParts(2026, 10, 24, 9))).toBe('Selasa, 24 Nov');
  });
  it('tanggal lewat tengah malam UTC tetap hari WIB yang benar', () => {
    // 24 Nov 18:00 UTC = 25 Nov 01:00 WIB
    const t = Date.UTC(2026, 10, 24, 18, 0);
    expect(dayKey(t)).toBe('2026-11-25');
    expect(toWibParts(t).hours).toBe(1);
  });
  it('format lain', () => {
    expect(formatDateShort(WED_1230)).toBe('25 Nov 2026');
    expect(formatMonthYear(WED_1230)).toBe('November 2026');
  });
});

describe('bucket periode', () => {
  it('minggu dimulai Senin 00:00 WIB', () => {
    expect(startOfWeek(WED_1230)).toBe(fromWibParts(2026, 10, 23));
    // Minggu 29 Nov 23:30 WIB masih minggu yang sama
    expect(startOfWeek(fromWibParts(2026, 10, 29, 23, 30))).toBe(fromWibParts(2026, 10, 23));
    // Senin 30 Nov 00:10 WIB (= Minggu 17:10 UTC) sudah minggu baru
    expect(startOfWeek(fromWibParts(2026, 10, 30, 0, 10))).toBe(fromWibParts(2026, 10, 30));
  });
  it('rentang bulan & tahun setengah terbuka', () => {
    const m = periodRange('month', WED_1230);
    expect(m.from).toBe(fromWibParts(2026, 10, 1));
    expect(m.to).toBe(fromWibParts(2026, 11, 1));
    const y = periodRange('year', WED_1230);
    expect(y.to - y.from).toBe(365 * 86400000);
    expect(startOfMonth(WED_1230)).toBe(m.from);
  });
  it('geser bulan menjepit ke akhir bulan', () => {
    const jan31 = fromWibParts(2027, 0, 31, 10);
    expect(dayKey(shiftPeriod('month', jan31, 1))).toBe('2027-02-28');
    expect(dayKey(shiftPeriod('month', WED_1230, -1))).toBe('2026-10-25');
    expect(dayKey(shiftPeriod('week', WED_1230, 1))).toBe('2026-12-02');
  });
});

describe('formatRelativeDateTime', () => {
  it('hari ini, kemarin, selain itu', () => {
    const f = fromWibParts;
    const now = f(2026, 10, 25, 12, 30);
    expect(formatRelativeDateTime(now, now)).toBe('Hari ini, 12:30');
    expect(formatRelativeDateTime(f(2026, 10, 24, 8, 15), now)).toBe('Kemarin, 08:15');
    expect(formatRelativeDateTime(f(2026, 10, 23, 8, 15), now)).toBe('Sen, 23 Nov · 08:15');
  });
});

describe('formatDateRange', () => {
  const d = (y: number, m: number, day: number) => fromWibParts(y, m - 1, day);
  it('sebulan, lintas bulan, lintas tahun, satu hari', () => {
    expect(formatDateRange(d(2026, 11, 3), d(2026, 11, 10))).toBe('3 – 9 Nov 2026');
    expect(formatDateRange(d(2026, 11, 1), d(2026, 12, 16))).toBe('1 Nov – 15 Des 2026');
    expect(formatDateRange(d(2025, 12, 20), d(2026, 1, 6))).toBe('20 Des 2025 – 5 Jan 2026');
    expect(formatDateRange(d(2026, 12, 7), d(2026, 12, 8))).toBe('7 Des 2026');
  });
});
