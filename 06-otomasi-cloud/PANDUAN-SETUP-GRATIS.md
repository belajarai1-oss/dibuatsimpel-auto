# Panduan Setup Otomasi Cloud `@dibuatsimpel26` (100% Gratis · Rp0 · 24/7)

Sistem ini mengotomatiskan alur **Naskah AI (mulai 05:00 WIB) → Render Video 3D di Cloud → Persetujuan HP → Tayang di jam kosong terdekat** khusus untuk **TikTok** sejak 29 Des 2026 (Instagram dimatikan, lihat bagian C; tanpa YouTube dan tanpa Facebook Page posting), tetap jalan 24/7 walau laptop mati.

---

## Ringkasan Arsitektur (Rp0 / Bulan)
1. **Telegram Bot Khusus DibuatSimpel** → kendali tombol persetujuan & pratinjau langsung di HP (`TELEGRAM_CHAT_ID: 9137008849`).
2. **GitHub Actions (Repo Public: `belajarai1-oss/dibuatsimpel-auto`)** → menit render **unlimited gratis**, jadwalnya dipicu bot Cloudflare tiap 10 menit, dan GitHub Release URL publik MP4 + Cover 4:5 untuk dibaca Instagram Graph API v24.0.
   *(Produk berbayar `04-produk-digital/`, arsip lama, video lokal, dan `.env` otomatis diblokir `.gitignore` sehingga 100% aman!)*
3. **Cloudflare Worker (`dibuatsimpel-bot-persetujuan.belajarai124.workers.dev`)** → menerima klik tombol Telegram 24/7 + menyediakan endpoint HTTPS resmi:
   - Callback OAuth: `https://dibuatsimpel-bot-persetujuan.belajarai124.workers.dev/oauth/callback`
   - Privacy Policy: `https://dibuatsimpel-bot-persetujuan.belajarai124.workers.dev/privacy`
   - Terms of Service: `https://dibuatsimpel-bot-persetujuan.belajarai124.workers.dev/terms`
4. **Gemini API + Meta Graph API v24.0 (IG Reels) + TikTok Content Posting API v2 (Sandbox INBOX)** → semuanya gratis.

---

## Langkah 1 · Buat Bot Telegram Baru untuk `@dibuatsimpel26` (1 Menit)
1. Buka Telegram di HP → cari **@BotFather** → ketik `/newbot`.
2. Beri nama misal `Asisten DibuatSimpel` dan username misal `dibuatsimpel_auto_bot`.
3. Simpan **`TELEGRAM_BOT_TOKEN`** yang diberikan BotFather.
4. `TELEGRAM_CHAT_ID` kamu tetap **`9137008849`**.

---

