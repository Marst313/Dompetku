import { count } from 'drizzle-orm';

import { splitEmojiName } from '@/lib/emoji';
import { uuidv7 } from '@/lib/uuid';

import {
  DEFAULT_ASSETS,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  type DefaultCategory,
} from './default-data';
import { assets, categories, type CategoryKind, type NewAsset, type NewCategory } from './schema';
import type { Db } from './types';

export function buildDefaultCategoryRows(now: number, makeId: () => string = () => uuidv7(now)): NewCategory[] {
  const rows: NewCategory[] = [];
  const add = (list: DefaultCategory[], kind: CategoryKind) => {
    list.forEach((cat, i) => {
      const { emoji, name } = splitEmojiName(cat.raw);
      const id = makeId();
      const style = { emoji, icon: cat.icon, color: cat.color, kind, createdAt: now, updatedAt: now };
      rows.push({ id, parentId: null, name, shortName: cat.short ?? null, sortOrder: i, ...style });
      cat.subcategories.forEach((sub, j) => {
        rows.push({ id: makeId(), parentId: id, name: sub, sortOrder: j, ...style });
      });
    });
  };
  add(DEFAULT_EXPENSE_CATEGORIES, 'expense');
  add(DEFAULT_INCOME_CATEGORIES, 'income');
  return rows;
}

/**
 * Isi data awal bila masih kosong: kategori bawaan + aset Tunai.
 * Aman dipanggil berulang. Sinkron & atomik.
 * (Sementara dipanggil otomatis saat app dibuka; nanti diganti pilihan di Onboarding.)
 */
export function ensureDefaults(db: Db, now = Date.now()): { categories: number; assets: number } {
  return db.transaction((tx) => {
    let insertedCategories = 0;
    let insertedAssets = 0;
    const [{ value: catCount }] = tx.select({ value: count() }).from(categories).all();
    if (catCount === 0) {
      const rows = buildDefaultCategoryRows(now);
      tx.insert(categories).values(rows).run();
      insertedCategories = rows.length;
    }
    const [{ value: assetCount }] = tx.select({ value: count() }).from(assets).all();
    if (assetCount === 0) {
      const rows: NewAsset[] = DEFAULT_ASSETS.map((a, i) => ({
        id: uuidv7(now),
        name: a.name,
        type: a.type,
        sortOrder: i,
        createdAt: now,
        updatedAt: now,
      }));
      tx.insert(assets).values(rows).run();
      insertedAssets = rows.length;
    }
    return { categories: insertedCategories, assets: insertedAssets };
  });
}
