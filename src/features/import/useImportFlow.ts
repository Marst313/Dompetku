import { useState } from 'react';

import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { MAX_IMPORT_ROWS as MAX_ROWS } from '@/lib/limits';
import { userMessage } from '@/lib/safely';
import { canUndo, commitImport, lastImport, undoImport, type CommitResult } from '@/services/excel/commit';
import { parseSheet, type ParseResult } from '@/services/excel/parse';
import { planImport, validRowCount, type ImportPlan } from '@/services/excel/plan';
import { readSheetRows } from '@/services/excel/workbook';

import { FileReadError, pickExcelFile, readLocalFile, type PickedFile } from './files';

export type ImportState =
  | { status: 'idle' }
  | { status: 'reading'; fileName?: string }
  | { status: 'error'; fileName?: string; message: string }
  | { status: 'preview'; fileName: string; parsed: ParseResult; plan: ImportPlan };

/** Beri kesempatan UI menggambar indikator sebelum kerja sinkron yang berat. */
const afterPaint = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));

/**
 * Alur impor (§8.6): pilih file → baca & validasi di HP → pratinjau → konfirmasi → tulis satu transaksi.
 * Tidak ada yang ditulis ke database sebelum `confirm()`.
 */
export function useImportFlow() {
  const [state, setState] = useState<ImportState>({ status: 'idle' });
  const [autoMatch, setAutoMatchState] = useState(true);
  const last = useDbQuery(() => lastImport(db), ['import_batches'], []);

  const load = async (getFile: () => Promise<PickedFile | null>) => {
    setState({ status: 'reading' });
    try {
      const file = await getFile();
      if (!file) {
        setState({ status: 'idle' });
        return;
      }
      setState({ status: 'reading', fileName: file.name });
      await afterPaint();
      let parsed: ParseResult;
      try {
        parsed = parseSheet(readSheetRows(file.bytes));
      } catch {
        throw new FileReadError('Isi file tidak terbaca sebagai Excel. Pastikan formatnya .xlsx.');
      }
      if (parsed.fileError) throw new FileReadError(parsed.fileError);
      if (parsed.totalRows > MAX_ROWS)
        throw new FileReadError(`File berisi ${parsed.totalRows} baris, melebihi batas ${MAX_ROWS}.`);
      const plan = planImport(db, parsed, { fileName: file.name, autoMatch });
      setState({ status: 'preview', fileName: file.name, parsed, plan });
    } catch (e) {
      setState({
        status: 'error',
        message: userMessage(e, [FileReadError], 'File belum bisa dibaca. Coba pilih ulang.'),
      });
    }
  };

  const choose = () => load(pickExcelFile);
  /** Hanya untuk QA di mode dev: baca file yang sudah ada di folder dokumen aplikasi. */
  const loadLocal = (name: string) => load(() => readLocalFile(name));

  const setAutoMatch = (v: boolean) => {
    setAutoMatchState(v);
    if (state.status === 'preview') {
      setState({ ...state, plan: planImport(db, state.parsed, { fileName: state.fileName, autoMatch: v }) });
    }
  };

  /** Tulis ke database. Mengembalikan hasil, atau null bila tidak ada yang bisa diimpor. */
  const confirm = (): CommitResult | null => {
    if (state.status !== 'preview' || validRowCount(state.plan) === 0) return null;
    // Rencana dihitung ulang supaya data terbaru (mis. transaksi baru) ikut diperiksa duplikatnya.
    const fresh = planImport(db, state.parsed, { fileName: state.fileName, autoMatch });
    const res = commitImport(db, fresh);
    setState({ status: 'idle' });
    return res;
  };

  const reset = () => setState({ status: 'idle' });

  return {
    state,
    autoMatch,
    setAutoMatch,
    choose,
    loadLocal,
    confirm,
    reset,
    last,
    canUndoLast: canUndo(last),
    undo: (batchId: string) => undoImport(db, batchId),
  };
}
