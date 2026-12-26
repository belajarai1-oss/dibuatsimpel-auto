// Tahap 1 Otomasi @dibuatsimpel26 (Mode FYP Growth Pro):
// - Mengambil episode urut dari 06-otomasi-cloud/bank-ide-fyp.json (25 episode problem-first,
//   84% murni value + CTA simpan/komentar alami, 16% soft CTA catatan gratis SIMPEL),
//   lalu otomatis meneruskan ide segar berbasis masalah harian nyata tanpa duplikat.
// - Mengunci Studio Kamar Baru (studio_corner, studio_corner_window, studio_corner_shelf)
//   + Opening Diorama Kamar 3D cepat (2.1 detik, voOverlap 0.75s, visual hook 0.3s)
//   + Variasi 5 sudut kamera (studio, closeup, explain, explain_halfbody, zoom_computer)
//   + Anti-monoton (pattern interrupt otomatis tiap 2-3 detik)
//   + Gaya bicara santai, jujur, rendah hati, langsung ke isi (anti-lebay & anti-bahasa-robot-AI).
//
// Pemakaian:
//   node 06-otomasi-cloud/scripts/buat-storyboard.mjs            (satu episode berikutnya)
//   node 06-otomasi-cloud/scripts/buat-storyboard.mjs --harian   (jatah satu hari, mis. 10 episode)
//   node 06-otomasi-cloud/scripts/buat-storyboard.mjs --target=DS-01 --ulang
//   node 06-otomasi-cloud/scripts/buat-storyboard.mjs --target=DS-01 --ulang --revisi="buat pembukaan lebih singkat"
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {sekarangWIB} from './lib/waktu.mjs';
import {kirimPesanTelegram, escHTML} from './lib/telegram.mjs';
import {rapikanCaption} from './lib/caption.mjs';
import {bacaAntrean, ubahAntrean, targetPerHari} from './lib/antrean.mjs';
import {buatIdeBaru, PENONTON} from './lib/ide.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR_OTOMASI = path.join(ROOT, '06-otomasi-cloud');
const FILE_BANK_FYP = path.join(DIR_OTOMASI, 'bank-ide-fyp.json');
const DIR_PROYEK = path.join(DIR_OTOMASI, 'proyek');

for (const envFile of [
  path.join(DIR_OTOMASI, '.env'),
  path.join(ROOT, '02-karakter-dan-video', 'skill-video-dibuatsimpel', '.env'),
]) {
  if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envFile);
  }
}

const args = process.argv.slice(2);
const ambilArg = (kunci, def = '') => {
  const pref = `--${kunci}=`;
  const hit = args.find((a) => a.startsWith(pref));
  return hit ? hit.slice(pref.length) : def;
};

const targetArg = ambilArg('target', '').trim();
const paksaUlang = args.includes('--ulang') || ambilArg('ulang', 'false') === 'true';
const modeHarian = args.includes('--harian');
const catatanRevisi = ambilArg('revisi', '').trim();

// Kamus anti-singkatan (selaras 100% dengan sync_audio.py)
const BANNED_ABBREVS = {
  yg: 'yang',
  dgn: 'dengan',
  tdk: 'tidak',
  gk: 'enggak',
  ga: 'enggak',
  gak: 'enggak',
  utk: 'untuk',
  krn: 'karena',
  bgt: 'banget',
  dlm: 'dalam',
  sm: 'sama',
  klo: 'kalau',
  jd: 'jadi',
  sdh: 'sudah',
  blm: 'belum',
  bs: 'bisa',
  tp: 'tapi',
  dr: 'dari',
  pd: 'pada',
  dpt: 'dapat',
  trs: 'terus',
  lg: 'lagi',
  aja: 'saja',
  bkn: 'bukan',
  org: 'orang',
};

const VALID_TONES = new Set(['hook', 'semangat', 'sedih', 'jelaskan', 'tanya', 'santai']);
const STUDIO_KAMAR_BARU = ['studio_corner', 'studio_corner_window', 'studio_corner_shelf'];
const VALID_BG_MODES = new Set(STUDIO_KAMAR_BARU);
const VALID_CAMERAS = new Set(['studio', 'closeup', 'explain', 'explain_halfbody', 'zoom_computer']);
const VALID_POSES = new Set(['melambai', 'loncat', 'menunjuk', 'mengangguk', 'jalan', 'sedih', 'berkedip']);
const VALID_SFX = new Set(['pop', 'whoosh', 'click', 'ding']);
const VALID_CARD_TYPES = new Set(['card_stat', 'card_steps', 'card_comparison', 'screen_gemini', 'card_cta']);

function bersihkanSingkatan(teks = '') {
  return String(teks)
    .replace(/\b([A-Za-z]+)\b/g, (m) => {
      const pengganti = BANNED_ABBREVS[m.toLowerCase()];
      if (!pengganti) return m;
      if (m[0] === m[0].toUpperCase()) {
        return pengganti[0].toUpperCase() + pengganti.slice(1);
      }
      return pengganti;
    })
    .replace(/\bMarkdown\b/gi, 'teks rapi')
    .replace(/\.md\b/gi, 'file teks')
    .replace(/\bContext Engineering\b/gi, 'aturan profil AI')
    .replace(/!{2,}/g, '!')
    .replace(/\s+/g, ' ')
    .trim();
}

