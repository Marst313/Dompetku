/**
 * Kartu Total Aset — Figma `Card · Total Aset` (5:35): r24, pad 20, gap 16, surface/hero.
 * Baris ringkasan bulan ini: dua `Stat` (kartu @72%, r16, pad 12/10, gap 8, lingkaran 28 + panah 18).
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { formatRupiah } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';
import { withAlpha } from '@/theme/tokens';

const HIDDEN = 'Rp••••••';

type Props = {
  total: number;
  caption: string;
  income: number;
  expense: number;
  hidden: boolean;
  onToggleHidden: () => void;
};

export function HeroCard({ total, caption, income, expense, hidden, onToggleHidden }: Props) {
  const { colors } = useTheme();
  const money = (v: number) => (hidden ? HIDDEN : formatRupiah(v));

  return (
    <View style={styles.wrap}>
      <View style={[styles.card, { backgroundColor: colors.hero }]}>
        <View style={styles.top}>
          <View style={styles.labelRow}>
            <AppText variant="labelRegular" color="textOnHeroSecondary">
              Total Aset
            </AppText>
            <Pressable
              onPress={onToggleHidden}
              accessibilityRole="button"
              accessibilityLabel={hidden ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
              hitSlop={12}>
              <Icon name={hidden ? 'eyeOff' : 'eye'} color={colors.textOnHeroSecondary} size={20} />
            </Pressable>
          </View>
          <AppText
            variant="displayXL"
            color="textOnHero"
            numberOfLines={1}
            adjustsFontSizeToFit
            accessibilityLabel={hidden ? 'Total aset disembunyikan' : `Total aset ${formatRupiah(total)}`}>
            {money(total)}
          </AppText>
          <AppText variant="caption" color="textOnHeroSecondary">
            {caption}
          </AppText>
        </View>
        <View style={styles.stats}>
          <Stat label="Pemasukan" value={money(income)} icon="arrowDown" tint={colors.income} />
          <Stat label="Pengeluaran" value={money(expense)} icon="arrowUp" tint={colors.expense} />
        </View>
      </View>
    </View>
  );
}

function Stat({ label, value, icon, tint }: { label: string; value: string; icon: 'arrowDown' | 'arrowUp'; tint: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: withAlpha(colors.card, 0.72) }]} accessible accessibilityLabel={`${label} bulan ini ${value}`}>
      <View style={[styles.circle, { backgroundColor: colors.card }]}>
        <Icon name={icon} color={tint} />
      </View>
      <View style={styles.statText}>
        <AppText variant="overline" color="textSecondary" numberOfLines={1}>
          {label}
        </AppText>
        <AppText variant="labelMedium" numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: 4, paddingHorizontal: 20 },
  card: { borderRadius: 24, padding: 20, gap: 16 },
  top: { gap: 4 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stats: { flexDirection: 'row', gap: 12 },
  stat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 16,
  },
  circle: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  statText: { flex: 1 },
});
