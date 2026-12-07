/**
 * Membuat `assets/sample/Contoh_Dompetku.xlsx` — data DUMMY (karangan) untuk mencoba Impor,
 * mengisi simulator saat membuat screenshot/rekaman, dan uji impor/ekspor.
 * Format sama dengan file ekspor Dompetku / aplikasi Pengelola Keuangan (12 kolom, §6.1).
 *
 * Deterministik: angka acak memakai seed tetap, jadi hasilnya selalu sama.
 *   node scripts/make-sample-excel.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as XLSX from 'xlsx';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sample', 'Contoh_Dompetku.xlsx');

// ── RNG ber-seed (mulberry32) ────────────────────────────────────────────────
let seed = 20261204;
const rand = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (min, max, step = 1000) => Math.round((min + rand() * (max - min)) / step) * step;

// ── waktu (WIB) → serial Excel ───────────────────────────────────────────────
const WIB = 7 * 3600_000;
const at = (y, m, d, h, min = 0) => Date.UTC(y, m - 1, d, h, min) - WIB;
const serial = (ms) => (ms + WIB) / 86_400_000 + 25569;

const rows = [];
const add = (ms, asset, category, sub, note, idr, type) => rows.push({ ms, asset, category, sub, note, idr, type });
const expense = (ms, asset, category, sub, note, idr) => add(ms, asset, category, sub, note, idr, 'Pengeluaran');
const income = (ms, asset, category, note, idr) => add(ms, asset, category, '', note, idr, 'Pendapatan');
const transfer = (ms, from, to, note, idr) => add(ms, from, to, '', note, idr, 'Transfer keluar');

const TUNAI = 'Tunai';
const BANK = 'Rekening Bank';
const EWALLET = 'E-Wallet';
const EMAS = 'Emas';

const MAKANAN = '🍜 Makanan';
const TRANSPORT = '🚖 Transportasi';
const SOSIAL = '👬🏻 Kehidupan sosial';
const BULANAN = '🌛 Kebutuhan Bulanan';

// Saldo awal
income(at(2026, 9, 1, 8), BANK, 'Edit saldo', 'Saldo awal', 8_000_000);
income(at(2026, 9, 1, 8, 5), TUNAI, 'Edit saldo', 'Saldo awal', 300_000);

const START = at(2026, 9, 1, 0);
const END = at(2026, 12, 3, 23, 59);
for (let day = START; day <= END; day += 86_400_000) {
  const d = new Date(day + WIB);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  const date = d.getUTCDate();
  const dow = d.getUTCDay(); // 0 = Minggu
  const t = (h, min = 0) => at(y, m, date, h, min);

  // Bulanan
  if (date === 1) {
    expense(t(9), BANK, BULANAN, 'Sewa', 'Sewa kamar', 1_500_000);
    expense(t(9, 10), BANK, BULANAN, 'Internet', 'Internet rumah', 300_000);
    // Nabung emas: Rupiah + gram di hari yang sama (§15.1)
    const gram = Math.round((0.4 + rand() * 0.03) * 1000) / 1000;
    transfer(t(10), BANK, EMAS, 'Nabung emas', 1_000_000);
    income(t(10, 2), 'Emas Per Gram', 'Lainnya', 'Nabung emas', gram);
  }
  if (date === 5) expense(t(19), EWALLET, BULANAN, 'Listrik', 'Token listrik', between(150_000, 250_000, 50_000));
  if (date === 10) expense(t(19), EWALLET, BULANAN, 'Pulsa', 'Paket data', 100_000);
  if (date === 25) income(t(9), BANK, '💰 Gaji', 'Gaji bulanan', 7_500_000);

  // Harian: makan
  expense(t(7, 30), pick([TUNAI, EWALLET]), MAKANAN, 'Makan', 'Sarapan', between(10_000, 20_000));
  expense(t(12, 15), pick([TUNAI, EWALLET, EWALLET]), MAKANAN, 'Makan', 'Makan siang', between(18_000, 40_000));
  if (rand() < 0.6) expense(t(15, 30), pick([TUNAI, EWALLET]), MAKANAN, 'Minuman', pick(['Kopi', 'Es teh', 'Jus']), between(8_000, 30_000));
  if (rand() < 0.7) expense(t(19, 30), pick([TUNAI, EWALLET]), MAKANAN, 'Makan', 'Makan malam', between(20_000, 45_000));

  // Transportasi
  if (dow === 1 || dow === 4) expense(t(8), TUNAI, TRANSPORT, 'Bensin', 'Isi bensin', between(25_000, 50_000, 5_000));
  if (rand() < 0.35) expense(t(8, 20), TUNAI, TRANSPORT, 'Parkir', 'Parkir', pick([2_000, 3_000, 5_000]));
  if (rand() < 0.15) expense(t(18), EWALLET, TRANSPORT, 'Gojek/Grab', 'Ojek online', between(15_000, 35_000));

  // Akhir pekan
  if (dow === 6 && rand() < 0.7) expense(t(16), pick([EWALLET, BANK]), SOSIAL, pick(['Hobi', 'Teman', 'Keluarga']), pick(['Nonton', 'Nongkrong', 'Main futsal', 'Makan keluarga']), between(50_000, 200_000, 5_000));
  if (dow === 0 && rand() < 0.3) expense(t(11), EWALLET, '🧥 Pakaian', 'Laundry', 'Laundry kiloan', between(30_000, 60_000, 5_000));

  // Sesekali
  if (rand() < 0.04) expense(t(13), BANK, '🧘🏼 Kesehatan', pick(['Obat', 'Dokter']), pick(['Vitamin', 'Periksa gigi', 'Obat flu']), between(40_000, 250_000, 5_000));
  if (rand() < 0.03) expense(t(14), BANK, '🖼 Improvement', pick(['Buku', 'Course']), pick(['Buku', 'Kelas online']), between(80_000, 300_000, 5_000));
  if (rand() < 0.05) expense(t(17), TUNAI, '♥️ Sedekah', '', 'Infaq', pick([10_000, 20_000, 50_000]));

  // Transfer
  if (dow === 1) transfer(t(7), BANK, EWALLET, 'Top up e-wallet', 500_000);
  if (dow === 1) transfer(t(7, 10), BANK, TUNAI, 'Tarik tunai', 400_000);
}

// Sekali-sekali
income(at(2026, 10, 12, 10), BANK, '🏅 Bonus', 'Bonus proyek', 1_250_000);
income(at(2026, 11, 20, 18), EWALLET, '🎁 Hadiah', 'Hadiah ulang tahun', 200_000);
expense(at(2026, 11, 8, 15), BANK, '🧥 Pakaian', 'Baju', 'Kemeja kerja', 189_000);
// Jual emas (Rupiah + gram)
transfer(at(2026, 11, 22, 10), EMAS, BANK, 'Jual emas', 500_000);
add(at(2026, 11, 22, 10, 1), 'Emas Per Gram', BANK, '', 'Jual emas', 0.2, 'Transfer keluar');

// ── tulis ────────────────────────────────────────────────────────────────────
rows.sort((a, b) => b.ms - a.ms);
const HEADER = ['Tanggal', 'Aset', 'Kategori', 'Sub kategori', 'Catatan', 'IDR', 'Pendapatan/Pengeluaran', 'Menandai', 'Deskripsi', 'Total', 'Mata uang', 'Aset'];
const aoa = [HEADER, ...rows.map((r) => [serial(r.ms), r.asset, r.category, r.sub, r.note, r.idr, r.type, '', '', r.idr, 'IDR', r.idr])];
const ws = XLSX.utils.aoa_to_sheet(aoa);
for (let r = 1; r < aoa.length; r++) {
  ws[XLSX.utils.encode_cell({ r, c: 0 })].z = 'yyyy-mm-dd hh:mm:ss';
  for (const c of [5, 9, 11]) ws[XLSX.utils.encode_cell({ r, c })].z = aoa[r][1] === 'Emas Per Gram' ? '0.###' : '#,##0';
}
ws['!cols'] = [20, 14, 22, 16, 24, 12, 22, 10, 16, 12, 10, 12].map((wch) => ({ wch }));
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'Transaksi');
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
console.log(`${rows.length} baris → ${OUT}`);
