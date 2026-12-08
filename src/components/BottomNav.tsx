/**
 * Bottom Nav — Figma component set `Bottom Nav` (node 2:279).
 * Beranda · Statistik · [+ Catat] · Riwayat · Aset
 */
import type { BottomTabBarProps } from 'expo-router/tabs';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { useBottomPadding } from '@/theme/insets';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Beranda', icon: 'home' },
  statistik: { label: 'Statistik', icon: 'chart' },
  riwayat: { label: 'Riwayat', icon: 'list' },
  aset: { label: 'Aset', icon: 'wallet' },
};

/** Route tersembunyi yang menyorot tab lain (Figma 06 Kategori: Statistik aktif). */
const HIGHLIGHT_AS: Record<string, string> = { kategori: 'statistik' };

/** Urutan route di kiri & kanan tombol Catat. */
const LEFT = ['index', 'statistik'];
const RIGHT = ['riwayat', 'aset'];

/** Figma: tinggi 84 = border 1 + pad atas 8 + item 56 + pad bawah 19. */
export const NAV_PAD_BOTTOM = 19;

export function BottomNav({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors } = useTheme();

  const paddingBottom = useBottomPadding(NAV_PAD_BOTTOM);

  const activeName = state.routes[state.index]?.name;
  const highlighted = activeName ? (HIGHLIGHT_AS[activeName] ?? activeName) : undefined;

  const renderTab = (name: string) => {
    const route = state.routes.find((r) => r.name === name);
    const tab = TABS[name];
    if (!route || !tab) return null;
    const focused = activeName === name;
    const lit = highlighted === name;
    const tint = lit ? colors.primary : colors.textSecondary;

    const onPress = () => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    };

    return (
      <Pressable
        key={name}
        onPress={onPress}
        onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
        accessibilityRole="tab"
        accessibilityState={{ selected: lit }}
        accessibilityLabel={tab.label}
        style={styles.item}>
        <View style={[styles.indicator, lit && { backgroundColor: colors.primarySoft }]}>
          <Icon name={tab.icon} color={tint} />
        </View>
        <AppText variant="overline" style={{ color: tint }}>
          {tab.label}
        </AppText>
      </Pressable>
    );
  };

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom },
      ]}>
      {LEFT.map(renderTab)}

      <Pressable
        onPress={() => router.push('/transaksi/baru')}
        accessibilityRole="button"
        accessibilityLabel="Tambah transaksi"
        style={styles.catat}>
        <View style={[styles.fab, { backgroundColor: colors.primary, boxShadow: `0px 6px 14px 0px ${colors.fabShadow}` }]}>
          <Icon name="plus" color={colors.textOnPrimary} />
        </View>
        <AppText variant="overline" color="textSecondary">
          Catat
        </AppText>
      </Pressable>

      {RIGHT.map(renderTab)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: 12,
  },
  item: {
    width: 68,
    alignItems: 'center',
    gap: 4,
  },
  indicator: {
    paddingVertical: 4,
    paddingHorizontal: 18,
    borderRadius: 16,
  },
  catat: {
    width: 68,
    height: 56,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  fab: {
    position: 'absolute',
    // Figma: FAB di y −22 dari tepi atas bar; item mulai di y 9.
    top: -31,
    left: 4,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
