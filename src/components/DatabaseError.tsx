import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

/** Migrasi gagal: jangan hapus database, tampilkan pesan & detail untuk dilaporkan. */
export function DatabaseError({ error }: { error: Error }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      <AppText variant="title">Data belum bisa dibuka</AppText>
      <AppText variant="caption" color="textSecondary" style={styles.center}>
        Datamu tetap aman di HP ini. Tutup lalu buka lagi aplikasinya. Jika masih muncul, kirim pesan di bawah ke
        pengembang.
      </AppText>
      <AppText variant="caption" color="textSecondary" selectable style={styles.center}>
        {error.message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.screen },
  center: { textAlign: 'center' },
});
