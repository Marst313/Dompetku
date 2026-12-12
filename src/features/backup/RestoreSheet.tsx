/**
 * Konfirmasi pulihkan (§11: ringkasan sebelum menimpa) — gaya sheet 02.
 * Sebelum menimpa, data sekarang di-backup dulu ("…_sebelum-pulihkan") agar bisa dikembalikan.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { PrimaryButton } from '@/components/Button';
import { IconChip } from '@/components/IconChip';
import { useSnackbar } from '@/components/Snackbar';
import { db } from '@/db/client';
import { formatDateShort } from '@/lib/date';
import { setSetting, SETTING } from '@/repositories/settings';
import { formatNumber } from '@/lib/money';
import { userMessage } from '@/lib/safely';
import { BackupError, restoreDbBackup, restoreXlsxBackup, type BackupSummary } from '@/services/backup';
import { useTheme } from '@/theme/ThemeProvider';

import { createBackup, deleteBackup, rotateBackups, withBackupReader, type BackupEntry } from './files';

export type RestoreTarget =
  | { kind: 'db'; name: string; uri: string; summary: BackupSummary }
  | { kind: 'xlsx'; name: string; bytes: Uint8Array; rows: number; failed: number; first: number | null; last: number | null };

export function RestoreSheet({
  target,
  onClose,
  devAutoConfirm,
}: {
  target: RestoreTarget | null;
  onClose: () => void;
  /** QA mode dev: langsung pulihkan. */
  devAutoConfirm?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <BottomSheet
      visible={!!target}
      title="Pulihkan data?"
      subtitle={target?.name}
      icon={<IconChip icon="archive" color={colors.expense} size={48} />}
      onClose={onClose}>
      {target && <Body key={target.name} target={target} onClose={onClose} devAutoConfirm={devAutoConfirm} />}
    </BottomSheet>
  );
}

function Body({ target, onClose, devAutoConfirm }: { target: RestoreTarget; onClose: () => void; devAutoConfirm?: boolean }) {
  const { colors } = useTheme();
  const showSnackbar = useSnackbar();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rows: [string, string][] =
    target.kind === 'db'
      ? [
          ['Transaksi', formatNumber(target.summary.transactions)],
          ['Aset', formatNumber(target.summary.assets)],
          ['Kategori', formatNumber(target.summary.categories)],
          ['Catatan emas', formatNumber(target.summary.goldLots)],
          ['Rentang', range(target.summary.first, target.summary.last)],
        ]
      : [
          ['Baris yang masuk', formatNumber(target.rows)],
          ['Baris gagal', formatNumber(target.failed)],
          ['Rentang', range(target.first, target.last)],
        ];

  const runRestore = () => {
    let safety: BackupEntry | null = null;
    let restored = false;
    try {
      const at = Date.now();
      // Tanpa rotasi dulu: berkas yang dipulihkan bisa jadi backup paling lama (akan terhapus bila dirotasi).
      safety = createBackup(at, '_sebelum-pulihkan', { rotate: false });
      if (target.kind === 'db') withBackupReader(target.uri, (r) => restoreDbBackup(db, r));
      else restoreXlsxBackup(db, target.bytes, target.name);
      restored = true;
      // Isi berkas ikut menimpa tabel settings → kembalikan waktu backup terakhir ke backup pengaman tadi.
      setSetting(db, SETTING.lastBackupAt, String(at));
      rotateBackups();
      onClose();
      showSnackbar({ message: `Data dipulihkan. Data sebelumnya disimpan sebagai ${safety.name.replace('Dompetku_backup_', 'backup ')}` });
    } catch (e) {
      if (__DEV__) console.warn('[pulihkan]', e, (e as { cause?: unknown })?.cause);
      // Data tidak berubah (satu transaksi) → backup pengaman tidak diperlukan & tidak menggusur backup lain.
      if (safety && !restored) deleteBackup(safety);
      setError(userMessage(e, [BackupError], 'Belum berhasil dipulihkan. Data sekarang tidak berubah.'));
      setBusy(false);
    }
  };

  const restore = () => {
    setBusy(true);
    // Beri satu frame agar "Memulihkan…" tampil sebelum kerja berat (sinkron) dimulai.
    requestAnimationFrame(runRestore);
  };

  useEffect(() => {
    if (!__DEV__ || !devAutoConfirm) return;
    const id = setTimeout(restore, 1500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devAutoConfirm]);

  return (
    <>
      <View style={[styles.card, { borderColor: colors.border }]}>
        {rows.map(([label, value], i) => (
          <View key={label} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
            <AppText variant="labelRegular" color="textSecondary">
              {label}
            </AppText>
            <AppText variant="labelMedium">{value}</AppText>
          </View>
        ))}
      </View>
      <AppText variant="caption" color="textSecondary" style={styles.center}>
        Semua data di HP ini akan diganti isi berkas tersebut. Data sekarang di-backup dulu, jadi masih bisa dikembalikan dari
        daftar backup.
      </AppText>
      {error && (
        <AppText variant="caption" color="expense" style={styles.center} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      )}
      <PrimaryButton label={busy ? 'Memulihkan…' : 'Ganti dengan data ini'} disabled={busy} onPress={restore} />
    </>
  );
}

const range = (first: number | null, last: number | null) =>
  first !== null && last !== null ? `${formatDateShort(first)} – ${formatDateShort(last)}` : '—';

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 16 },
  center: { textAlign: 'center' },
});
