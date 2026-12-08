/**
 * Grafik batang — Figma `Chart · Bulanan` (9:285) / `Chart · Harian` (9:639), 318×184:
 * label sumbu Y (Overline, kanan, lebar 32) · grid mulai x 40, plot y 8–158 (150) ·
 * sepasang batang (lebar min(14, (slot−6)/2), jarak 2, sudut atas 4) · label X di y 166 ·
 * tooltip gelap r10 di kiri batang terpilih, sejajar puncaknya.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';

import { formatAxis, formatTooltipAmount, niceScale, type BucketTotals } from './periods';

export type Series = 'income' | 'expense';
export type Selection = { index: number; series: Series };

const H = 184;
const PLOT_TOP = 8;
const PLOT_BOTTOM = 158;
const PLOT_H = PLOT_BOTTOM - PLOT_TOP;
const PLOT_X = 40;
const LABEL_W = 32;
const X_LABEL_Y = 166;
/** Figma: grafik 318 di kartu ber-isi 316 (melebar 2pt ke kanan). */
const OVERFLOW = 2;

/** Batang tertinggi di grafik (pilihan awal tooltip). */
export function tallest(buckets: BucketTotals[]): Selection | null {
  let best: Selection | null = null;
  let max = 0;
  buckets.forEach((b, index) => {
    if (b.income > max) [max, best] = [b.income, { index, series: 'income' }];
    if (b.expense > max) [max, best] = [b.expense, { index, series: 'expense' }];
  });
  return best;
}

type Props = {
  buckets: BucketTotals[];
  selected: Selection | null;
  onSelect: (s: Selection) => void;
  /** Satu seri saja (detail kategori): batang di tengah slot dengan warna kategori. */
  single?: { series: Series; color: string };
};

export function BarChart({ buckets, selected, onSelect, single }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [tip, setTip] = useState({ w: 0, h: 0 });

  const chartW = width + OVERFLOW;
  const n = Math.max(buckets.length, 1);
  const slot = (chartW - PLOT_X) / n;
  const barW = Math.max(2, Math.min(14, (slot - 6) / 2));
  const SERIES: Series[] = single ? [single.series] : ['income', 'expense'];
  const max = Math.max(0, ...buckets.map((b) => Math.max(...SERIES.map((s) => b[s]))));
  const scale = niceScale(max);
  const heightOf = (v: number) => (scale.top ? (v / scale.top) * PLOT_H : 0);
  const labelW = Math.max(slot, 30);
  /** Slot < 26pt (mis. 12 bulan di 390): label 1 huruf seperti canvas, tooltip tetap lengkap. */
  const useShort = slot < 26;
  const barX = (i: number, s: Series) =>
    PLOT_X + slot * i + slot / 2 + (single ? -barW / 2 : s === 'income' ? -1 - barW : 1);

  const sel = selected && buckets[selected.index] ? selected : null;
  const selBucket = sel ? buckets[sel.index] : null;
  const selValue = sel && selBucket ? selBucket[sel.series] : 0;

  // Posisi tooltip: kiri batang (jarak 8); bila tidak muat, kanan.
  let tipX = 0;
  let tipY = 0;
  if (sel && selValue > 0 && tip.w) {
    const x = barX(sel.index, sel.series);
    const top = PLOT_BOTTOM - heightOf(selValue);
    tipX = x - 8 - tip.w;
    if (tipX < 0) tipX = Math.min(x + barW + 8, chartW - tip.w);
    tipY = Math.min(Math.max(top, 0), PLOT_BOTTOM - tip.h);
  }

  return (
    <View style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <View style={{ width: chartW, height: H }}>
          {Array.from({ length: scale.steps + 1 }, (_, i) => {
            const y = PLOT_BOTTOM - (i * PLOT_H) / Math.max(scale.steps, 1);
            return (
              <View key={i} pointerEvents="none">
                <View style={[styles.grid, { top: y, left: PLOT_X, width: chartW - PLOT_X, backgroundColor: colors.chartGrid }]} />
                <AppText
                  variant="overline"
                  color="textSecondary"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[styles.yLabel, { top: y - 8 }]}>
                  {formatAxis(i * scale.step)}
                </AppText>
              </View>
            );
          })}

          {buckets.map((b, i) => (
            <View key={b.key} pointerEvents="none">
              {SERIES.map((s) => {
                const h = heightOf(b[s]);
                if (h <= 0) return null;
                return (
                  <View
                    key={s}
                    style={[
                      styles.bar,
                      {
                        left: barX(i, s),
                        top: PLOT_BOTTOM - h,
                        width: barW,
                        height: h,
                        borderTopLeftRadius: Math.min(4, barW / 2),
                        borderTopRightRadius: Math.min(4, barW / 2),
                        backgroundColor: single ? single.color : s === 'income' ? colors.chartIncome : colors.chartExpense,
                      },
                    ]}
                  />
                );
              })}
              <AppText
                variant="overline"
                color={sel?.index === i ? 'textPrimary' : 'textSecondary'}
                numberOfLines={1}
                // Label boleh sedikit lebih lebar dari slotnya (12 bulan di layar 390) agar tidak terpotong "…".
                style={[styles.xLabel, { left: PLOT_X + slot * i + slot / 2 - labelW / 2, width: labelW }]}>
                {useShort && b.short ? b.short : b.label}
              </AppText>
            </View>
          ))}

          {/* Area ketuk: separuh kiri = Masuk, kanan = Keluar (jatuh ke seri lain bila 0). */}
          {buckets.map((b, i) =>
            SERIES.map((s) => {
              const other: Series = s === 'income' ? 'expense' : 'income';
              const target: Series = single ? s : b[s] > 0 ? s : other;
              return (
                <Pressable
                  key={`${b.key}-${s}`}
                  onPress={() => onSelect({ index: i, series: target })}
                  accessibilityRole="button"
                  accessibilityLabel={`${b.tooltip}: masuk ${formatTooltipAmount(b.income)}, keluar ${formatTooltipAmount(b.expense)}`}
                  style={[
                    styles.hit,
                    single
                      ? { left: PLOT_X + slot * i, width: slot }
                      : { left: PLOT_X + slot * i + (s === 'income' ? 0 : slot / 2), width: slot / 2 },
                  ]}
                />
              );
            }),
          )}

          {sel && selBucket && selValue > 0 && (
            <View
              pointerEvents="none"
              onLayout={(e) => {
                const { width: w, height: h } = e.nativeEvent.layout;
                if (w !== tip.w || h !== tip.h) setTip({ w, h });
              }}
              style={[
                styles.tooltip,
                { backgroundColor: colors.textPrimary, left: tipX, top: tipY, opacity: tip.w ? 1 : 0 },
              ]}>
              <AppText variant="overline" color="textOnPrimary">
                {selBucket.tooltip}
              </AppText>
              <AppText variant="captionStrong" color="textOnPrimary">
                {sel.series === 'income' ? 'Masuk' : 'Keluar'} {formatTooltipAmount(selValue)}
              </AppText>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: H },
  grid: { position: 'absolute', height: 1 },
  yLabel: { position: 'absolute', left: 0, width: LABEL_W, textAlign: 'right' },
  bar: { position: 'absolute' },
  xLabel: { position: 'absolute', top: X_LABEL_Y, textAlign: 'center' },
  hit: { position: 'absolute', top: 0, height: H },
  tooltip: { position: 'absolute', borderRadius: 10, paddingVertical: 6, paddingHorizontal: 10 },
});
