/**
 * Ringkasan aset untuk layar Aset & Beranda (§7 AssetService.listWithBalance / summary).
 * Saldo aset emas yang ditampilkan = nilai emas kini (gram × buyback) bila harga & gram ada (§8.1);
 * selain itu saldo Rupiah-nya.
 */
import type { GoldPrice } from '@/db/schema';
import type { Db } from '@/db/types';
import { listAssetsWithBalance, type AssetWithBalance } from '@/repositories/assets';
import { goldHolding, latestGoldPrice, valuate, type GoldHolding, type GoldValuation } from '@/services/gold';

export type AssetView = AssetWithBalance & {
  /** Saldo yang ditampilkan & dijumlah ke Total Aset. */
  display: number;
  gold?: { holding: GoldHolding; valuation: GoldValuation | null };
};

export type AssetOverview = { items: AssetView[]; total: number; count: number; price: GoldPrice | null };

export function assetOverview(db: Db): AssetOverview {
  const price = latestGoldPrice(db);
  const items: AssetView[] = listAssetsWithBalance(db).map((a) => {
    if (a.type !== 'gold') return { ...a, display: a.balance };
    const holding = goldHolding(db, a.id);
    const valuation = price && holding.milligrams > 0 ? valuate(holding, price.buybackPricePerGram) : null;
    return { ...a, display: valuation ? valuation.value : a.balance, gold: { holding, valuation } };
  });
  const active = items.filter((a) => !a.isArchived);
  return { items, total: active.reduce((s, a) => s + a.display, 0), count: active.length, price };
}

/** Tabel yang memengaruhi ringkasan aset (untuk `useDbQuery`). */
export const ASSET_TABLES = ['assets', 'transactions', 'gold_lots', 'gold_prices'] as const;