function muatBankFYP() {
  if (!fs.existsSync(FILE_BANK_FYP)) return [];
  const data = JSON.parse(fs.readFileSync(FILE_BANK_FYP, 'utf8'));
  return Array.isArray(data.episodes) ? data.episodes.sort((a, b) => a.nomor - b.nomor) : [];
}

function formatSlug(nomor) {
  return `DS-${String(nomor).padStart(2, '0')}`;
}

async function panggilGeminiJSON(prompt) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum diisi di GitHub Secrets / 06-otomasi-cloud/.env.');
  }

  const kandidatModel = [
    process.env.GEMINI_MODEL,
    'gemini-3-flash-preview',
    'gemini-3.5-flash-lite',
    'gemini-flash-latest',
    'gemini-3.8-flash',
    'gemini-3.5-flash',
    'gemini-2.5-flash',
  ].filter((v, i, a) => v && a.indexOf(v) === i);

  const ringkasanErr = [];
  for (const model of kandidatModel) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{role: 'user', parts: [{text: prompt}]}],
        generationConfig: {
          temperature: 0.72,
          responseMimeType: 'application/json',
        },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = `${model} (${res.status}): ${(data?.error?.message || 'error').slice(0, 140)}`;
      ringkasanErr.push(msg);
      console.warn(`⚠️ Gemini ${msg}`);
      continue;
    }
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!text) {
      ringkasanErr.push(`${model}: respons kosong`);
      continue;
    }
    console.log(`🤖 Storyboard berhasil dibuat dengan model: ${model}`);
    const bersih = text
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    return JSON.parse(bersih);
  }
  throw new Error(`Semua model Gemini gagal: ${ringkasanErr.slice(0, 3).join(' | ')}`);
}

function sanitasiCard(card, {fallbackKeyword = 'SIMPEL', outroMode = 'save'} = {}) {
  if (!card || typeof card !== 'object' || !VALID_CARD_TYPES.has(card.type)) return null;

  if (card.type === 'card_stat') {
    return {
      type: 'card_stat',
      tag: bersihkanSingkatan(card.tag || 'POIN PRAKTIS').slice(0, 32),
      value: String(card.value || '3 Hal').slice(0, 14),
      label: bersihkanSingkatan(card.label || 'Cukup Sekali Pasang, Lebih Hemat Waktu').slice(0, 72),
    };
  }
  if (card.type === 'card_steps') {
    const steps = Array.isArray(card.steps)
      ? card.steps.slice(0, 4).map((s) => bersihkanSingkatan(s).slice(0, 56)).filter(Boolean)
      : ['Tulis peran dan kebutuhanmu', 'Pilih gaya bahasa santai', 'Minta AI tanya dulu jika kurang'];
    return {
      type: 'card_steps',
      tag: bersihkanSingkatan(card.tag || 'LANGKAH PRAKTIS').slice(0, 32),
      title: bersihkanSingkatan(card.title || 'Langkah Simpel').slice(0, 34),
      titleAccent: bersihkanSingkatan(card.titleAccent || '').slice(0, 22),
      steps: steps.length ? steps : ['Tulis peran dan kebutuhanmu', 'Pilih gaya bahasa santai', 'Minta AI tanya dulu jika kurang'],
      activeIndex: Math.max(0, Math.min(Math.max(0, steps.length - 1), Number(card.activeIndex || 0))),
    };
  }
  if (card.type === 'card_comparison') {
    const leftItems = Array.isArray(card.leftItems)
      ? card.leftItems.slice(0, 3).map((s) => bersihkanSingkatan(s).slice(0, 42)).filter(Boolean)
      : ['Harus revisi berulang kali', 'Kuota gratis cepat habis'];
    const rightItems = Array.isArray(card.rightItems)
      ? card.rightItems.slice(0, 3).map((s) => bersihkanSingkatan(s).slice(0, 42)).filter(Boolean)
      : ['Sekali kirim langsung mendekati pas', 'Kuota jauh lebih awet'];
    return {
      type: 'card_comparison',
      tag: bersihkanSingkatan(card.tag || 'PERBANDINGAN').slice(0, 28),
      title: bersihkanSingkatan(card.title || 'Biasanya vs Cara Simpel').slice(0, 38),
      leftTitle: bersihkanSingkatan(card.leftTitle || 'Cara Biasa').slice(0, 24),
      leftItems,
      rightTitle: bersihkanSingkatan(card.rightTitle || 'Cara Simpel').slice(0, 24),
      rightItems,
    };
  }
  if (card.type === 'screen_gemini') {
    const toPair = (arr, def) =>
      Array.isArray(arr) && arr.length === 2 ? [Number(arr[0]) || def[0], Number(arr[1]) || def[1]] : def;
    return {
      type: 'screen_gemini',
      url: String(card.url || 'gemini.google.com/saved-info').slice(0, 56),
      sidebarActive: String(card.sidebarActive || 'saved-info').slice(0, 24),
      highlightTarget: String(card.highlightTarget || 'input-box').slice(0, 24),
      panelTitle: bersihkanSingkatan(card.panelTitle || 'Pengaturan AI Pribadi').slice(0, 42),
      panelSub: bersihkanSingkatan(card.panelSub || 'Otomatis aktif di setiap obrolan baru').slice(0, 64),
      typedText: bersihkanSingkatan(card.typedText || '').slice(0, 120),
      chips: Array.isArray(card.chips)
        ? card.chips.slice(0, 3).map((c) => bersihkanSingkatan(c).slice(0, 24)).filter(Boolean)
        : ['Bahasa santai', 'Langsung ke inti'],
      callout: bersihkanSingkatan(card.callout || 'Pasang sekali, pakai setiap hari').slice(0, 56),
      cursorFrom: toPair(card.cursorFrom, [64, 58]),
      cursorTo: toPair(card.cursorTo, [28, 44]),
      clickAtProgress: Math.max(0.15, Math.min(0.85, Number(card.clickAtProgress ?? 0.55))),
    };
  }

  // card_cta — mendukung 3 mode FYP: 'save' | 'community' | 'keyword'
  const variant = ['save', 'community', 'keyword'].includes(card.variant) ? card.variant : outroMode;
  const kw =
    String(card.keyword || fallbackKeyword || 'SIMPEL')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 14) || 'SIMPEL';

  if (variant === 'save') {
    return {
      type: 'card_cta',
      variant: 'save',
      promptLabel: bersihkanSingkatan(card.promptLabel || '🔖 SIMPAN BIAR GAMPANG DICOBA').slice(0, 40),
      dmTitle: bersihkanSingkatan(card.dmTitle || 'Simpan dulu video ini buat nanti').slice(0, 52),
      dmBody: bersihkanSingkatan(card.dmBody || 'Biar pas lagi butuh tinggal buka dan praktik.').slice(0, 68),
    };
  }
  if (variant === 'community') {
    return {
      type: 'card_cta',
      variant: 'community',
      promptLabel: bersihkanSingkatan(card.promptLabel || '💬 NGOBROL DI KOMENTAR').slice(0, 40),
      dmTitle: bersihkanSingkatan(card.dmTitle || 'Kerjaan apa yang pengen dibikin simpel?').slice(0, 54),
      dmBody: bersihkanSingkatan(card.dmBody || 'Tulis di komentar ya, nanti kita bahas bareng.').slice(0, 68),
    };
  }
  return {
    type: 'card_cta',
    variant: 'keyword',
    promptLabel: bersihkanSingkatan(card.promptLabel || 'Kalau mau catatannya, boleh komen:').slice(0, 40),
    keyword: kw,
    dmTitle: bersihkanSingkatan(card.dmTitle || 'Catatan Gratis Dibuat Simpel').slice(0, 44),
    dmBody: bersihkanSingkatan(card.dmBody || 'Nanti aku kirimkan ke DM ya.').slice(0, 56),
  };
}

