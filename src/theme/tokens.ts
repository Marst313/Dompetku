/**
 * Design tokens Dompetku — disalin dari Figma Variables
 * (koleksi Theme/Light `VariableID:1:4–1:37`, Theme/Dark `1:41–1:74`; pasangan ID selisih 37).
 * Text styles disalin dari Figma (Plus Jakarta Sans). Jangan ubah nilai tanpa mengubah Figma.
 */
import { Platform, type TextStyle } from 'react-native';

export type ColorScheme = 'light' | 'dark';

const light = {
  /** bg/canvas — latar layar */
  canvas: '#F4F7F2',
  /** surface/card — kartu, bottom nav */
  card: '#FFFFFF',
  /** surface/chip — chip tidak aktif, tombol keypad, meta chip */
  chip: '#EAF3E6',
  /** bg/header — header hijau */
  header: '#2E7D32',
  /** surface/hero — kartu Total Aset */
  hero: '#CFEA8E',
  /** overlay/scrim — latar di belakang bottom sheet */
  scrim: 'rgba(11, 26, 16, 0.55)',
  /** border/subtle — garis & divider */
  border: '#DFE7DB',
  /** border/strong — chip outline, grabber sheet */
  borderStrong: '#B9C7B4',
  /** text/primary */
  textPrimary: '#15201A',
  /** text/secondary — juga ikon tidak aktif */
  textSecondary: '#5A6A5F',
  /** text/on-header */
  textOnHeader: '#FFFFFF',
  /** text/on-header-secondary */
  textOnHeaderSecondary: '#D5EAD6',
  /** text/on-hero — nominal di kartu Total Aset */
  textOnHero: '#14361A',
  /** text/on-hero-secondary */
  textOnHeroSecondary: '#3D5A2E',
  /** brand/primary — CTA, chip aktif, switch on, tab aktif */
  primary: '#2E7D32',
  /** text/on-primary */
  textOnPrimary: '#FFFFFF',
  /** brand/primary-soft — indikator tab aktif, tile terpilih */
  primarySoft: '#E3F1E2',
  /** status/expense */
  expense: '#C62828',
  /** status/income */
  income: '#2E7D32',
  /** chart/income */
  chartIncome: '#43A047',
  /** chart/expense */
  chartExpense: '#E8705A',
  /** chart/grid */
  chartGrid: '#E4EAE1',
  /** Shadow FAB (`#1A591F` 30%), sama di kedua tema */
  fabShadow: 'rgba(26, 89, 31, 0.30)',
};

export type ThemeColors = typeof light;

const dark: ThemeColors = {
  canvas: '#0D1310',
  card: '#17201A',
  chip: '#203026',
  header: '#13261A',
  hero: '#284A1F',
  scrim: 'rgba(0, 0, 0, 0.55)',
  border: '#2A3A2F',
  borderStrong: '#3E5244',
  textPrimary: '#EAF2EC',
  textSecondary: '#A3B4A8',
  textOnHeader: '#EAF5EC',
  textOnHeaderSecondary: '#9DBBA4',
  textOnHero: '#E6F6D6',
  textOnHeroSecondary: '#B5CFA5',
  primary: '#6BC46F',
  textOnPrimary: '#0A1F0D',
  primarySoft: '#1E3A22',
  expense: '#FF8A80',
  income: '#81C784',
  chartIncome: '#81C784',
  chartExpense: '#FF8F78',
  chartGrid: '#26332A',
  fabShadow: 'rgba(26, 89, 31, 0.30)',
};

export const palette: Record<ColorScheme, ThemeColors> = { light, dark };

/**
 * Warna kategori (ikon & arc grafik). Latar IconChip = warna yang sama dengan alpha 14%.
 */
export const CATEGORY_COLORS = ['orange', 'blue', 'purple', 'teal', 'pink', 'green', 'slate', 'brown'] as const;
export type CategoryColor = (typeof CATEGORY_COLORS)[number];

export const categoryPalette: Record<ColorScheme, Record<CategoryColor, string>> = {
  light: {
    orange: '#D35400',
    blue: '#1565C0',
    purple: '#7B1FA2',
    teal: '#00796B',
    pink: '#C2185B',
    green: '#2E7D32',
    slate: '#546E7A',
    brown: '#795548',
  },
  dark: {
    orange: '#FFB74D',
    blue: '#64B5F6',
    purple: '#CE93D8',
    teal: '#4DB6AC',
    pink: '#F48FB1',
    green: '#81C784',
    slate: '#B0BEC5',
    brown: '#BCAAA4',
  },
};

/** Alpha latar IconChip & highlight (Figma: warna token @ 14%). */
export const TINT_ALPHA = 0.14;

/** `#RRGGBB` + alpha → `rgba(...)`. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Nama family per bobot (dimuat dengan `useFonts`, lihat `src/theme/fonts.ts`). */
export const fontFamily = {
  400: 'PlusJakartaSans_400Regular',
  500: 'PlusJakartaSans_500Medium',
  600: 'PlusJakartaSans_600SemiBold',
  700: 'PlusJakartaSans_700Bold',
  800: 'PlusJakartaSans_800ExtraBold',
} as const;

/**
 * iOS mengukur tinggi teks sedikit di atas lineHeight (galat float) lalu membulatkannya
 * KE ATAS ke grid piksel: 16 → 16,33pt, 42 → 42,33pt. Selisih kecil ini menumpuk ke bawah layar.
 * Dikurangi 0,01pt agar tinggi baris tepat sama dengan Figma (terukur di simulator).
 */
const IOS_LINE_HEIGHT_FIX = Platform.OS === 'ios' ? 0.01 : 0;

const t = (weight: keyof typeof fontFamily, fontSize: number, lineHeight: number, letterSpacing = 0): TextStyle => ({
  fontFamily: fontFamily[weight],
  fontSize,
  lineHeight: lineHeight - IOS_LINE_HEIGHT_FIX,
  letterSpacing,
});

/** Text styles Figma. Nama kunci = nama style di Figma. */
export const typography = {
  /** Display/Amount XL — 34/42 ExtraBold, -0.5 */
  displayXL: t(800, 34, 42, -0.5),
  /** Title/Screen — 20/28 Bold */
  title: t(700, 20, 28),
  /** Heading/Section — 17/24 Bold */
  heading: t(700, 17, 24),
  /** Body/Strong — 16/24 SemiBold */
  bodyStrong: t(600, 16, 24),
  /** Label/Medium — 14/20 SemiBold */
  labelMedium: t(600, 14, 20),
  /** Label/Regular — 14/20 Medium */
  labelRegular: t(500, 14, 20),
  /** Caption/Default — 13/18 Regular */
  caption: t(400, 13, 18),
  /** Caption/Strong — 13/18 SemiBold */
  captionStrong: t(600, 13, 18),
  /** Overline — 12/16 SemiBold, +0.2 */
  overline: t(600, 12, 16, 0.2),
} satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;

/** Grid 4/8 pt (§10.3). */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  /** padding horizontal layar */
  screen: 20,
  /** jarak antar seksi */
  section: 24,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  card: 16,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;
