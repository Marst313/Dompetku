/** Pilih & baca file Excel, serta bagikan template (expo-document-picker, expo-file-system, expo-sharing). */
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { formatMegabytes, MAX_IMPORT_BYTES } from '@/lib/limits';
import { templateBytes } from '@/services/excel/workbook';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export type PickedFile = { name: string; bytes: Uint8Array };

export class FileReadError extends Error {}

/** null = pengguna membatalkan pemilihan. */
export async function pickExcelFile(): Promise<PickedFile | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: [XLSX_MIME, 'application/vnd.ms-excel', 'application/octet-stream'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  if (!/\.xlsx?$/i.test(asset.name)) throw new FileReadError(`“${asset.name}” bukan file Excel (.xlsx).`);
  if (asset.size && asset.size > MAX_IMPORT_BYTES) {
    throw new FileReadError(`File terlalu besar (maks. ${formatMegabytes(MAX_IMPORT_BYTES)}).`);
  }
  try {
    const bytes = await new File(asset.uri).bytes();
    return { name: asset.name, bytes };
  } catch {
    throw new FileReadError('File tidak bisa dibuka. Coba simpan ulang dari aplikasi asalnya.');
  }
}

/** Baca file di folder dokumen aplikasi (QA mode dev: file disalin ke simulator). */
export async function readLocalFile(name: string): Promise<PickedFile> {
  const file = new File(Paths.document, name);
  if (!file.exists) throw new FileReadError(`File “${name}” tidak ada di folder dokumen aplikasi.`);
  return { name, bytes: await file.bytes() };
}

/** Tulis .xlsx ke cache lalu buka share sheet (Files, Drive, WhatsApp, email). */
export async function shareXlsx(bytes: Uint8Array, name: string, dialogTitle: string): Promise<void> {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(bytes);
  await shareFile(file.uri, XLSX_MIME, 'org.openxmlformats.spreadsheetml.sheet', dialogTitle);
}

/** Buka share sheet untuk file yang sudah ada. */
export async function shareFile(uri: string, mimeType: string, UTI: string, dialogTitle: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new FileReadError('Berbagi file tidak tersedia di perangkat ini.');
  await Sharing.shareAsync(uri, { mimeType, UTI, dialogTitle });
}

export const shareTemplate = () => shareXlsx(templateBytes(), 'Template_Impor_Dompetku.xlsx', 'Simpan template impor');
