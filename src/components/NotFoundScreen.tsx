/** Layar "tidak ditemukan" untuk rute detail/ubah yang datanya sudah dihapus (aset, kategori). */
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import type { IconName } from '@/components/Icon';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { title: string; icon: IconName; message: string; headline: string };

export function NotFoundScreen({ title, icon, headline, message }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      <ScreenHeader title={title} onBack={() => router.back()} />
      <EmptyState icon={icon} title={headline} message={message} />
    </View>
  );
}

/** Varian yang dipakai berulang. */
export const AssetNotFound = () => (
  <NotFoundScreen title="Aset" icon="walletSm" headline="Aset tidak ditemukan" message="Aset ini sudah dihapus." />
);
export const CategoryNotFound = () => (
  <NotFoundScreen title="Kategori" icon="other" headline="Kategori tidak ditemukan" message="Kategori ini sudah dihapus." />
);

const styles = StyleSheet.create({ root: { flex: 1 } });
