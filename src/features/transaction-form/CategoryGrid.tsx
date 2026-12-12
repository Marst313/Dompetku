/** Grid kategori 4 kolom (Figma 03 `Kategori`): tile sama lebar, baris terakhir diisi pengisi kosong. */
import { StyleSheet, View } from 'react-native';

import { CategoryTile } from '@/components/CategoryTile';
import type { IconName } from '@/components/Icon';
import { chunk } from '@/lib/chunk';
import { categoryLabel, type CategoryNode } from '@/repositories/categories';
import type { CategoryColor } from '@/theme/tokens';

const COLUMNS = 4;

type Props = {
  categories: CategoryNode[];
  selectedId?: string;
  onSelect: (id: string) => void;
};

export function CategoryGrid({ categories, selectedId, onSelect }: Props) {
  return (
    <View accessibilityRole="radiogroup" style={styles.grid}>
      {chunk(categories, COLUMNS).map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((c) => (
            <CategoryTile
              key={c.id}
              label={categoryLabel(c)}
              icon={c.icon as IconName}
              color={c.color as CategoryColor}
              selected={c.id === selectedId}
              onPress={() => onSelect(c.id)}
            />
          ))}
          {/* Pengisi agar lebar tile di baris terakhir tetap sama. */}
          {Array.from({ length: COLUMNS - row.length }, (_, k) => (
            <View key={`pad-${k}`} style={styles.pad} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 10 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  // Pengisi baris terakhir: padding & garis sama dengan tile agar pembagian lebar identik.
  pad: { flex: 1, paddingHorizontal: 4, borderWidth: 1, borderColor: 'transparent' },
});
