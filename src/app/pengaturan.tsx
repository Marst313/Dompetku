/**
 * Pengaturan (§9, tidak ada di Figma): pola header 03/08 + kartu `Card · Detail`.
 * Tampilan (tema) · Data (ekspor/impor, kategori, harga emas) · Backup manual & pulihkan · Tentang.
 * Tanpa kunci aplikasi & tanpa backup otomatis (keputusan Fitur 8).
 */
import Constants from 'expo-constants';
import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Chip } from '@/components/Chip';
import { DetailCard, DetailRow } from '@/components/DetailCard';
import { HeaderScreen } from '@/components/HeaderScreen';
import { Icon, type IconName } from '@/components/Icon';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SectionHeader } from '@/components/SectionHeader';
import { useSnackbar } from '@/components/Snackbar';
import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import {
  createBackup,
  deleteBackup,
  KEEP_BACKUPS,
  listBackups,
  pickBackupFile,
  shareBackupDb,
  shareBackupXlsx,
  withBackupReader,
  type BackupEntry,
} from '@/features/backup/files';
import { RestoreSheet, type RestoreTarget } from '@/features/backup/RestoreSheet';
import { GoldPriceSheet } from '@/features/gold/sheets';
import { formatDateTime } from '@/lib/date';
import { formatRupiah } from '@/lib/money';
import { userMessage } from '@/lib/safely';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { BackupError, inspectDbBackup, inspectXlsxBackup, lastBackupAt } from '@/services/backup';
import { latestGoldPrice } from '@/services/gold';
import { useBottomPadding } from '@/theme/insets';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Ikuti sistem' },
  { value: 'light', label: 'Terang' },
  { value: 'dark', label: 'Gelap' },
];

const formatSize = (bytes: number) =>
  bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const backupLabel = (b: BackupEntry) => `${formatDateTime(b.at)}${b.beforeRestore ? ' · sebelum pulihkan' : ''}`;

