import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Tinggi home indicator iPhone acuan desain (390×844). */
const DESIGN_BOTTOM_INSET = 34;

/**
 * Padding bawah untuk elemen yang menempel di tepi bawah (Bottom Nav, tombol sticky, sheet).
 * Nilai Figma sudah memperhitungkan home indicator 34pt, jadi:
 * - iOS: nilai desain + kelebihan inset di atas 34pt.
 * - Android: minimal setinggi navigasi sistem agar tidak tertutup.
 */
export function useBottomPadding(design: number): number {
  const { bottom } = useSafeAreaInsets();
  return Platform.OS === 'ios' ? design + Math.max(0, bottom - DESIGN_BOTTOM_INSET) : Math.max(design, bottom);
}
