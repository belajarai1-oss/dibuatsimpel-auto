// Tahap 1 Otomasi @dibuatsimpel26 (Mode FYP Growth Pro):
// - Mengambil episode urut dari 06-otomasi-cloud/bank-ide-fyp.json (25 episode problem-first,
//   84% murni value + CTA simpan/komentar alami, 16% soft CTA catatan gratis SIMPEL),
//   lalu otomatis meneruskan ide segar berbasis masalah harian nyata tanpa duplikat.
// - Mengunci Studio Kamar Baru (studio_corner, studio_corner_window, studio_corner_shelf)
//   + Pembuka bergaya sampul (2.1 detik: judul raksasa + tokoh, suara masuk di detik ke-0,35)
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
import {ambilIdeSiap, buatIdeBaru, buatIdePromo, PENONTON} from './lib/ide.mjs';
import {promoAktif, produkHariIni, periksaNaskahPromo, kartuPenutup, captionPromo, arahanPromo, PRODUK} from './lib/promo.mjs';
import {periksaJanji} from './lib/janji.mjs';
import {panduanStruktur, periksaMutu} from './lib/naskah.mjs';
import {betulkanTabel} from './lib/hitung-rumus.mjs';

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
const VALID_SFX = new Set(['pop', 'whoosh', 'click', 'ding', 'naik', 'salah', 'kertas', 'sorak']);
const VALID_CARD_TYPES = new Set(['card_stat', 'card_steps', 'card_comparison', 'screen_gemini', 'screen_sheet', 'bukti_ai', 'card_cta']);
const ANGKA_KARANGAN = /%|persen|\d\s*(detik|menit|jam|hari|minggu|bulan|kali|x)\b/i;
const KARTU_LAYAR = new Set(['screen_gemini', 'screen_sheet', 'bukti_ai']);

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

/** Potong teks di batas kata, supaya tidak ada kata yang terpenggal di layar. */
function potong(teks, maks) {
  const t = bersihkanSingkatan(teks);
  if (t.length <= maks) return t;
  const p = t.slice(0, maks + 1);
  return (p.includes(' ') ? p.slice(0, p.lastIndexOf(' ')) : p.slice(0, maks)).replace(/[\s,;:·-]+$/, '');
}

const daftarTeks = (arr, jumlah, maks) =>
  (Array.isArray(arr) ? arr : [])
    .map((s) => (typeof s === 'string' || typeof s === 'number' ? potong(String(s), maks) : ''))
    .filter(Boolean)
    .slice(0, jumlah);

function muatBankFYP() {
  if (!fs.existsSync(FILE_BANK_FYP)) return [];
  const data = JSON.parse(fs.readFileSync(FILE_BANK_FYP, 'utf8'));
  return Array.isArray(data.episodes) ? data.episodes.sort((a, b) => a.nomor - b.nomor) : [];
}

/** Ide tanpa nomor di bank-ide-fyp.json (ideSiap, promoSiap), dipakai urut dari atas. Kalau ada `naskah`, naskah itu dipakai apa adanya. */
const muatIdeSiap = (daftar = 'ideSiap') => (fs.existsSync(FILE_BANK_FYP) ? JSON.parse(fs.readFileSync(FILE_BANK_FYP, 'utf8'))[daftar] || [] : []);

