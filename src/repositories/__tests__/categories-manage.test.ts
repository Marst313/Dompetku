import { eq } from 'drizzle-orm';

import { assets, categories } from '@/db/schema';
import { ensureDefaults } from '@/db/seed';
import type { Db } from '@/db/types';
import {
  activeCategoriesQuery,
  buildCategoryTree,
  categoryLabel,
  CategoryError,
  getCategoryWithSubs,
  listManagedCategories,
  reorderCategories,
  saveCategory,
  setCategoryArchived,
  type CategoryDraft,
} from '@/repositories/categories';
import { createTransaction } from '@/services/transactions';
import { subcategoryBreakdown } from '@/services/stats';
import { createTestDb } from '@/test/test-db';

jest.mock('expo-crypto', () => ({
  getRandomValues: (a: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(a),
}));

let db: Db;
beforeEach(async () => {
  ({ db } = await createTestDb());
  ensureDefaults(db, 1);
});

const byName = (name: string) =>
  db.select().from(categories).where(eq(categories.name, name)).get()!;

const draftOf = (id: string): CategoryDraft => {
  const c = getCategoryWithSubs(db, id)!;
  return {
    id: c.id,
    kind: c.kind,
    name: c.name,
    shortName: c.shortName ?? '',
    icon: c.icon,
    color: c.color,
    subs: c.children.map((s) => ({ id: s.id, name: s.name, isArchived: s.isArchived })),
  };
};

const tiles = () => buildCategoryTree(activeCategoriesQuery(db, 'expense').all()).map(categoryLabel);

describe('kelola kategori', () => {
  it('daftar kelola: aktif urut tile + jumlah sub aktif', () => {
    const list = listManagedCategories(db, 'expense');
    expect(list).toHaveLength(11);
    expect(list[1]).toMatchObject({ name: 'Transportasi', shortName: 'Transport', subCount: 5 });
    expect(list.at(-1)!.name).toBe('Lainnya');
  });

  it('tambah kategori baru dengan sub → muncul terakhir di grid', () => {
    const id = saveCategory(db, {
      kind: 'expense',
      name: '  Belanja   Online ',
      shortName: 'Belanja',
      icon: 'shopping',
      color: 'pink',
      subs: [
        { name: 'Marketplace', isArchived: false },
        { name: 'Ongkir', isArchived: false },
      ],
    });
    const c = getCategoryWithSubs(db, id)!;
    expect(c).toMatchObject({ name: 'Belanja Online', shortName: 'Belanja', icon: 'shopping', color: 'pink', emoji: '📦' });
    expect(c.children.map((s) => [s.name, s.icon, s.color, s.kind])).toEqual([
      ['Marketplace', 'shopping', 'pink', 'expense'],
      ['Ongkir', 'shopping', 'pink', 'expense'],
    ]);
    expect(tiles().at(-1)).toBe('Belanja');
  });

  it('validasi: nama kosong, terlalu panjang, duplikat, sub dobel', () => {
    const base = { kind: 'expense' as const, shortName: '', icon: 'other', color: 'slate', subs: [] };
    expect(() => saveCategory(db, { ...base, name: '  ' })).toThrow(CategoryError);
    expect(() => saveCategory(db, { ...base, name: 'x'.repeat(41) })).toThrow(/maksimal 40/);
    expect(() => saveCategory(db, { ...base, name: 'Belanja', shortName: 'x'.repeat(13) })).toThrow(/maksimal 12/);
    expect(() => saveCategory(db, { ...base, name: 'makanan' })).toThrow(/sudah ada/);
    expect(() =>
      saveCategory(db, {
        ...base,
        name: 'Belanja',
        subs: [
          { name: 'A', isArchived: false },
          { name: ' a ', isArchived: false },
        ],
      }),
    ).toThrow(/dobel/);
    // Nama sama boleh di jenis lain.
    expect(() => saveCategory(db, { ...base, kind: 'income', name: 'Makanan' })).not.toThrow();
  });

  it('ubah: nama, ikon, warna menurun ke sub; tukar nama sub tidak bentrok', () => {
    const makanan = byName('Makanan');
    const d = draftOf(makanan.id);
    const [makan, buah, minuman] = d.subs;
    saveCategory(db, {
      ...d,
      name: 'Makan & Minum',
      icon: 'coffee',
      color: 'brown',
      subs: [
        { ...minuman },
        { ...makan, name: 'Buah Telur Jus' },
        { ...buah, name: 'Makan' },
        { name: 'Kopi', isArchived: false },
      ],
    });
    const c = getCategoryWithSubs(db, makanan.id)!;
    expect(c.name).toBe('Makan & Minum');
    expect(c.children.map((s) => [s.id, s.name, s.icon, s.color, s.sortOrder])).toEqual([
      [minuman.id, 'Minuman', 'coffee', 'brown', 0],
      [makan.id, 'Buah Telur Jus', 'coffee', 'brown', 1],
      [buah.id, 'Makan', 'coffee', 'brown', 2],
      [expect.any(String), 'Kopi', 'coffee', 'brown', 3],
    ]);
    // Emoji Excel tetap (dipakai ekspor/impor ulang).
    expect(c.emoji).toBe('🍜');
  });

  it('arsip sub: hilang dari grid, transaksi lama tetap menunjuk sub itu', () => {
    const makanan = byName('Makanan');
    const d = draftOf(makanan.id);
    saveCategory(db, { ...d, subs: d.subs.map((s) => (s.name === 'Minuman' ? { ...s, isArchived: true } : s)) });
    const tree = buildCategoryTree(activeCategoriesQuery(db, 'expense').all());
    expect(tree[0].children.map((s) => s.name)).toEqual(['Makan', 'Buah Telur Jus']);
    expect(listManagedCategories(db, 'expense')[0].subCount).toBe(2);
    // Sub baru dengan nama sub arsip → baris lama dihidupkan.
    const d2 = draftOf(makanan.id);
    const minuman = d2.subs.find((s) => s.name === 'Minuman')!;
    saveCategory(db, { ...d2, subs: [...d2.subs.filter((s) => s.id !== minuman.id), { name: 'minuman', isArchived: false }] });
    const revived = getCategoryWithSubs(db, makanan.id)!.children.find((s) => s.id === minuman.id)!;
    expect(revived).toMatchObject({ name: 'minuman', isArchived: false });
  });

  it('arsip kategori: hilang dari grid, pulihkan ke posisi semula, kategori terakhir dilindungi', () => {
    const sosial = byName('Kehidupan sosial');
    setCategoryArchived(db, sosial.id, true);
    expect(tiles()).not.toContain('Sosial');
    const list = listManagedCategories(db, 'expense');
    expect(list.at(-1)).toMatchObject({ name: 'Kehidupan sosial', isArchived: true });
    expect(() => saveCategory(db, { ...draftOf(sosial.id), id: undefined, name: 'kehidupan Sosial', subs: [] })).toThrow(
      /arsip/,
    );
    setCategoryArchived(db, sosial.id, false);
    expect(tiles()[2]).toBe('Sosial');

    const income = listManagedCategories(db, 'income');
    setCategoryArchived(db, income[0].id, true);
    setCategoryArchived(db, income[1].id, true);
    expect(() => setCategoryArchived(db, income[2].id, true)).toThrow(/minimal satu/);
  });

  it('kategori arsip tetap tampil di form ubah transaksi lewat `keep`', () => {
    const sosial = byName('Kehidupan sosial');
    setCategoryArchived(db, sosial.id, true);
    const withKeep = buildCategoryTree(activeCategoriesQuery(db, 'expense', [sosial.id]).all());
    expect(withKeep.map((c) => c.name)).toContain('Kehidupan sosial');
  });

  it('ubah urutan', () => {
    const ids = listManagedCategories(db, 'expense').map((c) => c.id);
    reorderCategories(db, [ids[10], ...ids.slice(0, 10)]);
    expect(tiles().slice(0, 3)).toEqual(['Lainnya', 'Makanan', 'Transport']);
  });
});

describe('rincian sub kategori', () => {
  it('per sub + tanpa sub, terbesar dulu, persen dari total kategori', () => {
    const tunai = db.select().from(assets).where(eq(assets.name, 'Tunai')).get()!.id;
    const t = byName('Transportasi');
    const sub = (n: string) => getCategoryWithSubs(db, t.id)!.children.find((s) => s.name === n)!.id;
    const add = (amount: number, subcategoryId: string | null, at = 1_000) =>
      createTransaction(db, { type: 'expense', assetId: tunai, categoryId: t.id, subcategoryId, amount, note: '', occurredAt: at });
    add(30000, sub('Bensin'));
    add(20000, sub('Bensin'));
    add(10000, sub('Parkir'));
    add(40000, null);
    add(99000, sub('Parkir'), 5_000); // di luar rentang
    expect(subcategoryBreakdown(db, t.id, 0, 2_000)).toEqual([
      { subcategoryId: sub('Bensin'), name: 'Bensin', amount: 50000, count: 2, percent: 50 },
      { subcategoryId: null, name: null, amount: 40000, count: 1, percent: 40 },
      { subcategoryId: sub('Parkir'), name: 'Parkir', amount: 10000, count: 1, percent: 10 },
    ]);
  });
});
