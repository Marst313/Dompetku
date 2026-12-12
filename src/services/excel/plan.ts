/**
 * Rencana impor (§8.6 langkah 3–4): cocokkan nama ke aset/kategori, tentukan jenis,
 * pasangkan baris emas Rp↔gram (§15.1), dan tandai duplikat. Hanya MEMBACA database.
 */
import { and, eq, isNull } from 'drizzle-orm';

import { assets, categories, goldLots, transactions, type AssetType, type CategoryKind, type TransactionType } from '@/db/schema';
import type { Db } from '@/db/types';
import { dayKey } from '@/lib/date';
import { MAX_AMOUNT, MAX_MILLIGRAMS } from '@/lib/limits';
import { splitEmojiName } from '@/lib/emoji';
import { hash53 } from '@/lib/hash';
import { guessAssetType } from '@/repositories/assets';

import { ADJUSTMENT_CATEGORY, GOLD_ASSET_NAME, GOLD_CORRECTION_NOTE, GOLD_GRAM_NAME, sameName, TYPE_LABELS } from './format';
import type { ParseResult, RawRow, RowError } from './parse';

/** Referensi ke entitas yang sudah ada (`id`) atau akan dibuat (`new:…`). */
export type Ref = string;

export type NewAssetPlan = { ref: Ref; name: string; type: AssetType };
export type NewCategoryPlan = { ref: Ref; name: string; emoji: string; kind: CategoryKind; parentRef: Ref | null };

export type PlannedTx = {
  row: number;
  type: TransactionType;
  assetRef: Ref;
  toAssetRef: Ref | null;
  categoryRef: Ref | null;
  subcategoryRef: Ref | null;
  amount: number;
  note: string;
  description: string;
  flagged: boolean;
  occurredAt: number;
  dedupeHash: string;
};

export type PlannedGoldLot = {
  rows: number[];
  assetRef: Ref;
  side: 'buy' | 'sell';
  occurredAt: number;
  amount: number;
  milligrams: number;
  note: string;
  /** Baris transaksi Rupiah terkait (untuk mengisi transaction_id). */
  txRow: number | null;
};

export type ImportPlan = {
  fileName: string;
  totalRows: number;
  transactions: PlannedTx[];
  goldLots: PlannedGoldLot[];
  errors: RowError[];
  /** Nomor baris yang sudah ada di database (dilewati). */
  duplicates: number[];
  newAssets: NewAssetPlan[];
  newCategories: NewCategoryPlan[];
  counts: Record<TransactionType, number>;
  /** Lot emas yang Rp atau gramnya belum diketahui. */
  needsCompletion: number;
};

export type PlanOptions = { fileName: string; autoMatch: boolean };

/** Kunci duplikat (§8.6): tanggal | aset | nominal | jenis | catatan. */
export function dedupeHash(occurredAt: number, assetName: string, amount: number, type: TransactionType, note: string) {
  // Detik (bukan milidetik): Excel hanya menyimpan sampai detik, jadi ekspor → impor ulang tetap dikenali duplikat.
  return hash53(`${Math.floor(occurredAt / 1000)}|${assetName.trim().toLowerCase()}|${amount}|${type}|${note.trim().toLowerCase()}`);
}

const typeFromLabel = (label: RawRow['typeLabel']): 'expense' | 'income' | 'transfer' =>
  label === TYPE_LABELS.expense ? 'expense' : label === TYPE_LABELS.income ? 'income' : 'transfer';

