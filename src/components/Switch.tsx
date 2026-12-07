import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';

type Props = { value: boolean; onValueChange: (v: boolean) => void; accessibilityLabel: string };

/**
 * Switch — Figma `Switch · On`: 52×32, r16, thumb 26 (inset 3).
 * Keadaan off tidak ada di Figma: track border/strong, thumb kartu.
 */
export function Switch({ value, onValueChange, accessibilityLabel }: Props) {
  const { colors } = useTheme();
  const x = useSharedValue(value ? 20 : 0);
  useEffect(() => {
    x.value = withTiming(value ? 20 : 0, { duration: 160 });
  }, [value, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      onPress={() => onValueChange(!value)}
      hitSlop={6}
      style={[styles.track, { backgroundColor: value ? colors.primary : colors.borderStrong }]}>
      <Animated.View
        style={[styles.thumb, { backgroundColor: value ? colors.textOnPrimary : colors.card }, thumb]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: 52, height: 32, borderRadius: 16, padding: 3 },
  thumb: { width: 26, height: 26, borderRadius: 13 },
});
