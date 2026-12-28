---
name: video-dibuatsimpel
description: >-
  Global Antigravity skill for producing 9:16 (1080x1920, 60fps) 3D motion graphics
  videos, QA contact sheets (qa_sheet.jpg), and 4:5-safe covers (cover.png) for
  @dibuatsimpel26 using Three.js + GSAP, Playwright+Chrome WebGL, Faster-Whisper/Edge-TTS/SRT,
  and FFmpeg. Use whenever the user asks to create a 3D motion graphics video, reel/short/TikTok,
  tutorial with zoom-to-computer screen, modern 3D studio scene, QA preview sheet, or 4:5-safe cover.
---

# Skill Global Produksi Video 3D `@dibuatsimpel26` (`video-dibuatsimpel`)

Skill permanen global di `~/.gemini/config/skills/video-dibuatsimpel/` yang mandiri & offline-safe (`Three.js`, `GSAP`, font `Nunito`, aset brand, dan SFX tersimpan lokal).

## 1. Aturan Desain, Palet Warna & Aset Brand Offline
- **Identitas Brand**: `@dibuatsimpel26` (`dibuat simpel`).
- **Aset Brand Offline**:
  - Avatar: [avatar_aku.png](./assets/brand/avatar_aku.png) | Logo: [logo_aku.png](./assets/brand/logo_aku.png)
  - Font Lokal: [nunito.css](./assets/fonts/nunito.css) (`900 Black` cover/angka/subtitle, `800 ExtraBold` judul kartu, `700 Bold` isi kartu).
- **Palet Warna**: Deep Navy (`#0A1326`, `#10203B`, `#132440`), Navy Struktural (`#172544`), Tosca Utama (`#14B8A6`, `#2DD4BF`), Permukaan Kartu (`#FFFFFF`, `#F3F5F8`), Peringatan (`#F43F5E`).

## 2. Zona Aman 9:16, Subtitle di Bawah Karakter & Cover 4:5
- **Canvas Produksi**: `1080 × 1920 px` (`9:16`), render final **`60 fps`** MP4 (`H.264 yuv420p` + `AAC 44.1 kHz 192 kbps`).
- **Susunan Vertikal Terkunci (Bebas Tabrakan UI TikTok/Reels/Shorts)**:
  - **Header Brand (`Y: 128 px`)**: `logo_aku.png` + `dibuat simpel` (kiri) & `avatar_aku.png` + `@dibuatsimpel26` (kanan).
  - **Kartu B-Roll 2D / Layar Penjelasan Putih (`Y: 205 – 755 px`, `X: 72 – 968 px`)**: Di atas karakter — **Studio 3D tetap tampil elegan di belakang** (tidak perlu menghilangkan studio kecuali saat `zoom_computer` masuk ke layar atau memang ganti latar arsitektural!).
  - **Panggung Karakter 3D (`Y: 760 – 1370 px`)**: Mendukung mode **full-body** (`studio` / `explain`) DAN **setengah badan (`explain_halfbody`)** saat karakter menjelaskan lebih dekat & ekspresif!
  - **Subtitle Karaoke (`Y: 1390 – 1555 px`)**: **SELALU berada DI BAWAH karakter** (tetap aman di atas batas caption bawah TikTok/Reels `Y: 1600 px` & bebas ikon kanan).
- **Cover Terpisah Aman Crop 4:5 (`cover.png`, `1080 × 1920`)**:
  - Seluruh elemen vital wajib di dalam kotak tengah **`Y: 285 – 1635 px`** (`1080 × 1350`).

## 3. Aturan Durasi, Ritme, Anti-Singkatan & Intonasi VO (WAJIB!)
1. **Durasi Konten Minimal 40 Detik**:
   - Setiap video produksi penuh **WAJIB berdurasi minimal 40 detik** (target ideal **45–60 detik**, ~14–20 scene, ~105–150 kata naskah) kecuali user secara eksplisit meminta mini-test singkat.
2. **Ritme Ganti Visual Minimal Tiap 3 Detik**:
   - Setiap 2–3 detik wajib ada perubahan visual (ganti kartu, pindah langkah aktif, ganti framing `studio` ↔ `explain_halfbody` ↔ `zoom_computer`, ganti pose/ekspresi, atau transisi `wipe` + SFX halus).
