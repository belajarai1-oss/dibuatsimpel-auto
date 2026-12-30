// Tahap 2 Otomasi @dibuatsimpel26:
// Merender video 9:16 3D+2D + Cover 4:5-safe + QA Contact Sheet di GitHub Actions
// menggunakan mesin resmi 02-karakter-dan-video/skill-video-dibuatsimpel,
// mengunggah video.mp4 & cover.jpg ke GitHub Release (URL publik HTTPS untuk IG Reels),
// lalu mengirim pratinjau + tombol Persetujuan Upload (12:00 WIB) ke Telegram HP.
//
// Pemakaian:
//   node 06-otomasi-cloud/scripts/render-video.mjs --target=DS-01
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {kirimPesanTelegram, kirimVideoTelegram, escHTML} from './lib/telegram.mjs';
import {rapikanCaption} from './lib/caption.mjs';
import {bacaAntrean, ubahAntrean, pasangJadwal} from './lib/antrean.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR_OTOMASI = path.join(ROOT, '06-otomasi-cloud');
const MESIN_SKILL = path.join(ROOT, '02-karakter-dan-video', 'skill-video-dibuatsimpel');

for (const envFile of [
  path.join(DIR_OTOMASI, '.env'),
  path.join(MESIN_SKILL, '.env'),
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

const target = ambilArg('target', '').trim();
if (!target) {
  console.error('⛔ Argumen --target wajib diisi (mis. --target=DS-01).');
  process.exit(1);
}

const kerjaAwal = bacaAntrean().pekerjaan.find((k) => k.slug === target) || null;

function cariPython() {
  for (const bin of [process.env.PYTHON_BIN, 'python3', 'python'].filter(Boolean)) {
    const cek = spawnSync(bin, ['--version'], {stdio: 'ignore'});
    if (cek.status === 0) return bin;
  }
  throw new Error('Python tidak ditemukan di sistem.');
}

async function unggahAssetKeRelease(release, filePath, contentType, headers) {
  const namaFile = path.basename(filePath);
  for (const a of release.assets || []) {
    if (a.name === namaFile) {
      await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/releases/assets/${a.id}`, {
        method: 'DELETE',
        headers,
      });
    }
  }
  const uploadBase = release.upload_url.replace(/\{.*$/, '');
  const buf = fs.readFileSync(filePath);
  const up = await fetch(`${uploadBase}?name=${encodeURIComponent(namaFile)}`, {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': contentType,
      'Content-Length': String(buf.length),
    },
    body: buf,
  });
  if (!up.ok) {
    console.warn(`⚠️ Gagal unggah ${namaFile} ke GitHub Release:`, await up.text());
    return null;
  }
  const asset = await up.json();
  return asset.browser_download_url;
}

async function unggahKeGitHubRelease(fileVideo, fileCover, tagNama) {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!token || !repo) return {downloadUrl: null, coverUrl: null, releaseTag: null};

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  let release = null;
  const cek = await fetch(`https://api.github.com/repos/${repo}/releases/tags/${encodeURIComponent(tagNama)}`, {headers});
  if (cek.ok) {
    release = await cek.json();
  } else {
    const buat = await fetch(`https://api.github.com/repos/${repo}/releases`, {
      method: 'POST',
      headers: {...headers, 'Content-Type': 'application/json'},
      body: JSON.stringify({
        tag_name: tagNama,
        name: `Render Otomatis @dibuatsimpel26 (${tagNama})`,
        body: 'Aset video MP4 + cover 4:5-safe sementara untuk otomasi upload Instagram Reels & TikTok.',
        draft: false,
        prerelease: true,
      }),
    });
    if (!buat.ok) {
      console.warn('⚠️ Gagal membuat GitHub Release:', await buat.text());
      return {downloadUrl: null, coverUrl: null, releaseTag: null};
    }
    release = await buat.json();
  }

  const downloadUrl = await unggahAssetKeRelease(release, fileVideo, 'video/mp4', headers);
  const coverUrl =
    fileCover && fs.existsSync(fileCover)
      ? await unggahAssetKeRelease(release, fileCover, 'image/jpeg', headers)
      : null;

  return {downloadUrl, coverUrl, releaseTag: tagNama};
}

function jalankanSyncAudio({pythonBin, fileStoryboard, dirBuild, fps}) {
  const scriptSync = path.join(MESIN_SKILL, 'scripts', 'sync_audio.py');
  const ttsUtama = (process.env.TTS_ENGINE || (process.env.GEMINI_API_KEY ? 'gemini' : 'edge')).toLowerCase();
  const suaraUtama = process.env.SUARA || (ttsUtama === 'gemini' ? 'Puck' : 'id-ID-ArdiNeural');

  console.log(`🎙️ Menjalankan sync_audio.py (engine=${ttsUtama}, voice=${suaraUtama}, fps=${fps})...`);
  const jalankanUtama = () => spawnSync(
    pythonBin,
    [
      scriptSync,
      '--storyboard',
      fileStoryboard,
      '--out-dir',
      dirBuild,
      '--tts',
      ttsUtama,
      '--voice',
      suaraUtama,
      '--fps',
      String(fps),
    ],
    {
      cwd: ROOT,
      stdio: 'inherit',
      env: {...process.env},
    },
  );

  let run1 = jalankanUtama();
  if (run1.status !== 0 && ttsUtama === 'gemini') {
    // Beberapa video dibuat bersamaan, jadi batas per menit bisa penuh sebentar
    console.warn('⚠️ Gemini TTS gagal, menunggu 100 detik lalu mencoba sekali lagi...');
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Number(process.env.JEDA_TTS_MS || 100_000));
    run1 = jalankanUtama();
  }
  if (run1.status === 0) return ttsUtama;

  // Fallback otomatis ke Edge-TTS bila Gemini TTS gagal (mis. kena limit harian)
  if (ttsUtama === 'gemini') {
    console.warn('⚠️ Gemini TTS gagal, beralih otomatis ke Edge-TTS (id-ID-ArdiNeural)...');
    const run2 = spawnSync(
      pythonBin,
      [
        scriptSync,
        '--storyboard',
        fileStoryboard,
        '--out-dir',
        dirBuild,
        '--tts',
        'edge',
        '--voice',
        'id-ID-ArdiNeural',
        '--fps',
        String(fps),
      ],
      {
        cwd: ROOT,
        stdio: 'inherit',
        env: {...process.env},
      },
    );
    if (run2.status === 0) return 'edge-fallback';
  }

  throw new Error(`sync_audio.py gagal (exit code ${run1.status}).`);
}

function konversiCoverKeJpeg(coverPng, coverJpg) {
  if (!fs.existsSync(coverPng)) return null;
  const r = spawnSync('ffmpeg', ['-y', '-i', coverPng, '-q:v', '2', coverJpg], {stdio: 'inherit'});
  if (r.status === 0 && fs.existsSync(coverJpg)) return coverJpg;
  return null;
}

async function main() {
  const folderProyek = path.join(DIR_OTOMASI, 'proyek', target);
  const fileStoryboard = path.join(folderProyek, 'storyboard.json');
  const fileMeta = path.join(folderProyek, 'meta.json');
  const dirBuild = path.join(folderProyek, 'build');
  const dirOutput = path.join(folderProyek, 'output');

  if (!fs.existsSync(fileStoryboard)) {
    throw new Error(`Storyboard tidak ditemukan: ${fileStoryboard}`);
  }

  fs.mkdirSync(dirBuild, {recursive: true});
  fs.mkdirSync(dirOutput, {recursive: true});

  const storyboard = JSON.parse(fs.readFileSync(fileStoryboard, 'utf8'));
  const meta = fs.existsSync(fileMeta) ? JSON.parse(fs.readFileSync(fileMeta, 'utf8')) : {};
  const fps = Number(process.env.RENDER_FPS || storyboard.fps || 60);

  // 1. Sinkronisasi audio VO + lip-sync 60fps
  const pythonBin = cariPython();
  // Video istimewa: suara para pemeran, musik, dan waktunya sudah jadi, tinggal dipakai
  const dirSiap = storyboard.suaraSiap ? path.join(DIR_OTOMASI, 'suara-khusus', path.basename(storyboard.suaraSiap)) : '';
  const ttsDipakai = dirSiap ? 'rekaman-siap' : jalankanSyncAudio({pythonBin, fileStoryboard, dirBuild, fps});
  const fileSync = path.join(dirSiap || dirBuild, 'sync.json');
  const fileAudio = dirSiap ? path.join(dirSiap, 'suara.mp3') : path.join(dirBuild, 'vo.wav');
  if (!fs.existsSync(fileSync) || !fs.existsSync(fileAudio)) {
    throw new Error('Hasil sync_audio.py (sync.json / vo.wav) tidak ditemukan.');
  }
  const syncData = JSON.parse(fs.readFileSync(fileSync, 'utf8'));

  // 2. Render QA Contact Sheet + Cover 4:5-safe
  const scriptRender = path.join(MESIN_SKILL, 'scripts', 'render_video.mjs');
  console.log('🖼️ Merender Cover 4:5-safe + QA Contact Sheet...');
  const qaRun = spawnSync(
    'node',
    [
      scriptRender,
      '--storyboard',
      fileStoryboard,
      '--sync',
      fileSync,
      '--out-dir',
      dirOutput,
      '--workspace',
      ROOT,
      '--qa-only',
    ],
    {
      cwd: MESIN_SKILL,
      stdio: 'inherit',
      env: {...process.env},
    },
  );
  if (qaRun.status !== 0) {
    console.warn('⚠️ Render QA sheet gagal, lanjut langsung ke render MP4 penuh...');
  }

  // 3. Render Final MP4 1080x1920 + audio VO + studio SFX
  console.log(`🎥 Merender video final ${fps}fps...`);
  const vidRun = spawnSync(
    'node',
    [
      scriptRender,
      '--storyboard',
      fileStoryboard,
      '--sync',
      fileSync,
      '--audio',
      fileAudio,
      '--out-dir',
      dirOutput,
      '--workspace',
      ROOT,
      '--fps',
      String(fps),
    ],
    {
      cwd: MESIN_SKILL,
      stdio: 'inherit',
      env: {...process.env},
    },
  );
  if (vidRun.status !== 0) {
    throw new Error(`render_video.mjs gagal (exit code ${vidRun.status}).`);
  }

  const fileVideoAsli = path.join(dirOutput, 'video.mp4');
  const fileVideoRilis = path.join(dirOutput, `${target}.mp4`);
  if (!fs.existsSync(fileVideoAsli)) {
    throw new Error(`File video hasil render tidak ditemukan: ${fileVideoAsli}`);
  }
  fs.copyFileSync(fileVideoAsli, fileVideoRilis);

  const fileCoverPng = path.join(dirOutput, 'cover.png');
  const fileCoverJpg = path.join(dirOutput, `cover-${target}.jpg`);
  const coverSiap = konversiCoverKeJpeg(fileCoverPng, fileCoverJpg);

  const kabariBatal = async () => {
    console.log(`🗑️ ${target} dibatalkan selama render. Hasil render tidak dipakai.`);
    if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
      await kirimPesanTelegram(`🗑️ Render <code>${escHTML(target)}</code> dihentikan karena sudah dibatalkan. Tidak ada yang tayang.`);
    }
  };
  // Dibatalkan selama render (~45 menit): hentikan sebelum mengunggah apa pun
  if (kerjaAwal && !bacaAntrean().pekerjaan.some((k) => k.slug === target)) return kabariBatal();

  const tagNama = `render-${target.replace(/[^a-zA-Z0-9._-]/g, '-')}`;
  const {downloadUrl, coverUrl, releaseTag} = await unggahKeGitHubRelease(fileVideoRilis, coverSiap, tagNama);
  if (process.env.CI && !downloadUrl) throw new Error('Video gagal disimpan ke GitHub Release.');
  const ukuranMB = Number((fs.statSync(fileVideoRilis).size / (1024 * 1024)).toFixed(1));
  const durasiDetik = Number(syncData.duration || 0).toFixed(1);

  const caption = rapikanCaption(kerjaAwal?.caption || meta.caption, {
    judul: storyboard.title || target,
    hook: storyboard.scenes?.[0]?.text || '',
    ctaKeyword: meta.caption?.ctaKeyword || 'SIMPEL',
  });

  const kerja = await ubahAntrean(`hasil render ${target}`, (a) => {
    let k = a.pekerjaan.find((x) => x.slug === target);
    if (!k) {
      if (kerjaAwal) return false;
      a.pekerjaan.push((k = {}));
    }
    Object.assign(k, {
      slug: target,
      nomor: Number(k.nomor || meta.nomor || target.replace(/\D/g, '') || 1),
      judul: storyboard.title || target,
      status: 'MENUNGGU_SETUJU_UPLOAD',
      videoUrl: downloadUrl,
      coverUrl,
      releaseTag,
      ukuranMB,
      durasiDetik: Number(durasiDetik),
      ttsDipakai,
      caption,
      diperbaruiPada: new Date().toISOString(),
    });
    if (!process.env.CI) k.fileRelatif = path.relative(ROOT, fileVideoRilis).replace(/\\/g, '/');
    if (a.otomatis?.upload === true) pasangJadwal(a, k);
    return k;
  });
  if (!kerja) return kabariBatal();
  const uploadOtomatis = kerja.status === 'TERJADWAL_WIB';

  const pesanSiap = [
    `🎬 <b>${escHTML(storyboard.title || target)}</b> (<code>${escHTML(target)}</code>)`,
    ...(kerja.promo ? ['🛍️ <b>Video promo produk</b>'] : []),
    `⏱️ ${durasiDetik} detik${ttsDipakai === 'edge-fallback' ? ' · 🎙️ <b>suara cadangan</b> (jatah suara utama habis)' : ''}`,
    '',
    uploadOtomatis
      ? `🤖 Tayang otomatis <b>${escHTML(kerja.jadwalLabel)}</b>. Kalau ada yang salah, ketuk Batalkan sebelum itu.`
      : 'Tonton dulu. Kalau cocok, ketuk <b>Setuju</b>. Jam tayangnya dipilihkan otomatis.',
    `<i>Ingin ubah isi? Ketik:</i> <code>/revisi ${escHTML(target)} catatanmu</code>`,
  ].join('\n');

  const tombol = [
    ...(uploadOtomatis ? [] : [[{text: '✅ Setuju, Masuk Jadwal', callback_data: `upload:${target}:jadwal`}]]),
    [{text: '⚡ Tayang Sekarang', callback_data: `upload:${target}:sekarang`}],
    [
      {text: '🔄 Buat Ulang', callback_data: `ulang:${target}`},
      {text: '🗑️ Batalkan', callback_data: `batal:${target}`},
    ],
  ];

  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    try {
      await kirimVideoTelegram(fileVideoRilis, `${pesanSiap}${ukuranMB > 48 && downloadUrl ? `\n🔗 ${escHTML(downloadUrl)}` : ''}`, {tombol, tautan: downloadUrl || ''});
    } catch (err) {
      // Hasil render sudah tersimpan di antrean, jadi ini bukan render yang gagal
      console.error(`⛔ ${target} sudah jadi, tapi pratinjaunya tidak sampai ke Telegram: ${err.message}`);
      process.exitCode = 1;
      return;
    }
  }

  console.log(`✅ Render selesai & pratinjau terkirim ke Telegram HP: ${fileVideoRilis}`);
}

main().catch(async (err) => {
  console.error('⛔ Error render:', err);
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    await kirimPesanTelegram(
      `❌ <b>Render GAGAL (${escHTML(target)})</b>\nPenyebab: <code>${escHTML(err.message)}</code>`,
      {tombol: [[{text: '🔁 Coba Lagi', callback_data: `render:${target}`}, {text: '🗑️ Batalkan', callback_data: `batal:${target}`}]]},
    ).catch(() => {});
  }
  process.exit(1);
});
