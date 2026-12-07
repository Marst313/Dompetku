import { eq } from 'drizzle-orm';

import { categories } from '@/db/schema';
import { ensureDefaults } from '@/db/seed';
import type { Db } from '@/db/types';
import { AssetError, createAsset, guessAssetType } from '@/repositories/assets';
import {
  activeCategoriesQuery,
  buildCategoryTree,
  categoryLabel,
  CategoryError,
  createSubcategory,
} from '@/repositories/categories';
import { createTestDb } from '@/test/test-db';

jest.mock('expo-crypto', () => ({
  getRandomValues: (a: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(a),
}));

let db: Db;
beforeEach(async () => {
  ({ db } = await createTestDb());
  ensureDefaults(db, 1);
});

describe('kategori', () => {
  it('pohon pengeluaran urut seperti Figma, Lainnya terakhir', () => {
    const tree = buildCategoryTree(activeCategoriesQuery(db, 'expense').all());
    expect(tree.map(categoryLabel)).toEqual([
      'Makanan', 'Transport', 'Sosial', 'Bulanan', 'Sedekah', 'Kesehatan', 'Pakaian',
      'Skincare', 'Kerja', 'Improve', 'Lainnya',
    ]);
    expect(tree[0].children.map((c) => c.name)).toEqual(['Makan', 'Buah Telur Jus', 'Minuman']);
  });
  it('tambah sub kategori mewarisi gaya induk & ditaruh terakhir', () => {
    const makanan = buildCategoryTree(activeCategoriesQuery(db, 'expense').all())[0];
    const sub = createSubcategory(db, makanan.id, '  Kopi   susu ');
    expect(sub).toMatchObject({ name: 'Kopi susu', icon: 'food', color: 'orange', kind: 'expense', sortOrder: 3 });
  });
  it('menolak nama kosong & duplikat (tanpa beda huruf)', () => {
    const makanan = buildCategoryTree(activeCategoriesQuery(db, 'expense').all())[0];
    expect(() => createSubcategory(db, makanan.id, '   ')).toThrow(CategoryError);
    expect(() => createSubcategory(db, makanan.id, 'makan')).toThrow(/sudah ada/);
  });
  it('sub kategori yang pernah dihapus dihidupkan lagi', () => {
    const makanan = buildCategoryTree(activeCategoriesQuery(db, 'expense').all())[0];
    const minuman = makanan.children.find((c) => c.name === 'Minuman')!;
    db.update(categories).set({ deletedAt: 9 }).where(eq(categories.id, minuman.id)).run();
    expect(createSubcategory(db, makanan.id, 'Minuman').id).toBe(minuman.id);
  });
});

describe('aset', () => {
  it('tebak jenis dari nama', () => {
    expect(['Tunai', 'BRI', 'Emas', 'Saham', 'Pasar Uang'].map(guessAssetType)).toEqual([
      'cash', 'bank', 'gold', 'stock', 'money_market',
    ]);
  });
  it('nama unik tanpa beda huruf', () => {
    createAsset(db, 'Mandiri');
    expect(() => createAsset(db, 'mandiri')).toThrow(AssetError);
    expect(() => createAsset(db, 'TUNAI')).toThrow(/sudah ada/);
  });
});
