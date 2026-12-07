import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

/** Sementara, sampai layar fitur terkait dikerjakan. */
export function PlaceholderScreen({ title, feature }: { title: string; feature: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      <AppText variant="title">{title}</AppText>
      <AppText variant="caption" color="textSecondary">
        Dikerjakan di {feature}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, padding: spacing.screen },
});
