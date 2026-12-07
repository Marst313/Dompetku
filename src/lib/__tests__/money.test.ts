import {
  MINUS,
  formatGram,
  formatPercent,
  formatRupiah,
  gramInputText,
  parseGramInput,
  formatRupiahCompact,
  formatSignedByType,
  parseRupiahInput,
} from '../money';

describe('formatRupiah', () => {
  it('memakai titik ribuan tanpa spasi', () => {
    expect(formatRupiah(45000)).toBe('Rp45.000');
    expect(formatRupiah(23435593)).toBe('Rp23.435.593');
    expect(formatRupiah(0)).toBe('Rp0');
    expect(formatRupiah(950)).toBe('Rp950');
  });
  it('negatif memakai U+2212', () => {
    expect(formatRupiah(-37657)).toBe(`${MINUS}Rp37.657`);
    expect(formatRupiah(-37657)).toBe('−Rp37.657');
  });
  it('sign always / never', () => {
    expect(formatRupiah(1575000, { sign: 'always' })).toBe('+Rp1.575.000');
    expect(formatRupiah(-5, { sign: 'never' })).toBe('Rp5');
  });
  it('bertanda menurut jenis transaksi', () => {
    expect(formatSignedByType(45000, 'expense')).toBe('−Rp45.000');
    expect(formatSignedByType(3800000, 'income')).toBe('+Rp3.800.000');
    expect(formatSignedByType(100000, 'transfer')).toBe('Rp100.000');
  });
});

describe('formatRupiahCompact', () => {
  it('contoh dari spesifikasi', () => {
    expect(formatRupiahCompact(2_300_000)).toBe('Rp2,3 jt');
    expect(formatRupiahCompact(600_000)).toBe('Rp600 rb');
  });
  it('desimal nol dibuang, pembulatan 1 digit', () => {
    expect(formatRupiahCompact(23_500_000)).toBe('Rp23,5 jt');
    expect(formatRupiahCompact(3_000_000)).toBe('Rp3 jt');
    expect(formatRupiahCompact(18_500)).toBe('Rp18,5 rb');
    expect(formatRupiahCompact(1_250_000_000)).toBe('Rp1,3 M');
    expect(formatRupiahCompact(800)).toBe('Rp800');
  });
  it('harga buyback 3 desimal', () => {
    expect(formatRupiahCompact(2_292_000, { maxFractionDigits: 3 })).toBe('Rp2,292 jt');
  });
  it('negatif', () => {
    expect(formatRupiahCompact(-1_200_000)).toBe('−Rp1,2 jt');
  });
});

describe('formatGram / formatPercent / parse', () => {
  it('miligram → gram 4 desimal', () => {
    expect(formatGram(5250)).toBe('5,2500 g');
    expect(formatGram(100)).toBe('0,1000 g');
  });
  it('persen', () => {
    expect(formatPercent(6.7)).toBe('+6,70%');
    expect(formatPercent(-2.18)).toBe('−2,18%');
    expect(formatPercent(0)).toBe('0,00%');
  });
  it('parse input keypad', () => {
    expect(parseRupiahInput('45.000')).toBe(45000);
    expect(parseRupiahInput('Rp 1.250.000')).toBe(1250000);
    expect(parseRupiahInput('')).toBe(0);
  });
});

describe('parseGramInput', () => {
  it('koma/titik desimal → miligram, maks 3 desimal', () => {
    expect(parseGramInput('5,25')).toBe(5250);
    expect(parseGramInput('5.25')).toBe(5250);
    expect(parseGramInput('0,1')).toBe(100);
    expect(parseGramInput('2')).toBe(2000);
    expect(parseGramInput(',5')).toBe(500);
    expect(parseGramInput('1,2345')).toBe(1235);
    expect(parseGramInput('')).toBeNull();
    expect(parseGramInput('abc')).toBeNull();
    expect(parseGramInput('1,2,3')).toBeNull();
    expect(gramInputText(5250)).toBe('5,25');
  });
});
