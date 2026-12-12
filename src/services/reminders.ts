/** Sumber pengingat (lonceng): harga emas belum diisi/usang (§8.5) & catatan emas perlu dilengkapi (§15.1). */
import type { IconName } from '@/components/Icon';
import { sql } from 'drizzle-orm';

import type { Db } from '@/db/types';
import { DAY_MS, formatDateShort } from '@/lib/date';
import { formatNumber } from '@/lib/money';
import { BACKUP_REMIND_AFTER_MS, lastBackupAt } from '@/services/backup';
import { goldHolding, incompleteLotCount, isPriceStale, latestGoldPrice, priceDayStart, primaryGoldAsset } from '@/services/gold';

export type Reminder = {
  key: string;
  icon: IconName;
  title: string;
  message: string;
  target: { kind: 'asset'; assetId: string } | { kind: 'settings' };
};

export function buildReminders(db: Db, now: number): Reminder[] {
  const out: Reminder[] = [];
  // Backup > 30 hari (§11). Backup manual → hanya diingatkan bila sudah ada data.
  const last = lastBackupAt(db);
  const hasData = !!db.get<{ n: number }>(sql`SELECT count(*) AS n FROM transactions WHERE deleted_at IS NULL`)?.n;
  if (hasData && (last === null || now - last > BACKUP_REMIND_AFTER_MS)) {
    out.push({
      key: 'backup',
      icon: 'archive',
      title: last === null ? 'Belum pernah backup' : `Backup terakhir ${Math.floor((now - last) / DAY_MS)} hari lalu`,
      message: 'Data hanya ada di HP ini. Buat backup lalu simpan salinannya ke Drive/Files.',
      target: { kind: 'settings' },
    });
  }
  const gold = primaryGoldAsset(db);
  if (!gold) return out;
  const holding = goldHolding(db, gold.id);
  const price = latestGoldPrice(db);
  if (holding.milligrams > 0 && (!price || isPriceStale(price, now))) {
    out.push({
      key: 'gold-price',
      icon: 'coins',
      title: price ? 'Harga emas sudah usang' : 'Harga emas belum diisi',
      message: price
        ? `Harga buyback terakhir per ${formatDateShort(priceDayStart(price))}. Perbarui dari aplikasi Pegadaian Digital.`
        : 'Isi harga buyback agar nilai emas di Total Aset sesuai harga kini.',
      target: { kind: 'asset', assetId: gold.id },
    });
  }
  const incomplete = incompleteLotCount(db);
  if (incomplete > 0) {
    out.push({
      key: 'gold-lots',
      icon: 'alert',
      title: `${formatNumber(incomplete)} catatan emas perlu dilengkapi`,
      message: 'Dari impor Excel: ada Rupiah tanpa gram atau gram tanpa Rupiah.',
      target: { kind: 'asset', assetId: gold.id },
    });
  }
  return out;
}

