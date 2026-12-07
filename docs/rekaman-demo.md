# Naskah rekaman demo Dompetku

Panduan merekam video "cara pakai" untuk README. Pakai **data dummy** saja
(`assets/sample/Contoh_Dompetku.xlsx`), jangan data keuangan asli.

Durasi target: **± 2 menit**, tanpa suara (teks keterangan bisa ditambahkan saat menyunting).

## Persiapan

1. Pasang aplikasi build rilis (tanpa tombol menu pengembang Expo):
   - **Android:** pasang APK dari halaman [Releases](https://github.com/Marst313/dompetku/releases).
   - **iOS Simulator (macOS):** `npx expo run:ios --configuration Release`.
2. Isi data dummy: di Onboarding pilih **Impor dari Excel** → pilih `Contoh_Dompetku.xlsx` → **Impor**.
   (Kirim file ke HP lewat Drive/WhatsApp/AirDrop, atau di simulator seret file ke jendela simulator.)
3. Isi harga emas: **Aset → kartu Emas → Isi harga** → `2.550.000`.
4. Mode terang, notifikasi HP dimatikan, baterai/jam rapi.

## Cara merekam

| Perangkat | Perintah / cara |
|-----------|-----------------|
| iOS Simulator | `xcrun simctl io booted recordVideo --codec=h264 demo.mp4` (hentikan dengan `Ctrl+C`) |
| Android (USB) | `adb shell screenrecord /sdcard/demo.mp4` lalu `adb pull /sdcard/demo.mp4` |
| HP langsung | Perekam layar bawaan (Pusat Kontrol iOS / Quick Settings Android) |

## Adegan

| # | Durasi | Layar | Yang dilakukan |
|---|--------|-------|----------------|
| 1 | 10 dtk | Beranda | Tunjukkan Total Aset, ketuk ikon mata (sembunyikan/tampilkan nominal), gulir ke Transaksi Terbaru. |
| 2 | 15 dtk | Catat Cepat | Ketuk chip **Makan siang** → ubah nominal di keypad (mis. 28.000) → **Simpan Pengeluaran** → tunjukkan snackbar *Urungkan*. |
| 3 | 20 dtk | Tambah Transaksi | Ketuk **+** → ketik nominal → pilih kategori **Transport** → sub **Bensin** → ubah aset & catatan → nyalakan **Simpan ke Catat Cepat** → **Simpan**. |
| 4 | 15 dtk | Riwayat | Buka tab **Riwayat** → ganti filter Pengeluaran → cari "kopi" → geser satu transaksi ke kiri untuk hapus → **Urungkan**. |
| 5 | 15 dtk | Statistik | Tab **Statistik** → ganti tab Harian/Mingguan/Bulanan → ketuk batang → **Lihat semua** kategori. |
| 6 | 10 dtk | Kategori | Ketuk salah satu kategori → sheet rincian sub kategori → tutup → **Kelola** sekilas. |
| 7 | 20 dtk | Aset & Emas | Tab **Aset** → kartu Emas (gram, nilai kini, untung/rugi) → buka detail Emas → **Beli** (isi Rp & gram) → kembali. |
| 8 | 15 dtk | Ekspor & Backup | Gerigi di Beranda → **Pengaturan** → **Buat backup sekarang** → **Ekspor & impor Excel** → **Ekspor ke Excel** (tunjukkan share sheet). |

## Memasang video di README

- **Cara termudah:** buka `README.md` di GitHub → **Edit** → seret file `demo.mp4` (maks. 10 MB) ke editor.
  GitHub mengunggahnya dan menulis tautan `https://github.com/user-attachments/assets/…`; letakkan tautan itu
  di bagian **Video cara pakai** README. Video tampil sebagai pemutar.
- **Atau GIF:** `ffmpeg -i demo.mp4 -vf "fps=12,scale=360:-1:flags=lanczos" -loop 0 docs/demo.gif`
  lalu ganti placeholder di README dengan `![Demo](docs/demo.gif)` (usahakan < 10 MB).
