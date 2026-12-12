import { and, asc, eq, inArray, isNull, or, sql } from 'drizzle-orm';

import { categories, type Category, type CategoryKind } from '@/db/schema';
import type { Db } from '@/db/types';
import { MAX_NAME, MAX_SHORT } from '@/lib/limits';
import { uuidv7 } from '@/lib/uuid';

export type CategoryNode = Category & { children: Category[] };

export class CategoryError extends Error {}

/**
 * Query kategori aktif (induk & sub) untuk satu jenis.
 * `keep`: id yang tetap disertakan walau diarsipkan (kategori transaksi yang sedang diubah).
 */
export function activeCategoriesQuery(db: Db, kind: CategoryKind, keep: string[] = []) {
  const visible = keep.length
    ? or(eq(categories.isArchived, false), inArray(categories.id, keep))
    : eq(categories.isArchived, false);
  return db
    .select()
    .from(categories)
    .where(and(eq(categories.kind, kind), visible, isNull(categories.deletedAt)))
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

/** Susun baris datar menjadi pohon induk → sub, urut `sort_order`. */
export function buildCategoryTree(rows: Category[]): CategoryNode[] {
  const roots = rows.filter((r) => r.parentId === null).map((r) => ({ ...r, children: [] as Category[] }));
  const byId = new Map(roots.map((r) => [r.id, r]));
  for (const r of rows) {
    if (r.parentId) byId.get(r.parentId)?.children.push(r);
  }
  return roots;
}

/** Label tile: label pendek bila ada, selain itu nama. */
export const categoryLabel = (c: Pick<Category, 'name' | 'shortName'>) => c.shortName || c.name;

/** Tambah sub kategori; ikon, warna, emoji & jenis mengikuti induknya. */
export function createSubcategory(db: Db, parentId: string, rawName: string, now = Date.now()): Category {
  const name = rawName.trim().replace(/\s+/g, ' ');
  if (!name) throw new CategoryError('Nama sub kategori belum diisi');
  if (name.length > MAX_NAME) throw new CategoryError(`Nama sub kategori maksimal ${MAX_NAME} karakter`);

  return db.transaction((tx) => {
    const parent = tx.select().from(categories).where(eq(categories.id, parentId)).get();
    if (!parent || parent.parentId !== null) throw new CategoryError('Kategori induk tidak ditemukan');

    const existing = tx
      .select({ id: categories.id, deletedAt: categories.deletedAt })
      .from(categories)
      .where(and(eq(categories.parentId, parentId), sql`lower(${categories.name}) = lower(${name})`))
      .get();
    if (existing && existing.deletedAt === null) {
      throw new CategoryError(`Sub kategori "${name}" sudah ada`);
    }

    const [{ next }] = tx
      .select({ next: sql<number>`coalesce(max(${categories.sortOrder}), -1) + 1` })
      .from(categories)
      .where(eq(categories.parentId, parentId))
      .all();

    const row = {
      id: uuidv7(now),
      parentId,
      name,
      shortName: null,
      emoji: parent.emoji,
      icon: parent.icon,
      color: parent.color,
      kind: parent.kind,
      isArchived: false,
      sortOrder: next,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    } satisfies Category;

    if (existing) {
      // Pernah dihapus (soft delete) → hidupkan lagi agar tidak bentrok index unik.
      tx.update(categories).set({ ...row, id: existing.id }).where(eq(categories.id, existing.id)).run();
      return { ...row, id: existing.id };
    }
    tx.insert(categories).values(row).run();
    return row;
  });
}

// ── Kelola kategori (06 → Kelola) ──────────────────────────────────────────

const cleanName = (raw: string) => raw.trim().replace(/\s+/g, ' ');

export type ManagedCategory = Category & { subCount: number };

/** Semua kategori induk satu jenis (aktif dulu sesuai urutan, lalu arsip) + jumlah sub aktif. */
export function listManagedCategories(db: Db, kind: CategoryKind): ManagedCategory[] {
  const rows = db
    .select()
    .from(categories)
    .where(and(eq(categories.kind, kind), isNull(categories.deletedAt)))
    .orderBy(asc(categories.sortOrder), asc(categories.name))
    .all();
  const subs = new Map<string, number>();
  for (const r of rows) {
    if (r.parentId && !r.isArchived) subs.set(r.parentId, (subs.get(r.parentId) ?? 0) + 1);
  }
  const roots = rows.filter((r) => r.parentId === null).map((r) => ({ ...r, subCount: subs.get(r.id) ?? 0 }));
  return [...roots.filter((r) => !r.isArchived), ...roots.filter((r) => r.isArchived)];
}

/** Kategori induk + semua sub (termasuk arsip) untuk form ubah. */
export function getCategoryWithSubs(db: Db, id: string): CategoryNode | null {
  const root = db
    .select()
    .from(categories)
    .where(and(eq(categories.id, id), isNull(categories.parentId), isNull(categories.deletedAt)))
    .get();
  if (!root) return null;
  const children = db
    .select()
    .from(categories)
    .where(and(eq(categories.parentId, id), isNull(categories.deletedAt)))
    .orderBy(asc(categories.sortOrder), asc(categories.name))
    .all();
  return { ...root, children };
}

export type SubDraft = { id?: string; name: string; isArchived: boolean };

export type CategoryDraft = {
  id?: string;
  kind: CategoryKind;
  name: string;
  /** Label tile opsional; kosong = pakai nama. */
  shortName: string;
  icon: string;
  color: string;
  /** Urutan = urutan sub di form. */
  subs: SubDraft[];
};

/** Simpan kategori baru / perubahan kategori beserta sub-nya dalam satu transaksi DB. */
export function saveCategory(db: Db, draft: CategoryDraft, now = Date.now()): string {
  const name = cleanName(draft.name);
  const shortName = cleanName(draft.shortName);
  if (!name) throw new CategoryError('Nama kategori belum diisi');
  if (name.length > MAX_NAME) throw new CategoryError(`Nama kategori maksimal ${MAX_NAME} karakter`);
  if (shortName.length > MAX_SHORT) throw new CategoryError(`Label tile maksimal ${MAX_SHORT} karakter`);

  const subs = draft.subs.map((s) => ({ ...s, name: cleanName(s.name) }));
  const seen = new Set<string>();
  for (const s of subs) {
    if (!s.name) throw new CategoryError('Nama sub kategori belum diisi');
    if (s.name.length > MAX_NAME) throw new CategoryError(`Nama sub kategori maksimal ${MAX_NAME} karakter`);
    const key = s.name.toLowerCase();
    if (seen.has(key)) throw new CategoryError(`Sub kategori "${s.name}" dobel`);
    seen.add(key);
  }

  return db.transaction((tx) => {
    const clash = tx
      .select({ id: categories.id, isArchived: categories.isArchived, deletedAt: categories.deletedAt })
      .from(categories)
      .where(
        and(
          eq(categories.kind, draft.kind),
          isNull(categories.parentId),
          sql`lower(${categories.name}) = lower(${name})`,
        ),
      )
      .get();
    if (clash && clash.id !== draft.id && clash.deletedAt === null) {
      throw new CategoryError(
        clash.isArchived ? `Kategori "${name}" sudah ada di arsip. Pulihkan saja.` : `Kategori "${name}" sudah ada`,
      );
    }

    let id = draft.id;
    const style = { icon: draft.icon, color: draft.color };
    if (id) {
      const current = tx.select().from(categories).where(eq(categories.id, id)).get();
      if (!current || current.parentId !== null) throw new CategoryError('Kategori tidak ditemukan');
      tx.update(categories)
        .set({ name, shortName: shortName || null, ...style, updatedAt: now })
        .where(eq(categories.id, id))
        .run();
    } else {
      const [{ next }] = tx
        .select({ next: sql<number>`coalesce(max(${categories.sortOrder}), -1) + 1` })
        .from(categories)
        .where(and(eq(categories.kind, draft.kind), isNull(categories.parentId)))
        .all();
      id = uuidv7(now);
      if (clash) {
        // Bekas kategori terhapus (soft delete) memegang nama ini → hidupkan ulang barisnya.
        id = clash.id;
        tx.update(categories)
          .set({ name, shortName: shortName || null, ...style, isArchived: false, sortOrder: next, updatedAt: now, deletedAt: null })
          .where(eq(categories.id, id))
          .run();
      } else {
        tx.insert(categories)
          .values({
            id,
            parentId: null,
            name,
            shortName: shortName || null,
            ...style,
            kind: draft.kind,
            sortOrder: next,
            createdAt: now,
            updatedAt: now,
          })
          .run();
      }
    }

    // Sub kategori: ikuti gaya induk; urutan = urutan form.
    const existing = tx.select().from(categories).where(eq(categories.parentId, id)).all();
    const byId = new Map(existing.map((e) => [e.id, e]));
    const byName = new Map(existing.map((e) => [e.name.toLowerCase(), e]));
    const parentEmoji = tx.select({ emoji: categories.emoji }).from(categories).where(eq(categories.id, id)).get()!.emoji;
    const keep = new Set<string>();

    // Lepas dulu nama yang akan dipakai baris lain agar ganti/tukar nama (A↔B) tidak bentrok index unik.
    const formIds = new Set(subs.flatMap((s) => (s.id && byId.has(s.id) ? [s.id] : [])));
    const renamedTo = new Set(
      subs.filter((s) => s.id && byId.get(s.id) && byId.get(s.id)!.name !== s.name).map((s) => s.name.toLowerCase()),
    );
    for (const e of existing) {
      const renamed = formIds.has(e.id) && subs.find((s) => s.id === e.id)!.name !== e.name;
      const blocking = !formIds.has(e.id) && renamedTo.has(e.name.toLowerCase());
      if (renamed || blocking) {
        tx.update(categories).set({ name: `\u0000${e.id}` }).where(eq(categories.id, e.id)).run();
      }
    }

    subs.forEach((s, i) => {
      // Sub baru dengan nama bekas sub lama (arsip/terhapus) → pakai ulang barisnya.
      const row = s.id ? byId.get(s.id) : byName.get(s.name.toLowerCase());
      const values = {
        name: s.name,
        isArchived: s.isArchived,
        sortOrder: i,
        ...style,
        kind: draft.kind,
        updatedAt: now,
        deletedAt: null,
      };
      if (row && !keep.has(row.id)) {
        keep.add(row.id);
        tx.update(categories).set(values).where(eq(categories.id, row.id)).run();
      } else {
        const subId = uuidv7(now);
        keep.add(subId);
        tx.insert(categories)
          .values({ id: subId, parentId: id, shortName: null, emoji: parentEmoji, createdAt: now, ...values })
          .run();
      }
    });

    // Sub yang dihapus dari form tapi masih dipakai transaksi → arsipkan (bukan hapus).
    for (const e of existing) {
      if (!keep.has(e.id) && e.deletedAt === null && !e.isArchived) {
        tx.update(categories).set({ isArchived: true, updatedAt: now }).where(eq(categories.id, e.id)).run();
      }
    }
    return id;
  });
}

/** Arsipkan / pulihkan kategori induk. Kategori aktif terakhir satu jenis tidak bisa diarsipkan. */
export function setCategoryArchived(db: Db, id: string, archived: boolean, now = Date.now()): void {
  db.transaction((tx) => {
    const row = tx.select().from(categories).where(eq(categories.id, id)).get();
    if (!row || row.parentId !== null) throw new CategoryError('Kategori tidak ditemukan');
    if (archived) {
      const [{ n }] = tx
        .select({ n: sql<number>`count(*)` })
        .from(categories)
        .where(
          and(
            eq(categories.kind, row.kind),
            isNull(categories.parentId),
            eq(categories.isArchived, false),
            isNull(categories.deletedAt),
          ),
        )
        .all();
      if (n <= 1) throw new CategoryError('Sisakan minimal satu kategori aktif');
    }
    // `sort_order` dibiarkan: dipulihkan = kembali ke posisi semula (juga untuk Urungkan).
    tx.update(categories).set({ isArchived: archived, updatedAt: now }).where(eq(categories.id, id)).run();
  });
}

/** Simpan urutan kategori induk (urutan tile di Tambah Transaksi). */
export function reorderCategories(db: Db, ids: string[], now = Date.now()): void {
  db.transaction((tx) => {
    ids.forEach((id, i) => {
      tx.update(categories)
        .set({ sortOrder: i, updatedAt: now })
        .where(and(eq(categories.id, id), isNull(categories.parentId)))
        .run();
    });
  });
}
