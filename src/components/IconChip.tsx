import { View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { TINT_ALPHA, withAlpha } from '@/theme/tokens';

type Props = {
  icon: IconName;
  color: string;
  /**
   * Figma: 40 (tile, r12, ikon 20) · 44 (daftar, r14, ikon 22) · 48 (sheet, r14, ikon 24) · 36 (r10, ikon 18).
   * 32 (r9, ikon 16): baris ringkas Riwayat / detail.
   */
  size?: 32 | 36 | 40 | 44 | 48;
};

const SPEC = { 32: { r: 9, icon: 16 }, 36: { r: 10, icon: 18 }, 40: { r: 12, icon: 20 }, 44: { r: 14, icon: 22 }, 48: { r: 14, icon: 24 } } as const;

/** Kotak ikon berwarna — latar = warna yang sama @14%. */
export function IconChip({ icon, color, size = 40 }: Props) {
  const spec = SPEC[size];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: spec.r,
        backgroundColor: withAlpha(color, TINT_ALPHA),
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Icon name={icon} color={color} size={spec.icon} />
    </View>
  );
}
