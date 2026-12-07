import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';

/** Label + angka besar di header hijau — Figma `Nominal` (pad atas 8, gap 2, Overline + Display/Amount XL). */
export function HeaderFigure({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`${label}, ${value}`}>
      <AppText variant="overline" color="textOnHeaderSecondary" numberOfLines={1}>
        {label}
      </AppText>
      <AppText variant="displayXL" color="textOnHeader" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 2, paddingTop: 8, paddingHorizontal: 20 },
});