export default function PengaturanScreen() {
  const { colors, preference, setPreference } = useTheme();
  const statusBar = useHeaderStatusBar();
  const showSnackbar = useSnackbar();
  const paddingBottom = useBottomPadding(28);
  const [backups, setBackups] = useState<BackupEntry[]>(() => listBackups());
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<BackupEntry | null>(null);
  const [restore, setRestore] = useState<RestoreTarget | null>(null);
  const [priceOpen, setPriceOpen] = useState(false);

  const last = useDbQuery(() => lastBackupAt(db), ['settings'], []);
  const price = useDbQuery(() => latestGoldPrice(db), ['gold_prices'], []);
  const refresh = () => setBackups(listBackups());


  const run = async (label: string, fn: () => void | Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      if (__DEV__) console.warn('[pengaturan]', label, e, (e as { cause?: unknown })?.cause);
      // Pesan teknis (galat SQLite/berkas) tidak ditampilkan apa adanya ke pengguna.
      Alert.alert(label, userMessage(e, [BackupError], 'Coba sekali lagi.'));
    }
  };

  const backupNow = () => {
    setBusy(true);
    // Beri satu frame agar indikator tampil sebelum VACUUM & tulis Excel.
    requestAnimationFrame(() => {
      run('Backup belum berhasil', () => {
        createBackup();
        refresh();
        showSnackbar({ message: 'Backup tersimpan di HP. Simpan salinannya ke Drive/Files agar lebih aman.' });
      }).finally(() => setBusy(false));
    });
  };

  const restoreFromEntry = (b: BackupEntry) =>
    run('Backup tidak bisa dibaca', () => {
      setRestore({ kind: 'db', name: backupLabel(b), uri: b.db.uri, summary: withBackupReader(b.db.uri, inspectDbBackup) });
    });

  const restoreFromFile = () =>
    run('Berkas tidak bisa dipulihkan', async () => {
      const picked = await pickBackupFile();
      if (!picked) return;
      if (picked.kind === 'db') {
        setRestore({ kind: 'db', name: picked.name, uri: picked.file.uri, summary: withBackupReader(picked.file.uri, inspectDbBackup) });
      } else {
        const bytes = await picked.file.bytes();
        const p = inspectXlsxBackup(db, bytes, picked.name);
        // Loop, bukan Math.min(...times): spread ribuan argumen bisa membuat stack overflow.
        let first: number | null = null;
        let last: number | null = null;
        for (const { occurredAt } of p.plan.transactions) {
          if (first === null || occurredAt < first) first = occurredAt;
          if (last === null || occurredAt > last) last = occurredAt;
        }
        setRestore({ kind: 'xlsx', name: picked.name, bytes, rows: p.rows, failed: p.failed, first, last });
      }
    });

  // QA mode dev: `?devbackup=1` membuat backup; `?devrestore=0` membuka konfirmasi pulihkan backup ke-0.
  const dev = useLocalSearchParams<{ devbackup?: string; devrestore?: string; devconfirm?: string }>();
  useEffect(() => {
    if (!__DEV__) return;
    // Dijalankan di frame berikutnya (bukan sinkron di dalam efek).
    const id = requestAnimationFrame(() => {
      if (dev.devbackup === '1') backupNow();
      if (dev.devrestore !== undefined) {
        const b = listBackups()[Number(dev.devrestore)];
        if (b) restoreFromEntry(b);
      }
    });
    return () => cancelAnimationFrame(id);
    // sekali per nilai parameter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dev.devbackup, dev.devrestore]);

  return (
    <HeaderScreen statusBar={statusBar}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { backgroundColor: colors.canvas, paddingBottom }]}
        onScroll={statusBar.onScroll}
        scrollEventThrottle={32}>
        <ScreenHeader title="Pengaturan" onBack={() => router.back()} onLayout={statusBar.onHeaderLayout} />

        <View style={styles.body}>
          {/* Tampilan */}
          <View style={styles.section}>
            <SectionHeader title="Tampilan" />
            <View style={styles.field}>
              <AppText variant="labelMedium">Tema</AppText>
              <View style={styles.chips}>
                {THEMES.map((t) => (
                  <Chip key={t.value} label={t.label} selected={preference === t.value} onPress={() => setPreference(t.value)} />
                ))}
              </View>
            </View>
          </View>

          {/* Data */}
          <View style={styles.section}>
            <SectionHeader title="Data" />
            <DetailCard>
              <DetailRow
                key="excel"
                icon="fileSheet"
                label="Ekspor & impor Excel"
                onPress={() => router.push({ pathname: '/ekspor-impor', params: { tab: 'ekspor' } })}
              />
              <DetailRow key="cat" icon="other" label="Kelola kategori" onPress={() => router.push('/kategori/kelola')} />
              <DetailRow
                key="gold"
                icon="coins"
                label="Harga buyback emas"
                value={price ? `${formatRupiah(price.buybackPricePerGram)}/g` : undefined}
                placeholder="Belum diisi"
                onPress={() => setPriceOpen(true)}
              />
            </DetailCard>
          </View>

          {/* Backup */}
          <View style={styles.section}>
            <SectionHeader title="Backup & pulihkan" />
            <AppText variant="caption" color="textSecondary" style={styles.note}>
              Data hanya ada di HP ini. Buat backup secara berkala lalu simpan salinannya ke Google Drive, iCloud Drive, atau
              Files agar aman bila HP hilang.
            </AppText>
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.status}>
                <AppText variant="labelMedium">{last ? `Backup terakhir ${formatDateTime(last)}` : 'Belum pernah backup'}</AppText>
                <AppText variant="caption" color="textSecondary">
                  {backups.length
                    ? `${backups.length} backup tersimpan di HP (maks. ${KEEP_BACKUPS} terbaru) · .db + .xlsx`
                    : 'Backup berisi database lengkap (.db) dan salinan Excel (.xlsx).'}
                </AppText>
              </View>
              <Divider />
              <ActionRow
                icon="archive"
                label={busy ? 'Membuat backup…' : 'Buat backup sekarang'}
                onPress={backupNow}
                disabled={busy}
                right={busy ? <ActivityIndicator color={colors.primary} /> : null}
              />
              {backups.map((b) => (
                <Fragment key={b.name}>
                  <Divider />
                  <Pressable
                    onPress={() => setSelected(b)}
                    accessibilityRole="button"
                    accessibilityLabel={`Backup ${backupLabel(b)}, ${formatSize(b.size)}`}
                    style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chip }]}>
                    <Icon name="calendar" color={colors.textSecondary} />
                    <View style={styles.flex}>
                      <AppText variant="labelMedium">{backupLabel(b)}</AppText>
                      <AppText variant="caption" color="textSecondary">
                        {formatSize(b.size)}
                      </AppText>
                    </View>
                    <Icon name="chevronRight" color={colors.textSecondary} />
                  </Pressable>
                </Fragment>
              ))}
              <Divider />
              <ActionRow icon="fileSheet" label="Pulihkan dari berkas…" onPress={restoreFromFile} />
            </View>
          </View>

          {/* Tentang */}
          <View style={styles.section}>
            <SectionHeader title="Tentang" />
            <View style={[styles.card, styles.about, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <AppText variant="labelMedium">Dompetku · versi {Constants.expoConfig?.version ?? '1.0.0'}</AppText>
              <AppText variant="caption" color="textSecondary">
                Semua data tersimpan di HP ini saja. Dompetku tidak mengirim data transaksi ke internet dan tanpa analitik pihak
                ketiga.
              </AppText>
            </View>
          </View>
        </View>
      </ScrollView>

      <BottomSheet
        visible={!!selected}
        title="Backup"
        subtitle={selected ? `${backupLabel(selected)} · ${formatSize(selected.size)}` : undefined}
        onClose={() => setSelected(null)}>
        {selected && (
          <View style={[styles.card, { borderColor: colors.border }]}>
            <ActionRow
              icon="archive"
              label="Simpan ke… (.db)"
              onPress={() => {
                const b = selected;
                setSelected(null);
                run('Backup belum bisa dibagikan', () => shareBackupDb(b));
              }}
            />
            <Divider />
            <ActionRow
              icon="fileSheet"
              label="Simpan sebagai Excel (.xlsx)"
              onPress={() => {
                const b = selected;
                setSelected(null);
                run('Backup belum bisa dibagikan', () => shareBackupXlsx(b));
              }}
            />
            <Divider />
            <ActionRow
              icon="calendar"
              label="Pulihkan dari backup ini"
              onPress={() => {
                const b = selected;
                setSelected(null);
                restoreFromEntry(b);
              }}
            />
            <Divider />
            <ActionRow
              icon="trash"
              label="Hapus backup"
              danger
              onPress={() =>
                run('Backup belum terhapus', () => {
                  deleteBackup(selected);
                  setSelected(null);
                  refresh();
                  showSnackbar({ message: 'Backup dihapus' });
                })
              }
            />
          </View>
        )}
      </BottomSheet>

      <RestoreSheet
        target={restore}
        devAutoConfirm={__DEV__ && dev.devconfirm === '1'}
        onClose={() => {
          setRestore(null);
          refresh();
        }}
      />
      <GoldPriceSheet visible={priceOpen} last={price} onClose={() => setPriceOpen(false)} />
    </HeaderScreen>
  );
}

function Divider() {
  const { colors } = useTheme();
  return <View style={[styles.divider, { backgroundColor: colors.border }]} />;
}

function ActionRow({
  icon,
  label,
  onPress,
  danger,
  disabled,
  right,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  danger?: boolean;
  disabled?: boolean;
  right?: ReactNode;
}) {
  const { colors } = useTheme();
  const tint = danger ? colors.expense : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chip }]}>
      <Icon name={icon} color={tint} size={20} />
      <AppText variant="labelMedium" color={danger ? 'expense' : 'primary'} style={styles.flex}>
        {label}
      </AppText>
      {right}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1 },
  body: { padding: 20, paddingTop: 8, gap: 16 },
  section: { gap: 4 },
  field: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { paddingHorizontal: 4, marginBottom: 8 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  status: { gap: 2, paddingVertical: 14, paddingHorizontal: 16 },
  divider: { height: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 12, paddingHorizontal: 16 },
  flex: { flex: 1 },
  about: { gap: 4, padding: 16 },
});
