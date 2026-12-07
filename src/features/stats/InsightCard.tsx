/** Kartu insight — Figma `Card · Insight` (9:333): baris 48, Label/Regular sekunder + Label/Medium. */
import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';

import type { Insight } from './periods';

export function InsightCard({ items }: { items: Insight[] }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {items.map((it, i) => (
        <Fragment key={it.label}>
          {i > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
          <View style={styles.row} accessible accessibilityLabel={`${it.label}: ${it.value}`}>
            <AppText variant="labelRegular" color="textSecondary" style={styles.label} numberOfLines={1}>
              {it.label}
            </AppText>
            <AppText variant="labelMedium" numberOfLines={1} style={styles.value}>
              {it.value}
            </AppText>
          </View>
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  label: { flexGrow: 1, flexShrink: 1 },
  value: { flexShrink: 0 },
});
