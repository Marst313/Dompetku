/**
 * Kartu donat — Figma `Card · Donut` (10:409): r20, pad 16, gap 16.
 * Donat 150 (lubang 66%), busur searah jarum jam mulai jam 12, celah 0,03 rad antar busur;
 * label tengah Total + nominal ringkas; kolom "Terbesar …" berisi 3 kategori teratas.
 */
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { formatRupiah, formatRupiahCompact } from '@/lib/money';
import type { CategoryShare } from '@/services/stats';
import { useTheme } from '@/theme/ThemeProvider';
import type { CategoryColor } from '@/theme/tokens';

import { percent } from '../stats/CategoryShares';

const SIZE = 150;
const R = SIZE / 2;
const INNER = R * 0.66;
/** Figma: tiap busur mulai 0,03 rad setelah busur sebelumnya berakhir. */
const GAP = 0.03;
/** Busur sangat kecil tetap terlihat sebagai garis tipis. */
const MIN_SWEEP = 0.012;

export type Arc = { start: number; end: number };

/** Sudut tiap busur (radian, 0 = jam 3, positif searah jarum jam). Satu kategori = cincin penuh. */
export function donutArcs(amounts: number[]): Arc[] {
  const total = amounts.reduce((s, a) => s + a, 0);
  if (!total) return [];
  let at = -Math.PI / 2;
  return amounts.map((a) => {
    const sweep = (a / total) * Math.PI * 2;
    const start = at + GAP / 2;
    const end = Math.max(start + MIN_SWEEP, at + sweep - GAP / 2);
    at += sweep;
    return { start, end };
  });
}

function arcPath({ start, end }: Arc): string {
  const p = (r: number, a: number) => `${(R + r * Math.cos(a)).toFixed(3)} ${(R + r * Math.sin(a)).toFixed(3)}`;
  const large = end - start > Math.PI ? 1 : 0;
  return [
    `M${p(R, start)}`,
    `A${R} ${R} 0 ${large} 1 ${p(R, end)}`,
    `L${p(INNER, end)}`,
    `A${INNER} ${INNER} 0 ${large} 0 ${p(INNER, start)}`,
    'Z',
  ].join(' ');
}

type Props = { items: CategoryShare[]; legendTitle: string };

export function DonutCard({ items, legendTitle }: Props) {
  const { colors, categoryColors } = useTheme();
  const tint = (c: CategoryShare) => categoryColors[c.color as CategoryColor] ?? categoryColors.slate;
  const total = items.reduce((s, c) => s + c.amount, 0);
  const arcs = donutArcs(items.map((c) => c.amount));

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View
        style={styles.donut}
        accessible
        accessibilityLabel={`Total ${formatRupiah(total)}, ${items.length} kategori`}>
        <Svg width={SIZE} height={SIZE}>
          {items.length === 1 ? (
            <Circle cx={R} cy={R} r={(R + INNER) / 2} stroke={tint(items[0])} strokeWidth={R - INNER} fill="none" />
          ) : (
            items.map((c, i) => <Path key={c.categoryId} d={arcPath(arcs[i])} fill={tint(c)} />)
          )}
        </Svg>
        <View style={styles.center} pointerEvents="none">
          <AppText variant="caption" color="textSecondary">
            Total
          </AppText>
          <AppText variant="bodyStrong" numberOfLines={1} adjustsFontSizeToFit>
            {formatRupiahCompact(total, { maxFractionDigits: 2 })}
          </AppText>
        </View>
      </View>

      <View style={styles.legend}>
        <AppText variant="overline" color="textSecondary" numberOfLines={1}>
          {legendTitle}
        </AppText>
        {items.slice(0, 3).map((c) => (
          <View key={c.categoryId} style={styles.item}>
            <View style={[styles.dot, { backgroundColor: tint(c) }]} />
            <View style={styles.itemText}>
              <AppText variant="captionStrong" numberOfLines={1}>
                {c.name}
              </AppText>
              <AppText variant="caption" color="textSecondary" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                {percent(c.percent)} · {formatRupiah(c.amount)}
              </AppText>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderWidth: 1, borderRadius: 20 },
  donut: { width: SIZE, height: SIZE },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: R - INNER + 4 },
  legend: { flex: 1, gap: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  itemText: { flex: 1, marginRight: -2 },
});
