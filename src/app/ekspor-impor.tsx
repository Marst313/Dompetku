/**
 * 08 Ekspor & Impor — Figma 16:952 / 16:1167 (Ekspor) dan 16:1086 / 25:588 (Impor), Light & Dark.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { DetailCard, DetailRow } from '@/components/DetailCard';
import { HeaderFigure } from '@/components/HeaderFigure';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useSnackbar } from '@/components/Snackbar';
import { StickyFooter } from '@/components/StickyFooter';
import { ToggleCard } from '@/components/ToggleCard';
import { db } from '@/db/client';
import { ensureDefaults } from '@/db/seed';
import { ExportForm, useExport } from '@/features/export/ExportForm';
import { shareTemplate } from '@/features/import/files';
import { ColumnGuideSheet, ErrorsSheet } from '@/features/import/ImportSheets';
import { useImportFlow } from '@/features/import/useImportFlow';
import { useOnboarding } from '@/features/onboarding/OnboardingContext';
import { formatDateShort, formatTime } from '@/lib/date';
import { formatNumber } from '@/lib/money';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { useNow } from '@/lib/useNow';
import { UNDO_WINDOW_MS } from '@/services/excel/commit';
import { validRowCount } from '@/services/excel/plan';
import { useTheme } from '@/theme/ThemeProvider';

type Tab = 'ekspor' | 'impor';
const TABS: { value: Tab; label: string }[] = [
  { value: 'ekspor', label: 'Ekspor' },
  { value: 'impor', label: 'Impor' },
];
/** Figma: pad bawah Form 120 = tombol sticky 97 + 23 (sticky di sini bukan overlay). */
const FORM_BOTTOM_GAP = 23;