## Langkah 2 · Buat Repo GitHub Public & Push Proyek (3 Menit)
1. Buka [github.com/new](https://github.com/new) → buat repo **Public** bernama **`dibuatsimpel-auto`** (di akun `belajarai1-oss`).
2. Di PowerShell folder `D:\Internet\01_DIBUATSIMPEL`, jalankan:
   ```powershell
   git init
   git branch -M main
   git add .
   git status
   ```
   *(Pastikan `04-produk-digital/`, `_ARSIP-LAMA/`, dan `.env` TIDAK muncul di daftar commit!)*
3. Lanjutkan commit & push:
   ```powershell
   git commit -m "Setup otomasi cloud DibuatSimpel (IG Reels & TikTok)"
   git remote add origin https://github.com/belajarai1-oss/dibuatsimpel-auto.git
   git push -u origin main
   ```
4. Buat **GitHub Fine-Grained Personal Access Token** (sekali saja untuk Cloudflare Worker):
   - Buka GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
   - Pilih repo **`dibuatsimpel-auto`** saja → Permissions: **Actions (Read and write)** & **Contents (Read-only)**.
   - Simpan token ini sebagai `GITHUB_TOKEN`.

---

## Langkah 3 · Isi Secret Cloudflare Worker & Aktifkan Webhook Telegram (2 Menit)
Worker `dibuatsimpel-bot-persetujuan` sudah di-deploy ke `https://dibuatsimpel-bot-persetujuan.belajarai124.workers.dev`.
Di PowerShell folder `D:\Internet\01_DIBUATSIMPEL\06-otomasi-cloud\bot-telegram-worker`, isi 5 secret Worker:

```powershell
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_CHAT_ID
npx wrangler secret put GITHUB_TOKEN
npx wrangler secret put GITHUB_REPO
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
```

Nilai isiannya:
- `TELEGRAM_BOT_TOKEN`: token bot baru dari Langkah 1
- `TELEGRAM_CHAT_ID`: `9137008849`
- `GITHUB_TOKEN`: Fine-grained PAT dari Langkah 2
- `GITHUB_REPO`: `belajarai1-oss/dibuatsimpel-auto`
- `TELEGRAM_WEBHOOK_SECRET`: kata sandi acak bebas (mis. `dibuatsimpel2026rahasia`)

Lalu buka 1× di browser untuk mengaktifkan webhook:
```text
https://dibuatsimpel-bot-persetujuan.belajarai124.workers.dev/setup-webhook?key=dibuatsimpel2026rahasia
```
Tes kirim `/menu` ke bot baru kamu di HP!

---

## Langkah 4 · Isi GitHub Secrets Wajib (AI & Telegram)
Buka `https://github.com/belajarai1-oss/dibuatsimpel-auto/settings/secrets/actions` → **New repository secret**:
- `GEMINI_API_KEY` (dari [aistudio.google.com](https://aistudio.google.com))
- `TELEGRAM_BOT_TOKEN` (token bot baru)
- `TELEGRAM_CHAT_ID` (`9137008849`)

*(Opsional: tambah `TTS_ENGINE=gemini`, `SUARA=Puck`, `RENDER_FPS=60` — sudah otomatis pakai nilai ini sebagai default.)*

---

## Langkah 5 · Hubungkan Instagram Reels & TikTok (Bisa Bertahap!)

### A. Instagram Reels (Meta Graph API v24.0 — Langsung Tayang + Cover 4:5)
1. Pastikan akun IG **`@dibuatsimpel26`** sudah berstatus **Profesional (Creator/Business)** dan tertaut ke sebuah Facebook Page (syarat wajib Meta Graph API; sistem ini **tidak** pernah posting ke Facebook Page).
2. Di [developers.facebook.com](https://developers.facebook.com) (boleh pakai App Meta yang sama atau buat App Business baru):
   - Tambahkan URL berikut di **Valid OAuth Redirect URIs**:
     `https://dibuatsimpel-bot-persetujuan.belajarai124.workers.dev/oauth/callback`
   - Privacy Policy URL: `https://dibuatsimpel-bot-persetujuan.belajarai124.workers.dev/privacy`
   - Terms URL: `https://dibuatsimpel-bot-persetujuan.belajarai124.workers.dev/terms`
3. Jalankan skrip helper sekali di laptop:
   ```powershell
   node 06-otomasi-cloud/scripts/dapatkan-token-meta.mjs
   ```
4. Masukkan 2 secret hasil skrip ke **GitHub Secrets**:
   - `META_PAGE_ACCESS_TOKEN`
   - `INSTAGRAM_ACCOUNT_ID`

### B. TikTok (Content Posting API v2 — Mode INBOX/Draft di HP via Sandbox)
1. Di [developers.tiktok.com](https://developers.tiktok.com) → buat/buka App (Sandbox) → aktifkan **Login Kit** & **Content Posting API** → tambahkan akun **`@dibuatsimpel26`** di **Target Users**.
2. Di pengaturan App / Login Kit (Web), masukkan 3 URL HTTPS Worker:
   - **Redirect URI:** `https://dibuatsimpel-bot-persetujuan.belajarai124.workers.dev/oauth/callback`
   - **Terms of Service URL:** `https://dibuatsimpel-bot-persetujuan.belajarai124.workers.dev/terms`
   - **Privacy Policy URL:** `https://dibuatsimpel-bot-persetujuan.belajarai124.workers.dev/privacy`
3. Jalankan skrip helper sekali di laptop:
   ```powershell
   node 06-otomasi-cloud/scripts/dapatkan-token-tiktok.mjs
   ```
4. Masukkan 4 secret hasil skrip ke **GitHub Secrets**:
   - `TIKTOK_CLIENT_KEY`
   - `TIKTOK_CLIENT_SECRET`
   - `TIKTOK_REFRESH_TOKEN`
   - `TIKTOK_PUBLISH_MODE` (`INBOX`)

---

### C. Lewat Buffer (Disarankan: Tayang Sendiri)
Kalau secret `BUFFER_API_KEY` terisi, Buffer dipakai untuk akun yang terhubung. Kalau kosong, otomasi memakai jalur A dan B.
1. Buat akun di [buffer.com](https://buffer.com), lalu hubungkan TikTok `@dibuatsimpel26`.
2. Buka [Settings → API](https://publish.buffer.com/settings/api), lalu buat kunci dengan izin `account:read`, `posts:read`, `posts:write`, `assets:read`, `assets:write`.
3. Simpan kuncinya di **GitHub Secrets** dengan nama `BUFFER_API_KEY`. Jangan kirim lewat chat.
4. Di tab **Actions**, jalankan **06 - Cek Sambungan Buffer**. Hasilnya masuk ke Telegram dan tidak ada yang ditayangkan.

**Tujuan tayang** ada di `jadwal.platform` pada `06-otomasi-cloud/antrean-jadwal.json`, sekarang hanya `tiktok`. Slot Buffer gratis (3 akun) dipakai Instagram Meja Guru, Facebook Meja Guru, dan TikTok DibuatSimpel. Untuk menyalakan Instagram lagi: hubungkan akunnya di Buffer (harus Kreator atau Bisnis), lalu tambahkan `"instagram"` ke daftar itu.

**Saklar otomatis** ada di `06-otomasi-cloud/antrean-jadwal.json` bagian `otomatis`:
- `render`: `true` = video dirender tanpa menunggu persetujuan storyboard.
- `upload`: `false` = upload tetap menunggu persetujuanmu. Ubah ke `true` setelah hasilnya terbukti aman.
- `labelAI`: `true` = video diberi label "dibuat dengan AI" di TikTok dan Instagram.

Cover lewat Buffer diambil dari detik ke-1 video, karena Buffer tidak menerima gambar cover terpisah.

---

## Alur Harian dari HP Saja (Laptop Boleh Mati)
- **Mulai 05:00 WIB:** Naskah untuk satu hari ditulis, lalu videonya langsung dibuat. Ide diambil dari `bank-ide-fyp.json` dulu, setelah habis dibuat AI dan dicek supaya tidak mengulang topik lama.
- **Render:** dimulai otomatis. Mau mengubah isi? Ketuk `🔄 Buat Ulang AI`, balas `/revisi [catatan]`, atau ketuk `🗑️ Batalkan`.
- **Selesai Render:** Bot mengirim videonya. Tonton, lalu ketuk **`✅ Setuju, Masuk Jadwal`** (atau `⚡ Tayang Sekarang`, `🔄 Buat Ulang`, `🗑️ Batalkan`).
- **Jam tayang:** 08.00, 09.30, 11.00, 12.30, 14.00, 15.30, 17.00, 18.30, 20.00, 21.30 WIB. Setiap persetujuan mengambil jam kosong terdekat. Tayang lewat Buffer; tanpa Buffer, video TikTok masuk ke Inbox/Draft.
- **Mengubah jumlah atau jam:** bagian `jadwal` di `antrean-jadwal.json` (`lonjakan` = jumlah sementara dan tanggal berakhirnya, `videoPerHari` = jumlah setelah itu).
