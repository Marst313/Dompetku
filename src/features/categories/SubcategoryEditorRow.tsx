/**
 * Satu baris sub kategori di form Kelola kategori: input nama (atau "nama · diarsipkan"),
 * lalu tombol arsipkan / hapus baris baru / pulihkan.
 */
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { MAX_NAME } from '@/lib/limits';
import { useTheme } from '@/theme/ThemeProvider';
import { fontFamily, typography } from '@/theme/tokens';

export type SubDraft = { key: string; id?: string; name: string; isArchived: boolean };

type Props = {
  sub: SubDraft;
  /** Urutan (untuk label aksesibilitas). */
  index: number;
  autoFocus: boolean;
  onChange: (p: Partial<SubDraft>) => void;
  /** Baris baru (belum tersimpan) dihapus, bukan diarsipkan. */
  onRemove: () => void;
};

export function SubcategoryEditorRow({ sub: s, index, autoFocus, onChange, onRemove }: Props) {
  const { colors } = useTheme();

  if (s.isArchived) {
    return (
      <View style={styles.row}>
        <AppText variant="labelRegular" color="textSecondary" numberOfLines={1} style={styles.name}>
          {s.name} · diarsipkan
        </AppText>
        <Pressable
          onPress={() => onChange({ isArchived: false })}
          accessibilityRole="button"
          accessibilityLabel={`Pulihkan ${s.name}`}
          style={styles.restore}>
          <AppText variant="labelMedium" color="primary">
            Pulihkan
          </AppText>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <TextInput
        value={s.name}
        onChangeText={(name) => onChange({ name })}
        placeholder="Nama sub kategori"
        placeholderTextColor={colors.textSecondary}
        maxLength={MAX_NAME}
        autoFocus={autoFocus}
        returnKeyType="done"
        accessibilityLabel={`Sub kategori ${index + 1}`}
        style={[styles.input, styles.name, { color: colors.textPrimary }]}
      />
      <Pressable
        onPress={() => (s.id ? onChange({ isArchived: true }) : onRemove())}
        accessibilityRole="button"
        accessibilityLabel={s.id ? `Arsipkan ${s.name}` : 'Hapus baris'}
        hitSlop={4}
        style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: colors.chip }]}>
        <Icon name={s.id ? 'archive' : 'close'} color={colors.textSecondary} size={20} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, paddingHorizontal: 16 },
  name: { flex: 1 },
  input: {
    fontFamily: fontFamily[600],
    fontSize: typography.bodyStrong.fontSize,
    paddingVertical: 4,
    paddingHorizontal: 0,
  },
  restore: { paddingVertical: 12, paddingLeft: 8 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
