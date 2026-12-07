/**
 * Onboarding (§6.3) — layout dari Design canvas "Onboarding", warna & tipografi token Figma.
 * Muncul sekali saat data masih kosong: Impor dari Excel atau Mulai dari kosong.
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { db } from '@/db/client';
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from '@/db/default-data';
import { ensureDefaults } from '@/db/seed';
import { useOnboarding } from '@/features/onboarding/OnboardingContext';
import { useBottomPadding } from '@/theme/insets';
import { useTheme } from '@/theme/ThemeProvider';
import { fontFamily, withAlpha } from '@/theme/tokens';

export default function OnboardingScreen() {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const paddingBottom = useBottomPadding(34);
  const { complete } = useOnboarding();

  const startEmpty = () => {
    ensureDefaults(db);
    complete();
  };

  const startImport = () => {
    // Kategori bawaan dibuat di layar impor (onboarding=1) agar baris Excel cocok ke kategori ber-ikon.
    router.push({ pathname: '/ekspor-impor', params: { tab: 'impor', onboarding: '1' } });
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 17, paddingBottom }]}
        bounces={false}>
        <View style={styles.brand}>
          <Image source={require('@/assets/images/logo.png')} style={styles.logo} accessibilityLabel="Logo Dompetku" />
          <AppText variant="heading" style={styles.brandText}>
            Dompetku
          </AppText>
        </View>

        <View style={[styles.illustration, { borderColor: colors.border }]}>
          <Image
            source={require('@/assets/images/ilustrasi-catat-cepat.png')}
            style={styles.illustrationImg}
            accessibilityLabel="Ilustrasi tombol catat cepat"
          />
        </View>

        <View style={styles.copy}>
          <AppText style={[styles.h1, { color: colors.textPrimary }]} accessibilityRole="header">
            Catat uang masuk & keluar tanpa ribet
          </AppText>
          <AppText style={[styles.lead, { color: colors.textSecondary }]}>
            Pengeluaran rutin cukup satu tap lewat Catat Cepat. Semua data tersimpan di HP-mu, tanpa akun.
          </AppText>
        </View>

        <View style={styles.actions}>
          <ActionCard
            primary
            icon="fileSheet"
            title="Impor dari Excel"
            subtitle="Lanjutkan catatan lama dari file .xlsx"
            hint="Format 12 kolom"
            onPress={startImport}
          />
          <ActionCard
            icon="sparkles"
            title="Mulai dari kosong"
            subtitle={`Pakai ${DEFAULT_EXPENSE_CATEGORIES.length} kategori pengeluaran & ${DEFAULT_INCOME_CATEGORIES.length} pemasukan bawaan`}
            onPress={startEmpty}
          />
        </View>

        <View style={styles.footer}>
          <Icon name="lock" color={colors.textSecondary} size={14} />
          <AppText variant="overline" color="textSecondary">
            Data tidak dikirim ke server mana pun
          </AppText>
        </View>
      </ScrollView>
    </View>
  );
}

type ActionProps = {
  primary?: boolean;
  icon: IconName;
  title: string;
  subtitle: string;
  hint?: string;
  onPress: () => void;
};

function ActionCard({ primary, icon, title, subtitle, hint, onPress }: ActionProps) {
  const { colors } = useTheme();
  const fg = primary ? colors.textOnPrimary : colors.textPrimary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      style={({ pressed }) => [
        styles.card,
        primary
          ? { backgroundColor: colors.primary }
          : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
        pressed && { opacity: 0.85 },
      ]}>
      <View
        style={[
          styles.cardIcon,
          { backgroundColor: primary ? withAlpha('#FFFFFF', 0.18) : colors.primarySoft },
        ]}>
        <Icon name={icon} color={primary ? colors.textOnPrimary : colors.primary} size={24} />
      </View>
      <View style={styles.cardText}>
        <AppText variant="bodyStrong" style={{ color: fg }}>
          {title}
        </AppText>
        <AppText variant="caption" style={{ color: primary ? colors.textOnPrimary : colors.textSecondary }}>
          {subtitle}
        </AppText>
        {hint && (
          <AppText variant="overline" style={[styles.hint, { color: colors.textOnPrimary }]}>
            {hint}
          </AppText>
        )}
      </View>
      <Icon name="chevronRight" color={primary ? colors.textOnPrimary : colors.textSecondary} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 24, gap: 24 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 40, height: 40, borderRadius: 11 },
  brandText: { fontFamily: fontFamily[800], fontSize: 18 },
  // Ilustrasi selalu di atas putih (aset Canva berlatar terang), di kedua tema.
  illustration: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  illustrationImg: { width: 230, height: 230 },
  copy: { gap: 8 },
  // Canvas: judul 28/36 ExtraBold & paragraf 14/22 — tidak ada padanan text style di Figma.
  h1: { fontFamily: fontFamily[800], fontSize: 28, lineHeight: 36 },
  lead: { fontFamily: fontFamily[400], fontSize: 14, lineHeight: 22 },
  actions: { gap: 12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 20 },
  cardIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cardText: { flex: 1, gap: 3 },
  hint: { opacity: 0.9 },
  footer: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
