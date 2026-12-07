# Dompetku – Spesifikasi Pengembangan (Aplikasi Mobile, Tanpa Backend)

> Acuan teknis untuk membangun aplikasi **Dompetku – Pengelola Keuangan** berdasarkan desain Figma
> `Dompetku – Pengelola Keuangan (Mobile)` (page **Mobile App – Light & Dark**) dan data
> file ekspor aplikasi *Pengelola Keuangan* (format 12 kolom). Contoh data dummy: `assets/sample/Contoh_Dompetku.xlsx`.
>
> **Arsitektur: local-first, tanpa server.** Semua data disimpan di perangkat (SQLite). Satu-satunya
> akses internet adalah mengambil harga emas.
>
> Versi dokumen: 2.0 · 30 Nov 2026

---

## Daftar Isi

1. [Ringkasan Produk](#1-ringkasan-produk)
2. [Kenapa Tanpa Backend & Konsekuensinya](#2-kenapa-tanpa-backend--konsekuensinya)
3. [Tech Stack](#3-tech-stack)
4. [Arsitektur Aplikasi](#4-arsitektur-aplikasi)
5. [Model Data (SQLite)](#5-model-data-sqlite)
6. [Pemetaan Data Excel](#6-pemetaan-data-excel)
7. [Lapisan Data (Repository & Service)](#7-lapisan-data-repository--service)
8. [Logika Bisnis](#8-logika-bisnis)
9. [Layar](#9-layar)
10. [Design System](#10-design-system)
11. [Backup, Keamanan & Privasi](#11-backup-keamanan--privasi)
12. [Non-Fungsional](#12-non-fungsional)
13. [Testing & Definition of Done](#13-testing--definition-of-done)
14. [Roadmap](#14-roadmap)
15. [Keputusan Terbuka](#15-keputusan-terbuka)

---

## 1. Ringkasan Produk

Aplikasi pencatat keuangan pribadi (Bahasa Indonesia, IDR):

| # | Fitur | Inti |
|---|-------|------|
| F1 | **Pengeluaran / Pemasukan / Transfer** | Catat transaksi dengan aset, kategori, sub kategori, catatan, tanggal. |
| F2 | **Catat Cepat (recreate 1 tombol)** | Chip di Beranda berisi template; tap → transaksi dibuat ulang, cukup ubah nominal. |
| F3 | **Statistik** | Grafik pemasukan & pengeluaran **harian, mingguan, bulanan, tahunan, total**. |
| F4 | **Kategori** | Kategori + sub kategori ber-emoji, bisa dikelola. |
| F5 | **Riwayat** | Transaksi per hari, filter & pencarian. |
| F6 | **Aset** | Saldo per aset, transfer antar aset. |
| F7 | **Emas mengikuti harga** | Tabungan Emas Pegadaian Digital: nilai = gram × harga buyback terkini. |
| F8 | **Ekspor & Impor Excel** | `.xlsx` 12 kolom, sama dengan file asal. Juga berfungsi sebagai **backup**. |
| F9 | **Tema Light & Dark** | Ikut sistem atau dipilih manual. |

---

## 2. Kenapa Tanpa Backend & Konsekuensinya

Untuk satu pengguna dengan ±1.000 transaksi/tahun, server tidak diperlukan. SQLite di HP sanggup
menangani ratusan ribu baris dengan cepat.

| Keuntungan | Konsekuensi | Mitigasi |
|------------|-------------|----------|
| Tanpa biaya server & maintenance | Data hanya ada di 1 HP | Backup otomatis + ekspor Excel (bagian 11) |
| Berfungsi 100% offline | Tidak ada sinkron antar-perangkat | Pindah HP via file backup; sinkron bisa ditambah nanti |
| Data pribadi tidak keluar dari HP | Tidak ada login/pemulihan akun | Kunci aplikasi biometrik opsional |
| Pengembangan lebih cepat (1 codebase) | Harga emas diambil langsung dari HP | Cache + input manual sebagai cadangan |

> Lapisan data dibuat lewat **repository interface** (bagian 7) agar bila suatu saat butuh sinkron cloud,
> cukup menambah implementasi baru tanpa mengubah layar.

---

## 3. Tech Stack

| Kebutuhan | Pilihan |
|-----------|---------|
| Framework | **React Native + Expo (SDK terbaru)**, TypeScript strict |
| Navigasi | Expo Router |
| Database | **expo-sqlite** + **Drizzle ORM** (migrasi terversi) |
| Query reaktif | Drizzle `useLiveQuery` atau TanStack Query dengan invalidasi lokal |
| State UI | Zustand (preferensi, filter aktif) |
| Form & validasi | React Hook Form + Zod |
| Grafik | Victory Native XL atau react-native-gifted-charts |
| Excel | **SheetJS (`xlsx`)** — baca & tulis langsung di HP |
| File | expo-document-picker (impor), expo-file-system, expo-sharing (ekspor) |
| Background task | expo-background-task (refresh harga emas, backup otomatis) |
| Kunci aplikasi | expo-local-authentication (Face ID / sidik jari) |
| Penyimpanan kecil | expo-secure-store / MMKV (preferensi) |
| Font & ikon | Plus Jakarta Sans · Lucide |
| Build & rilis | EAS Build / EAS Submit |

Keputusan: **React Native + Expo** (lihat bagian 15).

---

## 4. Arsitektur Aplikasi

```
UI (screens, components)
   │  hooks: useTransactions(), useStats(), useGoldValue() …
   ▼
Services (logika bisnis: saldo, statistik, valuasi emas, impor/ekspor, Catat Cepat)
   ▼
Repositories (interface)  ──►  SqliteRepository (Drizzle)       [sekarang]
                          └─►  CloudSyncRepository              [opsional, nanti]
   ▼
expo-sqlite (file dompetku.db)        GoldPriceProvider ──► internet (harga emas saja)
```

### Struktur folder
```
dompetku/
├─ app/
│  ├─ (tabs)/
│  │  ├─ _layout.tsx        # Bottom Nav: Beranda · Statistik · [+] · Riwayat · Aset
│  │  ├─ index.tsx          # 01 Beranda
│  │  ├─ statistik.tsx      # 04/05 Statistik
│  │  ├─ riwayat.tsx        # 07 Riwayat
│  │  └─ aset.tsx           # Aset + kartu emas
│  ├─ transaksi/baru.tsx    # 03 Tambah Transaksi
│  ├─ transaksi/[id].tsx    # detail / edit
│  ├─ catat-cepat.tsx       # 02 Catat Cepat (bottom sheet)
│  ├─ kategori/index.tsx    # 06 Kategori
│  ├─ emas/transaksi.tsx    # Beli/Jual Emas (pencatatan)
│  ├─ ekspor-impor.tsx      # 08 Ekspor & Impor
│  └─ pengaturan.tsx        # tema, kunci app, backup, harga emas manual
├─ src/
│  ├─ db/                   # schema.ts, migrations/, client.ts, seed.ts
│  ├─ repositories/         # interface + implementasi SQLite
│  ├─ services/             # balance, stats, gold, excel, quickTemplate, backup
│  ├─ components/           # komponen design system
│  ├─ features/             # hooks & komponen per fitur
│  ├─ theme/                # tokens.ts, ThemeProvider
│  ├─ lib/                  # formatRupiah, date (Asia/Jakarta), uuid
│  └─ i18n/id.ts
└─ assets/                  # logo, ilustrasi (dari Canva), font
```

---

## 5. Model Data (SQLite)

- Nominal = **INTEGER Rupiah** (tanpa desimal). Gram emas = **INTEGER miligram** (5,25 g → `5250`) supaya bebas galat pembulatan.
- Waktu = INTEGER epoch milidetik (UTC); tampilan memakai `Asia/Jakarta`.
- ID = UUID v7 (TEXT) — siap bila nanti ada sinkron.
- Kolom `created_at`, `updated_at`, `deleted_at` (soft delete) di setiap tabel.

**assets**
| Kolom | Tipe | Catatan |
|-------|------|---------|
| id | TEXT PK | |
| name | TEXT | mis. Tunai, Rekening Bank, E-Wallet, Emas, Pasar Uang, Saham |
| type | TEXT | `cash \| bank \| gold \| money_market \| stock \| other` |
| opening_balance | INTEGER | saldo awal |
| icon, color | TEXT | opsional |
| is_archived | INTEGER (0/1) | |
| sort_order | INTEGER | |

**categories**
| Kolom | Tipe | Catatan |
|-------|------|---------|
| id | TEXT PK | |
| parent_id | TEXT null | null = kategori; terisi = sub kategori |
| name | TEXT | |
| emoji | TEXT | |
| kind | TEXT | `expense \| income` |
| is_archived, sort_order | INTEGER | |

Unik: `(parent_id, lower(name))`.

**transactions**
| Kolom | Tipe | Catatan |
|-------|------|---------|
| id | TEXT PK | |
| type | TEXT | `expense \| income \| transfer \| adjustment` |
| asset_id | TEXT FK | aset sumber |
| to_asset_id | TEXT null | wajib bila `transfer` |
| category_id | TEXT null | wajib bila `expense`/`income` |
| subcategory_id | TEXT null | |
| amount | INTEGER > 0 | arah ditentukan `type` (untuk `adjustment` boleh negatif) |
| note | TEXT | "Catatan" |
| description | TEXT | "Deskripsi" |
| flagged | INTEGER (0/1) | "Menandai" |
| occurred_at | INTEGER | |
| source | TEXT | `manual \| quick \| import` |
| import_batch_id | TEXT null | untuk undo impor |
| dedupe_hash | TEXT | deteksi duplikat impor |

Index: `(occurred_at DESC)`, `(category_id, occurred_at)`, `(asset_id, occurred_at)`, `(dedupe_hash)`.

**quick_templates** (Catat Cepat)
| Kolom | Tipe | Catatan |
|-------|------|---------|
| id | TEXT PK | |
| label | TEXT | teks chip |
| type, asset_id, category_id, subcategory_id, note | — | sama seperti transaksi |
| default_amount | INTEGER | nominal terakhir |
| use_count | INTEGER | |
| last_used_at | INTEGER | |

**gold_holdings**
| Kolom | Tipe | Catatan |
|-------|------|---------|
| asset_id | TEXT PK FK | aset bertipe `gold` |
| provider | TEXT | `pegadaian_digital` |
| milligrams | INTEGER | mis. **5250** (5,25 g) |
| cost_basis | INTEGER | mis. **12.000.000** |

**gold_prices** (cache harga)
| Kolom | Tipe | Catatan |
|-------|------|---------|
| price_date | TEXT PK | `YYYY-MM-DD` |
| buy_price_per_gram | INTEGER | |
| buyback_price_per_gram | INTEGER | **dipakai untuk valuasi** |
| source | TEXT | `auto:<provider> \| manual` |
| fetched_at | INTEGER | |

**import_batches**
| Kolom | Tipe | Catatan |
|-------|------|---------|
| id | TEXT PK | |
| file_name | TEXT | |
| total_rows, valid_rows, failed_rows, duplicate_rows | INTEGER | |
| committed_at | INTEGER | |
| undone_at | INTEGER null | |

**settings** (key–value): `theme`, `app_lock`, `auto_backup`, `last_backup_at`, `gold_provider`, dll.

---

## 6. Pemetaan Data Excel

### 6.1 Kolom (urutan wajib dipertahankan saat ekspor)

| # | Kolom Excel | Field | Aturan |
|---|-------------|-------|--------|
| 1 | Tanggal | `occurred_at` | datetime WIB |
| 2 | Aset | `asset_id` | cocokkan nama (case-insensitive) |
| 3 | Kategori | `category_id` **atau** `to_asset_id` | untuk `Transfer keluar` berisi **nama aset tujuan** |
| 4 | Sub kategori | `subcategory_id` | boleh kosong |
| 5 | Catatan | `note` | |
| 6 | IDR | `amount` | angka positif |
| 7 | Pendapatan/Pengeluaran | `type` | `Pengeluaran`→`expense`, `Pendapatan`→`income`, `Transfer keluar`→`transfer` |
| 8 | Menandai | `flagged` | |
| 9 | Deskripsi | `description` | |
| 10 | Total | — | abaikan saat impor; isi = `amount` saat ekspor |
| 11 | Mata uang | — | harus `IDR` |
| 12 | Aset.1 | — | abaikan saat impor; isi = `amount` saat ekspor |

### 6.2 Kasus khusus
- Kategori `Edit saldo` → `type = adjustment`.
- Nama kategori ber-emoji (`🍜 Makanan`) → emoji di depan dipisah ke kolom `emoji`.
- Kategori tanpa emoji (`Lainnya`) → emoji default `📦`.
- Aset/kategori/sub kategori yang belum ada → dibuat otomatis bila **Cocokkan kategori otomatis** aktif; jika tidak, baris gagal dengan pesan jelas.

### 6.3 Data awal (kategori bawaan)
- **Aset:** dibuat dari nama di kolom Aset (mis. Tunai, Rekening Bank, E-Wallet, Emas); `Emas Per Gram` berisi gram (§15.1).
- **Tipe:** Pengeluaran · Transfer keluar · Pendapatan.

| Kategori pengeluaran | Sub kategori |
|----------------------|--------------|
| 🍜 Makanan | Makan, Minuman, Buah Telur Jus |
| 🚖 Transportasi | Kereta, Bensin, Parkir, Service Motor, Gojek/Grab |
| 👬🏻 Kehidupan sosial | Hobi, Teman, Keluarga |
| 🌛 Kebutuhan Bulanan | Internet, Pulsa, Listrik, Air, Sewa, Cicilan |
| ♥️ Sedekah | – |
| 🧘🏼 Kesehatan | Obat, Dokter, Asuransi |
| 💄 Skincare | – |
| 💻 Pendukung Kerja | – |
| 🧥 Pakaian | Laundry, Baju |
| 🖼 Improvement | Buku, Course, Gym |
| Lainnya | – |

**Kategori pemasukan:** 💰 Gaji, 🏅 Bonus, 🎁 Hadiah.

**Onboarding:** saat pertama dibuka, tawarkan *"Impor dari Excel"* atau *"Mulai kosong"* (dengan kategori default di atas).

---

## 7. Lapisan Data (Repository & Service)

Pengganti API backend. Semua fungsi `async` dan mengembalikan tipe dari Zod schema.

```ts
interface TransactionRepo {
  list(f: { type?; assetId?; categoryId?; from?; to?; q?; flagged?; limit; cursor? }): Promise<Page<Transaction>>;
  listGroupedByDay(f): Promise<DayGroup[]>;          // Riwayat
  get(id): Promise<Transaction | null>;
  create(input: NewTransaction): Promise<Transaction>;
  update(id, patch): Promise<Transaction>;
  softDelete(id): Promise<void>;
  restore(id): Promise<void>;                         // undo hapus
}

interface StatsService {
  summary(period: 'day'|'week'|'month'|'year'|'all', date: Date): Promise<{ income; expense; net; changePct }>;
  series(g: 'day'|'week'|'month'|'year', from, to): Promise<{ bucket: string; income: number; expense: number }[]>;
  byCategory(from, to, kind): Promise<{ categoryId; name; emoji; amount; percent; count }[]>;
  byAsset(from, to): Promise<…>;
}

interface AssetService      { listWithBalance(); summary(); transfer(from, to, amount, at, note?) }
interface CategoryRepo      { tree(kind); create(); update(); archive() }
interface QuickTemplateService { top(n = 8); use(id, amount?, at?); upsertFromTransaction(tx) }
interface GoldService       { latestPrice(); refreshPrice(); setManualPrice(); value(); recordBuy(); recordSell() }
interface ExcelService      { exportXlsx(opts): Promise<FileUri>; parseImport(uri, opts): Promise<ImportPreview>; commitImport(preview); undoImport(batchId) }
interface BackupService     { createBackup(): Promise<FileUri>; restore(uri); scheduleAuto() }
```

Statistik dihitung dengan SQL langsung di SQLite, contoh bulanan:
```sql
SELECT strftime('%Y-%m', occurred_at/1000, 'unixepoch', '+7 hours') AS bucket,
       SUM(CASE WHEN type='income'  THEN amount ELSE 0 END) AS income,
       SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) AS expense
FROM transactions
WHERE deleted_at IS NULL AND occurred_at BETWEEN ? AND ?
GROUP BY bucket ORDER BY bucket;
```
Minggu dimulai **Senin**. Transfer & adjustment **tidak** dihitung sebagai pemasukan/pengeluaran.

---

## 8. Logika Bisnis

### 8.1 Saldo aset
```
saldo = opening_balance + Σ income − Σ expense + Σ transfer masuk − Σ transfer keluar + Σ adjustment
```
Dihitung dengan satu query agregat; untuk aset emas, saldo yang ditampilkan = **nilai emas kini** (8.4).

### 8.2 Validasi transaksi
- `amount` > 0.
- `expense`/`income` → kategori wajib, `kind` harus cocok.
- Sub kategori harus anak dari kategori.
- `transfer` → `to_asset_id` wajib dan ≠ `asset_id`.
- Saldo negatif diizinkan, tampilkan peringatan kecil.

### 8.3 Catat Cepat
- Toggle **Simpan ke Catat Cepat** → upsert template berdasarkan `(type, asset, kategori, sub, note)`.
- Tap chip → buka sheet dengan `default_amount`; simpan → transaksi `source = quick`, `use_count++`, `default_amount` diperbarui.
- Beranda menampilkan maksimal **8 chip** teratas.

### 8.4 Valuasi emas
```
nilai_kini      = (milligrams / 1000) × buyback_price_per_gram
untung_rugi     = nilai_kini − cost_basis
untung_rugi_pct = untung_rugi / cost_basis × 100
```
Contoh ilustrasi: 5,25 g × Rp2.400.000 = Rp12.600.000 → +Rp600.000 (+5,00%) dari modal Rp12.000.000.

**Beli:** `milligrams += mg`, `cost_basis += nominal`, dan buat transaksi `transfer` dari aset sumber ke aset emas.
**Jual:** `cost_basis −= cost_basis × mg / milligrams`, lalu `milligrams −= mg`.
Fitur ini hanya **mencatat**. Pembelian sebenarnya tetap dilakukan di aplikasi Pegadaian Digital.

### 8.5 Harga emas (satu-satunya akses internet)
- **Tidak ada API resmi publik Pegadaian.** Gunakan antarmuka `GoldPriceProvider` agar sumber mudah diganti:
  1. `PegadaianWebProvider` — membaca harga Tabungan Emas dari halaman publik Pegadaian (cek ketentuan situs; parser harus gagal dengan aman bila halaman berubah).
  2. `PublicApiProvider` — API harga emas publik sebagai cadangan; tampilkan label sumbernya karena bisa berbeda dari harga Pegadaian.
  3. `ManualProvider` — user mengetik harga buyback dari aplikasi Pegadaian.
- Kapan diambil: saat app dibuka (bila cache > 6 jam) + background task ±2× sehari.
- Simpan ke `gold_prices`; tampilkan *"Harga per 30 Nov 2026 · sumber"*. Bila > 48 jam → label **usang** + tombol "Isi harga manual".
- Tanpa internet → pakai harga cache terakhir.

### 8.6 Impor Excel (di HP)
1. Pilih file (expo-document-picker) → parse dengan SheetJS di HP.
2. Validasi per baris: header cocok (toleran urutan & huruf besar/kecil), tanggal valid, nominal > 0, tipe dikenal, mata uang `IDR`.
3. `dedupe_hash = sha256(occurred_at|asset|amount|type|note)` → baris yang sudah ada ditandai **duplikat**.
4. Layar pratinjau: total, valid, gagal, duplikat, contoh error ("Baris 14: kolom IDR kosong").
5. Konfirmasi → insert dalam **satu transaksi SQLite** dengan `import_batch_id`.
6. **Batalkan impor** tersedia 24 jam (hapus semua transaksi dengan batch tersebut).
7. Batas wajar: 20.000 baris; tampilkan progres bila > 1 detik.

### 8.7 Ekspor Excel (di HP)
- Sheet `Transaksi`: 12 kolom sesuai 6.1, urut tanggal terbaru, format tanggal `yyyy-mm-dd hh:mm:ss`, IDR `#,##0`.
- Transfer ditulis `Transfer keluar` + `Kategori = aset tujuan` agar bisa diimpor ulang.
- Opsi periode (Semua · Tahun ini · Bulan ini · Pilih) dan **Sertakan transfer antar aset**.
- Sheet `Ringkasan`: total per kategori & per bulan.
- Simpan ke cache lalu buka share sheet (Files, Google Drive, WhatsApp, email).
- **Uji round-trip wajib:** ekspor → impor ke database kosong → hasil identik.

---

## 9. Layar

Nama frame mengacu ke Figma; setiap layar punya varian **Light** dan **Dark**.

| Figma | Rute | Isi utama | Sumber data |
|-------|------|-----------|-------------|
| **01 Beranda** | `/(tabs)` | Total saldo, ringkasan bulan ini, chip **Catat Cepat**, transaksi terbaru | `AssetService.summary`, `StatsService.summary('month')`, `QuickTemplateService.top`, `TransactionRepo.list` |
| **02 Catat Cepat (sheet)** | `/catat-cepat` | Template terpilih, nominal besar, tombol Simpan | `QuickTemplateService.use` |
| **03 Tambah Transaksi** | `/transaksi/baru` | Segmen Pengeluaran/Pemasukan/Transfer, nominal, grid kategori, sub kategori, Aset/Tanggal/Catatan, toggle Simpan ke Catat Cepat | `TransactionRepo.create` |
| **04 Statistik – Bulanan** | `/(tabs)/statistik?g=month` | Tab Harian · Mingguan · Bulanan · Tahunan · Total, grafik batang, breakdown kategori | `StatsService.series`, `byCategory` |
| **05 Statistik – Harian** | `?g=day` | Grafik per hari | sama |
| *(belum di Figma)* Mingguan / Tahunan / Total | `?g=week\|year\|all` | Ikuti pola 04/05 | sama |
| **06 Kategori** | `/kategori` | Grid kategori, sub kategori, kelola, total per kategori | `CategoryRepo`, `StatsService.byCategory` |
| **07 Riwayat** | `/(tabs)/riwayat` | Ringkasan bulan, filter chip, daftar per hari + subtotal | `TransactionRepo.listGroupedByDay` |
| *(belum di Figma)* **Aset** | `/(tabs)/aset` | Daftar aset & saldo, **kartu emas** (gram, harga buyback, nilai, untung/rugi, tanggal harga), tombol Transfer | `AssetService`, `GoldService` |
| *(belum di Figma)* **Beli/Jual Emas** | `/emas/transaksi` | Gram, nominal, aset sumber | `GoldService.recordBuy/Sell` |
| **08 Ekspor & Impor – Ekspor** | `/ekspor-impor?tab=ekspor` | Jumlah transaksi, periode, format, rentang, 12 kolom, toggle transfer, **Ekspor ke Excel** | `ExcelService.exportXlsx` |
| **08 Ekspor & Impor – Impor** | `/ekspor-impor?tab=impor` | Impor terakhir, langkah Template/Isi data/Unggah, hasil validasi, toggle Cocokkan kategori otomatis, **Pilih File Excel** | `ExcelService.parseImport/commitImport` |
| *(belum di Figma)* **Pengaturan** | `/pengaturan` | Tema, kunci aplikasi, backup otomatis & pulihkan, harga emas manual, tentang | `settings`, `BackupService` |

### Perilaku penting
- **Tambah Transaksi:** kategori terakhir jadi default; nominal autofocus keypad angka; Simpan nonaktif sampai nominal & kategori terisi.
- **Catat Cepat:** tekan lama chip → ubah/hapus template.
- **Statistik:** geser untuk pindah periode; tap batang → tooltip; empty state dengan CTA.
- **Riwayat:** infinite scroll; swipe → hapus dengan snackbar **Urungkan** 5 detik.
- **Impor:** selalu ada pratinjau + konfirmasi sebelum menulis.
- Semua layar berfungsi **offline**.

---

## 10. Design System

Sumber kebenaran: **Variables** Figma (koleksi `Theme/Light` & `Theme/Dark`) dan text styles. Salin nilai
heks dari panel Variables ke `src/theme/tokens.ts`.

### 10.1 Token warna
| Token | Peran |
|-------|-------|
| `bg/canvas` | latar layar |
| `bg/header` | header hijau |
| `surface/card`, `surface/chip` | kartu, chip tidak aktif |
| `brand/primary` | CTA, chip aktif, switch on |
| `text/primary`, `text/secondary`, `text/on-header`, `text/on-primary` | teks |
| `status/expense` / `status/income` | −Rp / +Rp |
| `border/subtle` | garis & divider |

### 10.2 Tipografi — Plus Jakarta Sans
| Style | Ukuran/Line | Pemakaian |
|-------|-------------|-----------|
| Display | 32/40 Bold | nominal besar |
| Title/Screen | 20/28 Bold | judul app bar |
| Heading | 16/24 SemiBold | judul seksi |
| Body | 14/20 Regular | isi |
| Label/Medium | 14/20 Medium | label, chip |
| Caption | 12/16 Regular | meta |
| Overline | 12/16 Medium | label di atas nominal |

### 10.3 Spasi & ukuran
- Grid 4/8 pt; padding layar 20; jarak seksi 24.
- Radius kartu 16, chip & tombol pill 999.
- Target sentuh ≥ 44×44; tombol utama tinggi 52.
- Acuan 390×844; uji juga 360×800.

### 10.4 Komponen
`AppBar`, `BottomNav`, `SegmentedControl`, `AmountDisplay`, `CategoryTile`, `Chip`, `ListRow`, `ToggleRow`,
`StickyCTA`, `TransactionItem`, `DayGroupHeader`, `GoldCard`, `BarChart`, `CategoryBreakdown`, `EmptyState`, `Snackbar`.

### 10.5 Format
- `Rp45.000`, pengeluaran `−Rp45.000`; singkatan grafik `Rp2,3 jt`, `Rp600 rb`.
- Tanggal `Rab, 25 Nov · 12:30`; grup `Selasa, 24 Nov`.

### 10.6 Aksesibilitas
Kontras ≥ 4.5:1 di kedua tema · label aksesibilitas pada tombol ikon · Dynamic Type sampai 130% · hormati "Kurangi gerakan".

---

## 11. Backup, Keamanan & Privasi

Karena tidak ada server, **backup adalah fitur wajib**, bukan tambahan.

| Mekanisme | Detail |
|-----------|--------|
| **Backup otomatis** | Mingguan (bisa diatur): salin `dompetku.db` + `.xlsx` ke folder dokumen aplikasi; simpan 5 terakhir |
| **Backup ke cloud pribadi** | Tombol "Simpan backup ke…" → share sheet (Google Drive / iCloud Drive / Files) |
| **Backup sistem** | Android Auto Backup & iCloud backup diaktifkan untuk folder dokumen |
| **Pulihkan** | Pengaturan → Pulihkan dari file `.db` atau `.xlsx`; tampilkan ringkasan sebelum menimpa |
| **Pengingat** | Banner di Beranda bila belum backup > 30 hari |

**Keamanan**
- Kunci aplikasi opsional (biometrik/PIN) saat dibuka & kembali dari background > 1 menit.
- Sembunyikan isi layar di app switcher saat kunci aktif.
- Opsional: enkripsi database dengan SQLCipher.
- Tidak ada analitik pihak ketiga yang mengirim data transaksi.

**Privasi:** satu-satunya request jaringan adalah harga emas; tidak mengirim data pengguna apa pun.

---

## 12. Non-Fungsional

| Aspek | Target |
|-------|--------|
| Cold start | < 2 detik |
| Simpan transaksi | < 100 ms |
| Query statistik (10.000 trx) | < 200 ms |
| Ekspor 10.000 baris | < 5 detik |
| Impor 10.000 baris | < 10 detik |
| Ukuran aplikasi | < 40 MB |
| Platform | iOS 16+, Android 9+ |

---

## 13. Testing & Definition of Done

- **Unit:** kalkulasi saldo, valuasi emas (miligram), bucket statistik (Senin, WIB), parser & penulis Excel, `formatRupiah`.
- **Fixture:** impor `assets/sample/Contoh_Dompetku.xlsx` (data dummy) → **465 baris valid** (460 transaksi + 5 baris gram emas).
- **Round-trip:** ekspor → impor ke DB kosong → identik.
- **Migrasi:** setiap migrasi Drizzle diuji dari versi sebelumnya dengan data contoh.
- **Komponen:** React Native Testing Library untuk Tambah Transaksi & Catat Cepat.
- **E2E (Maestro):** catat → muncul di Riwayat & Statistik; Catat Cepat 1 tap; ekspor; impor; backup → pulihkan.
- **Visual:** cocok dengan frame Figma Light & Dark.

**DoD per fitur:** sesuai desain kedua tema · berfungsi offline · ada empty/error/loading state · teruji · tanpa error lint/type.

---

## 14. Roadmap

| Sprint | Pekerjaan |
|--------|-----------|
| 1 | Setup Expo, tokens tema, navigasi, komponen dasar, skema SQLite + migrasi |
| 2 | Impor Excel (agar data asli langsung terpakai), Beranda, Tambah Transaksi, Riwayat |
| 3 | Catat Cepat, Statistik 5 periode, Kategori |
| 4 | Aset, transfer, kartu emas, harga emas (provider + cache + manual), Beli/Jual Emas |
| 5 | Ekspor Excel, backup otomatis & pulihkan, kunci aplikasi, Pengaturan |
| 6 | Polish, aksesibilitas, E2E, rilis (TestFlight / Internal Testing) |

**Nanti (opsional):** sinkron cloud tanpa server sendiri (mis. backup otomatis ke Google Drive API, atau Supabase) — cukup menambah implementasi repository baru.

---

## 15. Keputusan (disetujui 30 Nov 2026)

1. **Framework:** React Native + Expo. Alternatif Flutter di bagian 3 diabaikan.
2. **Emas dicatat terpisah: Rupiah dan gram.** Nominal Rp yang sama (mis. Rp500.000) menghasilkan gram berbeda tiap bulan, jadi setiap pembelian/penjualan wajib menyimpan **keduanya**. Lihat 15.1.
3. **Sumber harga emas:** disetujui (web Pegadaian → API publik → manual), dengan cek ketentuan situs sumber.
4. **Desain yang belum ada di Figma** (Aset, Beli/Jual Emas, Statistik Mingguan/Tahunan/Total, Pengaturan, Onboarding): sedang dikerjakan.

**Keputusan rilis v1.0.0 (Des 2026)** — mengubah rencana di atas:
- Harga emas **diisi manual** saja (belum ada provider otomatis; aplikasi tanpa akses internet sama sekali).
- **Tanpa kunci aplikasi** (biometrik/PIN) dan **tanpa backup otomatis**: backup dibuat manual dari Pengaturan
  (`.db` + `.xlsx`, simpan 5 terbaru), pengingat di lonceng bila belum backup > 30 hari.
- Pengaturan dibuka dari ikon gerigi di header Beranda.

### 15.1 Model emas terpisah (menggantikan detail di 5 & 8.4)

Di data asal, aset `Emas` mencatat **Rupiah** dan aset `Emas Per Gram` mencatat **gram** (kolom IDR berisi gram, mis. `2`, `0.1`, `8`).

Tabel baru **gold_lots** (satu baris per beli/jual):
| Kolom | Tipe | Catatan |
|-------|------|---------|
| id | TEXT PK | |
| side | TEXT | `buy \| sell` |
| occurred_at | INTEGER | |
| amount | INTEGER | Rupiah dibayar / diterima |
| milligrams | INTEGER | gram × 1000 yang didapat / dijual |
| price_per_gram | INTEGER | turunan: `amount / gram`; ditampilkan sebagai harga beli efektif bulan itu |
| transaction_id | TEXT FK | transaksi transfer Rp terkait (aset sumber ↔ aset Emas) |

- `gold_holdings.milligrams` = Σ beli − Σ jual dari `gold_lots`; `cost_basis` = Σ Rp beli − porsi modal yang dijual (rata-rata tertimbang).
- Layar Aset menampilkan dua angka: **Saldo Rupiah (modal)** dan **Saldo gram**, plus nilai kini = gram × buyback.
- Riwayat emas menampilkan per lot: tanggal, Rp, gram, harga/gram efektif, sehingga terlihat Rp500.000 di Juni ≠ gram di Agustus.
- **Impor:** baris dengan aset atau kategori `Emas Per Gram` dibaca sebagai **gram**, bukan Rupiah, dan tidak dihitung ke saldo/statistik Rupiah. Baris `Emas` (Rp) dipasangkan ke baris gram di hari yang sama bila ada; yang tidak berpasangan masuk daftar "Perlu dilengkapi" agar user mengisi gram/Rp yang kurang.
- **Ekspor:** setiap lot ditulis sebagai dua baris (aset `Emas` dalam Rp dan aset `Emas Per Gram` dalam gram) agar tetap kompatibel dengan file asal.
