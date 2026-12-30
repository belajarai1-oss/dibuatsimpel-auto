# DibuatSimpel (@dibuatsimpel26)

Brand konten "hal ribet, dibuat simpel": video penjelasan dengan host **Simo**, website, dan produk digital tentang cara memakai AI.
Ringkasan lengkap brand dan tautan resmi ada di **`point.md`**.

## Isi folder
| Folder | Isinya | Status |
|---|---|---|
| `01-branding/` | Logo, avatar, banner Lynk.id, font, blueprint brand, preview studio | ✅ Selesai |
| `02-karakter-dan-video/karakter-simo-remotion/` | **Kode** karakter Simo dan video penjelasan (Remotion). Ada `CLAUDE.md` berisi aturan karakter | 🔧 Baru 1 video |
| `02-karakter-dan-video/video-3d-gemini/` | **Kode** video 3D tentang Gemini (demo customize, dulu vs sekarang) | ✅ 2 video jadi |
| `02-karakter-dan-video/hasil-video/` | Video dan suara yang sudah jadi (motion, notulen tanpa ngetik, SIMPEL berbasis riset, dll.) | ✅ Selesai |
| `02-karakter-dan-video/skill-video-dibuatsimpel/` | Skill pembuat video DibuatSimpel | ✅ Selesai |
| `03-website/dibuatsimpel-web/` | Website (`index.html`) + gambar preview | ✅ Tayang di `dibuatsimpel26.pages.dev` (dipasang ulang 26 Des 2026, gambar pratinjau sudah ikut) |
| `04-produk-digital/` | 3 produk: e-book gratis, Kartu Prompt Rp10rb, Paket Lengkap Rp59rb (ZIP siap unggah + cover + sumber) | 🔄 E-book gratis dan Paket Lengkap diperbarui 29 Des 2026 (menu Gemini dan Claude, klaim angka, harga coret). Semua file baru sudah tayang di Lynk.id. Versi lama: `_ARSIP-LAMA/produk-sebelum-29-des-2026` |
| `04-produk-digital/02-paket-admin-beres-49rb/` dan `00B-gratis-rekap-penjualan-harian/` | Paket Admin Beres (Excel kas, stok, laporan) dan versi gratisnya. Hitungannya diuji di Microsoft Excel | 🔄 Jadi 26 Des 2026, keduanya sudah tampil di Lynk.id (versi gratis 29 Des 2026). Teks jualan: `05-lynkid-dan-konten/lynkid-admin-beres.md` |
| `05-lynkid-dan-konten/` | Teks etalase Lynk.id dan bank 22 ide konten | ✅ Urutan toko, tulisan pembuka, dan deskripsi 3 produk berbayar diperbarui 30 Des 2026 |
| `06-otomasi-cloud/` | Otomasi 3 video per hari (sejak 29 Des 2026): video biasa 08.00 dan 12.30, promo produk 18.30 WIB. Dibuat mulai 05.00, disetujui lewat Telegram, tayang ke TikTok saja (Instagram dimatikan 29 Des 2026). Panduan: `PANDUAN-SETUP-GRATIS.md` | ✅ Jalan lewat Buffer. DS-03 tayang di Instagram dan TikTok (26 Des 2026) |
| `tools/` | Alat pembuat PDF dan gambar | ✅ |
| `_ARSIP-LAMA/` | Versi lama: branding lama, web lama, produk lama, kit dan produk awal | 📦 Arsip, jangan diubah |

## Belum dikerjakan (urut dari yang paling penting)
0. 🔄 Disetujui pemilik 30 Des 2026. Website dengan halaman `/salin` ✅ sudah terpasang. Sisanya menunggu pemilik masuk ke Lynk.id: **2)** unggah e-book gratis versi HP `04-produk-digital/00-gratis-ebook-prompting-simpel/Panduan-Prompting-SIMPEL-Gratis-dibuatsimpel26.pdf`, **3)** ganti ZIP Kartu Prompt dan Paket Lengkap di Lynk.id (sekarang berisi PDF versi HP; ZIP lama ada di `_ARSIP-LAMA/04-produk-digital/zip-sebelum-versi-hp-30des/`), **4)** sampul dan banner baru dari `04-produk-digital/sampul-dan-banner/`.
0. ✅ Dua video promosi pendek (30 Des 2026) di `02-karakter-dan-video/hasil-video/`: `iklan-pendek-customize-ai` (35 detik) dan `iklan-pendek-excel-admin-beres` (32 detik). Belum ditayangkan. Bahannya ada di `06-otomasi-cloud/suara-khusus/iklan-customize` dan `iklan-admin`. Jatah rekam suara gratis hanya 10 rekaman per hari. Kalau memori laptop sempit, render dengan `RENDER_PEKERJA=1 RENDER_POTONGAN=12 RENDER_HEMAT=1 RENDER_LANJUT=1`.
0. ✅ Video utama 2 menit "AI AI AI AI! 2027 Mau Gimana?" (promo e-book gratis) dipasang untuk produksi 31 Des 2026. Contoh terbaru di `02-karakter-dan-video/hasil-video/iklan-ai-31des/`. Ide dengan `durasiMenit: 2` boleh lebih panjang. Render dibagi 4 bagian bersamaan, tetap 60 gambar per detik.
0. ✅ Arah konten sejak 30 Des 2026: AI untuk kerjaan sehari-hari jadi yang utama, Excel pelengkap. Video baru lebih dari 1 menit. Aturan hook sampai penutup ada di `06-otomasi-cloud/scripts/lib/naskah.mjs`, ide dan naskah siap pakai ada di `06-otomasi-cloud/bank-ide-fyp.json` (`ideSiap`, `promoSiap`).
0. ✅ Produk versi baru tayang di Lynk.id dan website dipasang ulang (29 Des 2026). Memasang website: dari `06-otomasi-cloud/bot-telegram-worker`, `npx wrangler pages deploy ../../03-website/dibuatsimpel-web --project-name dibuatsimpel26 --branch main`.
0a. Ubah harga Admin Beres ke Rp49.000 setelah 20 pembeli, sekaligus di `06-otomasi-cloud/scripts/lib/promo.mjs`.
1. Otomasi: pantau sekitar seminggu, lalu putuskan apakah tayang tanpa ketuk setuju (`otomatis.upload`). Cek juga masa berlaku kunci Buffer.
2. Otomasi 3 video per hari: pantau video promo pertama (30 Des 2026). Video biasa dibuat lagi kalau stok yang belum tayang di bawah 4.
3. Mulai konten promosi mingguan dari `05-lynkid-dan-konten/bank-ide-konten-dibuatsimpel26.md`.
4. Tulis naskah-02 dan buat video Simo berikutnya di `karakter-simo-remotion`.
5. Siapkan produk tingkat 3 (AI Skills Pro per bidang) kalau waitlist sudah ada peminat.

## Cara menjalankan bagian kode
- **Website:** klik dua kali `03-website/dibuatsimpel-web/index.html`.
- **Video Simo:** buka terminal di `02-karakter-dan-video/karakter-simo-remotion`, ketik `npm run dev`. Kalau error, ketik `npm install` dulu.
- **Video 3D Gemini:** buka terminal di `02-karakter-dan-video/video-3d-gemini`, lalu ikuti `package.json`.

## Prompt untuk Antigravity
Salin dan tempel:

```
Baca AGENTS.md dan ANTRIAN-KERJA.md di D:\Internet. Ambil SATU tugas paling atas untuk proyek 01_DIBUATSIMPEL, jelaskan dulu rencanamu dalam 3-5 poin sederhana, dan tunggu aku bilang "oke" sebelum mengubah file.
```
