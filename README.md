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
| `04-produk-digital/` | 3 produk: e-book gratis, Kartu Prompt Rp10rb, Paket Lengkap Rp59rb (ZIP siap unggah + cover + sumber) | ✅ Jadi. Ketiganya sudah tampil di Lynk.id (dicek 26 Des 2026) |
| `04-produk-digital/02-paket-admin-beres-49rb/` dan `00B-gratis-rekap-penjualan-harian/` | Paket Admin Beres (Excel kas, stok, laporan) dan versi gratisnya. Hitungannya diuji di Microsoft Excel | 🔄 Jadi 26 Des 2026, Admin Beres sudah tampil di Lynk.id, versi gratis belum. Teks jualan: `05-lynkid-dan-konten/lynkid-admin-beres.md` |
| `05-lynkid-dan-konten/` | Teks etalase Lynk.id dan bank 22 ide konten | ✅ Siap pakai |
| `06-otomasi-cloud/` | Otomasi 10 video per hari (sampai 25 Jan 2027, lalu kembali 1 per hari): dibuat mulai 05.00, disetujui lewat Telegram, tayang di 10 jam antara 08.00 dan 21.30 WIB ke IG Reels & TikTok. Panduan: `PANDUAN-SETUP-GRATIS.md` | ✅ Jalan lewat Buffer. DS-03 tayang di Instagram dan TikTok (26 Des 2026) |
| `tools/` | Alat pembuat PDF dan gambar | ✅ |
| `_ARSIP-LAMA/` | Versi lama: branding lama, web lama, produk lama, kit dan produk awal | 📦 Arsip, jangan diubah |

## Belum dikerjakan (urut dari yang paling penting)
0. Pasang versi gratis Rekap Penjualan di Lynk.id (Admin Beres sudah tampil 26 Des 2026). Ubah harga Admin Beres ke Rp49.000 setelah 20 pembeli. Setelah versi gratisnya tampil, isi `"promoRekapGratis": true` pada `jadwal` di `06-otomasi-cloud/antrean-jadwal.json` supaya 1 dari 10 video mengajak mengambilnya.
1. Otomasi: pantau sekitar seminggu, lalu putuskan apakah tayang tanpa ketuk setuju (`otomatis.upload`). Cek juga masa berlaku kunci Buffer. DS-02 belum tayang di Instagram.
2. Otomasi 10 video per hari: sudah dipasang 26 Des 2026 dan lolos simulasi. Pantau hari pertama (suara, mutu, jatah Buffer). Mulai DS-14, idenya diarahkan ke admin toko dan kantor kecil.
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