3. **Intonasi Suara Dinamis (`tone`)**:
   - Setiap scene **wajib diberi field `tone`** sesuai emosi narasinya agar naik-turun intonasi suara AI VO hidup & tidak datar:
     - `hook` (penasaran & energik) | `semangat` (reveal/pencapaian) | `sedih` (curhat/masalah — tempo lebih tenang & nada turun) | `jelaskan` (mantap & jelas) | `tanya` (interaktif ke penonton) | `santai` (tagline penutup hangat).
4. **Anti-Singkatan & Pelafalan Natural Indonesia**:
   - Dilarang menulis singkatan chat (`yg, dgn, tdk, gk, ga, gak, utk, krn, bgt, dlm, sm, klo, jd, sdh, blm, bs, tp, dr, pd, dpt, trs, lg, aja`).
   - Kata **"simpel"** wajib dilafalkan dengan **e pepet (*sim-pêl*)** — `sync_audio.py` otomatis memetakan `simpel` → `"simple"` untuk suara `id-ID-ArdiNeural`, sementara teks subtitle di layar tetap tertulis **`simpel`**.

## 4. Ekspresi Kacamata, Pilihan Sisi Studio 3D & Opening Kamar Isometrik
- **Ekspresi Kacamata & 7 Pose Karakter**:
  - **Senang** (`melambai`, `loncat`): garis kacamata **panah ke atas (`^ ^`)** + senyum ceria.
  - **Fokus / Menjelaskan** (`menunjuk`, `mengangguk`, `jalan`): garis horizontal (`- -`).
  - **Sedih / Kecewa** (`sedih`): garis miring sedih (`/ \`, naik ke tengah/bukan huruf `v` tajam) + mulut sedikit murung + kepala menunduk halus.
  - **Berkedip** (`berkedip`): otomatis setiap ~3.2 detik.
- **Pilihan Sisi Studio 3D (`defaultBgMode` / per-scene `bgMode`)**:
  - **`studio_corner`** *(Kamar Baru — Sisi Pojok Meja Kerja)*: Meja putih kaki T-frame hitam di sudut kamar, monitor vertikal + monitor utama (lightbar) + laptop berlogo `dibuat simpel`, 3 poster minimalis (`SIMPEL`, op-art lingkaran, `mulai simpel.`), tepi jendela tirai Venetian kiri.
  - **`studio_corner_window`** *(Kamar Baru — Sisi Jendela & Kabinet Keyboard)*: Sudut menghadap dinding kiri kamar (tirai Venetian hangat + kabinet display keyboard + tanaman pot). Cocok untuk momen santai/curhat/storytelling.
  - **`studio_corner_shelf`** *(Kamar Baru — Sisi Rak Buku & Area Ranjang)*: Sudut menghadap sisi kanan kamar (rak buku modern putih + lampu kubus hangat + ujung area ranjang navy-tosca). Cocok untuk penutup hangat/variasi sudut.
  - **`studio`** *(Studio Klasik v3)*: Studio datar lama (meja kiri + rak kanan).
  - **5 Latar Arsitektural 3D Modern** (untuk variasi storytelling/kontras): `bokeh_navy_tosca`, `bokeh_warm_studio`, `bokeh_cyber_grid`, `bokeh_emerald_mist`, `bokeh_sunset_navy`.
  - *(Catatan: Antar sisi di kamar baru — `studio_corner` ↔ `studio_corner_window` ↔ `studio_corner_shelf` — kamera otomatis pan mulus di dalam ruangan yang sama!)*
- **Opening Diorama Kamar 3D Isometrik (Opsional — `opening`)**:
  - Bisa dinyalakan/dimatikan lewat field top-level `opening` di `storyboard.json`:
    - **Pakai Opening**: `"opening": { "enabled": true, "duration": 3.0, "targetBgMode": "studio_corner", "voOverlap": 0.0 }` → 3 detik awal menampilkan diorama seluruh kamar pop-in isometrik + SFX (`pop`/`whoosh`/`ding`) lalu zoom mulus ke sisi studio pilihan; `sync_audio.py` otomatis menggeser VO, subtitle, dan lip-sync!
    - **Gaya Sampul**: tambahkan `"gaya": "sampul"`, `"tema": "tosca|navy|terang|merah"`, dan `"hookText"` (3-5 kata) → judul raksasa + karakter + benda sesuai topik sejak frame pertama, lalu sapuan tosca ke studio. Dipakai otomasi harian, dan `cover.png` dibuat sama persis.
    - **Tanpa Opening**: `"opening": { "enabled": false }` (atau hapus field `opening`) → langsung mulai di dalam studio pilihan pada detik `0.0s`.
  - Bila user tidak menyebut preferensi studio/opening saat meminta konten baru, gunakan **`studio_corner`** sebagai default kamar baru atau tanyakan singkat bila relevan.

## 5. Referensi Detail
- Blueprint & Spesifikasi Latar Modern: [brand-blueprint.md](./references/brand-blueprint.md)
- Skema JSON Storyboard (`tone`, `explain_halfbody`, `sedih`): [storyboard-schema.md](./references/storyboard-schema.md)

## 6. Prosedur Kerja Standar
1. **Susun `storyboard.json`** (minimal 40 detik untuk konten penuh, 0 singkatan, isi `tone`, variasikan `studio`, `explain`, `explain_halfbody`, dan `zoom_computer`).
2. **Sinkronisasi Audio VO / SRT + Intonasi + Lip-Sync 60fps**:
   ```powershell
   python "$env:USERPROFILE\.gemini\config\skills\video-dibuatsimpel\scripts\sync_audio.py" `
     --storyboard "projects/<slug>/storyboard.json" `
     --out-dir "projects/<slug>/build" `
     --tts gemini `
     --voice Puck `
     --fps 60
   ```
   *(Otomatis membaca `GEMINI_API_KEY` dari `~/.gemini/config/skills/video-dibuatsimpel/.env` — default suara **`Puck`** yang ekspresif dalam 1 take utuh + auto-sync `faster-whisper`! Alternatif: `--tts edge` untuk Edge-TTS, `--audio <file>` untuk rekaman suara user, atau `--srt <file.srt>`.)*
3. **Preview Cepat QA (`--qa-only`)** — cetak `qa_sheet.jpg` & `cover.png` dulu dan cek visual dengan `read_file`:
   ```powershell
   node "$env:USERPROFILE\.gemini\config\skills\video-dibuatsimpel\scripts\render_video.mjs" `
     --storyboard "projects/<slug>/storyboard.json" `
     --sync "projects/<slug>/build/sync.json" `
     --out-dir "projects/<slug>/output" `
     --qa-only
   ```
4. **Render Final MP4 60fps** (setelah QA disetujui):
   ```powershell
   node "$env:USERPROFILE\.gemini\config\skills\video-dibuatsimpel\scripts\render_video.mjs" `
     --storyboard "projects/<slug>/storyboard.json" `
     --sync "projects/<slug>/build/sync.json" `
     --audio "projects/<slug>/build/vo.wav" `
     --out-dir "projects/<slug>/output" `
     --fps 60
   ```
5. **Validasi Output**: Cek `video.mp4` dengan `ffprobe` (`1080×1920`, `60 fps`, `h264`, `aac`).

## 7. Mode Cloud / Linux (Remote Conversations di HP)
Jika skill ini dijalankan di sandbox **Cloud Linux (Remote Agents / HP)**:
- Gunakan path folder lokasi `SKILL.md` ini berada sebagai `$SKILL_DIR` (bukan path Windows `$env:USERPROFILE\...`).
- **Setup sekali per sesi Cloud** (jika `node_modules` belum ada di `$SKILL_DIR`):
  ```bash
  cd "$SKILL_DIR" && npm install && npx playwright install chromium
  pip install -q numpy edge-tts
  ```
  *(Pastikan `ffmpeg` tersedia; `render_video.mjs` otomatis memakai Chromium + SwiftShader WebGL dan membaca `three` dari `node_modules/three/build/`.)*
- **Audio VO di Cloud**: Jika `GEMINI_API_KEY` tidak tersedia di environment/`.env`, gunakan **`--tts edge`** (`id-ID-ArdiNeural`, gratis tanpa API key, tetap menerapkan pelafalan `simpel` otomatis). Jika `GEMINI_API_KEY` diset, boleh pakai `--tts gemini --voice Puck`.
- **Tips Kecepatan di Cloud (CPU-only)**: Selalu cetak `--qa-only` (`qa_sheet.jpg` & `cover.png`) dulu untuk disetujui user di HP. Untuk render final cepat di Cloud, boleh pakai `--fps 30` (atau tetap `--fps 60` jika user tidak terburu-buru).