export function planImport(db: Db, parsed: ParseResult, opts: PlanOptions): ImportPlan {
  const errors: RowError[] = [...parsed.errors];
  const fail = (row: number, message: string) => errors.push({ row, message: `Baris ${row}: ${message}` });

  // ── data yang sudah ada ──
  const existingAssets = db.select().from(assets).where(isNull(assets.deletedAt)).all();
  const existingCats = db.select().from(categories).where(isNull(categories.deletedAt)).all();
  const newAssets: NewAssetPlan[] = [];
  const newCategories: NewCategoryPlan[] = [];

  const assetType = (ref: Ref): AssetType | undefined =>
    existingAssets.find((a) => a.id === ref)?.type ?? newAssets.find((a) => a.ref === ref)?.type;

  /** Cari / rencanakan aset. null = tidak ada dan pencocokan otomatis mati. */
  const assetRef = (name: string): Ref | null => {
    const found = existingAssets.find((a) => sameName(a.name, name)) ?? newAssets.find((a) => sameName(a.name, name));
    if (found) return 'id' in found ? found.id : found.ref;
    if (!opts.autoMatch) return null;
    const plan = { ref: `new:asset:${name.toLowerCase()}`, name, type: guessAssetType(name) };
    newAssets.push(plan);
    return plan.ref;
  };

  /** Aset emas (Rupiah) tempat lot gram dicatat: aset bertipe emas pertama, atau "Emas" baru. */
  const goldAssetRef = (): Ref | null => {
    const g = existingAssets.find((a) => a.type === 'gold' && !sameName(a.name, GOLD_GRAM_NAME));
    if (g) return g.id;
    const planned = newAssets.find((a) => a.type === 'gold');
    if (planned) return planned.ref;
    if (!opts.autoMatch) return null;
    const plan = { ref: `new:asset:${GOLD_ASSET_NAME.toLowerCase()}`, name: GOLD_ASSET_NAME, type: 'gold' as const };
    newAssets.push(plan);
    return plan.ref;
  };

  const categoryRef = (raw: string, kind: CategoryKind): Ref | null => {
    const { name, emoji } = splitEmojiName(raw);
    const found =
      existingCats.find((c) => c.parentId === null && c.kind === kind && sameName(c.name, name)) ??
      newCategories.find((c) => c.parentRef === null && c.kind === kind && sameName(c.name, name));
    if (found) return 'id' in found ? found.id : found.ref;
    if (!opts.autoMatch) return null;
    const plan = { ref: `new:cat:${kind}:${name.toLowerCase()}`, name, emoji, kind, parentRef: null };
    newCategories.push(plan);
    return plan.ref;
  };

  const subcategoryRef = (parent: Ref, name: string, kind: CategoryKind): Ref | null => {
    const found =
      existingCats.find((c) => c.parentId === parent && sameName(c.name, name)) ??
      newCategories.find((c) => c.parentRef === parent && sameName(c.name, name));
    if (found) return 'id' in found ? found.id : found.ref;
    if (!opts.autoMatch) return null;
    const parentPlan = existingCats.find((c) => c.id === parent) ?? newCategories.find((c) => c.ref === parent);
    const plan = {
      ref: `new:sub:${parent}:${name.toLowerCase()}`,
      name,
      emoji: parentPlan?.emoji ?? '📦',
      kind,
      parentRef: parent,
    };
    newCategories.push(plan);
    return plan.ref;
  };

  // ── duplikat: hash transaksi yang sudah ada (aktif) ──
  const existingHashes = new Set(
    db
      .select({
        occurredAt: transactions.occurredAt,
        amount: transactions.amount,
        type: transactions.type,
        note: transactions.note,
        assetName: assets.name,
      })
      .from(transactions)
      .innerJoin(assets, eq(assets.id, transactions.assetId))
      .where(isNull(transactions.deletedAt))
      .all()
      .map((t) => dedupeHash(t.occurredAt, t.assetName, t.amount, t.type, t.note)),
  );
  // Lot berpasangan disimpan dengan jam baris Rupiah-nya, yang bisa beda beberapa detik/menit dari
  // baris gram → duplikat gram dicocokkan per HARI (WIB) + gram + sisi, bukan jam persis.
  const gramKey = (occurredAt: number, mg: number, side: string) => `${dayKey(occurredAt)}|${mg}|${side}`;
  const existingGramLots = new Set(
    db
      .select({ occurredAt: goldLots.occurredAt, mg: goldLots.milligrams, side: goldLots.side })
      .from(goldLots)
      .where(and(isNull(goldLots.deletedAt)))
      .all()
      .filter((l) => l.mg > 0)
      .map((l) => gramKey(l.occurredAt, l.mg, l.side)),
  );

  const planned: PlannedTx[] = [];
  const rupiahLots: PlannedGoldLot[] = [];
  const gramLots: PlannedGoldLot[] = [];
  const duplicates: number[] = [];

  for (const r of parsed.rows) {
    const kind = typeFromLabel(r.typeLabel);

    // ── baris gram emas (§15.1): bukan transaksi Rupiah ──
    if (sameName(r.asset, GOLD_GRAM_NAME) || sameName(r.category, GOLD_GRAM_NAME)) {
      const milligrams = Math.round(r.value * 1000);
      if (milligrams > MAX_MILLIGRAMS) {
        fail(r.row, 'jumlah gram terlalu besar');
        continue;
      }
      // Gram masuk: pendapatan ke "Emas Per Gram" atau transfer ke "Emas Per Gram". Keluar: lainnya.
      const side: 'buy' | 'sell' =
        sameName(r.category, GOLD_GRAM_NAME) || (sameName(r.asset, GOLD_GRAM_NAME) && kind === 'income') ? 'buy' : 'sell';
      if (existingGramLots.has(gramKey(r.occurredAt, milligrams, side))) {
        duplicates.push(r.row);
        continue;
      }
      const goldRef = goldAssetRef();
      if (!goldRef) {
        fail(r.row, `aset emas belum ada (baris gram “${GOLD_GRAM_NAME}”)`);
        continue;
      }
      gramLots.push({
        rows: [r.row],
        assetRef: goldRef,
        side,
        occurredAt: r.occurredAt,
        amount: 0,
        milligrams,
        note: r.note,
        txRow: null,
      });
      continue;
    }

    const aRef = assetRef(r.asset);
    if (!aRef) {
      fail(r.row, `aset “${r.asset}” belum ada`);
      continue;
    }
    const amount = Math.round(r.value);
    if (amount <= 0) {
      fail(r.row, 'IDR harus lebih dari 0');
      continue;
    }
    if (amount > MAX_AMOUNT) {
      fail(r.row, 'IDR terlalu besar');
      continue;
    }
    const isGoldAsset = assetType(aRef) === 'gold';

    let type: TransactionType = kind;
    let signed = amount;
    let toRef: Ref | null = null;
    let catRef: Ref | null = null;
    let subRef: Ref | null = null;

    if (kind !== 'transfer' && sameName(r.category, ADJUSTMENT_CATEGORY)) {
      type = 'adjustment';
      signed = kind === 'expense' ? -amount : amount;
    } else if (kind === 'income' && isGoldAsset) {
      // Keputusan: pendapatan ke aset emas = saldo awal emas (bukan pemasukan di Statistik).
      type = 'adjustment';
    } else if (kind === 'transfer') {
      toRef = assetRef(r.category);
      if (!toRef) {
        fail(r.row, `aset tujuan “${r.category}” belum ada`);
        continue;
      }
      if (toRef === aRef) {
        fail(r.row, 'aset tujuan sama dengan aset asal');
        continue;
      }
    } else {
      catRef = categoryRef(r.category, kind);
      if (!catRef) {
        fail(r.row, `kategori “${splitEmojiName(r.category).name}” belum ada`);
        continue;
      }
      if (r.subcategory) {
        subRef = subcategoryRef(catRef, r.subcategory, kind);
        if (!subRef) {
          fail(r.row, `sub kategori “${r.subcategory}” belum ada`);
          continue;
        }
      }
    }

    const hash = dedupeHash(r.occurredAt, r.asset, signed, type, r.note);
    if (existingHashes.has(hash)) {
      duplicates.push(r.row);
      continue;
    }

    planned.push({
      row: r.row,
      type,
      assetRef: aRef,
      toAssetRef: toRef,
      categoryRef: catRef,
      subcategoryRef: subRef,
      amount: signed,
      note: r.note,
      description: r.description,
      flagged: r.flagged,
      occurredAt: r.occurredAt,
      dedupeHash: hash,
    });

    // ── lot emas sisi Rupiah ──
    const toGold = toRef !== null && assetType(toRef) === 'gold';
    if (toGold || (isGoldAsset && type === 'transfer') || (isGoldAsset && type === 'adjustment' && signed > 0)) {
      rupiahLots.push({
        rows: [r.row],
        assetRef: toGold ? toRef! : aRef,
        side: toGold || type === 'adjustment' ? 'buy' : 'sell',
        occurredAt: r.occurredAt,
        amount: Math.abs(signed),
        milligrams: 0,
        note: r.note,
        txRow: r.row,
      });
    }
  }

  // ── pasangkan gram ↔ Rupiah di hari & sisi yang sama (§15.1) ──
  const lots: PlannedGoldLot[] = [];
  const used = new Set<PlannedGoldLot>();
  for (const g of gramLots) {
    const match = rupiahLots.find(
      (rl) => !used.has(rl) && rl.side === g.side && dayKey(rl.occurredAt) === dayKey(g.occurredAt),
    );
    if (match) {
      used.add(match);
      lots.push({
        ...match,
        rows: [...match.rows, ...g.rows].sort((a, b) => a - b),
        milligrams: g.milligrams,
        note: match.note || g.note,
      });
    } else lots.push(g);
  }
  lots.push(...rupiahLots.filter((rl) => !used.has(rl)));
  lots.sort((a, b) => a.occurredAt - b.occurredAt);

  const counts: Record<TransactionType, number> = { expense: 0, income: 0, transfer: 0, adjustment: 0 };
  planned.forEach((t) => counts[t.type]++);
  errors.sort((a, b) => a.row - b.row);

  return {
    fileName: opts.fileName,
    totalRows: parsed.totalRows,
    transactions: planned,
    goldLots: lots,
    errors,
    duplicates,
    newAssets,
    newCategories,
    counts,
    needsCompletion: lots.filter((l) => (l.amount === 0 || l.milligrams === 0) && !isCorrection(l)).length,
  };
}

/** Lot koreksi saldo gram hasil ekspor Dompetku (bukan "perlu dilengkapi"). */
export const isCorrection = (l: Pick<PlannedGoldLot, 'amount' | 'note'>) => l.amount === 0 && l.note === GOLD_CORRECTION_NOTE;

/** Baris yang akan masuk (transaksi + baris gram). */
export function validRowCount(plan: ImportPlan): number {
  const rows = new Set<number>();
  plan.transactions.forEach((t) => rows.add(t.row));
  plan.goldLots.forEach((l) => l.rows.forEach((r) => rows.add(r)));
  return rows.size;
}
