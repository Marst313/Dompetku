/** Label, ikon & warna per jenis aset (layar Aset; tidak ada di Figma → palet kategori Figma). */
import type { IconName } from '@/components/Icon';
import type { AssetType } from '@/db/schema';
import type { CategoryColor } from '@/theme/tokens';

export const ASSET_TYPE_META: Record<AssetType, { label: string; icon: IconName; color: CategoryColor }> = {
  cash: { label: 'Tunai', icon: 'walletSm', color: 'green' },
  bank: { label: 'Bank', icon: 'bank', color: 'blue' },
  gold: { label: 'Emas', icon: 'coins', color: 'orange' },
  money_market: { label: 'Pasar Uang', icon: 'invest', color: 'teal' },
  stock: { label: 'Saham', icon: 'stock', color: 'purple' },
  other: { label: 'Lainnya', icon: 'other', color: 'slate' },
};

export const ASSET_TYPE_ORDER: AssetType[] = ['cash', 'bank', 'gold', 'money_market', 'stock', 'other'];

/** Kelompok di layar Aset. */
export const ASSET_GROUPS: { title: string; types: AssetType[] }[] = [
  { title: 'Kas & Bank', types: ['cash', 'bank'] },
  { title: 'Investasi', types: ['gold', 'money_market', 'stock'] },
  { title: 'Lainnya', types: ['other'] },
];
