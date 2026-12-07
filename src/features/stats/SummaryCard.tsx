/** Kartu ringkasan — Figma 9:255: dua metrik (IconChip 24 + Caption, nilai Body/Strong), divider, Selisih. */
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { formatRupiah } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';
import { TINT_ALPHA, withAlpha } from '@/theme/tokens';

export function SummaryCard({ income, expense }: { income: number; expense: number }) {
  const { colors } = useTheme();
  const net = income - expense;
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.metrics}>
        <Metric label="Pemasukan" value={income} icon="arrowDown" tint={colors.income} />
        <Metric label="Pengeluaran" value={expense} icon="arrowUp" tint={colors.expense} />
      </View>
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <View style={styles.net} accessible accessibilityLabel={`Selisih ${formatRupiah(net, { sign: 'always' })}`}>
        <AppText variant="labelRegular" color="textSecondary">
          Selisih
        </AppText>
        <AppText variant="bodyStrong" color={net > 0 ? 'income' : net < 0 ? 'expense' : 'textPrimary'}>
          {formatRupiah(net, { sign: 'always' })}
        </AppText>
      </View>
    </View>
  );
}

function Metric({ label, value, icon, tint }: { label: string; value: number; icon: 'arrowDown' | 'arrowUp'; tint: string }) {
  return (
    <View style={styles.metric} accessible accessibilityLabel={`${label} ${formatRupiah(value)}`}>
      <View style={styles.metricLabel}>
        <View style={[styles.chip, { backgroundColor: withAlpha(tint, TINT_ALPHA) }]}>
          <Icon name={icon} color={tint} size={14} />
        </View>
        <AppText variant="caption" color="textSecondary">
          {label}
        </AppText>
      </View>
      <AppText variant="bodyStrong" numberOfLines={1} adjustsFontSizeToFit>
        {formatRupiah(value)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 14 },
  metrics: { flexDirection: 'row', gap: 12 },
  metric: { flex: 1, gap: 4 },
  metricLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chip: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1 },
  net: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
