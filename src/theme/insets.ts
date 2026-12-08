import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Tinggi home indicator iPhone acuan desain (390×844). */
const DESIGN_BOTTOM_INSET = 34;

/**
 * Padding bawah untuk elemen yang menempel di tepi bawah (Bottom Nav, tombol sticky, sheet).
 * Nilai Figma sudah memperhitungkan home indicator 34pt, jadi:
 * - iOS: nilai desain + kelebihan inset di atas 34pt.
 * - Android: inset navigasi sistem + jarak napas (maks. 16dp). Tanpa jarak ini, baris paling bawah
 *   (mis. tombol bulan di sheet, label "Catat" di Bottom Nav) menempel ke area gesture dan mudah
 *   terpencet tak sengaja.
 */
const ANDROID_BREATHING = 16;

export function useBottomPadding(design: number): number {
  const { bottom } = useSafeAreaInsets();
  return Platform.OS === 'ios'
    ? design + Math.max(0, bottom - DESIGN_BOTTOM_INSET)
    : bottom + Math.min(design, ANDROID_BREATHING);
}
