/**
 * Pusat pengingat (lonceng di header). Sumber:
 * - harga emas belum diisi / usang > 48 jam (§8.5)
 * - catatan emas hasil impor yang perlu dilengkapi (§15.1)
 * - belum backup > 30 hari (§11)
 */
import { router } from 'expo-router';
import { Fragment } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { useNow } from '@/lib/useNow';
import { buildReminders } from '@/services/reminders';
import { useTheme } from '@/theme/ThemeProvider';

const TABLES = ['assets', 'gold_lots', 'gold_prices', 'settings', 'transactions'] as const;

export function RemindersSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors, categoryColors } = useTheme();
  const now = useNow();
  const items = useDbQuery(() => buildReminders(db, now), TABLES, [now]);
  return (
    <BottomSheet visible={visible} title="Pengingat" onClose={onClose}>
      {items.length === 0 ? (
        <EmptyState icon="bell" title="Belum ada pengingat" message="Pengingat harga emas dan backup data akan muncul di sini." />
      ) : (
        <View style={[styles.card, { borderColor: colors.border }]}>
          {items.map((r, i) => (
            <Fragment key={r.key}>
              {i > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
              <Pressable
                onPress={() => {
                  onClose();
                  if (r.target.kind === 'settings') router.push('/pengaturan');
                  else router.push({ pathname: '/aset/[id]', params: { id: r.target.assetId } });
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chip }]}>
                <IconChip icon={r.icon} color={r.icon === 'alert' ? colors.expense : r.icon === 'archive' ? colors.primary : categoryColors.orange} size={44} />
                <View style={styles.text}>
                  <AppText variant="labelMedium">{r.title}</AppText>
                  <AppText variant="caption" color="textSecondary">
                    {r.message}
                  </AppText>
                </View>
                <Icon name="chevronRight" color={colors.textSecondary} />
              </Pressable>
            </Fragment>
          ))}
        </View>
      )}
    </BottomSheet>
  );
}

/** Jumlah pengingat aktif (titik merah di lonceng). */
export function useReminderCount(): number {
  const now = useNow();
  return useDbQuery(() => buildReminders(db, now).length, TABLES, [now]);
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  text: { flex: 1, gap: 2 },
});
