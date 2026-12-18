<div align="center">

<img src="assets/images/icon.png" width="96" alt="Logo Dompetku" />

# Dompetku – Pengelola Keuangan

Aplikasi pencatat keuangan pribadi (Rupiah, Bahasa Indonesia) yang **sepenuhnya offline**.
Semua data tersimpan di HP Anda, tanpa akun, tanpa server.

**Versi 1.4.0** · Android & iOS · React Native + Expo SDK 58

[⬇️ Unduh APK Android](https://github.com/Marst313/dompetku/releases/download/v1.4.0/Dompetku-1.4.0.apk) ·
[Semua rilis](https://github.com/Marst313/dompetku/releases) ·
[Cara pakai](#video-cara-pakai) ·
[Kontribusi](#kontribusi)

</div>

---

## Daftar isi

- [Fitur](#fitur)
- [Unduh & pasang](#unduh--pasang)
- [Tangkapan layar](#tangkapan-layar)
- [Video cara pakai](#video-cara-pakai)
- [Menjalankan di lokal](#menjalankan-di-lokal)
- [Struktur proyek](#struktur-proyek)
- [Kontribusi](#kontribusi)
- [Build APK sendiri](#build-apk-sendiri)
- [Riwayat versi](#riwayat-versi)
- [Lisensi](#lisensi)

## Fitur

|                     |                                                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Catat transaksi** | Pengeluaran, pemasukan, transfer antar aset; kalkulator nominal (+ − × ÷), kategori & sub kategori, catatan + saran, tanggal. |
| **Catat Cepat**     | Template 1-ketuk di Beranda untuk pengeluaran rutin (kopi, bensin, parkir…).                                          |
| **Riwayat**         | Per hari dengan subtotal, filter jenis, pencarian, geser untuk hapus + Urungkan.                                      |
| **Statistik**       | Harian, mingguan, bulanan, tahunan, total; grafik batang, insight, kategori teratas.                                  |
| **Kategori**        | Donat per kategori, rincian sub kategori; tambah/ubah/arsip/urutkan kategori.                                         |
| **Aset & Emas**     | Saldo per aset, Total Aset; tabungan emas (gram + modal, nilai kini dari harga buyback, untung/rugi), Beli/Jual Emas. |
| **Excel**           | Impor & ekspor `.xlsx` 12 kolom (kompatibel dengan aplikasi _Pengelola Keuangan_), pratinjau & deteksi duplikat.      |
| **Backup**          | Backup manual `.db` + `.xlsx`, simpan ke Drive/Files, pulihkan dengan ringkasan sebelum menimpa.                      |
| **Tema**            | Terang & gelap (ikut sistem atau manual).                                                                             |

**Privasi:** aplikasi tidak mengakses internet dan tidak mengirim data apa pun. Harga emas diisi manual.

## Unduh & pasang

### Android

1. Unduh **[Dompetku-1.4.0.apk](https://github.com/Marst313/dompetku/releases/download/v1.4.0/Dompetku-1.4.0.apk)**
   dari halaman [Releases](https://github.com/Marst313/dompetku/releases).
2. Buka file APK → izinkan **Instal aplikasi tidak dikenal** untuk browser/file manager bila diminta → **Instal**.
3. Minimal Android 7.0 (API 24).

> Cocokkan checksum SHA-256 APK dengan yang tertulis di halaman rilis bila ingin memastikan file tidak berubah.

### iOS

Belum ada build iOS yang bisa diunduh (distribusi iOS memerlukan Apple Developer Program / TestFlight).
Untuk mencoba di iPhone atau Simulator, ikuti [Menjalankan di lokal](#menjalankan-di-lokal).

### Mencoba dengan data contoh

Repo menyertakan data **dummy** [`assets/sample/Contoh_Dompetku.xlsx`](assets/sample/Contoh_Dompetku.xlsx)
(465 baris transaksi karangan, Sep–Des 2026). Kirim file itu ke HP, lalu di layar pembuka pilih
**Impor dari Excel** → pilih file → **Impor**.

## Tangkapan layar

Semua tangkapan layar memakai data dummy di atas.

| Beranda                                  | Catat Cepat                                      | Tambah Transaksi                                           | Riwayat                                  |
| ---------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------- | ---------------------------------------- |
| ![Beranda](docs/screenshots/beranda.png) | ![Catat Cepat](docs/screenshots/catat-cepat.png) | ![Tambah Transaksi](docs/screenshots/tambah-transaksi.png) | ![Riwayat](docs/screenshots/riwayat.png) |

| Statistik                                    | Kategori                                   | Aset                               | Emas                               |
| -------------------------------------------- | ------------------------------------------ | ---------------------------------- | ---------------------------------- |
| ![Statistik](docs/screenshots/statistik.png) | ![Kategori](docs/screenshots/kategori.png) | ![Aset](docs/screenshots/aset.png) | ![Emas](docs/screenshots/emas.png) |

| Ekspor Excel                           | Pengaturan & Backup                            | Mode gelap                                           |
| -------------------------------------- | ---------------------------------------------- | ---------------------------------------------------- |
| ![Ekspor](docs/screenshots/ekspor.png) | ![Pengaturan](docs/screenshots/pengaturan.png) | ![Beranda gelap](docs/screenshots/beranda-gelap.png) |

## Video cara pakai

<!-- DEMO: ganti baris di bawah dengan tautan video https://github.com/user-attachments/assets/… atau ![Demo](docs/demo.gif) -->

> 🎬 Video demo segera ditambahkan. Naskah dan cara merekamnya ada di [docs/rekaman-demo.md](docs/rekaman-demo.md).

Ringkasnya:

1. **Mulai** – pilih _Impor dari Excel_ (lanjutkan catatan lama) atau _Mulai dari kosong_ (kategori bawaan).
2. **Catat** – tombol **+** di tengah bawah → nominal → kategori → **Simpan**. Nyalakan _Simpan ke Catat Cepat_
   agar muncul sebagai tombol 1-ketuk di Beranda.
3. **Pantau** – Beranda (Total Aset & bulan ini), **Statistik** (grafik & kategori), **Riwayat** (per hari).
4. **Aset & Emas** – tab **Aset**; isi harga buyback dari aplikasi Pegadaian Digital untuk menilai emas.
5. **Amankan data** – gerigi di Beranda → **Pengaturan** → **Buat backup sekarang**, lalu simpan salinannya
   ke Google Drive / iCloud Drive / Files. Pindah HP: **Pulihkan dari berkas…**

## Menjalankan di lokal

### Prasyarat

| Kebutuhan                             | Versi                                               | Untuk                             |
| ------------------------------------- | --------------------------------------------------- | --------------------------------- |
| [Node.js](https://nodejs.org)         | **22 atau lebih baru** (test memakai `node:sqlite`) | semua                             |
| npm                                   | 10+ (ikut Node)                                     | semua                             |
| Git                                   | apa saja                                            | semua                             |
| [Expo Go](https://expo.dev/go) di HP  | **SDK 58**                                          | cara tercepat, tanpa build native |
| Xcode + iOS Simulator                 | 16+ (macOS)                                         | opsional: Simulator / build iOS   |
| Android Studio + emulator, **JDK 17** | terbaru                                             | opsional: emulator / build APK    |

### Langkah

```bash
git clone https://github.com/Marst313/dompetku.git
cd dompetku
npm install
npx expo start            # server pengembangan Metro
```

Lalu:

- **HP:** buka Expo Go → pindai QR code di terminal (HP & komputer di Wi-Fi yang sama).
- **iOS Simulator:** tekan `i` di terminal.
- **Android emulator:** tekan `a` di terminal.

Data tersimpan lokal di perangkat/simulator. Untuk data contoh, impor `assets/sample/Contoh_Dompetku.xlsx`
(di Simulator: seret file ke jendela simulator, simpan ke Files, lalu pilih di layar Impor).

### Perintah

| Perintah                          | Fungsi                                                       |
| --------------------------------- | ------------------------------------------------------------ |
| `npx expo start`                  | Jalankan Metro (Expo Go / development build)                 |
| `npm run lint`                    | ESLint (`expo lint`)                                         |
| `npm run typecheck`               | Periksa tipe TypeScript                                      |
| `npm test`                        | Jest (unit test + database SQLite sungguhan di memori)       |
| `npm run db:generate`             | Buat migrasi SQL baru dari perubahan `src/db/schema.ts`      |
| `npm run sample`                  | Buat ulang `assets/sample/Contoh_Dompetku.xlsx` (data dummy) |
| `npm run ios` / `npm run android` | Build & jalankan native (butuh Xcode / Android Studio)       |

## Struktur proyek

```
src/
├─ app/                 # Rute Expo Router — setiap file = satu layar
│  ├─ (tabs)/           # Beranda, Statistik, Riwayat, Aset (+ Kategori)
│  ├─ transaksi/        # Tambah & ubah transaksi
│  ├─ aset/ · emas/     # Detail & form aset, Beli/Jual Emas
│  ├─ kategori/         # Kelola & ubah kategori
│  ├─ ekspor-impor.tsx  # Ekspor & Impor Excel
│  └─ pengaturan.tsx    # Tema, data, backup & pulihkan
├─ components/          # Komponen UI bersama (mengikuti komponen Figma)
├─ features/            # Komponen & hook per fitur (stats, gold, backup, …)
├─ services/            # Logika bisnis: transaksi, statistik, emas, Excel, backup
├─ repositories/        # Akses tabel (aset, kategori, transaksi, …)
├─ db/                  # Skema Drizzle, migrasi SQL, klien expo-sqlite
├─ lib/                 # Utilitas: uang (Rupiah), tanggal WIB, preferensi
└─ theme/               # Token warna & tipografi dari Figma (light/dark)
scripts/                # Generator ikon dari Figma & data contoh
assets/sample/          # Contoh_Dompetku.xlsx (data dummy)
docs/                   # Tangkapan layar & naskah rekaman demo
```

Arsitektur ringkas: **local-first** — SQLite (`expo-sqlite`) + [Drizzle ORM](https://orm.drizzle.team);
layar membaca data lewat `useDbQuery` yang otomatis memperbarui saat tabel berubah. Nominal disimpan sebagai
**integer Rupiah**, gram emas sebagai **integer miligram**, waktu sebagai epoch ms (ditampilkan dalam WIB).
Detail lengkap ada di [Dompetku-Spesifikasi-Pengembangan.md](Dompetku-Spesifikasi-Pengembangan.md).

## Kontribusi

Kontribusi sangat diterima — laporan bug, ide, maupun pull request.

### Alur

1. **Diskusikan dulu** untuk perubahan besar: buka [Issue](https://github.com/Marst313/dompetku/issues)
   berisi masalah/ide, langkah reproduksi (untuk bug), perangkat, dan versi aplikasi.
2. **Fork** repo, lalu buat branch dari `main`:
   `feat/<nama-fitur>`, `fix/<nama-bug>`, atau `docs/<topik>`.
3. Kerjakan perubahan **kecil dan fokus** (satu fitur/perbaikan per PR).
4. Pastikan semua pemeriksaan lolos:
   ```bash
   npm run lint && npm run typecheck && npm test
   ```
5. Commit dengan format [Conventional Commits](https://www.conventionalcommits.org), mis.
   `feat: filter kategori di Riwayat`, `fix: saldo emas setelah jual`.
6. Buka **Pull Request** ke `main`: jelaskan apa & mengapa, sertakan tangkapan layar (terang & gelap)
   untuk perubahan UI, dan sebutkan cara mengujinya.

### Aturan proyek

- **Expo berubah cepat.** Sebelum memakai API Expo/React Native, cek dokumentasi versi yang dipakai
  (`expo` ~58 → <https://docs.expo.dev/versions/v58.0.0/>). Pasang paket dengan `npx expo install <paket>`,
  bukan `npm install`, agar versinya cocok dengan SDK. Lihat juga [AGENTS.md](AGENTS.md).
- **Jangan menyunting folder `android/` dan `ios/`** — keduanya dibuat otomatis oleh `expo prebuild`
  (dan diabaikan git). Atur perilaku native lewat `app.json` / config plugin.
- **UI mengikuti desain Figma** (ukuran, jarak, warna, tipografi). Pakai token di `src/theme/tokens.ts`
  dan komponen di `src/components/` — jangan menulis warna/ukuran huruf mentah. Setiap layar harus benar
  di mode **terang dan gelap**, punya empty/error state, dan label aksesibilitas pada tombol ikon.
- **Perubahan database** → ubah `src/db/schema.ts`, jalankan `npm run db:generate`, periksa SQL yang dibuat,
  dan tambahkan test upgrade di `src/db/__tests__/migrations.test.ts` bila menyentuh data lama.
- **Uang selalu integer Rupiah**, emas integer miligram; logika baru di `services/` disertai unit test.
- **Jangan pernah meng-commit data keuangan asli** (file Excel, backup `.db`, tangkapan layar berisi data
  pribadi). Gunakan `assets/sample/Contoh_Dompetku.xlsx` atau data karangan.
- Aplikasi **tidak boleh mengirim data pengguna** ke internet; fitur yang butuh jaringan perlu didiskusikan dulu.

## Build APK sendiri

```bash
npx expo prebuild -p android          # membuat folder android/
cd android && ./gradlew assembleRelease
# hasil: android/app/build/outputs/apk/release/app-release.apk
```

APK hasil perintah di atas masih ditandatangani dengan debug keystore bawaan template. Untuk distribusi,
tandatangani dengan keystore Anda sendiri:

```bash
keytool -genkeypair -v -keystore dompetku-release.jks -alias dompetku -keyalg RSA -keysize 4096 -validity 10000
$ANDROID_HOME/build-tools/<versi>/apksigner sign --ks dompetku-release.jks --ks-key-alias dompetku \
  --out Dompetku.apk android/app/build/outputs/apk/release/app-release.apk
```

Simpan keystore & kata sandinya di tempat aman (jangan di-commit). Kehilangan keystore berarti pengguna
harus mencopot aplikasi sebelum bisa memasang versi berikutnya. Alternatif tanpa Android Studio:
[EAS Build](https://docs.expo.dev/build/introduction/) (`npx eas-cli@latest build -p android --profile preview`).

## Riwayat versi

### v1.4.0 — Desember 2026

Kalkulator di nominal Tambah Transaksi (+ − × ÷), kategori & sub kategori berupa pil kecil
sehingga seluruh form muat satu layar.

### v1.3.0 — Desember 2026

Input tidak lagi tertutup keyboard di Android, Riwayat memuat bertahap (scroll lebih mulus),
saran catatan dari riwayat, pulihkan backup lebih aman, validasi impor & backup lebih ketat.

### v1.2.0 — Desember 2026

Ringkasan pemasukan/pengeluaran & donat per kategori di Riwayat, donat di Statistik,
daftar transaksi lebih ringkas, Riwayat lebih mulus di Android, ruang bawah di halaman detail.

## Lisensi

[MIT](LICENSE) © 2026 Marst313
