/**
 * Isi bottom sheet untuk input detail (tidak ada di Figma; mengikuti gaya sheet frame 02).
 * Komponen di sini hanya ISI — layar memakai satu <BottomSheet> yang isinya diganti,
 * supaya perpindahan (mis. Pilih aset → Aset baru) tidak membuka modal kedua.
 */
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import type { Asset } from '@/db/schema';
import { useTheme } from '@/theme/ThemeProvider';
import { typography } from '@/theme/tokens';

// ── Teks (catatan, sub kategori baru, aset baru) ────────────────────────────

type TextFieldFormProps = {
  label: string;
  initial?: string;
  placeholder?: string;
  maxLength: number;
  submitLabel: string;
  /** Kembalikan pesan error untuk ditampilkan, atau null bila berhasil. */
  onSubmit: (value: string) => string | null;
  /** Izinkan menyimpan teks kosong (mis. menghapus catatan). */
  allowEmpty?: boolean;
  /** Saran untuk teks saat ini (mis. catatan dari riwayat); mengetuk saran mengisi teks. */
  suggest?: (text: string) => string[];
};

export function TextFieldForm({
  label,
  initial = '',
  placeholder,
  maxLength,
  submitLabel,
  onSubmit,
  allowEmpty,
  suggest,
}: TextFieldFormProps) {
  const { colors } = useTheme();
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const query = text.trim();
  const suggestions = useMemo(() => (suggest ? suggest(query) : []), [suggest, query]);

  const change = (t: string) => {
    setText(t);
    if (error) setError(null);
  };

  const submit = () => {
    if (!allowEmpty && !text.trim()) return;
    setError(onSubmit(text.trim()));
  };

  return (
    <>
      <View style={styles.field}>
        <AppText variant="overline" color="textSecondary">
          {label}
        </AppText>
        <TextInput
          value={text}
          onChangeText={change}
          autoFocus
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          maxLength={maxLength}
          returnKeyType="done"
          onSubmitEditing={submit}
          selectionColor={colors.primary}
          accessibilityLabel={label}
          style={[
            styles.input,
            { color: colors.textPrimary, borderBottomColor: error ? colors.expense : colors.primary },
          ]}
        />
        {error ? (
          <AppText variant="caption" color="expense" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : (
          <AppText variant="caption" color="textSecondary">
            {text.length}/{maxLength}
          </AppText>
        )}
      </View>
      {suggestions.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          accessibilityLabel="Saran dari riwayat"
          contentContainerStyle={styles.suggestions}>
          {suggestions.map((s) => (
            <Chip key={s} label={s} onPress={() => change(s.slice(0, maxLength))} />
          ))}
        </ScrollView>
      )}
      <PrimaryButton label={submitLabel} onPress={submit} disabled={!allowEmpty && !text.trim()} />
    </>
  );
}

// ── Aset ────────────────────────────────────────────────────────────────────

type AssetListProps = {
  assets: Asset[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onAddNew: () => void;
};

export function AssetList({ assets, selectedId, onSelect, onAddNew }: AssetListProps) {
  const { colors } = useTheme();
  const divider = <View style={[styles.divider, { backgroundColor: colors.border }]} />;
  return (
    <ScrollView style={styles.listScroll} bounces={false}>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {assets.map((a, i) => {
          const selected = a.id === selectedId;
          return (
            <View key={a.id}>
              {i > 0 && divider}
              <Pressable
                onPress={() => onSelect(a.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chip }]}>
                <Icon name="walletSm" color={selected ? colors.primary : colors.textSecondary} />
                <AppText variant="labelMedium" color={selected ? 'primary' : 'textPrimary'} style={styles.flex}>
                  {a.name}
                </AppText>
                {selected && <Icon name="check" color={colors.primary} />}
              </Pressable>
            </View>
          );
        })}
        {assets.length > 0 && divider}
        <Pressable
          onPress={onAddNew}
          accessibilityRole="button"
          style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chip }]}>
          <View style={styles.plusBox}>
            <Icon name="plusSm" color={colors.primary} />
          </View>
          <AppText variant="labelMedium" color="primary" style={styles.flex}>
            Aset baru
          </AppText>
        </Pressable>
      </View>
    </ScrollView>
  );
}

// ── Tanggal & jam ───────────────────────────────────────────────────────────

/** Android: dialog tanggal lalu jam bawaan sistem (tanpa sheet). */
export function openAndroidDateTime(value: number, onChange: (ms: number) => void) {
  DateTimePickerAndroid.open({
    value: new Date(value),
    mode: 'date',
    maximumDate: new Date(),
    onChange: (e, date) => {
      if (e.type !== 'set' || !date) return;
      DateTimePickerAndroid.open({
        value: date,
        mode: 'time',
        is24Hour: true,
        onChange: (e2, time) => {
          if (e2.type === 'set' && time) onChange(time.getTime());
        },
      });
    },
  });
}

/** iOS: kalender + jam inline. */
export function DateTimeForm({ value, onSubmit }: { value: number; onSubmit: (ms: number) => void }) {
  const { colors, scheme } = useTheme();
  const [draft, setDraft] = useState(new Date(value));
  return (
    <>
      <DateTimePicker
        value={draft}
        mode="datetime"
        display="inline"
        locale="id-ID"
        maximumDate={new Date()}
        accentColor={colors.primary}
        themeVariant={scheme}
        onChange={(_, d) => d && setDraft(d)}
      />
      <PrimaryButton label="Pakai tanggal ini" onPress={() => onSubmit(draft.getTime())} />
    </>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  input: {
    fontFamily: typography.bodyStrong.fontFamily,
    fontSize: typography.bodyStrong.fontSize,
    height: 44,
    borderBottomWidth: 1,
    paddingVertical: 0,
  },
  suggestions: { gap: 8 },
  listScroll: { flexGrow: 0 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  plusBox: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
