# Blueprint Visual & Teknis `@dibuatsimpel26` (`video-dibuatsimpel` v2)

## 1. Karakter 3D Voxel `@dibuatsimpel26` (7 Pose + Ekspresi Kacamata)
- Voxel chibi prosedural di Three.js (rambut cokelat tua belah samping, kulit `#FAE0C8`, pipi pink, kacamata hitam tebal ber-lensa ekspresif, jaket tosca + kemeja putih, tas selempang navy bergaris tosca, celana navy, sepatu putih bersol navy).
- **Ekspresi Kacamata**:
  - **Senang (`^ ^`)**: panah ke atas ceria (`melambai`, `loncat`).
  - **Fokus (`- -`)**: garis bersih (`menunjuk`, `mengangguk`, `jalan`).
  - **Sedih (`/ \`)**: garis miring sedih (ujung dalam naik ke tengah, bukan huruf `v` tajam) + mulut murung + kepala sedikit menunduk (`sedih`).
  - **Berkedip**: lensa meredup otomatis setiap ~3.2 detik.
- **Auto Lip-Sync 60fps**: Mulut voxel terbuka-tertutup sinkron amplitudo VO.

## 2. Pilihan Sisi Studio 3D & Opening Diorama Kamar
| `bgMode` | Lingkungan / Sisi Studio | Cocok Untuk |
| :--- | :--- | :--- |
| `studio_corner` | **Kamar Baru — Sisi Pojok Meja Kerja** (meja putih kaki T-frame hitam, monitor vertikal + utama + laptop berlogo `dibuat simpel`, 3 poster minimalis, tepi tirai Venetian kiri) | Utama/Default baru, tutorial, intro, penjelasan |
| `studio_corner_window` | **Kamar Baru — Sisi Jendela & Kabinet Keyboard** (tirai Venetian hangat, kabinet display keyboard, tanaman pot) | Momen curhat, santai, refleksi, variasi sudut |
| `studio_corner_shelf` | **Kamar Baru — Sisi Rak Buku & Area Ranjang** (rak buku putih + lampu kubus hangat + ranjang minimalis navy-tosca) | Penutup hangat, storytelling, variasi sudut |
| `studio` | **Studio Klasik v3** (meja kiri + rak kanan datar) | Konten gaya klasik lama |

- **Opening Kamar Isometrik (`opening.enabled`)**:
  - `true`: 3 detik pembuka menampilkan diorama seluruh kamar pop-in bertahap + SFX (`pop`, `whoosh`, `ding`), lalu kamera zoom mulus ke `targetBgMode` (`studio_corner` / `studio_corner_window` / `studio_corner_shelf`).
  - `false`: Langsung mulai dari dalam sisi studio yang dipilih tanpa animasi opening diorama.

## 2B. Mode Kamera & Aturan Studio Tetap Tampil
| `cameraMode` | Framing Karakter | Perilaku Studio 3D | Cocok Untuk |
| :--- | :--- | :--- | :--- |
| `studio` | Full-body (kepala–sepatu) di tengah | Studio 3D v3 penuh (meja+PC kiri, rak buku kanan) | Opening Hook, Reveal, Outro |
| `explain` | Full-body di kanan-bawah | **Studio 3D v3 TETAP TAMPIL** elegan di belakang kartu putih atas! | Penjelasan poin dengan kartu B-Roll 2D |
| `explain_halfbody` | **Setengah badan (kepala–pinggang, lebih dekat & ekspresif!)** | **Studio 3D v3 TETAP TAMPIL** lembut di belakang, kartu putih di atas, subtitle tepat di bawah badan! | Momen menjelaskan detail / curhat / menekankan poin penting |
| `zoom_computer` | Karakter fokus kanan-bawah | Zoom-in lurus masuk ke layar komputer → layar aplikasi/Gemini bersih tanpa dobel monitor | Tutorial layar aplikasi (Gemini, settings, screenshot asli) |

## 3. Posisi Subtitle & Zona Aman 9:16
- **Kartu B-Roll 2D Atas**: `Y: 205 – 755 px` (di atas kepala karakter).
- **Karakter 3D**: `Y: 760 – 1370 px` (full-body maupun half-body).
- **Subtitle Karaoke (DI BAWAH KARAKTER)**: `Y: 1390 – 1555 px` — menggunakan kontras bersih + soft dark pill/shadow, tetap aman di atas batas caption TikTok/Reels (`Y: 1600 px`).

## 4. 5 Latar 3D Arsitektural Modern (Pengganti Gelembung Putih)
Tanpa gelembung bulat putih — semua memakai geometri 3D sleek & pencahayaan editorial:
1. `bokeh_navy_tosca`: **Architectural Light Beams** — bidang cahaya diagonal tosca tipis + garis horizon presisi.
2. `bokeh_warm_studio`: **Warm Slat Wall Wash** — panel vertikal matte navy minimalis dengan bias cahaya emas hangat lembut.
3. `bokeh_cyber_grid`: **Precision Tech Horizon** — grid perspektif tipis tajam + titik mikro bercahaya minimal.
4. `bokeh_emerald_mist`: **Frosted Dark-Teal Glass Monoliths** — balok kaca 3D gelap berpinggiran garis tosca tipis berputar lambat.
5. `bokeh_sunset_navy`: **Editorial Studio Pillars** — pilar arsitektural matte navy dengan cahaya pinggir coral-tosca hangat.

## 5. Durasi Minimal & Intonasi VO (`tone`)
- **Durasi Minimal Konten**: **>= 40 detik** (ideal 45–60 detik).
- **Preset Intonasi `tone` per Scene**:
  - `hook`: `pitch="+5Hz"`, `rate="+8%"`
  - `semangat`: `pitch="+6Hz"`, `rate="+9%"`
  - `sedih`: `pitch="-4Hz"`, `rate="-2%"`
  - `jelaskan`: `pitch="+0Hz"`, `rate="+4%"`
  - `tanya`: `pitch="+4Hz"`, `rate="+5%"`
  - `santai`: `pitch="+2Hz"`, `rate="+1%"`
