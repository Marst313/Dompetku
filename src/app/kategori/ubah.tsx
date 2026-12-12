/**
 * Tambah / ubah kategori (dari Kelola) — tidak ada di Figma. Pola header 03, kartu & field gaya
 * Tambah Transaksi; pratinjau memakai `Tile · *` Figma agar terlihat persis seperti di grid kategori.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Button';
import { CategoryTile } from '@/components/CategoryTile';
import { FormScreen } from '@/components/FormScreen';
import { Icon, type IconName } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { CategoryNotFound } from '@/components/NotFoundScreen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useSnackbar } from '@/components/Snackbar';
import { db } from '@/db/client';
import type { CategoryKind } from '@/db/schema';
import { CATEGORY_COLORS, CATEGORY_ICONS, COLOR_NAMES } from '@/features/categories/catalog';
import { SubcategoryEditorRow, type SubDraft } from '@/features/categories/SubcategoryEditorRow';
import { chunk } from '@/lib/chunk';
import { MAX_NAME, MAX_SHORT } from '@/lib/limits';
import { userMessage } from '@/lib/safely';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import {
  CategoryError,
  getCategoryWithSubs,
  saveCategory,
  setCategoryArchived,
  type CategoryDraft,
} from '@/repositories/categories';
import { useTheme } from '@/theme/ThemeProvider';
import { fontFamily, typography, type CategoryColor } from '@/theme/tokens';

const ICONS_PER_ROW = 6;

type Form = Omit<CategoryDraft, 'subs'> & { subs: SubDraft[]; archived: boolean };

function loadForm(id: string | undefined, kind: CategoryKind): Form | null {
  if (!id) {
    return { kind, name: '', shortName: '', icon: 'other', color: 'green', subs: [], archived: false };
  }
  const c = getCategoryWithSubs(db, id);
  if (!c) return null;
  return {
    id: c.id,
    kind: c.kind,
    name: c.name,
    shortName: c.shortName ?? '',
    icon: c.icon,
    color: c.color,
    archived: c.isArchived,
    subs: c.children.map((s) => ({ key: s.id, id: s.id, name: s.name, isArchived: s.isArchived })),
  };
}

const snapshot = (f: Form) =>
  JSON.stringify([f.name.trim(), f.shortName.trim(), f.icon, f.color, f.subs.map((s) => [s.id, s.name.trim(), s.isArchived])]);

export default function UbahKategoriScreen() {
  const params = useLocalSearchParams<{ id?: string; kind?: string }>();
  const [initial] = useState(() => loadForm(params.id, params.kind === 'income' ? 'income' : 'expense'));
  if (!initial) {
    return <CategoryNotFound />;
  }
  return <Editor initial={initial} />;
}

function Editor({ initial }: { initial: Form }) {
  const { colors, categoryColors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const showSnackbar = useSnackbar();
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [initialSnap] = useState(() => snapshot(initial));
  const nextKey = useRef(0);
  const [focusKey, setFocusKey] = useState<string | null>(null);

  const isNew = !initial.id;
  const tint = categoryColors[form.color as CategoryColor] ?? categoryColors.slate;
  const dirty = snapshot(form) !== initialSnap;
  const canSave = form.name.trim().length > 0 && (isNew || dirty);
  const kindWord = form.kind === 'expense' ? 'pengeluaran' : 'pemasukan';

  const patch = (p: Partial<Form>) => {
    setForm((f) => ({ ...f, ...p }));
    setError(null);
  };
  const patchSub = (key: string, p: Partial<SubDraft>) => {
    setForm((f) => ({ ...f, subs: f.subs.map((s) => (s.key === key ? { ...s, ...p } : s)) }));
    setError(null);
  };
  const addSub = () => {
    const key = `new-${nextKey.current++}`;
    setForm((f) => ({ ...f, subs: [...f.subs, { key, name: '', isArchived: false }] }));
    setFocusKey(key);
  };

  const save = () => {
    try {
      // Baris sub baru yang dibiarkan kosong diabaikan.
      const subs = form.subs.filter((s) => s.id || s.name.trim());
      saveCategory(db, { ...form, subs });
      router.back();
      showSnackbar({ message: isNew ? `Kategori ${form.name.trim()} ditambahkan` : 'Perubahan kategori disimpan' });
    } catch (e) {
      setError(userMessage(e, [CategoryError], 'Belum tersimpan. Coba sekali lagi.'));
    }
  };

  const toggleArchive = () => {
    if (!form.id) return;
    const id = form.id;
    const archive = !form.archived;
    try {
      setCategoryArchived(db, id, archive);
      router.back();
      showSnackbar(
        archive
          ? {
              message: `${initial.name} diarsipkan`,
              actionLabel: 'Urungkan',
              onAction: () => setCategoryArchived(db, id, false),
            }
          : { message: `${initial.name} dipulihkan` },
      );
    } catch (e) {
      setError(userMessage(e, [CategoryError], 'Belum berhasil. Coba sekali lagi.'));
    }
  };

  const iconRows = chunk(CATEGORY_ICONS, ICONS_PER_ROW);

  const inputStyle = [styles.input, { color: colors.textPrimary }];

  return (
    <FormScreen
      statusBar={statusBar}
      footerError={error}
      footer={<PrimaryButton label={isNew ? 'Tambah Kategori' : 'Simpan Perubahan'} onPress={save} disabled={!canSave} />}>
      <ScreenHeader
        title={isNew ? 'Kategori Baru' : 'Ubah Kategori'}
        onBack={() => router.back()}
        onLayout={statusBar.onHeaderLayout}
      />

      <View style={styles.body}>
        {/* Pratinjau tile */}
        <View style={[styles.card, styles.preview, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.tile}>
            <CategoryTile
              label={form.shortName.trim() || form.name.trim() || 'Nama'}
              icon={form.icon as IconName}
              color={form.color as CategoryColor}
              selected={false}
              onPress={() => {}}
            />
          </View>
          <View style={styles.previewText}>
            <AppText variant="labelMedium">Pratinjau tile</AppText>
            <AppText variant="caption" color="textSecondary">
              Begini tampilannya di grid kategori {kindWord} saat mencatat.
            </AppText>
          </View>
        </View>

        {/* Nama & label tile */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.field}>
            <AppText variant="overline" color="textSecondary" nativeID="label-nama">
              Nama kategori
            </AppText>
            <TextInput
              value={form.name}
              onChangeText={(name) => patch({ name })}
              placeholder={form.kind === 'expense' ? 'mis. Belanja' : 'mis. Freelance'}
              placeholderTextColor={colors.textSecondary}
              maxLength={MAX_NAME}
              autoFocus={isNew}
              returnKeyType="next"
              accessibilityLabelledBy="label-nama"
              style={inputStyle}
            />
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.field}>
            <AppText variant="overline" color="textSecondary" nativeID="label-tile">
              Label tile (opsional)
            </AppText>
            <TextInput
              value={form.shortName}
              onChangeText={(shortName) => patch({ shortName })}
              placeholder={form.name.trim() || 'Sama dengan nama'}
              placeholderTextColor={colors.textSecondary}
              maxLength={MAX_SHORT}
              accessibilityLabelledBy="label-tile"
              style={inputStyle}
            />
            <AppText variant="caption" color="textSecondary">
              Nama pendek untuk tile bila nama panjang terpotong, maks. 12 huruf.
            </AppText>
          </View>
        </View>

        {/* Warna */}
        <View style={styles.group}>
          <AppText variant="overline" color="textSecondary" style={styles.groupLabel}>
            Warna
          </AppText>
          <View style={[styles.card, styles.swatches, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {CATEGORY_COLORS.map((c) => {
              const selected = form.color === c;
              return (
                <Pressable
                  key={c}
                  onPress={() => patch({ color: c })}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={COLOR_NAMES[c]}
                  hitSlop={4}
                  style={[styles.swatchRing, selected && { borderColor: categoryColors[c] }]}>
                  <View style={[styles.swatch, { backgroundColor: categoryColors[c] }]}>
                    {selected && <Icon name="check" color={colors.card} />}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Ikon */}
        <View style={styles.group}>
          <AppText variant="overline" color="textSecondary" style={styles.groupLabel}>
            Ikon
          </AppText>
          <View style={[styles.card, styles.icons, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {iconRows.map((row, r) => (
              <View key={r} style={styles.iconRow}>
                {Array.from({ length: ICONS_PER_ROW }, (_, i) => {
                  const icon = row[i];
                  if (!icon) return <View key={i} style={styles.iconBlank} />;
                  const selected = form.icon === icon;
                  return (
                    <Pressable
                      key={icon}
                      onPress={() => patch({ icon })}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Ikon ${icon}`}
                      style={[styles.iconCell, selected && { borderColor: tint }]}>
                      <IconChip icon={icon} color={selected ? tint : colors.textSecondary} />
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>

        {/* Sub kategori */}
        <View style={styles.group}>
          <AppText variant="overline" color="textSecondary" style={styles.groupLabel}>
            Sub kategori
          </AppText>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {form.subs.map((s, i) => (
              <Fragment key={s.key}>
                {i > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
                <SubcategoryEditorRow
                  sub={s}
                  index={i}
                  autoFocus={focusKey === s.key}
                  onChange={(p) => patchSub(s.key, p)}
                  onRemove={() => setForm((f) => ({ ...f, subs: f.subs.filter((x) => x.key !== s.key) }))}
                />
              </Fragment>
            ))}
            {form.subs.length > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
            <Pressable
              onPress={addSub}
              accessibilityRole="button"
              style={({ pressed }) => [styles.subRow, pressed && { backgroundColor: colors.chip }]}>
              <Icon name="plusSm" color={colors.primary} />
              <AppText variant="labelMedium" color="primary">
                Tambah sub kategori
              </AppText>
            </Pressable>
          </View>
          <AppText variant="caption" color="textSecondary" style={styles.groupLabel}>
            Sub yang diarsipkan tidak muncul saat mencatat; transaksi lamanya tetap aman.
          </AppText>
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
              {form.archived ? 'Pulihkan kategori' : 'Arsipkan kategori'}
            </AppText>
          </Pressable>
        )}
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, gap: 16 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  tile: { width: 80 },
  previewText: { flex: 1, gap: 2 },
  field: { gap: 4, paddingVertical: 12, paddingHorizontal: 16 },
  input: {
    fontFamily: fontFamily[600],
    fontSize: typography.bodyStrong.fontSize,
    paddingVertical: 4,
    paddingHorizontal: 0,
  },
  group: { gap: 8 },
  groupLabel: { paddingHorizontal: 4 },
  swatches: { flexDirection: 'row', justifyContent: 'space-between', padding: 12 },
  swatchRing: { padding: 3, borderRadius: 22, borderWidth: 2, borderColor: 'transparent' },
  swatch: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  icons: { padding: 12, gap: 8 },
  iconRow: { flexDirection: 'row', justifyContent: 'space-between' },
  iconCell: { padding: 2, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  iconBlank: { width: 48, height: 48 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, paddingHorizontal: 16 },
  archiveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52 },
});