function validasiDanRapikanStoryboard(raw, {ide, defaultOpening, ctaKeyword, outroMode}) {
  const scenesMentah = Array.isArray(raw.scenes) ? raw.scenes : [];
  if (scenesMentah.length < 8) {
    throw new Error(`Scene terlalu sedikit (${scenesMentah.length}), minimal 8 scene agar durasi >= 40 detik.`);
  }

  let prevKey = '';
  const scenes = scenesMentah
    .slice(0, 22)
    .map((sc, idx, arr) => {
      const id = String(sc.id || `scene_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_');
      const text = bersihkanSingkatan(sc.text || '');
      const tone = VALID_TONES.has(sc.tone) ? sc.tone : idx === 0 ? 'santai' : 'jelaskan';

      // Kunci bgMode ke 3 sisi Studio Kamar Baru
      let bgMode = VALID_BG_MODES.has(sc.bgMode)
        ? sc.bgMode
        : STUDIO_KAMAR_BARU[Math.floor(idx / 3) % STUDIO_KAMAR_BARU.length];

      let cameraMode = VALID_CAMERAS.has(sc.cameraMode) ? sc.cameraMode : 'explain_halfbody';
      const pose = VALID_POSES.has(sc.pose) ? sc.pose : 'mengangguk';
      const transition = sc.transition === 'wipe' ? 'wipe' : 'none';
      const sfx = VALID_SFX.has(sc.sfx) ? sc.sfx : idx === 0 ? 'pop' : null;
      let card = sanitasiCard(sc.card, {fallbackKeyword: ctaKeyword, outroMode});

      // Pastikan zoom_computer selalu punya screen_gemini
      if (cameraMode === 'zoom_computer' && (!card || card.type !== 'screen_gemini')) {
        cameraMode = card ? 'explain_halfbody' : 'closeup';
      }
      // Saat closeup tanpa card, biarkan karakter bercerita penuh; jika ada card pada closeup, pakai explain_halfbody agar tidak nabrak
      if (cameraMode === 'closeup' && card) {
        cameraMode = 'explain_halfbody';
      }

      // Pattern-interrupt guard: hindari 2 scene berurutan memakai sudut & kamera identik tanpa ganti kartu
      const curKey = `${bgMode}|${cameraMode}|${card?.type || 'none'}|${card?.activeIndex ?? ''}`;
      if (curKey === prevKey && idx > 0 && idx < arr.length - 1) {
        if (!card) {
          cameraMode = cameraMode === 'closeup' ? 'studio' : 'closeup';
        } else if (cameraMode !== 'zoom_computer') {
          const nextIdx = (STUDIO_KAMAR_BARU.indexOf(bgMode) + 1) % STUDIO_KAMAR_BARU.length;
          bgMode = STUDIO_KAMAR_BARU[nextIdx];
        }
      }
      prevKey = `${bgMode}|${cameraMode}|${card?.type || 'none'}|${card?.activeIndex ?? ''}`;

      // Pastikan scene terakhir punya card outro yang sesuai outroMode (anti-spam!)
      if (idx === arr.length - 1) {
        if (!card || card.type !== 'card_cta') {
          card = sanitasiCard({type: 'card_cta', variant: outroMode}, {fallbackKeyword: ctaKeyword, outroMode});
        } else {
          card = sanitasiCard({...card, variant: outroMode}, {fallbackKeyword: ctaKeyword, outroMode});
        }
        if (cameraMode === 'closeup' || cameraMode === 'zoom_computer') {
          cameraMode = 'explain_halfbody';
        }
      }

      return {id, text, tone, bgMode, cameraMode, pose, transition, sfx, card};
    })
    .filter((sc) => sc.text.length > 0);

  const coverRaw = raw.cover || {};
  const cover = {
    badge: '@dibuatsimpel26',
    headline: bersihkanSingkatan(coverRaw.headline || ide.judul).slice(0, 24),
    headlineAccent: bersihkanSingkatan(coverRaw.headlineAccent || 'Simpel').slice(0, 16),
    headlineLine2: bersihkanSingkatan(coverRaw.headlineLine2 || 'Biar Lebih Praktis').slice(0, 26),
    subtext: bersihkanSingkatan(coverRaw.subtext || 'Trik AI Gratis • Langsung Praktik').slice(0, 38),
    bgMode: VALID_BG_MODES.has(coverRaw.bgMode) ? coverRaw.bgMode : 'studio_corner',
    pose: VALID_POSES.has(coverRaw.pose) ? coverRaw.pose : 'melambai',
  };

  // Opening diorama kamar 3D isometrik WAJIB aktif — cepat (2.1s), VO masuk di 1.35s (voOverlap 0.75s),
  // lengkap dengan instant visual hookText 0.3s untuk scroll-stop rate tinggi!
  const openingHookText = bersihkanSingkatan(
    raw.openingHook || ide.openingHook || `${cover.headline} ${cover.headlineAccent}`,
  ).slice(0, 34);

  const opening = {
    enabled: true,
    duration: Number(defaultOpening?.duration || 2.1),
    targetBgMode: VALID_BG_MODES.has(defaultOpening?.targetBgMode) ? defaultOpening.targetBgMode : 'studio_corner',
    voOverlap: Number(defaultOpening?.voOverlap ?? 0.75),
    pose: VALID_POSES.has(defaultOpening?.pose) ? defaultOpening.pose : 'melambai',
    hookBadge: '@dibuatsimpel26',
    hookText: openingHookText,
  };

  const highlightWords =
    Array.isArray(raw.highlightWords) && raw.highlightWords.length > 0
      ? raw.highlightWords.slice(0, 10).map((w) => String(w).trim()).filter(Boolean)
      : ['simpel', 'SIMPEL', 'AI', 'gratis', 'kuota', 'praktis'];

  const storyboard = {
    title: bersihkanSingkatan(raw.title || ide.judul),
    handle: '@dibuatsimpel26',
    brandName: 'dibuat simpel',
    fps: Number(process.env.RENDER_FPS || 60),
    voice: 'id-ID-ArdiNeural',
    geminiVoice: process.env.SUARA || 'Puck',
    rate: '+6%',
    defaultBgMode: 'studio_corner',
    opening,
    highlightWords,
    cover,
    scenes,
  };

  const caption = rapikanCaption(raw.caption, {
    judul: storyboard.title,
    hook: ide.hook || scenes[0]?.text,
    ringkasan: ide.ringkasan,
    ctaKeyword,
    outroMode,
  });

  const totalKata = scenes.map((s) => s.text).join(' ').split(/\s+/).filter(Boolean).length;
  return {storyboard, caption, totalKata};
}

function buatPromptGemini({nomor, slug, ide, riwayatJudul, storyboardLama, revisi, outroMode}) {
  const panduanOutro =
    outroMode === 'keyword'
      ? `ENDING TIPE "keyword" (Soft CTA catatan gratis, JANGAN jualan agresif):
   - Scene terakhir pakai card_cta dengan "variant": "keyword", "keyword": "${ide?.ctaKeyword || 'SIMPEL'}", ajakan halus seperti "Kalau mau catatannya biar tinggal salin, boleh komen SIMPEL ya."`
      : outroMode === 'community'
        ? `ENDING TIPE "community" (Pancing komentar alami — TANPA jualan, TANPA minta komen kata kunci bot!):
   - Scene terakhir pakai card_cta dengan "variant": "community" (isi "promptLabel", "dmTitle" pertanyaan ringan relevan, "dmBody" ajakan cerita di komentar).`
        : `ENDING TIPE "save" (Pancing simpan/bookmark — TANPA jualan, TANPA minta komen kata kunci bot!):
   - Scene terakhir pakai card_cta dengan "variant": "save" (isi "promptLabel", "dmTitle" ajakan simpan buat nanti, "dmBody" 1 kalimat pengingat manfaat praktisnya).`;

  const blokTopik = ide
    ? `TOPIK EPISODE #${nomor} (${ide.pilar || 'Masalah Nyata · AI Gratis'}):
- Judul: ${ide.judul}
- Visual Hook Opening (3-5 kata): ${ide.openingHook || '(ringkas dari judul)'}
- Pembuka / Hook Acuan: ${ide.hook || '(langsung sebut masalah nyata yang dekat dengan penonton)'}
- Inti Solusi Praktis: ${ide.ringkasan}
- Penutup Acuan: ${ide.ctaTeks || '(penutup hangat dan alami)'}${ide.instruksiTambahan ? `\n- Arahan Khusus: ${ide.instruksiTambahan}` : ''}`
    : `TOPIK BARU OTOMATIS (Episode #${nomor}):
Buat 1 topik baru yang **berangkat dari MASALAH KERJA HARIAN NYATA** penonton utama (bukan berangkat dari nama fitur teknis!), dan BELUM PERNAH ada di riwayat ini:
${riwayatJudul.length ? riwayatJudul.map((j) => `- ${j}`).join('\n') : '(belum ada)'}`;

  const blokRevisi = revisi
    ? `\nCATATAN REVISI WAJIB DARI PEMILIK AKUN:\n"${revisi}"\n${
        storyboardLama
          ? `Storyboard sebelumnya sebagai referensi perbaikan:\n${JSON.stringify(storyboardLama).slice(0, 4500)}`
          : ''
      }`
    : '';

  return `Kamu adalah sutradara & penulis naskah video pendek 3D kelas profesional (spesialis retensi TikTok & Instagram Reels) untuk akun @dibuatsimpel26 ("dibuat simpel").

PENONTON UTAMA: ${PENONTON}. Pakai contoh dari kerjaan mereka, dan tunjukkan keadaan sebelum lalu sesudah. Angka contoh harus disebut sebagai contoh.

${blokTopik}
${blokRevisi}

ATURAN MUTLAK KUALITAS KREATOR PRO (WAJIB PATUH 100%):

1. GAYA BICARA SANTAI, JUJUR, RENDAH HATI & ANTI-BAHASA-ROBOT:
   - Bicara seperti teman yang tenang, jujur, dan langsung membagikan cara praktis — hangat, membumi, langsung ke isi.
   - DILARANG gaya lebay, dramatis, hiperbola, klikbait murahan, atau bahasa klise AI.
   - KATA TERLARANG: "di era digital", "tentu saja", "sangatlah penting", "luar biasa", "revolusioner", "jangan lewatkan", "wajib kamu tahu", "gila banget", "auto jago", "bikin kaget", "rahasia tersembunyi", "stop sekarang juga".
   - Buat setiap kalimat pendek (6–9 kata per scene), mengalir lisan saat dibacakan suara, bukan gaya buku teks.

2. STRUKTUR RETENSI FYP (15–16 SCENE · TOTAL 112–136 KATA · ~45–54 DETIK):
   - Scene 1–2 (Hook + Relate, 0–8 dtk): Langsung sentuh masalah nyata atau sapaan jujur singkat (pakai "closeup" atau "studio" dengan "card": null biar karakter & kamar baru tampil personal!).
   - Scene 3–5 (Kontras / Kenapa Cara Biasa Capek): Pindah sudut ke "studio_corner_window" + tampilkan "card_comparison" atau "card_stat" yang bikin penonton merasa "iya banget!".
   - Scene 6–12 (Inti Praktik Langkah 1–2–3 + Demo Layar): Pindah ke "studio_corner", pakai "card_steps" (activeIndex 0 → 1 → 2 bertahap!) lalu 1–2 scene "zoom_computer" + "screen_gemini" dengan contoh teks nyata yang langsung bisa ditiru penonton!
   - Scene 13–14 (Hasil Nyata & Takeaway): Pindah ke "studio_corner_shelf" dengan "closeup" atau "explain_halfbody" untuk menekankan 1 hasil paling terasa.
   - Scene 15–16 (Penutup Hangat): ${panduanOutro}

3. STUDIO KAMAR BARU WAJIB + VARIASI SUDUT KAMERA (PATTERN INTERRUPT TIAP 2–3 DETIK):
   - Seluruh "bgMode" di scenes & cover HANYA BOLEH memilih dari 3 sisi Studio Kamar Baru:
     • "studio_corner" (pojok meja kerja & monitor — pembuka, langkah inti, demo komputer)
     • "studio_corner_window" (jendela tirai hangat & kabinet — cerita santai, bahas masalah)
     • "studio_corner_shelf" (rak buku & lampu kubus hangat — kesimpulan & penutup hangat)
   - DILARANG pakai "studio" lama atau "bokeh_*".
   - Variasikan "cameraMode" secara aktif: "studio", "closeup" (tanpa card, sangat bagus untuk sapaan/momen jujur!), "explain", "explain_halfbody", "zoom_computer" (wajib dengan card "screen_gemini").
   - Variasikan "pose": "melambai", "menunjuk", "mengangguk", "jalan" (pakai "loncat" / "sedih" secukupnya saja agar tetap kalem & tulus).
   - Isi "tone" tiap scene: utamakan "santai", "jelaskan", "tanya", dan "hook" yang tenang (tidak teriak).

4. 0 SINGKATAN CHAT & 0 JARGON:
   - DILARANG menulis yg, dgn, tdk, gk, ga, gak, utk, krn, bgt, dlm, sm, klo, jd, sdh, blm, bs, tp, dr, pd, dpt, trs, lg, aja, bkn, org.
   - Jangan sebut "Markdown", ".md", atau "Context Engineering".

   - Jangan mengarang angka, statistik, harga, atau janji hasil pasti. Jangan menyebut nama menu atau fitur yang tidak kamu yakini ada.
   - Sisipkan 1 scene pengingat singkat yang alami: cek lagi hasil AI, atau hapus data pribadi sebelum dikirim ke AI (pilih yang paling cocok dengan topik).

5. VISUAL HOOK OPENING & COVER 4:5-SAFE:
   - "openingHook": 3–5 kata singkat jelas (maks 32 karakter) untuk muncul 0.3 detik pertama di atas diorama kamar 3D.
   - "cover": headline jujur, rapi, jelas manfaatnya (headline maks 20 kar, headlineAccent maks 14 kar, headlineLine2 maks 24 kar, subtext maks 34 kar, bgMode salah satu dari 3 sisi Studio Kamar Baru).

6. CAPTION INSTAGRAM REELS & TIKTOK:
   - Natural, santai, langsung manfaat, sesuai tipe ending "${outroMode}" (jangan jualan kalau ending-nya "save" atau "community"!).
   - IG: 2–3 paragraf pendek + 5–7 hashtag fokus. TikTok: 2 baris singkat + 4–5 hashtag fokus.

KELUARKAN HANYA JSON VALID (tanpa markdown fence):
{
  "title": "Judul konten singkat, jujur, dan jelas",
  "openingHook": "3-5 kata hook visual",
  "highlightWords": ["simpel", "AI", "gratis", "praktis", "kuota"],
  "cover": {
    "headline": "Teks Baris 1",
    "headlineAccent": "Kata Sorot",
    "headlineLine2": "Teks Baris 2",
    "subtext": "Subjudul singkat 4-5 kata",
    "bgMode": "studio_corner",
    "pose": "melambai"
  },
  "scenes": [
    {
      "id": "s01_hook",
      "text": "Kalimat lisan 6-9 kata santai bebas singkatan.",
      "tone": "santai",
      "bgMode": "studio_corner",
      "cameraMode": "closeup",
      "pose": "melambai",
      "transition": "none",
      "sfx": "pop",
      "card": null
    }
  ],
  "caption": {
    "outroMode": "${outroMode}",
    "ctaKeyword": "${ide?.ctaKeyword || 'SIMPEL'}",
    "ig": "Caption Instagram Reels santai dan informatif...",
    "tiktok": "Caption TikTok ringkas dan ramah..."
  }
}`;
}

const jeda = (ms) => new Promise((r) => setTimeout(r, ms));
const JEDA_MS = Number(process.env.JEDA_EPISODE_MS || 45_000);
const adaTelegram = Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
const kabari = async (teks, opsi) => {
  console.log(teks.replace(/<[^>]+>/g, ''));
  if (adaTelegram) await kirimPesanTelegram(teks, opsi);
};
const bacaJSON = (file) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);

/** Semua judul yang pernah dibuat, termasuk yang dibatalkan, supaya topiknya tidak terulang. */
function semuaJudul(antrean, bank) {
  const dariProyek = fs.existsSync(DIR_PROYEK)
    ? fs.readdirSync(DIR_PROYEK).flatMap((d) => {
        const m = bacaJSON(path.join(DIR_PROYEK, d, 'meta.json'));
        return m ? [m.ide?.judul, m.judul] : [];
      })
    : [];
  return [
    ...new Set(
      [...bank.map((b) => b.judul), ...dariProyek, ...antrean.riwayat.map((r) => r.judul), ...antrean.pekerjaan.map((k) => k.judul)].filter(Boolean),
    ),
  ];
}

async function tulisEpisode({nomor, ide, dariBank, riwayatJudul, defaultOpening, revisi = ''}) {
  const slug = formatSlug(nomor);
  const sumber = dariBank ? `bank-fyp-#${nomor}` : 'ide-ai';
  // Jaga rasio 80/20: 1 dari 5 episode soft CTA keyword SIMPEL, sisanya save/community
  const outroMode = ide?.outroMode || (nomor % 5 === 0 ? 'keyword' : nomor % 2 === 0 ? 'save' : 'community');
  const storyboardLama = revisi ? bacaJSON(path.join(DIR_PROYEK, slug, 'storyboard.json')) : null;
  console.log(`🎬 Menyusun ${slug} (${sumber}, outro=${outroMode}${ide ? `: ${ide.judul}` : ''})...`);

  const hasilAI = await panggilGeminiJSON(buatPromptGemini({nomor, slug, ide, riwayatJudul, storyboardLama, revisi, outroMode}));
  const ctaKeyword = ide?.ctaKeyword || hasilAI?.caption?.ctaKeyword || 'SIMPEL';
  const {storyboard, caption, totalKata} = validasiDanRapikanStoryboard(hasilAI, {
    ide: ide || {judul: hasilAI.title || `Episode ${slug}`, hook: '', ringkasan: ''},
    defaultOpening,
    ctaKeyword,
    outroMode,
  });
  const leadOpening = Math.max(0, storyboard.opening.duration - storyboard.opening.voOverlap);
  const estimasiDetik = Math.round(totalKata / 2.55 + leadOpening);
  const diperbaruiPada = new Date().toISOString();
  const umum = {slug, nomor, judul: storyboard.title, sumber, outroMode, totalKata, estimasiDetik, caption, diperbaruiPada};
  const meta = {
    ...umum,
    openingHook: storyboard.opening.hookText,
    totalScene: storyboard.scenes.length,
    ...(ide && !dariBank ? {ide} : {}),
  };
  const rel = `06-otomasi-cloud/proyek/${slug}`;
  return {
    kerja: {...umum, status: 'MENUNGGU_RENDER'},
    storyboard,
    berkas: {
      [`${rel}/storyboard.json`]: JSON.stringify(storyboard, null, 2) + '\n',
      [`${rel}/meta.json`]: JSON.stringify(meta, null, 2) + '\n',
    },
  };
}

async function denganUlangan(fungsi, kali = 2) {
  for (let i = 1; ; i++) {
    try {
      return await fungsi();
    } catch (err) {
      if (i >= kali) throw err;
      console.warn(`⚠️ ${err.message}. Mencoba lagi...`);
      await jeda(Math.min(JEDA_MS, 30_000));
    }
  }
}

async function mulaiRender(slug) {
  const {GH_TOKEN, GITHUB_REPOSITORY} = process.env;
  if (!GH_TOKEN || !GITHUB_REPOSITORY) return console.log(`ℹ️ Render ${slug} tidak dipicu (bukan di GitHub Actions).`);
  const res = await fetch(
    `https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/workflows/02-render-setelah-setuju.yml/dispatches`,
    {
      method: 'POST',
      headers: {Authorization: `Bearer ${GH_TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json'},
      body: JSON.stringify({ref: 'main', inputs: {target: slug}}),
    },
  );
  if (!res.ok) throw new Error(`Render tidak bisa dimulai (${res.status})`);
}

const tombolRender = (slug) => [
  [{text: '✅ Buat Videonya', callback_data: `render:${slug}`}],
  [
    {text: '🔄 Buat Ulang', callback_data: `ulang:${slug}`},
    {text: '🗑️ Batalkan', callback_data: `batal:${slug}`},
  ],
];

/** Jatah satu hari, atau satu episode saja (/buat). */
async function buatEpisodeBaru() {
  const hariIni = sekarangWIB();
  const bank = muatBankFYP();
  let alasan = '';
  // Nomor dipesan dulu di GitHub supaya dua proses tidak memakai nomor yang sama
  const pesanan = await ubahAntrean(modeHarian ? `mulai produksi ${hariIni.tanggalISO}` : 'pesan nomor episode', (a) => {
    alasan = '';
    let jumlah = 1;
    if (modeHarian) {
      if (a.jadwal.produksiTerakhir === hariIni.tanggalISO) return false;
      if (a.jadwal.aktif === false) return false;
      if (a.jadwal.hari && !a.jadwal.hari.includes(hariIni.hariKode)) {
        a.jadwal.produksiTerakhir = hariIni.tanggalISO;
        return {nomor: []};
      }
      const target = targetPerHari(a);
      const ruang = Math.max(0, target * 2 - a.pekerjaan.length);
      jumlah = Math.min(target, ruang);
      a.jadwal.produksiTerakhir = hariIni.tanggalISO;
      if (!jumlah) alasan = `⏸️ Hari ini tidak ada video baru, karena masih ada <b>${a.pekerjaan.length} video</b> yang menunggu. Setujui atau batalkan dulu yang ada ya.`;
    }
    const sisa = (a.jadwal.nomorSisa ||= []);
    const nomor = [];
    while (nomor.length < jumlah) {
      if (sisa.length) nomor.push(sisa.shift());
      else {
        nomor.push(Number(a.jadwal.nomorBerikutnya || 1));
        a.jadwal.nomorBerikutnya = nomor.at(-1) + 1;
      }
    }
    return {nomor};
  });
  if (!pesanan || (!pesanan.nomor.length && !alasan)) return console.log('⏭️ Produksi hari ini sudah berjalan atau sedang libur.');
  if (alasan) return kabari(alasan);

  const {nomor} = pesanan;
  const antrean = bacaAntrean();
  const judul = semuaJudul(antrean, bank);
  const ideBank = new Map(bank.filter((b) => !b.lewati).map((b) => [b.nomor, b]));
  const tanpaBank = nomor.filter((n) => !ideBank.has(n));
  const ideBaru = tanpaBank.length ? await buatIdeBaru(panggilGeminiJSON, tanpaBank, judul, {promoAktif: antrean.jadwal.promoRekapGratis === true}) : new Map();
  const renderOtomatis = antrean.otomatis?.render === true;

  if (nomor.length > 1) {
    await kabari(`🎬 <b>Mulai membuat ${nomor.length} video.</b>\nVideonya menyusul satu per satu ke sini, biasanya mulai sekitar 1 jam lagi.`);
  }

  const jadi = [];
  const gagal = [];
  for (const [i, n] of nomor.entries()) {
    const mulai = Date.now();
    const slug = formatSlug(n);
    const dariBank = ideBank.has(n);
    try {
      const ide = ideBank.get(n) || ideBaru.get(n) || null;
      const ep = await denganUlangan(() =>
        tulisEpisode({nomor: n, ide, dariBank, riwayatJudul: judul, defaultOpening: antrean.defaultOpening}),
      );
      await ubahAntrean(`naskah ${slug}`, (a) => {
        a.pekerjaan = [...a.pekerjaan.filter((k) => k.slug !== slug), ep.kerja];
        return true;
      }, ep.berkas);
      judul.push(ep.kerja.judul);
      jadi.push(ep);
    } catch (err) {
      console.error(`⛔ ${slug}: ${err.message}`);
      gagal.push(`${slug}: ${err.message}`);
      await ubahAntrean(`${slug} gagal ditulis`, (a) => {
        (a.jadwal.nomorSisa ||= []).push(n);
        return true;
      });
      continue;
    }
    if (renderOtomatis) {
      try {
        await denganUlangan(() => mulaiRender(slug));
      } catch (err) {
        await kabari(`⚠️ Naskah <code>${slug}</code> sudah jadi, tapi videonya belum mulai dibuat: ${escHTML(err.message)}`, {tombol: tombolRender(slug)});
      }
    }
    // Diberi jarak supaya batas per menit pembuat suara tidak terlampaui
    if (i < nomor.length - 1) await jeda(Math.max(0, JEDA_MS - (Date.now() - mulai)));
  }

  if (jadi.length && (jadi.length > 1 || !renderOtomatis)) {
    await kabari(
      [
        `📝 <b>${jadi.length} naskah selesai${renderOtomatis ? ', videonya sedang dibuat' : ''}:</b>`,
        ...jadi.map((e) => `• <code>${e.kerja.slug}</code> ${escHTML(e.kerja.judul)}`),
      ].join('\n'),
      renderOtomatis ? {} : {tombol: jadi.flatMap((e) => [[{text: `✅ Buat Video ${e.kerja.slug}`, callback_data: `render:${e.kerja.slug}`}]])},
    );
  } else if (jadi.length) {
    await kabari(`📝 Naskah <code>${jadi[0].kerja.slug}</code> selesai: <b>${escHTML(jadi[0].kerja.judul)}</b>. Videonya sedang dibuat, sekitar 45 menit.`);
  }
  if (gagal.length) {
    await kabari(`⚠️ <b>${gagal.length} naskah belum berhasil dibuat</b> dan akan dicoba lagi pada produksi berikutnya.\n<code>${escHTML(gagal.slice(0, 3).join('\n'))}</code>`);
    if (!jadi.length) process.exitCode = 1;
  }
}

/** Tombol Buat Ulang atau perintah /revisi untuk satu episode. */
async function tulisUlang() {
  const antrean = bacaAntrean();
  const calon = antrean.pekerjaan.filter((k) => k.status !== 'SEDANG_TAYANG');
  const angka = targetArg.match(/(\d+)/)?.[1];
  const nomor = angka ? Number(angka) : calon.length === 1 ? Number(calon[0].nomor) : 0;
  if (!nomor) return kabari('✏️ Sebutkan kode videonya ya. Contoh: <code>/revisi DS-07 pembukaannya lebih singkat</code>');
  const slug = formatSlug(nomor);
  if (antrean.riwayat.some((r) => r.slug === slug)) return kabari(`⚠️ <code>${slug}</code> sudah pernah tayang, jadi tidak dibuat ulang supaya tidak dobel.`);
  if (antrean.pekerjaan.some((k) => k.slug === slug && k.status === 'SEDANG_TAYANG')) return kabari(`⚠️ <code>${slug}</code> sedang ditayangkan, jadi sudah tidak bisa diubah.`);

  const bank = muatBankFYP();
  const dariBank = bank.find((b) => b.nomor === nomor && !b.lewati) || null;
  const ide = dariBank || bacaJSON(path.join(DIR_PROYEK, slug, 'meta.json'))?.ide || null;
  const ep = await denganUlangan(() =>
    tulisEpisode({nomor, ide, dariBank: Boolean(dariBank), riwayatJudul: semuaJudul(antrean, bank), defaultOpening: antrean.defaultOpening, revisi: catatanRevisi}),
  );
  const tersimpan = await ubahAntrean(`tulis ulang ${slug}`, (a) => {
    if (a.riwayat.some((r) => r.slug === slug) || a.pekerjaan.some((k) => k.slug === slug && k.status === 'SEDANG_TAYANG')) return false;
    a.pekerjaan = [...a.pekerjaan.filter((k) => k.slug !== slug), ep.kerja];
    if (nomor >= Number(a.jadwal.nomorBerikutnya || 1)) a.jadwal.nomorBerikutnya = nomor + 1;
    return true;
  }, ep.berkas);
  if (!tersimpan) return kabari(`⚠️ <code>${slug}</code> keburu tayang, jadi tidak diubah.`);
  const otomatis = antrean.otomatis?.render === true;
  if (otomatis) await denganUlangan(() => mulaiRender(slug));
  await kabari(
    [
      `📝 <b>${slug} ditulis ulang:</b> ${escHTML(ep.kerja.judul)}`,
      catatanRevisi ? `✏️ Catatanmu: <i>${escHTML(catatanRevisi)}</i>` : '',
      '',
      ...ep.storyboard.scenes.map((sc, i) => `${i + 1}. ${escHTML(sc.text)}`),
      '',
      otomatis ? 'Video barunya menyusul sekitar 45 menit lagi. Abaikan video lamanya ya.' : '',
    ].filter((b, i) => b || i === 2).join('\n'),
    otomatis ? {} : {tombol: tombolRender(slug)},
  );
}

(paksaUlang || targetArg ? tulisUlang() : buatEpisodeBaru()).catch(async (err) => {
  console.error('⛔ Error buat-storyboard:', err);
  if (adaTelegram) await kirimPesanTelegram(`❌ <b>Naskah gagal dibuat</b>\nPenyebab: <code>${escHTML(err.message)}</code>`).catch(() => {});
  process.exit(1);
});
