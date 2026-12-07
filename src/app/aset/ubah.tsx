/**
 * Tambah / ubah aset (tidak ada di Figma): pola form Ubah Kategori — field dalam kartu, chip jenis,
 * tombol arsip, StickyFooter Simpan.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { FormField, MoneyField } from '@/components/FormField';
import { Icon } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useSnackbar } from '@/components/Snackbar';
import { StickyFooter } from '@/components/StickyFooter';
import { db } from '@/db/client';
import type { AssetType } from '@/db/schema';
import { ASSET_TYPE_META, ASSET_TYPE_ORDER } from '@/features/assets/meta';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { useKeyboardVisible } from '@/lib/useKeyboardVisible';
import { AssetError, getAsset, saveAsset, setAssetArchived } from '@/repositories/assets';
import { useTheme } from '@/theme/ThemeProvider';

type Form = { id?: string; name: string; type: AssetType; openingBalance: number; negative: boolean; archived: boolean };

export default function UbahAsetScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [initial] = useState<Form | null>(() => {
    if (!id) return { name: '', type: 'bank', openingBalance: 0, negative: false, archived: false };
    const a = getAsset(db, id);
    return a
      ? { id: a.id, name: a.name, type: a.type, openingBalance: Math.abs(a.openingBalance), negative: a.openingBalance < 0, archived: a.isArchived }
      : null;
  });
  if (!initial) return <Missing />;
  return <Editor initial={initial} />;
}

function Missing() {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      <ScreenHeader title="Aset" onBack={() => router.back()} />
      <EmptyState icon="walletSm" title="Aset tidak ditemukan" message="Aset ini sudah dihapus." />
    </View>
  );
}

function Editor({ initial }: { initial: Form }) {
  const { colors, categoryColors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const showSnackbar = useSnackbar();
  const keyboardOpen = useKeyboardVisible();
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const isNew = !initial.id;
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const canSave = form.name.trim().length > 0 && (isNew || dirty);
  const patch = (p: Partial<Form>) => {
    setForm((f) => ({ ...f, ...p }));
    setError(null);
  };

  const save = () => {
    try {
      saveAsset(db, {
        id: form.id,
        name: form.name,
        type: form.type,
        openingBalance: form.negative ? -form.openingBalance : form.openingBalance,
      });
      router.back();
      showSnackbar({ message: isNew ? `Aset ${form.name.trim()} ditambahkan` : 'Perubahan aset disimpan' });
    } catch (e) {
      setError(e instanceof AssetError ? e.message : 'Belum tersimpan. Coba sekali lagi.');
    }
  };

  const toggleArchive = () => {
    if (!form.id) return;
    const id = form.id;
    const archive = !form.archived;
    try {
      setAssetArchived(db, id, archive);
      router.back();
      showSnackbar(
        archive
          ? { message: `${initial.name} diarsipkan`, actionLabel: 'Urungkan', onAction: () => setAssetArchived(db, id, false) }
          : { message: `${initial.name} dipulihkan` },
      );
    } catch (e) {
      setError(e instanceof AssetError ? e.message : 'Belum berhasil. Coba sekali lagi.');
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {statusBar.style && <StatusBar style={statusBar.style} />}
      <View style={[styles.overscroll, { backgroundColor: colors.header }]} />
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.root}
          contentContainerStyle={[styles.content, { backgroundColor: colors.canvas }]}
          keyboardShouldPersistTaps="handled"
          onScroll={statusBar.onScroll}
          scrollEventThrottle={32}>
          <ScreenHeader title={isNew ? 'Aset Baru' : 'Ubah Aset'} onBack={() => router.back()} onLayout={statusBar.onHeaderLayout} />

          <View style={styles.body}>
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <FormField
                label="Nama aset"
                value={form.name}
                onChangeText={(name) => patch({ name })}
                placeholder="mis. Jago, GoPay, Reksa Dana"
                maxLength={40}
                autoFocus={isNew}
              />
            </View>

            <View style={styles.group}>
              <AppText variant="overline" color="textSecondary" style={styles.groupLabel}>
                Jenis
              </AppText>
              <View style={styles.types}>
                {ASSET_TYPE_ORDER.map((t) => {
                  const meta = ASSET_TYPE_META[t];
                  const selected = form.type === t;
                  return (
                    <Pressable
                      key={t}
                      onPress={() => patch({ type: t })}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={meta.label}
                      style={({ pressed }) => [
                        styles.type,
                        selected
                          ? { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderWidth: 1.5 }
                          : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
                        pressed && !selected && { opacity: 0.7 },
                      ]}>
                      <IconChip icon={meta.icon} color={categoryColors[meta.color]} />
                      <AppText variant="overline" color={selected ? 'primary' : 'textPrimary'} numberOfLines={1}>
                        {meta.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
              {form.type === 'gold' && (
                <AppText variant="caption" color="textSecondary" style={styles.groupLabel}>
                  Gram & nilai emas dicatat lewat Beli/Jual Emas di layar Aset.
                </AppText>
              )}
            </View>

            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MoneyField
                label="Saldo awal"
                value={form.openingBalance}
                onChange={(openingBalance) => patch({ openingBalance })}
                hint="Saldo = saldo awal + semua transaksi aset ini."
              />
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <Pressable
                onPress={() => patch({ negative: !form.negative })}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: form.negative }}
                style={({ pressed }) => [styles.check, pressed && { backgroundColor: colors.chip }]}>
                <View
                  style={[
                    styles.box,
                    { borderColor: form.negative ? colors.primary : colors.borderStrong },
                    form.negative && { backgroundColor: colors.primary },
                  ]}>
                  {form.negative && <Icon name="check" color={colors.textOnPrimary} size={16} />}
                </View>
                <AppText variant="labelRegular" style={styles.flex}>
                  Saldo awal minus (utang / kartu kredit)
                </AppText>
              </Pressable>
            </View>

            {!isNew && (
              <Pressable
                onPress={toggleArchive}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.card,
                  styles.archiveBtn,
                  { backgroundColor: colors.card, borderColor: colors.border },
                  pressed && { backgroundColor: colors.chip },
                ]}>
                <Icon name="archive" color={form.archived ? colors.primary : colors.expense} size={20} />
                <AppText variant="labelMedium" color={form.archived ? 'primary' : 'expense'}>
                  {form.archived ? 'Pulihkan aset' : 'Arsipkan aset'}
                </AppText>
              </Pressable>
            )}
            {!isNew && !form.archived && (
              <AppText variant="caption" color="textSecondary" style={styles.groupLabel}>
                Aset arsip tidak muncul saat mencatat dan tidak dihitung di Total Aset. Transaksinya tetap tersimpan.
              </AppText>
            )}
          </View>
        </ScrollView>

        <StickyFooter keyboardOpen={keyboardOpen}>
          {error && (
            <AppText variant="caption" color="expense" style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </AppText>
          )}
          <PrimaryButton label={isNew ? 'Tambah Aset' : 'Simpan Perubahan'} onPress={save} disabled={!canSave} />
        </StickyFooter>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  content: { flexGrow: 1 },
  body: { padding: 20, gap: 16 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
  group: { gap: 8 },
  groupLabel: { paddingHorizontal: 4 },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  type: { width: '31.6%', flexGrow: 1, alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 16 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  archiveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52 },
  error: { marginBottom: 8, textAlign: 'center' },
});
