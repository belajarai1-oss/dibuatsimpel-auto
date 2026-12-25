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
| `03-website/dibuatsimpel-web/` | Website (`index.html`) + gambar preview | ✅ Tayang di `dibuatsimpel26.pages.dev`, 🔧 perlu dipasang ulang (gambar pratinjau) |
| `04-produk-digital/` | 3 produk: e-book gratis, Kartu Prompt Rp10rb, Paket Lengkap Rp59rb (ZIP siap unggah + cover + sumber) | ✅ Jadi. E-book gratis sudah di Lynk.id, 🔧 2 produk berbayar belum |
| `05-lynkid-dan-konten/` | Teks etalase Lynk.id dan bank 22 ide konten | ✅ Siap pakai |
| `06-otomasi-cloud/` | Otomasi harian: storyboard 08.00, persetujuan lewat Telegram, tayang 12.00 WIB ke IG Reels & TikTok. Panduan: `PANDUAN-SETUP-GRATIS.md` | ✅ Jalan, 🔧 Instagram ditolak Meta sejak 25 Des |
| `tools/` | Alat pembuat PDF dan gambar | ✅ |
| `_ARSIP-LAMA/` | Versi lama: branding lama, web lama, produk lama, kit dan produk awal | 📦 Arsip, jangan diubah |

## Belum dikerjakan (urut dari yang paling penting)
1. Lynk.id: unggah Kartu Prompt Rp10rb dan Paket Lengkap Rp59rb beserta cover (teks di `05-lynkid-dan-konten/lynkid-rebrand.md`), lalu betulkan tautan TikTok jadi `https://www.tiktok.com/@dibuatsimpel26` (sekarang tanpa `@`, jadi 404).
2. Pasang ulang seluruh isi folder `03-website/dibuatsimpel-web/` ke Cloudflare Pages. Pastikan `og-preview.png` ikut terunggah supaya gambar pratinjau tautan muncul.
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
