/**
 * Sheet emas (tidak ada di Figma; gaya sheet 02): harga buyback manual, detail/lengkapi lot, samakan saldo gram.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { PrimaryButton } from '@/components/Button';
import { GramField, MoneyField } from '@/components/FormField';
import { IconChip } from '@/components/IconChip';
import { useSnackbar } from '@/components/Snackbar';
import { db } from '@/db/client';
import type { GoldLot, GoldPrice } from '@/db/schema';
import { formatDateShort, formatDateTime } from '@/lib/date';
import { formatGram, formatRupiah } from '@/lib/money';
import { userMessage } from '@/lib/safely';
import {
  completeGoldLot,
  correctGoldBalance,
  deleteGoldLot,
  GoldError,
  isIncomplete,
  restoreGoldLot,
  setLotReviewed,
  setManualGoldPrice,
} from '@/services/gold';
import { useTheme } from '@/theme/ThemeProvider';

const message = (e: unknown) => userMessage(e, [GoldError], 'Belum tersimpan. Coba sekali lagi.');

// ── Harga buyback ──────────────────────────────────────────────────────────

export function GoldPriceSheet({ visible, last, onClose }: { visible: boolean; last: GoldPrice | null; onClose: () => void }) {
  return (
    <BottomSheet
      visible={visible}
      title="Harga buyback emas"
      subtitle="Per gram, dari aplikasi Pegadaian Digital"
      onClose={onClose}
      scrollable>
      {visible && <PriceBody last={last} onClose={onClose} />}
    </BottomSheet>
  );
}

function PriceBody({ last, onClose }: { last: GoldPrice | null; onClose: () => void }) {
  const { colors } = useTheme();
  const showSnackbar = useSnackbar();
  const [price, setPrice] = useState(last?.buybackPricePerGram ?? 0);
  const [error, setError] = useState<string | null>(null);
  const [today] = useState(() => Date.now());
  const save = () => {
    try {
      setManualGoldPrice(db, price, today);
      onClose();
      showSnackbar({ message: `Harga buyback ${formatRupiah(price)}/g disimpan` });
    } catch (e) {
      setError(message(e));
    }
  };
  return (
    <>
      <View style={[styles.card, { borderColor: colors.border }]}>
        <MoneyField
          label="Harga buyback per gram"
          value={price}
          onChange={(v) => {
            setPrice(v);
            setError(null);
          }}
          autoFocus
          error={error}
          hint={`Berlaku untuk hari ini, ${formatDateShort(today)}. Dianggap usang setelah 2 hari.`}
        />
      </View>
      <PrimaryButton label="Simpan harga" onPress={save} disabled={price <= 0} />
    </>
  );
}

// ── Detail / lengkapi lot ──────────────────────────────────────────────────

export const lotTitle = (l: GoldLot) =>
  l.kind === 'correction' ? 'Koreksi saldo gram' : l.side === 'buy' ? 'Beli emas' : 'Jual emas';

export function GoldLotSheet({ lot, onClose }: { lot: GoldLot | null; onClose: () => void }) {
  const { colors, categoryColors } = useTheme();
  const tint = lot?.side === 'sell' ? colors.expense : categoryColors.orange;
  return (
    <BottomSheet
      visible={!!lot}
      scrollable
      title={lot ? lotTitle(lot) : ''}
      subtitle={lot ? formatDateTime(lot.occurredAt) : undefined}
      icon={lot ? <IconChip icon={lot.side === 'buy' ? 'coins' : 'arrowUp'} color={tint} size={48} /> : undefined}
      onClose={onClose}>
      {lot && <LotBody key={lot.id} lot={lot} onClose={onClose} />}
    </BottomSheet>
  );
}

function LotBody({ lot, onClose }: { lot: GoldLot; onClose: () => void }) {
  const { colors } = useTheme();
  const showSnackbar = useSnackbar();
  const [amount, setAmount] = useState(0);
  const [mg, setMg] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const incomplete = isIncomplete(lot);
  const missingAmount = lot.amount === 0 && lot.kind === 'trade';
  const missingGram = lot.milligrams === 0;

  const save = () => {
    try {
      completeGoldLot(db, lot.id, { amount: missingAmount ? amount : undefined, milligrams: missingGram ? (mg ?? 0) : undefined });
      onClose();
      showSnackbar({ message: 'Catatan emas dilengkapi' });
    } catch (e) {
      setError(message(e));
    }
  };
  const markReviewed = (reviewed: boolean) => {
    setLotReviewed(db, lot.id, reviewed);
    onClose();
    showSnackbar({
      message: reviewed ? 'Ditandai sudah tercatat' : 'Masuk lagi ke daftar perlu dilengkapi',
      actionLabel: 'Urungkan',
      onAction: () => setLotReviewed(db, lot.id, !reviewed),
    });
  };
  const remove = () => {
    const ref = deleteGoldLot(db, lot.id);
    onClose();
    showSnackbar({ message: 'Catatan emas dihapus', actionLabel: 'Urungkan', onAction: () => restoreGoldLot(db, ref) });
  };

  const filled = (!missingAmount || amount > 0) && (!missingGram || (mg ?? 0) > 0);
  const rows: [string, string, boolean][] = [
    ['Rupiah', lot.amount > 0 ? formatRupiah(lot.amount) : lot.kind === 'correction' ? '—' : 'Belum diisi', lot.amount > 0 || lot.kind === 'correction'],
    ['Gram', lot.milligrams > 0 ? formatGram(lot.milligrams) : 'Belum diisi', lot.milligrams > 0],
    ['Harga/gram efektif', lot.pricePerGram > 0 ? formatRupiah(lot.pricePerGram) : '—', true],
  ];
  if (lot.note) rows.push(['Catatan', lot.note, true]);
  rows.push(['Sumber', lot.importBatchId ? 'Impor Excel' : lot.kind === 'correction' ? 'Koreksi' : 'Dicatat di app', true]);

  return (
    <>
      <View style={[styles.card, { borderColor: colors.border }]}>
        {rows.map(([label, value, known], i) => (
          <View key={label} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
            <AppText variant="labelRegular" color="textSecondary">
              {label}
            </AppText>
            <AppText variant="labelMedium" color={known ? 'textPrimary' : 'expense'} numberOfLines={1} style={styles.value}>
              {value}
            </AppText>
          </View>
        ))}
      </View>

      {incomplete && (
        <>
          <View style={[styles.card, { borderColor: colors.border }]}>
            {missingAmount && (
              <MoneyField
                label={lot.side === 'buy' ? 'Rupiah dibayar' : 'Rupiah diterima'}
                value={amount}
                onChange={(v) => {
                  setAmount(v);
                  setError(null);
                }}
              />
            )}
            {missingGram && (
              <GramField
                label={lot.side === 'buy' ? 'Gram didapat' : 'Gram dijual'}
                onChange={(v) => {
                  setMg(v);
                  setError(null);
                }}
                hint="Lihat riwayat transaksi di aplikasi Pegadaian Digital."
              />
            )}
          </View>
          {error && (
            <AppText variant="caption" color="expense" style={styles.center}>
              {error}
            </AppText>
          )}
          <AppText variant="caption" color="textSecondary" style={styles.center}>
            Hanya melengkapi catatan emas; saldo Rupiah aset tidak berubah.
          </AppText>
          <PrimaryButton label="Lengkapi" onPress={save} disabled={!filled} />
        </>
      )}

      <View style={styles.links}>
        {lot.kind === 'trade' && (lot.amount === 0 || lot.milligrams === 0) && (
          <TextButton
            label={lot.reviewed ? 'Tandai perlu dilengkapi' : 'Sudah tercatat di baris lain'}
            onPress={() => markReviewed(!lot.reviewed)}
          />
        )}
        <TextButton label={lot.transactionId ? 'Hapus (beserta transfernya)' : 'Hapus catatan'} danger onPress={remove} />
      </View>
    </>
  );
}

// ── Samakan saldo gram ─────────────────────────────────────────────────────

export function GoldCorrectionSheet({
  assetId,
  current,
  onClose,
}: {
  assetId: string | null;
  current: number;
  onClose: () => void;
}) {
  return (
    <BottomSheet
      visible={!!assetId}
      scrollable
      title="Samakan saldo gram"
      subtitle={`Tercatat di Dompetku: ${formatGram(current)}`}
      onClose={onClose}>
      {assetId && <CorrectionBody assetId={assetId} current={current} onClose={onClose} />}
    </BottomSheet>
  );
}

function CorrectionBody({ assetId, current, onClose }: { assetId: string; current: number; onClose: () => void }) {
  const { colors } = useTheme();
  const showSnackbar = useSnackbar();
  const [mg, setMg] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const diff = mg === null ? null : mg - current;
  const save = () => {
    try {
      const lot = correctGoldBalance(db, assetId, mg ?? 0);
      onClose();
      if (lot) {
        showSnackbar({
          message: `Saldo gram disamakan (${lot.side === 'buy' ? '+' : '−'}${formatGram(lot.milligrams)})`,
          actionLabel: 'Urungkan',
          onAction: () => deleteGoldLot(db, lot.id),
        });
      }
    } catch (e) {
      setError(message(e));
    }
  };
  return (
    <>
      <View style={[styles.card, { borderColor: colors.border }]}>
        <GramField
          label="Saldo gram di aplikasi Pegadaian"
          autoFocus
          onChange={(v) => {
            setMg(v);
            setError(null);
          }}
          error={error}
          hint={
            diff === null || diff === 0
              ? 'Selisihnya dicatat sebagai koreksi; modal tidak berubah.'
              : `Selisih ${diff > 0 ? '+' : '−'}${formatGram(Math.abs(diff))} dicatat sebagai koreksi; modal tidak berubah.`
          }
        />
      </View>
      <PrimaryButton label="Samakan" onPress={save} disabled={mg === null || diff === 0} />
    </>
  );
}

function TextButton({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={4} style={({ pressed }) => [styles.textBtn, pressed && { opacity: 0.6 }]}>
      <AppText variant="labelMedium" color={danger ? 'expense' : 'primary'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  value: { flexShrink: 1, textAlign: 'right' },
  center: { textAlign: 'center' },
  links: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 16 },
  textBtn: { paddingVertical: 8 },
});
