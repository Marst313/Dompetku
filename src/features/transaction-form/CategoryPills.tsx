/**
 * Pilihan kategori di Tambah Transaksi: pil kecil (ikon 16 berwarna + nama) yang mengalir ke baris
 * berikutnya, jadi nama tidak pernah terpotong dan semua kategori muat dalam beberapa baris.
 * Dipilih: latar primary-soft + garis primary; biasa: kartu + garis border (tebal garis sama → tidak bergeser).
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { categoryLabel, type CategoryNode } from '@/repositories/categories';
import { useTheme } from '@/theme/ThemeProvider';
import type { CategoryColor } from '@/theme/tokens';

type Props = {
  categories: CategoryNode[];
  selectedId?: string;
  onSelect: (id: string) => void;
};

export function CategoryPills({ categories, selectedId, onSelect }: Props) {
  const { colors, categoryColors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={styles.wrap}>
      {categories.map((c) => {
        const selected = c.id === selectedId;
        const label = categoryLabel(c);
        return (
          <Pressable
            key={c.id}
            onPress={() => onSelect(c.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
            hitSlop={{ top: 4, bottom: 4 }}
            style={({ pressed }) => [
              styles.pill,
              selected
                ? { backgroundColor: colors.primarySoft, borderColor: colors.primary }
                : { backgroundColor: colors.card, borderColor: colors.border },
              pressed && !selected && { opacity: 0.7 },
            ]}>
            <Icon name={c.icon as IconName} size={16} color={categoryColors[c.color as CategoryColor]} />
            <AppText variant="captionStrong" color={selected ? 'primary' : 'textPrimary'}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingLeft: 10,
    paddingRight: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
});