export default function EksporImporScreen() {
  const params = useLocalSearchParams<{ tab?: Tab; onboarding?: string; devfile?: string; devcommit?: string }>();
  const fromOnboarding = params.onboarding === '1';
  const { colors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const showSnackbar = useSnackbar();
  const { complete } = useOnboarding();
  const flow = useImportFlow();
  const now = useNow();
  const exp = useExport(now);

  const [tab, setTab] = useState<Tab>(params.tab === 'ekspor' ? 'ekspor' : 'impor');
  const [sheet, setSheet] = useState<'errors' | 'guide' | null>(null);

  // Dari Onboarding: siapkan kategori bawaan + Tunai agar baris Excel cocok ke kategori ber-ikon.
  useEffect(() => {
    if (fromOnboarding) ensureDefaults(db);
  }, [fromOnboarding]);

  // QA mode dev: `?devfile=nama.xlsx` membaca file dari folder dokumen aplikasi (simulator).
  const devFile = __DEV__ ? params.devfile : undefined;
  const { loadLocal } = flow;
  useEffect(() => {
    if (devFile) loadLocal(devFile);
    // sekali per nama file
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devFile]);

  const { state } = flow;
  const preview = state.status === 'preview' ? state : null;
  const valid = preview ? validRowCount(preview.plan) : 0;

  // ── header ──
  const figure = preview
    ? { label: `Pratinjau · ${preview.fileName}`, value: `${formatNumber(preview.plan.totalRows)} baris` }
    : flow.last?.committedAt
      ? {
          label: `Impor terakhir · ${formatDateShort(flow.last.committedAt)}`,
          value: `${formatNumber(flow.last.validRows)} baris`,
        }
      : { label: 'Belum pernah impor', value: '0 baris' };

  const step = preview ? 3 : 1;


  const onTemplate = async () => {
    try {
      await shareTemplate();
    } catch (e) {
      Alert.alert('Template belum bisa dibagikan', e instanceof Error ? e.message : 'Coba lagi.');
    }
  };

  const onConfirm = () => {
    try {
      const res = flow.confirm();
      if (!res) return;
      const total = res.transactions + res.goldLots;
      if (fromOnboarding) {
        complete();
        router.replace('/');
      }
      showSnackbar({
        message: `${formatNumber(total)} baris diimpor`,
        actionLabel: 'Urungkan',
        onAction: () => flow.undo(res.batchId),
      });
    } catch {
      Alert.alert('Impor belum berhasil', 'Tidak ada data yang berubah. Coba pilih file sekali lagi.');
    }
  };

  // QA mode dev: `&devcommit=1` langsung mengonfirmasi pratinjau dan mencatat lamanya.
  const devCommit = __DEV__ && params.devcommit === '1' && !!preview;
  useEffect(() => {
    if (!devCommit) return;
    const t0 = Date.now();
    onConfirm();
    console.log(`QA impor selesai dalam ${Date.now() - t0} ms`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devCommit]);

  const onUndoLast = () => {
    const batch = flow.last;
    if (!batch) return;
    Alert.alert(
      'Batalkan impor terakhir?',
      `${formatNumber(batch.validRows)} baris dari “${batch.fileName}” akan dihapus.`,
      [
        { text: 'Kembali', style: 'cancel' },
        {
          text: 'Batalkan impor',
          style: 'destructive',
          onPress: () => {
            const n = flow.undo(batch.id);
            showSnackbar({ message: `${formatNumber(n)} transaksi impor dihapus` });
          },
        },
      ],
    );
  };

  // ── tombol utama ──
  let cta: { label: string; disabled: boolean; onPress: () => void } = {
    label: 'Pilih File Excel',
    disabled: false,
    onPress: flow.choose,
  };
  if (state.status === 'reading') cta = { label: 'Membaca file…', disabled: true, onPress: flow.choose };
  else if (preview)
    cta = valid
      ? { label: `Impor ${formatNumber(valid)} Baris`, disabled: false, onPress: onConfirm }
      : { label: 'Tidak ada baris yang bisa diimpor', disabled: true, onPress: onConfirm };

  const summary = preview
    ? [
        `${formatNumber(preview.plan.counts.expense)} pengeluaran`,
        `${formatNumber(preview.plan.counts.income)} pemasukan`,
        `${formatNumber(preview.plan.counts.transfer)} transfer`,
        preview.plan.counts.adjustment ? `${formatNumber(preview.plan.counts.adjustment)} penyesuaian saldo` : null,
        preview.plan.goldLots.length ? `${formatNumber(preview.plan.goldLots.length)} lot emas` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : null;
  const newNames = preview
    ? [
        ...preview.plan.newAssets.map((a) => a.name),
        ...preview.plan.newCategories.filter((c) => !c.parentRef).map((c) => c.name),
      ]
    : [];

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {statusBar.style && <StatusBar style={statusBar.style} />}
      <View style={[styles.overscroll, { backgroundColor: colors.header }]} />
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { backgroundColor: colors.canvas }]}
        onScroll={statusBar.onScroll}
        scrollEventThrottle={32}>
        <ScreenHeader title="Ekspor & Impor" onBack={() => router.back()} onLayout={statusBar.onHeaderLayout}>
          <SegmentedControl options={TABS} value={tab} onChange={setTab} />
          {tab === 'impor' ? (
            <HeaderFigure label={figure.label} value={figure.value} />
          ) : (
            <HeaderFigure label="Siap diekspor" value={`${formatNumber(exp.preview.rows)} transaksi`} />
          )}
        </ScreenHeader>

        {tab === 'ekspor' ? (
          <View style={[styles.form, { paddingBottom: FORM_BOTTOM_GAP }]}>
            <ExportForm state={exp} now={now} />
          </View>
        ) : (
          <View style={[styles.form, { paddingBottom: FORM_BOTTOM_GAP }]}>
            <View style={styles.field}>
              <AppText variant="labelMedium">Langkah impor</AppText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                <Chip label="1 Template" selected={step === 1} onPress={onTemplate} />
                <Chip label="2 Isi data" selected={false} onPress={() => setSheet('guide')} />
                <Chip label="3 Unggah" selected={step === 3} onPress={flow.choose} />
              </ScrollView>
            </View>

            <View style={styles.group}>
              <DetailCard>
                <DetailRow
                  key="file"
                  icon="walletSm"
                  label="File"
                  value={preview?.fileName ?? (state.status !== 'idle' ? state.fileName : undefined)}
                  placeholder="Belum dipilih"
                  onPress={flow.choose}
                />
                <DetailRow
                  key="result"
                  icon="calendar"
                  label="Hasil"
                  value={preview ? `${formatNumber(valid)} valid · ${formatNumber(preview.plan.errors.length)} gagal` : undefined}
                  placeholder="—"
                  onPress={() => preview?.plan.errors.length && setSheet('errors')}
                />
                <DetailRow
                  key="dup"
                  icon="note"
                  label="Duplikat"
                  value={
                    preview && preview.plan.duplicates.length
                      ? `${formatNumber(preview.plan.duplicates.length)} dilewati`
                      : 'Dilewati otomatis'
                  }
                  onPress={() =>
                    Alert.alert(
                      'Duplikat',
                      'Baris yang tanggal, aset, nominal, jenis, dan catatannya sama dengan transaksi yang sudah ada tidak diimpor lagi.',
                    )
                  }
                />
              </DetailCard>

              {state.status === 'reading' && (
                <View style={styles.inline}>
                  <ActivityIndicator color={colors.primary} />
                  <AppText variant="caption" color="textSecondary">
                    Membaca dan memeriksa isi file…
                  </AppText>
                </View>
              )}
              {state.status === 'error' && (
                <AppText variant="caption" color="expense" style={styles.note} accessibilityLiveRegion="polite">
                  {state.message}
                </AppText>
              )}
              {summary && (
                <AppText variant="caption" color="textSecondary" style={styles.note}>
                  Akan masuk: {summary}.
                </AppText>
              )}
              {preview && preview.plan.needsCompletion > 0 && (
                <AppText variant="caption" color="textSecondary" style={styles.note}>
                  {formatNumber(preview.plan.needsCompletion)} lot emas belum lengkap (Rp atau gramnya kosong) dan bisa
                  dilengkapi nanti di layar Aset.
                </AppText>
              )}
              {newNames.length > 0 && (
                <AppText variant="caption" color="textSecondary" style={styles.note}>
                  Dibuat baru: {newNames.join(', ')}.
                </AppText>
              )}
              {!preview && flow.canUndoLast && flow.last?.committedAt && (
                <View style={styles.undoRow}>
                  <AppText variant="caption" color="textSecondary" style={styles.flex}>
                    Impor terakhir bisa dibatalkan sampai {formatTime(flow.last.committedAt + UNDO_WINDOW_MS)} besok.
                  </AppText>
                  <Pressable onPress={onUndoLast} accessibilityRole="button" hitSlop={12}>
                    <AppText variant="labelMedium" color="expense">
                      Batalkan impor
                    </AppText>
                  </Pressable>
                </View>
              )}
            </View>

            <ToggleCard
              icon="zap"
              title="Cocokkan kategori otomatis"
              subtitle="Nama baru dibuat otomatis"
              value={flow.autoMatch}
              onValueChange={flow.setAutoMatch}
            />
          </View>
        )}
      </ScrollView>

      <StickyFooter>
        {tab === 'impor' ? (
          <PrimaryButton label={cta.label} disabled={cta.disabled} onPress={cta.onPress} />
        ) : (
          <PrimaryButton
            label={exp.busy ? 'Menyiapkan file…' : 'Ekspor ke Excel'}
            disabled={exp.busy || exp.preview.rows === 0}
            onPress={exp.run}
          />
        )}
      </StickyFooter>

      <ErrorsSheet visible={sheet === 'errors'} errors={preview?.plan.errors ?? []} onClose={() => setSheet(null)} />
      <ColumnGuideSheet visible={sheet === 'guide'} onClose={() => setSheet(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  content: { flexGrow: 1 },
  form: { paddingTop: 20, paddingHorizontal: 20, gap: 20 },
  field: { gap: 10 },
  chips: { gap: 8, alignItems: 'flex-start' },
  group: { gap: 8 },
  note: { paddingHorizontal: 4 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  undoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 },
  flex: { flex: 1 },
});
