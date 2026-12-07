/** Pilih periode Statistik (tidak ada di Figma; gaya sheet 02). */
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { PrimaryButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';

import type { StatsWindow } from './periods';

type Props = {
  visible: boolean;
  win: StatsWindow;
  onStep: (dir: -1 | 1) => void;
  onLatest: () => void;
  onClose: () => void;
};

export function PeriodSheet({ visible, win, onStep, onLatest, onClose }: Props) {
  const { colors } = useTheme();
  const btn = (dir: -1 | 1, enabled: boolean) => (
    <Pressable
      onPress={() => onStep(dir)}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel={dir < 0 ? 'Periode sebelumnya' : 'Periode berikutnya'}
      style={({ pressed }) => [
        styles.step,
        { backgroundColor: colors.chip, opacity: !enabled ? 0.35 : pressed ? 0.7 : 1 },
      ]}>
      <Icon name={dir < 0 ? 'chevronLeft' : 'chevronRight'} color={colors.textPrimary} size={18} />
    </Pressable>
  );
  return (
    <BottomSheet visible={visible} title="Pilih periode" onClose={onClose}>
      <View style={styles.row}>
        {btn(-1, win.canPrev)}
        <View style={styles.center}>
          <AppText variant="heading" accessibilityLiveRegion="polite">
            {win.pill}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {win.chartTitle}
          </AppText>
        </View>
        {btn(1, win.canNext)}
      </View>
      <AppText variant="caption" color="textSecondary" style={styles.hint}>
        Bisa juga geser grafik ke kiri atau kanan.
      </AppText>
      {win.canNext && <PrimaryButton label="Ke periode terbaru" onPress={onLatest} />}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  step: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center' },
  hint: { textAlign: 'center' },
});
