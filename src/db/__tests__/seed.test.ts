import { buildDefaultCategoryRows } from '../seed';

jest.mock('expo-crypto', () => ({ getRandomValues: (a: Uint8Array) => a }));

describe('kategori bawaan (§6.3)', () => {
  let n = 0;
  const rows = buildDefaultCategoryRows(1, () => `id${n++}`);
  const roots = rows.filter((r) => r.parentId === null);

  it('11 kategori pengeluaran & 3 pemasukan', () => {
    expect(roots.filter((r) => r.kind === 'expense')).toHaveLength(11);
    expect(roots.filter((r) => r.kind === 'income').map((r) => r.name)).toEqual(['Gaji', 'Bonus', 'Hadiah']);
  });
  it('emoji dipisah dari nama, Lainnya memakai 📦', () => {
    const makanan = roots.find((r) => r.name === 'Makanan')!;
    expect(makanan.emoji).toBe('🍜');
    expect(roots.find((r) => r.name === 'Lainnya')!.emoji).toBe('📦');
  });
  it('sub kategori menunjuk ke induknya', () => {
    const transport = roots.find((r) => r.name === 'Transportasi')!;
    const subs = rows.filter((r) => r.parentId === transport.id).map((r) => r.name);
    expect(subs).toEqual(['Kereta', 'Bensin', 'Parkir', 'Service Motor', 'Gojek/Grab']);
  });
  it('total baris = induk + sub', () => {
    expect(rows).toHaveLength(14 + 25);
  });
  it("ikon & warna dari Figma", () => {
    expect(roots.find((r) => r.name === "Kehidupan sosial")).toMatchObject({ shortName: "Sosial", icon: "social", color: "purple" });
  });
});
