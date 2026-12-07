/**
 * Atur Catat Cepat (link "Atur" di Beranda) — tidak ada di Figma; memakai pola header 03/08,
 * kartu daftar `Card · Transaksi`, dan sheet aksi template.
 */
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { HeaderFigure } from '@/components/HeaderFigure';
import { Icon } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TransactionCard } from '@/components/TransactionItem';
import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { templateIcon } from '@/features/quick-entry/QuickEntrySheet';
import { TemplateActionsSheet } from '@/features/quick-entry/TemplateActionsSheet';
import { formatNumber, formatRupiah } from '@/lib/money';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { listQuickTemplates, templateMeta, type QuickTemplateItem } from '@/repositories/quickTemplates';
import { useTheme } from '@/theme/ThemeProvider';

/** Beranda menampilkan maksimal 8 template teratas (§8.3). */
const HOME_LIMIT = 8;

export default function AturCatatCepatScreen() {
  const { colors, categoryColors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const [selected, setSelected] = useState<QuickTemplateItem | null>(null);
  const templates = useDbQuery(() => listQuickTemplates(db), ['quick_templates', 'categories', 'assets'], []);

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {statusBar.style && <StatusBar style={statusBar.style} />}
      <View style={[styles.overscroll, { backgroundColor: colors.header }]} />
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { backgroundColor: colors.canvas }]}
        onScroll={statusBar.onScroll}
        scrollEventThrottle={32}>
        <ScreenHeader title="Catat Cepat" onBack={() => router.back()} onLayout={statusBar.onHeaderLayout}>
          <HeaderFigure label="Template tersimpan" value={`${formatNumber(templates.length)} template`} />
        </ScreenHeader>

        <View style={styles.body}>
          {templates.length === 0 ? (
            <EmptyState
              icon="zap"
              title="Belum ada template"
              message="Nyalakan “Simpan ke Catat Cepat” saat mencatat transaksi agar muncul sebagai tombol 1-klik di Beranda."
              actionLabel="Catat transaksi"
              onAction={() => router.push('/transaksi/baru')}
            />
          ) : (
            <>
              <AppText variant="caption" color="textSecondary" style={styles.note}>
                Urut dari yang paling sering dipakai. {HOME_LIMIT} teratas tampil di Beranda. Ketuk untuk ganti
                nama atau hapus.
              </AppText>
              <TransactionCard>
                {templates.map((t, i) => {
                  const icon = templateIcon(t);
                  return (
                    <Pressable
                      key={t.id}
                      onPress={() => setSelected(t)}
                      accessibilityRole="button"
                      accessibilityLabel={`${t.label}, ${formatRupiah(t.defaultAmount)}, dipakai ${t.useCount} kali`}
                      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.chip : colors.card }]}>
                      <IconChip icon={icon.name} color={categoryColors[icon.color]} size={44} />
                      <View style={styles.text}>
                        <AppText variant="bodyStrong" numberOfLines={1}>
                          {t.label}
                        </AppText>
                        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                          {templateMeta(t)}
                        </AppText>
                      </View>
                      <View style={styles.right}>
                        <AppText variant="labelMedium">{formatRupiah(t.defaultAmount)}</AppText>
                        <AppText variant="overline" color={i < HOME_LIMIT ? 'primary' : 'textSecondary'}>
                          {formatNumber(t.useCount)}× dipakai
                        </AppText>
                      </View>
                      <Icon name="chevronRight" color={colors.textSecondary} />
                    </Pressable>
                  );
                })}
              </TransactionCard>
            </>
          )}
        </View>
      </ScrollView>

      <TemplateActionsSheet template={selected} onClose={() => setSelected(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  content: { flexGrow: 1 },
  body: { padding: 20, gap: 12 },
  note: { paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  text: { flex: 1, gap: 2, marginRight: -2 },
  right: { alignItems: 'flex-end' },
});
