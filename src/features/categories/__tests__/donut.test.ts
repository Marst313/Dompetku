import { donutArcs } from '../DonutCard';

describe('donutArcs', () => {
  it('sama dengan sudut busur Figma 06 (10:411–10:418)', () => {
    // Nominal kategori di frame Figma (total Rp2.282.000).
    const arcs = donutArcs([574000, 430000, 386000, 290000, 240000, 212000, 130000, 20000]);
    const figma = [
      [-1.5558, -0.0054],
      [0.0246, 1.1786],
      [1.2086, 2.2414],
      [2.2714, 3.0399],
      [3.0699, 3.7007],
      [3.7307, 4.2844],
      [4.3144, 4.6423],
      [4.6723, 4.6974],
    ];
    arcs.forEach((a, i) => {
      expect(a.start).toBeCloseTo(figma[i][0], 3);
      expect(a.end).toBeCloseTo(figma[i][1], 3);
    });
  });
  it('kosong → tanpa busur; busur sangat kecil tetap terlihat', () => {
    expect(donutArcs([])).toEqual([]);
    const [, tiny] = donutArcs([1_000_000, 1]);
    expect(tiny.end - tiny.start).toBeGreaterThan(0.01);
  });
});