/** Ide promo yang sudah disiapkan untuk produk ini, atau null. */
function promoTersedia(produk, judulLama) {
  const ide = muatIdeSiap('promoSiap').find((i) => i.promo === produk && !judulLama.includes(i.judul));
  return ide ? {...ide, pilar: `Promo ${PRODUK[produk].nama}`, outroMode: 'save', instruksiTambahan: arahanPromo(produk)} : null;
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

/** Kartu yang isinya kurang dibuang (null). Jangan diganti teks bawaan, karena hasilnya tidak nyambung dengan topik. */
function sanitasiCard(card, {outroMode = 'save'} = {}) {
  if (!card || typeof card !== 'object' || !VALID_CARD_TYPES.has(card.type)) return null;

  if (card.type === 'card_stat') {
    if (!card.value || !card.label) return null;
    // Persentase atau lama waktu tanpa keterangan contoh hampir selalu statistik karangan ("100% penyebab rumus salah")
    if (ANGKA_KARANGAN.test(String(card.value)) && !/contoh/i.test(card.label)) return null;
    return {
      type: 'card_stat',
      tag: potong(card.tag || 'POIN PRAKTIS', 32),
      value: potong(String(card.value), 14),
      label: potong(card.label, 72),
    };
  }
  if (card.type === 'card_steps') {
    const steps = daftarTeks(card.steps, 4, 56);
    if (steps.length < 2 || !card.title) return null;
    return {
      type: 'card_steps',
      tag: potong(card.tag || 'LANGKAH PRAKTIS', 32),
      title: potong(card.title, 34),
      titleAccent: potong(card.titleAccent || '', 22),
      steps,
      activeIndex: Math.max(0, Math.min(steps.length - 1, Math.floor(Number(card.activeIndex)) || 0)),
    };
  }
  if (card.type === 'card_comparison') {
    const leftItems = daftarTeks(card.leftItems, 3, 42);
    const rightItems = daftarTeks(card.rightItems, 3, 42);
    if (!leftItems.length || !rightItems.length || !card.leftTitle || !card.rightTitle) return null;
    return {
      type: 'card_comparison',
      tag: potong(card.tag || 'PERBANDINGAN', 28),
      title: potong(card.title || `${card.leftTitle} atau ${card.rightTitle}`, 38),
      leftTitle: potong(card.leftTitle, 24),
      leftItems,
      rightTitle: potong(card.rightTitle, 24),
      rightItems,
    };
  }
  if (card.type === 'screen_sheet') {
    const kolom = daftarTeks(card.kolom, 4, 14);
    const baris = (Array.isArray(card.baris) ? card.baris : [])
      .filter((r) => Array.isArray(r) && r.length >= kolom.length)
      .slice(0, 5)
      .map((r) => kolom.map((_, i) => String(r[i] ?? '').trim().slice(0, 16)));
    if (kolom.length < 2 || baris.length < 2) return null;
    const sel = String(card.sel || '').toUpperCase().trim();
    const [, huruf, angka] = /^([A-D])([2-6])$/.exec(sel) || [];
    const selAda = Boolean(huruf) && huruf.charCodeAt(0) - 65 < kolom.length && Number(angka) - 2 < baris.length;
    const rumus = String(card.rumus || '').trim();
    let isi = baris;
    if (rumus) {
      if (!selAda || !rumus.startsWith('=') || rumus.length > 46) return null;
      isi = betulkanTabel({kolom, baris, sel, rumus});
      if (!isi || isi.flat().some((s) => s.length > 16)) {
        console.warn(`⚠️ Kartu tabel dibuang, rumusnya tidak bisa dipastikan benar: ${sel} ${rumus}`);
        return null;
      }
    }
    return {
      type: 'screen_sheet',
      judul: potong(card.judul || 'Contoh tabel', 40),
      kolom,
      baris: isi,
      sel: selAda ? sel : '',
      rumus,
      callout: potong(card.callout || '', 48),
    };
  }
  if (card.type === 'bukti_ai') {
    const baris = daftarTeks(card.baris, 5, 110);
    if (!baris.length || !['mentah', 'polos', 'diatur'].includes(card.mode)) return null;
    const sorot = Number.isInteger(card.sorot) && card.sorot >= 0 && card.sorot < baris.length ? card.sorot : -1;
    return {type: 'bukti_ai', bab: potong(card.bab || 'CONTOH', 18), mode: card.mode, baris, sorot, lanjut: card.lanjut === true, callout: potong(card.callout || '', 44)};
  }
  if (card.type === 'screen_gemini') {
    const typedText = potong(card.typedText || '', 170);
    if (typedText.length < 12) return null;
    return {
      type: 'screen_gemini',
      url: 'gemini.google.com/app',
      sidebarActive: 'chat',
      highlightTarget: 'input-box',
      panelTitle: potong(card.panelTitle || 'Obrolan Baru', 32),
      panelSub: potong(card.panelSub || 'Contoh pesan yang bisa kamu tiru', 52),
      typedText,
      chips: daftarTeks(card.chips, 2, 24),
      callout: potong(card.callout || '', 48),
      cursorFrom: [64, 58],
      cursorTo: [84, 88],
      clickAtProgress: 0.8,
    };
  }

  // card_cta: 'save' | 'community'
  const variant = ['save', 'community'].includes(card.variant) ? card.variant : outroMode;
  if (variant === 'save') {
    return {
      type: 'card_cta',
      variant: 'save',
      promptLabel: bersihkanSingkatan(card.promptLabel || '🔖 SIMPAN BIAR GAMPANG DICOBA').slice(0, 40),
      dmTitle: bersihkanSingkatan(card.dmTitle || 'Simpan dulu video ini buat nanti').slice(0, 52),
      dmBody: bersihkanSingkatan(card.dmBody || 'Biar pas lagi butuh tinggal buka dan praktik.').slice(0, 68),
    };
  }
  return {
    type: 'card_cta',
    variant: 'community',
    promptLabel: bersihkanSingkatan(card.promptLabel || '💬 NGOBROL DI KOMENTAR').slice(0, 40),
    dmTitle: bersihkanSingkatan(card.dmTitle || 'Kerjaan apa yang pengen dibikin simpel?').slice(0, 54),
    dmBody: bersihkanSingkatan(card.dmBody || 'Tulis di komentar ya, nanti kita bahas bareng.').slice(0, 68),
  };
}

/** Warna dan ekspresi pembuka: merah untuk topik peringatan, sisanya bergilir supaya profil tidak seragam. */
function gayaSampul(nomor, hook) {
  if (/\b(awas|bahaya|salah|jangan|error|bocor|hilang|marah|rusak|rugi)/i.test(hook)) return {tema: 'merah', pose: 'sedih'};
  const urut = nomor + Math.floor(nomor / 3);
  return {tema: ['tosca', 'terang', 'navy'][urut % 3], pose: hook.includes('?') ? 'menunjuk' : ['melambai', 'loncat'][nomor % 2]};
}

function validasiDanRapikanStoryboard(raw, {nomor, ide, defaultOpening, ctaKeyword, outroMode, longgar = false}) {
  const scenesMentah = Array.isArray(raw.scenes) ? raw.scenes : [];
  if (scenesMentah.length < 8) {
    throw new Error(`Scene terlalu sedikit (${scenesMentah.length}), minimal 8 scene.`);
  }

  let prevKey = '';
  const scenes = scenesMentah
    .slice(0, 46)
    .map((sc, idx, arr) => {
      const id = String(sc.id || `scene_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_');
      const text = bersihkanSingkatan(sc.text || '');
      const tone = VALID_TONES.has(sc.tone) ? sc.tone : idx === 0 ? 'hook' : 'jelaskan';

      // Kunci bgMode ke 3 sisi Studio Kamar Baru
      let bgMode = VALID_BG_MODES.has(sc.bgMode)
        ? sc.bgMode
        : STUDIO_KAMAR_BARU[Math.floor(idx / 3) % STUDIO_KAMAR_BARU.length];

      let cameraMode = VALID_CAMERAS.has(sc.cameraMode) ? sc.cameraMode : 'explain_halfbody';
      const pose = VALID_POSES.has(sc.pose) ? sc.pose : 'mengangguk';
      const transition = sc.transition === 'wipe' ? 'wipe' : 'none';
      const sfx = VALID_SFX.has(sc.sfx) ? sc.sfx : idx === 0 ? 'pop' : null;
      let card = sanitasiCard(sc.card, {outroMode});

      // Pastikan zoom_computer selalu punya layar komputer
      if (cameraMode === 'zoom_computer' && !KARTU_LAYAR.has(card?.type)) {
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
          card = sanitasiCard({type: 'card_cta', variant: outroMode}, {outroMode});
        } else {
          card = sanitasiCard({...card, variant: outroMode}, {outroMode});
        }
        if (cameraMode === 'closeup' || cameraMode === 'zoom_computer') {
          cameraMode = 'explain_halfbody';
        }
      }

      return {id, text, tone, bgMode, cameraMode, pose, transition, sfx, card};
    })
    .filter((sc) => sc.text.length > 0);

  // Kartu penutup tidak dihitung: isinya memang ajakan, bukan penjelasan
  const kartuIsi = scenes.slice(0, -1).filter((s) => s.card && s.card.type !== 'card_cta');
  if (kartuIsi.length < 4) throw new Error(`Kartu penjelasan yang terisi hanya ${kartuIsi.length}, minimal 4`);

  // Video tentang mengunci sel harus memperlihatkan tanda $ di rumusnya
  const rumusTampil = scenes.map((s) => s.card?.rumus).filter(Boolean);
  const bahasKunci = /\$|\b(lambang|tanda|simbol) dol+ar\b|\bF4\b|kunci\w*\s+(\w+\s+)?sel\b|\bsel\b[^.]*kunci/i.test(scenes.map((s) => s.text).join(' '));
  if (bahasKunci && rumusTampil.length && !rumusTampil.some((f) => f.includes('$'))) {
    throw new Error('Naskah membahas kunci sel, tetapi rumus di tabel tidak memakai tanda $');
  }

  const coverRaw = raw.cover || {};
  const cover = {
    badge: '@dibuatsimpel26',
    headline: bersihkanSingkatan(coverRaw.headline || ide.judul).slice(0, 24),
    headlineAccent: bersihkanSingkatan(coverRaw.headlineAccent || 'Simpel').slice(0, 16),
    headlineLine2: bersihkanSingkatan(coverRaw.headlineLine2 || 'Biar Lebih Praktis').slice(0, 26),
    subtext: bersihkanSingkatan(coverRaw.subtext || (ide.promo ? PRODUK[ide.promo].sampul : 'Trik AI Gratis • Langsung Praktik')).slice(0, 38),
    bgMode: VALID_BG_MODES.has(coverRaw.bgMode) ? coverRaw.bgMode : 'studio_corner',
    pose: VALID_POSES.has(coverRaw.pose) ? coverRaw.pose : 'melambai',
  };

  // Pembuka 2.1 detik bergaya sampul: judul raksasa + tokoh sejak gambar pertama, suara masuk di detik ke-0,35 supaya hook langsung terdengar.
  // Buffer mengambil gambar awal dari detik ke-1, jadi layar inilah yang tampil di profil.
  const openingHookText = potong(raw.openingHook || ide.openingHook || `${cover.headline} ${cover.headlineAccent}`, 34);
  const {tema, pose} = gayaSampul(nomor, openingHookText);

  const opening = {
    enabled: true,
    duration: Number(ide.pembuka?.duration || defaultOpening?.duration || 2.1),
    targetBgMode: VALID_BG_MODES.has(defaultOpening?.targetBgMode) ? defaultOpening.targetBgMode : 'studio_corner',
    voOverlap: Number(ide.pembuka?.voOverlap ?? defaultOpening?.voOverlap ?? 1.75),
    gaya: 'sampul',
    tema,
    pose,
    ...(ide.pembuka?.benda ? {benda: ide.pembuka.benda} : {}),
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

  if (ide.promo) scenes.at(-1).card = kartuPenutup(ide.promo);

  let caption = rapikanCaption(raw.caption, {
    judul: storyboard.title,
    hook: ide.hook || scenes[0]?.text,
    ringkasan: ide.ringkasan,
    ctaKeyword,
    outroMode,
  });
  periksaJanji(storyboard, caption);
  periksaMutu(storyboard, {promo: Boolean(ide.promo), longgar, menit: ide.durasiMenit || 1});
  if (ide.promo) {
    periksaNaskahPromo(ide.promo, storyboard, caption);
    caption = captionPromo(ide.promo, caption);
  }

  const totalKata = scenes.map((s) => s.text).join(' ').split(/\s+/).filter(Boolean).length;
  return {storyboard, caption, totalKata};
}

function buatPromptGemini({nomor, slug, ide, riwayatJudul, storyboardLama, revisi, outroMode, salah = ''}) {
  const panduanOutro = ide?.promo
    ? `ENDING TIPE PROMO (ajakan halus, tidak memaksa):
   - Scene terakhir pakai card_cta dengan "variant": "save". Kalimatnya mengajak mengetik alamat yang tampil di layar ke browser untuk melihat ${PRODUK[ide.promo].nama}. Jangan menyebut link bio.`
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
${blokRevisi}${salah ? `\nNASKAH SEBELUMNYA DITOLAK KARENA: ${salah}. Perbaiki hal itu.\n` : ''}

ATURAN MUTLAK KUALITAS KREATOR PRO (WAJIB PATUH 100%):

1. GAYA BICARA SANTAI, JUJUR, RENDAH HATI & ANTI-BAHASA-ROBOT:
   - Bicara seperti teman yang tenang, jujur, dan langsung membagikan cara praktis — hangat, membumi, langsung ke isi.
   - DILARANG gaya lebay, dramatis, hiperbola, klikbait murahan, atau bahasa klise AI.
   - KATA TERLARANG: "di era digital", "tentu saja", "sangatlah penting", "luar biasa", "revolusioner", "jangan lewatkan", "wajib kamu tahu", "gila banget", "auto jago", "bikin kaget", "rahasia tersembunyi", "stop sekarang juga".
   - Buat setiap kalimat pendek (6–9 kata per scene), mengalir lisan saat dibacakan suara, bukan gaya buku teks.
   - Konkret mengalahkan pintar: sebut benda, orang, atau isi pesannya. "Bos minta notulen" lebih kuat daripada "pekerjaan menumpuk".

${panduanStruktur(nomor, panduanOutro)}

3. STUDIO KAMAR BARU WAJIB + VARIASI SUDUT KAMERA (PATTERN INTERRUPT TIAP 2–3 DETIK):
   - Seluruh "bgMode" di scenes & cover HANYA BOLEH memilih dari 3 sisi Studio Kamar Baru:
     • "studio_corner" (pojok meja kerja & monitor — pembuka, langkah inti, demo komputer)
     • "studio_corner_window" (jendela tirai hangat & kabinet — cerita santai, bahas masalah)
     • "studio_corner_shelf" (rak buku & lampu kubus hangat — kesimpulan & penutup hangat)
   - DILARANG pakai "studio" lama atau "bokeh_*".
   - Variasikan "cameraMode" secara aktif: "studio", "closeup" (tanpa card, sangat bagus untuk hook dan momen jujur!), "explain", "explain_halfbody", "zoom_computer" (wajib dengan card "screen_sheet" atau "screen_gemini").
   - Variasikan "pose": "melambai", "menunjuk", "mengangguk", "jalan" (pakai "loncat" / "sedih" secukupnya saja agar tetap kalem & tulus).
   - Isi "tone" tiap scene: utamakan "santai", "jelaskan", "tanya", dan "hook" yang tenang (tidak teriak).

   - ISI KARTU ("card") harus membahas TOPIK INI dan cocok dengan kalimat di scene yang sama. Pakai nama kolom persis seperti contoh, semua wajib diisi. Kartu yang isinya kosong akan dibuang:
     • {"type":"card_comparison","title":"maks 38 huruf","leftTitle":"maks 24 huruf","leftItems":["2-3 poin, maks 42 huruf"],"rightTitle":"...","rightItems":["2-3 poin"]}
     • {"type":"card_steps","title":"maks 34 huruf","steps":["3 langkah, maks 56 huruf"],"activeIndex":0}
     • {"type":"card_stat","value":"maks 14 huruf","label":"maks 72 huruf"}
     • {"type":"screen_sheet","judul":"nama berkas contoh","kolom":["2-4 judul kolom, maks 14 huruf"],"baris":[["isi sesuai jumlah kolom, maks 16 huruf"]],"sel":"kotak yang disorot, contoh D2","rumus":"rumus yang sedang diajarkan","callout":"maks 48 huruf"}
       Judul kolom ada di baris 1 dan "baris" dimulai dari baris 2 (2-5 baris). "rumus" adalah rumus di kotak "sel" dan HARUS memperagakan cara yang diajarkan di video ini, bukan rumus lain. Kalau videonya tentang mengunci sel, rumusnya wajib memakai tanda $ dan tabelnya punya satu kotak acuan bersama (misalnya kolom diskon atau ongkir yang isinya hanya di baris 2). Isi "" kalau tidak memakai rumus. Paling panjang 46 huruf, pemisahnya titik koma, tidak boleh menunjuk ke kotaknya sendiri atau ke kotak di luar tabel. Isi "sel" di dalam "baris" harus sama dengan HASIL HITUNG rumusnya. Hitung dengan teliti.
     • {"type":"bukti_ai","bab":"siapa, maks 18 huruf","mode":"mentah | polos | diatur","baris":["2-5 baris, idealnya di bawah 44 huruf, pakai | untuk dua kolom"],"sorot":-1,"callout":"maks 44 huruf"} untuk memperlihatkan bahan mentah, jawaban AI tanpa petunjuk, lalu jawaban setelah diberi petunjuk. Bahannya harus sama di ketiga mode dan sebut sebagai contoh.
     • {"type":"screen_gemini","typedText":"contoh pesan lengkap ke AI, 40-160 huruf","callout":"maks 48 huruf"}

4. 0 SINGKATAN CHAT & 0 JARGON:
   - DILARANG menulis yg, dgn, tdk, gk, ga, gak, utk, krn, bgt, dlm, sm, klo, jd, sdh, blm, bs, tp, dr, pd, dpt, trs, lg, aja, bkn, org.
   - Jangan sebut "Markdown", ".md", atau "Context Engineering".

   - Jangan menjanjikan kiriman DM, catatan, atau berkas, dan jangan minta penonton mengomentari kata kunci. Tidak ada yang mengirimkannya.
   - Jangan mengarang angka, statistik, harga, atau janji hasil pasti. Jangan menyebut nama menu atau fitur yang tidak kamu yakini ada.
   - Sisipkan 1 scene pengingat singkat yang alami: cek lagi hasil AI, atau hapus data pribadi sebelum dikirim ke AI (pilih yang paling cocok dengan topik).

5. VISUAL HOOK OPENING & COVER 4:5-SAFE:
   - "openingHook": 2–4 kata (maks 26 karakter), melengkapi kalimat scene 1 dan tidak mengulangnya persis, yang menjadi JUDUL RAKSASA di sampul dan detik pertama. Sebut masalah yang langsung dikenali penonton, dan harus paham tanpa membaca judul lain. Contoh bagus: "Stok Mau Habis?", "Rumus Excel Error?". Taruh kata terkuat di akhir. Tetap jujur dan sesuai isi video.
   - "cover": headline jujur, rapi, jelas manfaatnya (headline maks 20 kar, headlineAccent maks 14 kar, headlineLine2 maks 24 kar, subtext maks 34 kar, bgMode salah satu dari 3 sisi Studio Kamar Baru).

6. CAPTION INSTAGRAM REELS & TIKTOK:
   - Natural, santai, langsung manfaat, sesuai tipe ending "${outroMode}" ${ide?.promo ? '(bahas masalah dan tipsnya saja, keterangan produk ditambahkan otomatis)' : '(jangan jualan!)'}.
   - IG: 2–3 paragraf pendek + 5–7 hashtag fokus. TikTok: 2 baris singkat + 4–5 hashtag fokus.

KELUARKAN HANYA JSON VALID (tanpa markdown fence):
{
  "calonHook": ["3 calon kalimat pertama"],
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
      "tone": "hook",
      "bgMode": "studio_corner",
      "cameraMode": "closeup",
      "pose": "menunjuk",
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

async function tulisEpisode({nomor, ide, dariBank, riwayatJudul, defaultOpening, revisi = '', salah = '', longgar = false}) {
  const slug = formatSlug(nomor);
  const sumber = dariBank ? `bank-fyp-#${nomor}` : 'ide-ai';
  const outroMode = ['save', 'community'].includes(ide?.outroMode) ? ide.outroMode : nomor % 2 === 0 ? 'save' : 'community';
  const storyboardLama = revisi ? bacaJSON(path.join(DIR_PROYEK, slug, 'storyboard.json')) : null;
  console.log(`🎬 Menyusun ${slug} (${sumber}, outro=${outroMode}${ide ? `: ${ide.judul}` : ''})...`);

  // Naskah siap pakai hanya untuk pembuatan pertama. Buat Ulang dan /revisi selalu ditulis AI.
  const {naskah, pembuka, durasiMenit, siapPakai, ...ideTanpaNaskah} = ide || {};
  const hasilAI = naskah && !revisi && (!salah || siapPakai) ? naskah : await panggilGeminiJSON(buatPromptGemini({nomor, slug, ide, riwayatJudul, storyboardLama, revisi, outroMode, salah}));
  const ctaKeyword = ide?.ctaKeyword || hasilAI?.caption?.ctaKeyword || 'SIMPEL';
  const {storyboard, caption, totalKata} = validasiDanRapikanStoryboard(hasilAI, {
    nomor,
    ide: ide || {judul: hasilAI.title || `Episode ${slug}`, hook: '', ringkasan: ''},
    defaultOpening,
    ctaKeyword,
    outroMode,
    longgar: longgar || Boolean(siapPakai),
  });
  // Video istimewa yang suara dan adegannya sudah jadi (lihat suara-khusus/). "Buat Ulang" biasa tetap memakainya,
  // hanya /revisi dengan catatan yang menulis naskah baru.
  if (siapPakai && !revisi) {
    const jadi = bacaJSON(path.join(DIR_OTOMASI, 'suara-khusus', path.basename(siapPakai), 'storyboard.json'));
    if (!jadi?.scenes?.length) throw new Error(`Bahan jadi "${siapPakai}" tidak ditemukan`);
    Object.assign(storyboard, {scenes: jadi.scenes, opening: jadi.opening, highlightWords: jadi.highlightWords, suaraSiap: path.basename(siapPakai)});
  }
  const leadOpening = Math.max(0, storyboard.opening.duration - storyboard.opening.voOverlap);
  const estimasiDetik = Math.round(totalKata / 2.36 + leadOpening);
  const diperbaruiPada = new Date().toISOString();
  const umum = {slug, nomor, judul: storyboard.title, sumber, outroMode, totalKata, estimasiDetik, caption, diperbaruiPada, ...(ide?.promo ? {promo: ide.promo} : {})};
  const meta = {
    ...umum,
    openingHook: storyboard.opening.hookText,
    totalScene: storyboard.scenes.length,
    ...(ide && !dariBank ? {ide: ideTanpaNaskah} : {}),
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

async function denganUlangan(fungsi, kali = 4) {
  let salah = '';
  for (let i = 1; ; i++) {
    try {
      return await fungsi(salah, i === kali);
    } catch (err) {
      if (i >= kali) throw err;
      salah = err.message;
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

/** Jatah satu hari (video biasa + satu promo), atau satu episode biasa saja (/buat). */
async function buatEpisodeBaru() {
  const hariIni = sekarangWIB();
  const bank = muatBankFYP();
  let alasan = '';
  // Nomor dipesan dulu di GitHub supaya dua proses tidak memakai nomor yang sama
  const pesanan = await ubahAntrean(modeHarian ? `mulai produksi ${hariIni.tanggalISO}` : 'pesan nomor episode', (a) => {
    alasan = '';
    let jumlah = 1;
    let promo = '';
    if (modeHarian) {
      if (a.jadwal.produksiTerakhir === hariIni.tanggalISO) return false;
      if (a.jadwal.aktif === false) return false;
      if (a.jadwal.hari && !a.jadwal.hari.includes(hariIni.hariKode)) {
        a.jadwal.produksiTerakhir = hariIni.tanggalISO;
        return {nomor: []};
      }
      // Video biasa berhenti dulu kalau stoknya cukup untuk dua hari. Promo dihitung terpisah.
      const stokPromo = a.pekerjaan.filter((k) => k.promo).length;
      const target = targetPerHari(a) - (promoAktif(a) ? 1 : 0);
      jumlah = Math.max(0, Math.min(target, target * 2 - (a.pekerjaan.length - stokPromo)));
      if (promoAktif(a) && stokPromo < 2) promo = produkHariIni(a);
      a.jadwal.produksiTerakhir = hariIni.tanggalISO;
      if (!jumlah && !promo) alasan = `⏸️ Hari ini tidak ada video baru, karena masih ada <b>${a.pekerjaan.length} video</b> yang menunggu. Setujui atau batalkan dulu yang ada ya.`;
    }
    const sisa = (a.jadwal.nomorSisa ||= []);
    const nomor = [];
    while (nomor.length < jumlah + (promo ? 1 : 0)) {
      if (sisa.length) nomor.push(sisa.shift());
      else {
        nomor.push(Number(a.jadwal.nomorBerikutnya || 1));
        a.jadwal.nomorBerikutnya = nomor.at(-1) + 1;
      }
    }
    return {nomor, promo, nomorPromo: promo ? nomor.at(-1) : 0};
  });
  if (!pesanan || (!pesanan.nomor.length && !alasan)) return console.log('⏭️ Produksi hari ini sudah berjalan atau sedang libur.');
  if (alasan) return kabari(alasan);

  const {nomor, promo, nomorPromo} = pesanan;
  const antrean = bacaAntrean();
  const judul = semuaJudul(antrean, bank);
  const ideBank = new Map(bank.filter((b) => !b.lewati && b.nomor !== nomorPromo).map((b) => [b.nomor, b]));
  const tanpaBank = nomor.filter((n) => !ideBank.has(n) && n !== nomorPromo);
  // Ide yang sudah disiapkan dipakai dulu, sisanya dibuatkan AI
  const siap = ambilIdeSiap(muatIdeSiap(), tanpaBank, judul);
  const kurangIde = tanpaBank.filter((n) => !siap.has(n));
  const ideBaru = new Map([...siap, ...(kurangIde.length ? await buatIdeBaru(panggilGeminiJSON, kurangIde, [...judul, ...[...siap.values()].map((i) => i.judul)]) : [])]);
  const renderOtomatis = antrean.otomatis?.render === true;

  if (nomor.length > 1) {
    await kabari(`🎬 <b>Mulai membuat ${nomor.length} video${promo ? ', 1 di antaranya promo' : ''}.</b>\nVideonya menyusul satu per satu ke sini, biasanya mulai 1 jam lagi. Video 2 menit bisa 2 sampai 4 jam.`);
  } else if (promo) {
    await kabari(`🛍️ <b>Hari ini dibuat 1 video promo ${escHTML(PRODUK[promo].nama)}.</b>\nVideo biasa tidak ditambah, karena stoknya masih cukup.`);
  }

  const jadi = [];
  const gagal = [];
  for (const [i, n] of nomor.entries()) {
    const mulai = Date.now();
    const slug = formatSlug(n);
    const dariBank = ideBank.has(n);
    try {
      const ide = n === nomorPromo ? promoTersedia(promo, judul) || await buatIdePromo(panggilGeminiJSON, promo, judul) : ideBank.get(n) || ideBaru.get(n) || null;
      const ep = await denganUlangan((salah, longgar) =>
        tulisEpisode({salah, longgar, nomor: n, ide, dariBank, riwayatJudul: judul, defaultOpening: antrean.defaultOpening}),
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
    await kabari(`📝 Naskah <code>${jadi[0].kerja.slug}</code> selesai: <b>${escHTML(jadi[0].kerja.judul)}</b>. Videonya sedang dibuat, sekitar 1 jam lebih (video 2 menit bisa 2 sampai 4 jam).`);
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
  const ep = await denganUlangan((salah, longgar) =>
    tulisEpisode({salah, longgar, nomor, ide, dariBank: Boolean(dariBank), riwayatJudul: semuaJudul(antrean, bank), defaultOpening: antrean.defaultOpening, revisi: catatanRevisi}),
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
      otomatis ? 'Video barunya menyusul sekitar 1 jam lebih (video 2 menit bisa 2 sampai 4 jam). Abaikan video lamanya ya.' : '',
    ].filter((b, i) => b || i === 2).join('\n'),
    otomatis ? {} : {tombol: tombolRender(slug)},
  );
}

(paksaUlang || targetArg ? tulisUlang() : buatEpisodeBaru()).catch(async (err) => {
  console.error('⛔ Error buat-storyboard:', err);
  if (adaTelegram) await kirimPesanTelegram(`❌ <b>Naskah gagal dibuat</b>\nPenyebab: <code>${escHTML(err.message)}</code>`).catch(() => {});
  process.exit(1);
});
