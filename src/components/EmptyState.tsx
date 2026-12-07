import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Button';
import type { IconName } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  icon: IconName;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Tanpa kartu (dipakai di dalam kartu lain). */
  plain?: boolean;
};

/** Keadaan kosong (tidak ada di Figma) — kartu r20 dengan IconChip primary, judul, pesan, dan aksi. */
export function EmptyState({ icon, title, message, actionLabel, onAction, plain }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, plain ? styles.plain : { backgroundColor: colors.card, borderColor: colors.border }]}>
      <IconChip icon={icon} color={colors.primary} size={48} />
      <View style={styles.text}>
        <AppText variant="bodyStrong" style={styles.center}>
          {title}
        </AppText>
        <AppText variant="caption" color="textSecondary" style={styles.center}>
          {message}
        </AppText>
      </View>
      {actionLabel && onAction && (
        <View style={styles.action}>
          <PrimaryButton label={actionLabel} onPress={onAction} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 20, alignItems: 'center', gap: 12 },
  plain: { borderWidth: 0, paddingHorizontal: 0, paddingBottom: 0 },
  text: { gap: 4, alignItems: 'center' },
  center: { textAlign: 'center' },
  action: { alignSelf: 'stretch' },
});
