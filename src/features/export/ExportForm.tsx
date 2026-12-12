/**
 * 08 Ekspor & Impor – Ekspor (Figma 16:952 Light / 16:1167 Dark):
 * "Periode data" chip (Semua · Tahun ini · Bulan ini · + Pilih) → `Card · Detail` (Format, Rentang, Kolom)
 * → toggle "Sertakan transfer antar aset" → sticky "Ekspor ke Excel".
 */
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { AddChip, Chip } from '@/components/Chip';
import { DetailCard, DetailRow } from '@/components/DetailCard';
import { ToggleCard } from '@/components/ToggleCard';
import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { FileReadError, shareXlsx } from '@/features/import/files';
import { ColumnGuideSheet } from '@/features/import/ImportSheets';
import { formatDateShort, periodRange } from '@/lib/date';
import { formatNumber } from '@/lib/money';
import { userMessage } from '@/lib/safely';
import { EXCEL_COLUMNS } from '@/services/excel/format';
import { exportFileName, exportPreview, exportWorkbook, type ExportOptions, type ExportPreview } from '@/services/excel/export';

import { RangeSheet } from './RangeSheet';

export type Period = 'all' | 'year' | 'month' | 'custom';

export function useExport(now: number) {
  const [period, setPeriod] = useState<Period>('all');
  const [custom, setCustom] = useState<{ from: number; to: number } | null>(null);
  const [includeTransfers, setIncludeTransfers] = useState(true);
  const [busy, setBusy] = useState(false);

  const range =
    period === 'year'
      ? periodRange('year', now)
      : period === 'month'
        ? periodRange('month', now)
        : period === 'custom' && custom
          ? custom
          : { from: undefined, to: undefined };
  const options: ExportOptions = { from: range.from, to: range.to, includeTransfers };
  const preview = useDbQuery(
    () => exportPreview(db, options),
    ['transactions', 'gold_lots', 'assets', 'categories'],
    [range.from ?? null, range.to ?? null, includeTransfers],
  );

  const run = async () => {
    setBusy(true);
    try {
      // Beri satu frame agar label "Menyiapkan…" sempat tampil sebelum SheetJS bekerja.
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      await shareXlsx(exportWorkbook(db, options), exportFileName(Date.now()), 'Simpan hasil ekspor');
    } catch (e) {
      Alert.alert('Ekspor belum berhasil', userMessage(e, [FileReadError], 'Coba sekali lagi.'));
    } finally {
      setBusy(false);
    }
  };

  return { period, setPeriod, custom, setCustom, includeTransfers, setIncludeTransfers, preview, busy, run };
}

export type ExportState = ReturnType<typeof useExport>;

const rangeText = (p: ExportPreview) =>
  p.first !== null && p.last !== null ? `${formatDateShort(p.first)} – ${formatDateShort(p.last)}` : '—';

export function ExportForm({ state, now }: { state: ExportState; now: number }) {
  const [sheet, setSheet] = useState<'range' | 'columns' | null>(null);
  const { period, setPeriod, custom, setCustom, preview } = state;
  const customRange = custom ?? periodRange('month', now);

  return (
    <>
      <View style={styles.field}>
        <AppText variant="labelMedium">Periode data</AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="Semua" selected={period === 'all'} onPress={() => setPeriod('all')} />
          <Chip label="Tahun ini" selected={period === 'year'} onPress={() => setPeriod('year')} />
          <Chip label="Bulan ini" selected={period === 'month'} onPress={() => setPeriod('month')} />
          {period === 'custom' && custom ? (
            <Chip
              label={`${formatDateShort(custom.from)} – ${formatDateShort(custom.to - 1)}`}
              selected
              onPress={() => setSheet('range')}
            />
          ) : (
            <AddChip label="Pilih" accessibilityLabel="Pilih rentang tanggal" onPress={() => setSheet('range')} />
          )}
        </ScrollView>
      </View>

      <DetailCard>
        <DetailRow
          key="format"
          icon="walletSm"
          label="Format"
          value="Excel (.xlsx)"
          onPress={() =>
            Alert.alert(
              'Format Excel (.xlsx)',
              'Sheet “Transaksi” berisi 12 kolom yang sama dengan file asal (bisa diimpor ulang), ditambah sheet “Ringkasan” berisi total per kategori dan per bulan.',
            )
          }
        />
        <DetailRow key="range" icon="calendar" label="Rentang" value={rangeText(preview)} onPress={() => setSheet('range')} />
        <DetailRow
          key="cols"
          icon="note"
          label="Kolom"
          value={`${formatNumber(EXCEL_COLUMNS.length)} kolom`}
          onPress={() => setSheet('columns')}
        />
      </DetailCard>

      <ToggleCard
        icon="zap"
        title="Sertakan transfer antar aset"
        subtitle={
          preview.transfers
            ? `${formatNumber(preview.transfers)} transaksi${preview.transferExample ? `, mis. ${preview.transferExample}` : ''}`
            : 'Tidak ada transfer di periode ini'
        }
        value={state.includeTransfers}
        onValueChange={state.setIncludeTransfers}
      />

      <RangeSheet
        visible={sheet === 'range'}
        from={customRange.from}
        to={customRange.to}
        onClose={() => setSheet(null)}
        onSubmit={(from, to) => {
          setCustom({ from, to });
          setPeriod('custom');
          setSheet(null);
        }}
      />
      <ColumnGuideSheet visible={sheet === 'columns'} onClose={() => setSheet(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  field: { gap: 10 },
  chips: { gap: 8, alignItems: 'flex-start' },
});
