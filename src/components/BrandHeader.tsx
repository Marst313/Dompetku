/**
 * Header hijau Beranda & Riwayat — Figma `Header` + `Greeting` (frame 01 / 07):
 * logo 44 (r 10,27) · keterangan (Caption) + judul (Heading) · [gerigi Pengaturan 44] · tombol lonceng 44.
 * Gerigi tidak ada di Figma (keputusan Fitur 8): gaya sama dengan lonceng, jarak 8.
 */
import { Image } from "expo-image";
import type { PropsWithChildren } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/AppText";
import { Icon } from "@/components/Icon";
import { useTheme } from "@/theme/ThemeProvider";
import { withAlpha } from "@/theme/tokens";

type Props = PropsWithChildren<{
  caption: string;
  title: string;
  onBell: () => void;
  /** Tombol gerigi → Pengaturan (hanya Beranda). */
  onSettings?: () => void;
  /** Titik merah di lonceng bila ada pengingat. */
  hasReminder?: boolean;
  onLayout?: (e: LayoutChangeEvent) => void;
}>;

export function BrandHeader({
  caption,
  title,
  onBell,
  onSettings,
  hasReminder,
  onLayout,
  children,
}: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      onLayout={onLayout}
      style={[
        styles.header,
        { backgroundColor: colors.header, paddingTop: insets.top + 12 },
      ]}
    >
      <View style={styles.greeting}>
        <Image
          source={require("@/assets/images/logo.png")}
          style={styles.logo}
          accessibilityLabel="Logo Dompetku"
        />
        <View style={styles.text}>
          <AppText
            variant="caption"
            color="textOnHeaderSecondary"
            numberOfLines={1}
          >
            {caption}
          </AppText>
          <AppText
            variant="heading"
            color="textOnHeader"
            numberOfLines={1}
            accessibilityRole="header"
          >
            {title}
          </AppText>
        </View>
        <View style={styles.actions}>
          {onSettings && (
            <Pressable
              onPress={onSettings}
              accessibilityRole="button"
              accessibilityLabel="Pengaturan"
              style={({ pressed }) => [
                styles.bell,
                {
                  backgroundColor: withAlpha(colors.textOnHeader, 0.16),
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Icon name="gear" color={colors.textOnHeader} size={22} />
            </Pressable>
          )}
          <Pressable
            onPress={onBell}
            accessibilityRole="button"
            accessibilityLabel={
              hasReminder ? "Pengingat, ada yang baru" : "Pengingat"
            }
            style={({ pressed }) => [
              styles.bell,
              {
                backgroundColor: withAlpha(colors.textOnHeader, 0.16),
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Icon name="bell" color={colors.textOnHeader} />
            {hasReminder && (
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: colors.expense,
                    borderColor: colors.header,
                  },
                ]}
              />
            )}
          </Pressable>
        </View>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 12,
    paddingBottom: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  greeting: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    height: 44,
  },
  logo: { width: 44, height: 44, borderRadius: 10.27 },
  text: { flex: 1 },
  actions: { flexDirection: "row", gap: 8 },
  bell: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    position: "absolute",
    top: 10,
    right: 11,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
  },
});
