/**
 * 02 Catat Cepat (sheet) — Figma 6:221 (Light) / 6:299 (Dark).
 * Template terpilih + nominal (keypad sendiri) → satu ketukan Simpan.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { PrimaryButton } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { useSnackbar } from '@/components/Snackbar';
import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { formatRelativeDateTime } from '@/lib/date';
import { formatNumber, formatRupiah } from '@/lib/money';
import { userMessage } from '@/lib/safely';
import { templateHistory, templateMeta, type QuickTemplateItem } from '@/repositories/quickTemplates';
import { saveQuickEntry, undoQuickEntry } from '@/services/quickEntry';
import { TransactionValidationError } from '@/services/transactions';
import { useTheme } from '@/theme/ThemeProvider';
import type { CategoryColor } from '@/theme/tokens';

import { applyKey, Keypad } from './Keypad';

const SAVE_LABEL = { expense: 'Simpan Pengeluaran', income: 'Simpan Pemasukan', transfer: 'Simpan Transfer' } as const;

export function templateIcon(t: QuickTemplateItem): { name: IconName; color: CategoryColor } {
  if (t.type === 'transfer') return { name: 'transfer', color: 'slate' };
  return { name: (t.categoryIcon ?? 'other') as IconName, color: (t.categoryColor ?? 'slate') as CategoryColor };
}

type Props = {
  template: QuickTemplateItem | null;
  onClose: () => void;
  /** Nominal awal (default: nominal terakhir template). */
  initialAmount?: number;
};

export function QuickEntrySheet({ template, onClose, initialAmount }: Props) {
  const { categoryColors } = useTheme();
  const icon = template ? templateIcon(template) : null;
  return (
    <BottomSheet
      visible={!!template}
      title={template?.label ?? ''}
      subtitle={template ? templateMeta(template) : undefined}
      icon={icon ? <IconChip icon={icon.name} color={categoryColors[icon.color]} size={48} /> : undefined}
      onClose={onClose}>
      {template && (
        <Body key={template.id} template={template} onClose={onClose} initialAmount={initialAmount} />
      )}
    </BottomSheet>
  );
}

function Body({
  template,
  onClose,
  initialAmount,
}: {
  template: QuickTemplateItem;
  onClose: () => void;
  initialAmount?: number;
}) {
  const { colors } = useTheme();
  const showSnackbar = useSnackbar();
  const [amount, setAmount] = useState(initialAmount ?? template.defaultAmount);
  const [openedAt] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const history = useDbQuery(() => templateHistory(db, template), ['transactions'], [template.id]);

  const caret = useSharedValue(1);
  useEffect(() => {
    caret.value = withRepeat(withTiming(0, { duration: 530 }), -1, true);
  }, [caret]);
  const caretStyle = useAnimatedStyle(() => ({ opacity: caret.value }));

  const hint = [
    history.last !== null ? `Terakhir ${formatRupiah(history.last)}` : null,
    history.frequent && history.frequent.count > 1
      ? `paling sering ${formatRupiah(history.frequent.amount)} (${formatNumber(history.frequent.count)}×)`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const save = () => {
    try {
      const res = saveQuickEntry(db, template, amount, Date.now());
      onClose();
      showSnackbar({
        message: `${template.label} ${formatRupiah(amount)} dicatat`,
        actionLabel: 'Urungkan',
        onAction: () => undoQuickEntry(db, template.id, res),
      });
    } catch (e) {
      setError(userMessage(e, [TransactionValidationError], 'Belum tersimpan. Coba sekali lagi.'));
    }
  };

  const editDetails = () => {
    onClose();
    router.push({ pathname: '/transaksi/baru', params: { template: template.id, amount: String(amount) } });
  };

  return (
    <>
      <View style={styles.nominal}>
        <AppText variant="overline" color="textSecondary">
          Nominal
        </AppText>
        <View
          style={[styles.field, { borderBottomColor: colors.primary }]}
          accessible
          accessibilityRole="text"
          accessibilityLabel={`Nominal ${formatRupiah(amount)}`}
          accessibilityLiveRegion="polite">
          <AppText variant="displayXL" numberOfLines={1} adjustsFontSizeToFit style={styles.amount}>
            {formatRupiah(amount)}
          </AppText>
          <Animated.View style={[styles.caret, { backgroundColor: colors.primary }, caretStyle]} />
        </View>
        {error ? (
          <AppText variant="caption" color="expense">
            {error}
          </AppText>
        ) : hint ? (
          <AppText variant="caption" color="textSecondary">
            {hint}
          </AppText>
        ) : null}
      </View>

      {history.suggestions.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.suggestScroll}
          contentContainerStyle={styles.suggest}>
          {history.suggestions.map((v) => {
            const selected = v === amount;
            return (
              <Pressable
                key={v}
                onPress={() => {
                  setAmount(v);
                  setError(null);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.suggestion,
                  selected
                    ? { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderWidth: 1.5 }
                    : { borderColor: colors.border, borderWidth: 1 },
                  pressed && { opacity: 0.7 },
                ]}>
                {selected && <Icon name="check" color={colors.primary} />}
                <AppText variant="labelMedium" color={selected ? 'primary' : 'textPrimary'}>
                  {formatRupiah(v)}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      <View style={styles.meta}>
        <View style={[styles.metaChip, { backgroundColor: colors.chip }]}>
          <Icon name="calendar" color={colors.textSecondary} size={16} />
          <AppText variant="labelRegular">{formatRelativeDateTime(openedAt, openedAt)}</AppText>
        </View>
        <View style={[styles.metaChip, styles.shrink, { backgroundColor: colors.chip }]}>
          <Icon name="walletSm" color={colors.textSecondary} size={16} />
          <AppText variant="labelRegular" numberOfLines={1} style={styles.shrink}>
            {template.assetName ?? '—'}
          </AppText>
        </View>
        <Pressable onPress={editDetails} accessibilityRole="button" style={styles.link} hitSlop={4}>
          <Icon name="edit" color={colors.primary} />
          <AppText variant="labelMedium" color="primary">
            Ubah detail
          </AppText>
        </Pressable>
      </View>

      <Keypad
        onKey={(k) => {
          setAmount((a) => applyKey(a, k));
          setError(null);
        }}
        onClear={() => setAmount(0)}
      />

      <PrimaryButton
        label={SAVE_LABEL[template.type as keyof typeof SAVE_LABEL] ?? 'Simpan'}
        onPress={save}
        disabled={amount <= 0}
      />
    </>
  );
}

const styles = StyleSheet.create({
  // Figma `Nominal`: gap 6; `Amount field` tinggi 52, pad bawah 8, garis bawah 1 primary, caret 2×34 (y 4).
  nominal: { gap: 6 },
  field: { height: 52, flexDirection: 'row', alignItems: 'flex-start', gap: 2, paddingBottom: 8, borderBottomWidth: 1 },
  amount: { flexShrink: 1 },
  caret: { width: 2, height: 34, marginTop: 4 },
  suggestScroll: { flexGrow: 0 },
  suggest: { gap: 8, alignItems: 'flex-start' },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  shrink: { flexShrink: 1 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 10, paddingHorizontal: 4 },
});
