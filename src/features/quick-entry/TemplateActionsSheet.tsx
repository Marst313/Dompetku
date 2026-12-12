/** Tekan lama chip Catat Cepat → ganti nama / hapus template (§9; tidak ada di Figma, gaya sheet 02). */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Icon } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { useSnackbar } from '@/components/Snackbar';
import { db } from '@/db/client';
import { TextFieldForm } from '@/features/transaction-form/pickers';
import {
  deleteQuickTemplate,
  renameQuickTemplate,
  restoreQuickTemplate,
  templateMeta,
  type QuickTemplateItem,
} from '@/repositories/quickTemplates';
import { useTheme } from '@/theme/ThemeProvider';

import { templateIcon } from './QuickEntrySheet';

type Props = { template: QuickTemplateItem | null; onClose: () => void };

export function TemplateActionsSheet({ template, onClose }: Props) {
  const { categoryColors } = useTheme();
  const icon = template ? templateIcon(template) : null;
  return (
    <BottomSheet
      visible={!!template}
      scrollable
      title={template?.label ?? ''}
      subtitle={template ? templateMeta(template) : undefined}
      icon={icon ? <IconChip icon={icon.name} color={categoryColors[icon.color]} size={48} /> : undefined}
      onClose={onClose}>
      {template && <Body key={template.id} template={template} onClose={onClose} />}
    </BottomSheet>
  );
}

function Body({ template, onClose }: { template: QuickTemplateItem; onClose: () => void }) {
  const { colors } = useTheme();
  const showSnackbar = useSnackbar();
  const [renaming, setRenaming] = useState(false);

  if (renaming) {
    return (
      <TextFieldForm
        label="Nama template"
        initial={template.label}
        maxLength={30}
        submitLabel="Simpan nama"
        onSubmit={(v) => {
          const err = renameQuickTemplate(db, template.id, v);
          if (!err) onClose();
          return err;
        }}
      />
    );
  }

  const remove = () => {
    deleteQuickTemplate(db, template.id);
    onClose();
    showSnackbar({
      message: `Template “${template.label}” dihapus`,
      actionLabel: 'Urungkan',
      onAction: () => restoreQuickTemplate(db, template.id),
    });
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Pressable
        onPress={() => setRenaming(true)}
        accessibilityRole="button"
        style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chip }]}>
        <Icon name="edit" color={colors.textSecondary} size={20} />
        <AppText variant="labelMedium" style={styles.flex}>
          Ganti nama
        </AppText>
        <Icon name="chevronRight" color={colors.textSecondary} />
      </Pressable>
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <Pressable
        onPress={remove}
        accessibilityRole="button"
        style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chip }]}>
        <Icon name="trash" color={colors.expense} size={20} />
        <AppText variant="labelMedium" color="expense" style={styles.flex}>
          Hapus template
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  divider: { height: 1 },
  flex: { flex: 1 },
});
