# Skema `storyboard.json` — `/video-dibuatsimpel` (v3)

## Properti Top-Level Baru (Studio & Opening)
- `defaultBgMode` *(opsional)*: Latar default seluruh video bila scene tidak mengisi `bgMode` — `"studio_corner"` | `"studio_corner_window"` | `"studio_corner_shelf"` | `"studio"`.
- `opening` *(opsional)*: Kontrol animasi opening diorama kamar 3D isometrik:
  ```json
  "opening": {
    "enabled": true,
    "duration": 3.0,
    "targetBgMode": "studio_corner",
    "voOverlap": 0.0,
    "pose": "melambai"
  }
  ```
  - Set `"enabled": false` (atau hilangkan field `opening`) untuk **tanpa opening** (langsung mulai di dalam studio).
  - `duration`: Durasi opening (default `3.0` detik).
  - `targetBgMode`: Sisi kamar tujuan saat kamera selesai zoom (`"studio_corner"`, `"studio_corner_window"`, atau `"studio_corner_shelf"`).
  - `voOverlap`: Opsional (`0.0` = VO mulai tepat setelah opening selesai; mis. `0.4` = VO mulai 0.4 detik sebelum opening selesai saat karakter baru mendarat).
- `cover.bgMode`: Mendukung semua sisi studio (`"studio_corner"`, `"studio_corner_window"`, `"studio_corner_shelf"`, `"studio"`, atau `"bokeh_*"`).

## Properti Scene (`scenes[]`)
- `id`: ID unik adegan.
- `text`: Teks VO & subtitle utuh (bebas singkatan!).
- `ttsText` *(opsional)*: Override pelafalan TTS bila perlu (`simpel` otomatis dipetakan ke `"simple"` agar berbunyi *sim-pêl*).
- `tone`: Intonasi suara dinamis — `"hook"` | `"semangat"` | `"sedih"` | `"jelaskan"` | `"tanya"` | `"santai"`.
- `bgMode`:
  - Kamar Studio 3D Baru (bisa pan mulus antar sisi!): `"studio_corner"` *(sisi pojok meja kerja)* | `"studio_corner_window"` *(sisi jendela tirai & kabinet keyboard)* | `"studio_corner_shelf"` *(sisi rak buku & area ranjang)*.
  - Studio Klasik v3: `"studio"`.
  - Latar Arsitektural Modern: `"bokeh_navy_tosca"` | `"bokeh_warm_studio"` | `"bokeh_cyber_grid"` | `"bokeh_emerald_mist"` | `"bokeh_sunset_navy"`.
- `cameraMode`: `"studio"` | `"explain"` | `"explain_halfbody"` *(karakter terlihat sampai badan/pinggang!)* | `"zoom_computer"`.
- `pose`: `"melambai"` (`^ ^`) | `"loncat"` (`^ ^`) | `"menunjuk"` (`- -`) | `"mengangguk"` (`- -`) | `"jalan"` (`- -`) | `"sedih"` (`/ \` sedih!) | `"berkedip"`.
- `transition`: `"none"` | `"wipe"`.
- `sfx`: `"pop"` | `"whoosh"` | `"click"` | `"ding"` | `null`.
- `card`: `null` | `card_stat` | `card_steps` | `card_comparison` | `screen_gemini` | `card_screenshot` | `card_cta`.
