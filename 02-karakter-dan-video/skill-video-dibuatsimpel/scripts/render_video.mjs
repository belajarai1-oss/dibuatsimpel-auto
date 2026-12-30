/**
 * Global Renderer for ~/.gemini/config/skills/video-dibuatsimpel/ (@dibuatsimpel26)
 * - Fast Preview Mode (--qa-only): renders cover.png (4:5 safe) + qa_sheet.jpg (contact sheet grid of key scenes!)
 * - Full Production Mode: renders deterministic 60fps 1080x1920 MP4 piped to FFmpeg + VO & subtle SFX mix!
 */
import http from 'http';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.resolve(__dirname, '..');
const SFX_DIR = path.join(SKILL_DIR, 'assets', 'sfx');

function parseArgs(argv) {
  const args = {
    debugGuides: false,
    qaOnly: false,
    coverOnly: false,
    fps: null,
    maxSeconds: null,
    workspace: process.cwd()
  };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--storyboard') args.storyboard = argv[++i];
    else if (k === '--sync') args.sync = argv[++i];
    else if (k === '--audio') args.audio = argv[++i];
    else if (k === '--out-dir') args.outDir = argv[++i];
    else if (k === '--workspace') args.workspace = argv[++i];
    else if (k === '--fps') args.fps = parseInt(argv[++i], 10);
    else if (k === '--max-seconds') args.maxSeconds = parseFloat(argv[++i]);
    else if (k === '--qa-only') args.qaOnly = true;
    else if (k === '--cover-only') args.coverOnly = true;
    else if (k === '--debug-guides') args.debugGuides = true;
  }
  if (!args.storyboard || !args.outDir) {
    console.error('Usage: node render_video.mjs --storyboard <json> --sync <sync.json> --out-dir <dir> [--audio <vo.wav>] [--qa-only] [--fps 60] [--debug-guides]');
    process.exit(1);
  }
  return args;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json'
};

function startDualServer(skillDir, workspaceDir) {
  const server = http.createServer((req, res) => {
    const cleanPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let fullPath = null;
    if (cleanPath.startsWith('/_skill/')) {
      const rel = cleanPath.slice('/_skill/'.length);
      fullPath = path.resolve(skillDir, rel);
      if (!fullPath.startsWith(skillDir)) fullPath = null;
      if (fullPath && !fs.existsSync(fullPath) && rel.startsWith('assets/vendor/three.')) {
        const fname = path.basename(rel);
        const candidates = [
          path.resolve(skillDir, 'node_modules', 'three', 'build', fname),
          path.resolve(workspaceDir, 'node_modules', 'three', 'build', fname)
        ];
        fullPath = candidates.find((p) => fs.existsSync(p)) || null;
      }
    } else {
      const rel = cleanPath.replace(/^\/+/, '');
      fullPath = path.resolve(workspaceDir, rel);
      if (!fullPath.startsWith(workspaceDir)) fullPath = null;
    }
    if (!fullPath || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(fullPath).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function runCmd(cmd, args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    proc.stderr.on('data', (d) => (err += d.toString()));
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} failed (${code}):\n${err}`));
    });
  });
}

const _decodedSfxCache = new Map();
function resolveSfxPath(name) {
  const wav = path.join(SFX_DIR, `${name}.wav`);
  if (fs.existsSync(wav)) return wav;
  if (_decodedSfxCache.has(name)) return _decodedSfxCache.get(name);
  const b64Path = path.join(SFX_DIR, `${name}.wav.b64`);
  if (!fs.existsSync(b64Path)) return null;
  const tmpDir = path.join(os.tmpdir(), 'dibuatsimpel-sfx-cache');
  fs.mkdirSync(tmpDir, { recursive: true });
  const outWav = path.join(tmpDir, `${name}.wav`);
  if (!fs.existsSync(outWav)) {
    const raw = fs.readFileSync(b64Path, 'utf-8').trim();
    fs.writeFileSync(outWav, Buffer.from(raw, 'base64'));
  }
  _decodedSfxCache.set(name, outWav);
  return outWav;
}

function collectSfxEvents(scenes, opening, words = []) {
  const events = [];
  // Hook berulang ("AI, AI, AI, AI!"): satu ketukan bunyi per kata
  const awal = words.slice(0, 6).map((w) => String(w.word).toLowerCase().replace(/[^a-z0-9]/g, ''));
  if (opening?.enabled && awal[0] && awal[0] === awal[1]) {
    const f = resolveSfxPath('pop');
    words.slice(0, 6).forEach((w, i) => { if (f && awal[i] === awal[0]) events.push({ file: f, delayMs: Math.round(w.start * 1000), gain: 0.5 }); });
  }
  if (opening && opening.enabled) {
    const dur = Math.max(1.8, Number(opening.duration || 3.0));
    const scale = dur / 3.0;
    const openEvents = opening.gaya === 'sampul' ? [
      { name: 'pop', ms: 40, gain: 0.40 },
      { name: 'whoosh', ms: Math.round((dur - 0.62) * 1000), gain: 0.45 }
    ] : [
      { name: 'pop', ms: Math.round(80 * scale), gain: 0.34 },
      { name: 'pop', ms: Math.round(320 * scale), gain: 0.30 },
      { name: 'pop', ms: Math.round(580 * scale), gain: 0.30 },
      { name: 'pop', ms: Math.round(820 * scale), gain: 0.28 },
      { name: 'whoosh', ms: Math.round(1460 * scale), gain: 0.45 },
      { name: 'ding', ms: Math.round(2420 * scale), gain: 0.42 }
    ];
    for (const oe of openEvents) {
      const f = resolveSfxPath(oe.name);
      if (f) events.push({ file: f, delayMs: oe.ms, gain: oe.gain });
    }
  }
  for (const sc of scenes || []) {
    const startMs = Math.max(0, Math.round((sc.start || 0) * 1000));
    if (sc.sfx) {
      const f = resolveSfxPath(sc.sfx);
      if (f) events.push({ file: f, delayMs: startMs + Math.round((sc.sfxTunda || 0) * 1000), gain: 0.45 });
    }
    if (sc.transition === 'wipe') {
      const f = resolveSfxPath('whoosh');
      if (f) events.push({ file: f, delayMs: startMs, gain: 0.34 });
    }
    const card = sc.card;
    if (card && (card.type === 'screen_gemini' || card.type === 'card_screenshot') && card.clickAtProgress != null) {
      const dur = Math.max(0.2, (sc.end || 0) - (sc.start || 0));
      const clickMs = Math.round(((sc.start || 0) + dur * card.clickAtProgress) * 1000);
      const f = resolveSfxPath('click');
      if (f) events.push({ file: f, delayMs: clickMs, gain: 0.52 });
    }
  }
  return events;
}

async function runFfmpegAudioMix(voWavPath, sfxEvents, outAudioPath, durationSec) {
  const ffArgs = ['-y', '-i', voWavPath];
  sfxEvents.forEach((ev) => ffArgs.push('-i', ev.file));
  if (sfxEvents.length === 0) {
    ffArgs.push('-t', String(durationSec), '-ar', '44100', '-ac', '2', '-c:a', 'aac', '-b:a', '192k', outAudioPath);
  } else {
    const filters = ['[0:a]volume=1.0[vo]'];
    const mixLabels = ['[vo]'];
    sfxEvents.forEach((ev, idx) => {
      const inp = idx + 1;
      const lbl = `s${idx}`;
      filters.push(`[${inp}:a]adelay=${ev.delayMs}|${ev.delayMs},volume=${ev.gain}[${lbl}]`);
      mixLabels.push(`[${lbl}]`);
    });
    filters.push(`${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:dropout_transition=0:normalize=0[aout]`);
    ffArgs.push(
      '-filter_complex', filters.join(';'),
      '-map', '[aout]',
      '-t', String(durationSec),
      '-ar', '44100', '-ac', '2',
      '-c:a', 'aac', '-b:a', '192k',
      outAudioPath
    );
  }
  await runCmd('ffmpeg', ffArgs);
}

async function renderQaSheet(page, sync, outDir) {
  const fps = sync.fps || 60;
  const scenes = sync.scenes || [];
  const opening = sync.opening;
  const picks = [];

  if (opening && opening.enabled) {
    const openDur = Math.max(1.8, Number(opening.duration || 3.0));
    picks.push({ frame: Math.min(sync.totalFrames - 1, Math.round(openDur * 0.45 * fps)), label: 'Opening — Kamar 3D' });
    picks.push({ frame: Math.min(sync.totalFrames - 1, Math.round(openDur * 0.88 * fps)), label: 'Opening — Zoom Studio' });
  }

  const remainingSlots = Math.max(1, 6 - picks.length);
  if (scenes.length <= remainingSlots) {
    scenes.forEach((sc, i) => {
      const midT = sc.start + (sc.end - sc.start) * 0.58;
      picks.push({ frame: Math.min(sync.totalFrames - 1, Math.max(0, Math.round(midT * fps))), label: `${i + 1}. ${sc.id} (${sc.bgMode || 'studio'})` });
    });
  } else {
    for (let k = 0; k < remainingSlots; k++) {
      const scIdx = Math.min(scenes.length - 1, Math.round((k * (scenes.length - 1)) / Math.max(1, remainingSlots - 1)));
      const sc = scenes[scIdx];
      const midT = sc.start + (sc.end - sc.start) * 0.58;
      picks.push({ frame: Math.min(sync.totalFrames - 1, Math.max(0, Math.round(midT * fps))), label: `${scIdx + 1}. ${sc.id} (${sc.bgMode || 'studio'})` });
    }
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-sheet-'));
  try {
    const thumbPaths = [];
    for (let i = 0; i < picks.length; i++) {
      const p = picks[i];
      await page.evaluate(({ f }) => window.renderFrame(f, true), { f: p.frame });
      const shotPath = path.join(tmpDir, `tile_${i}.png`);
      await page.screenshot({ path: shotPath, type: 'png' });
      thumbPaths.push(shotPath);
    }
    const cols = Math.min(3, Math.max(1, thumbPaths.length));
    const rows = Math.ceil(thumbPaths.length / cols);
    const qaPath = path.join(outDir, 'qa_sheet.jpg');
    // Use FFmpeg tile filter to stitch high-res 3x2 contact sheet (540x960 per tile -> 1620x1920 crisp QA sheet!)
    await runCmd('ffmpeg', [
      '-y',
      '-framerate', '1',
      '-i', path.join(tmpDir, 'tile_%d.png'),
      '-vf', `scale=540:960,tile=${cols}x${rows}:padding=12:margin=12:color=#070d1a`,
      '-q:v', '3',
      qaPath
    ]);
    console.log(`[QA] Saved ${qaPath} (${thumbPaths.length} scenes in ${cols}x${rows} grid)`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function bukaBrowser() {
  let browser;
  const isCiLinux = Boolean(process.env.CI) || process.platform === 'linux';
  const swiftshaderArgs = [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
    '--disable-dev-shm-usage'
  ];
  if (isCiLinux) {
    try {
      browser = await chromium.launch({ headless: true, args: swiftshaderArgs });
    } catch {
      browser = await chromium.launch({ channel: 'chrome', headless: true, args: swiftshaderArgs });
    }
  } else {
    try {
      browser = await chromium.launch({
        channel: 'chrome',
        headless: true,
        args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist']
      });
    } catch {
      browser = await chromium.launch({ headless: true, args: swiftshaderArgs });
    }
  }
  return browser;
}

async function bukaPanggung(browser, stageUrl, storyboard, sync) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on('pageerror', (err) => console.error('[STAGE ERROR]', err));
  await page.goto(stageUrl, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof window.initProject === 'function', null, { timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate((payload) => window.initProject(payload), { storyboard, sync });
  await page.waitForFunction(() => window.__STAGE_READY__ === true, null, { timeout: 60000 });
  return page;
}

// Browser yang kehabisan memori bisa diam selamanya, jadi tiap langkah diberi batas waktu
function batasWaktu(janji, nama, ms = 60000) {
  let jam;
  return Promise.race([janji, new Promise((_, tolak) => { jam = setTimeout(() => tolak(new Error(`Macet di ${nama}`)), ms); })]).finally(() => clearTimeout(jam));
}

// Satu potongan video tanpa suara. Tiap gambar dihitung dari waktunya, jadi potongan bisa dibuat bersamaan.
async function renderPotongan({ page, dari, sampai, fps, sync, maxrate, keluaran, catat }) {
  const ff = spawn('ffmpeg', [
    '-y', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(fps), '-i', '-',
    '-c:v', 'libx264', ...(process.env.RENDER_HEMAT ? ['-threads', '2'] : []), '-preset', 'medium', '-crf', '20', '-maxrate', `${maxrate}k`, '-bufsize', `${maxrate * 2}k`,
    '-bf', '0', '-g', String(fps * 2), '-pix_fmt', 'yuv420p', keluaran
  ], { stdio: ['pipe', 'ignore', 'pipe'] });
  let galat = '';
  ff.stderr.on('data', (d) => (galat = (galat + d.toString()).slice(-4000)));
  ff.stdin.on('error', () => {});
  const selesai = new Promise((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', (kode) => (kode === 0 ? resolve() : reject(new Error(`FFmpeg gagal (${kode}):\n${galat}`))));
  });
  selesai.catch(() => {});
  try {
  for (let f = dari; f < sampai; f++) {
    const syncFrame = Math.min(sync.totalFrames - 1, Math.round((f / fps) * (sync.fps || fps)));
    await batasWaktu(page.evaluate((idx) => window.renderFrame(idx, false), syncFrame), `gambar ${f}`);
    // Memori habis membuat layar putih atau benda hitam tanpa pesan galat, jadi diperiksa di tiap gambar
    if (await batasWaktu(page.evaluate(() => window.__grafisRusak?.() || ''), `cek ${f}`)) {
      throw new Error(`Memori grafis habis di gambar ${f}. Tutup program lain lalu render ulang.`);
    }
    const buf = await page.screenshot({ type: 'jpeg', quality: 94 });
    if (ff.exitCode !== null) break;
    if (!ff.stdin.write(buf)) await Promise.race([new Promise((r) => ff.stdin.once('drain', r)), selesai]);
    catat();
  }
  } catch (e) {
    ff.kill();
    throw e;
  }
  ff.stdin.end();
  await selesai;
}

async function main() {
  const args = parseArgs(process.argv);
  const storyboard = JSON.parse(fs.readFileSync(path.resolve(args.storyboard), 'utf-8'));
  const sync = args.sync ? JSON.parse(fs.readFileSync(path.resolve(args.sync), 'utf-8')) : null;
  const outDir = path.resolve(args.outDir);
  fs.mkdirSync(outDir, { recursive: true });

  const { server, port } = await startDualServer(SKILL_DIR, path.resolve(args.workspace));
  const stageUrl = `http://127.0.0.1:${port}/_skill/resources/stage.html`;

  const browser = await bukaBrowser();
  const browserTambahan = [];

  try {
    const page = await bukaPanggung(browser, stageUrl, storyboard, sync);

    // 1. Render Cover PNG (4:5 safe)
    await page.evaluate((dbg) => window.renderCover(dbg), args.debugGuides);
    await page.waitForTimeout(80);
    const coverPath = path.join(outDir, 'cover.png');
    await page.screenshot({ path: coverPath, type: 'png' });
    console.log(`[COVER] Saved ${coverPath}`);

    if (args.coverOnly) return;
    if (!sync) throw new Error('--sync is required for --qa-only and full video render.');

    // 2. Fast Preview QA Mode (--qa-only): renders qa_sheet.jpg + cover.png and exits!
    if (args.qaOnly) {
      await renderQaSheet(page, sync, outDir);
      console.log('[QA-ONLY DONE] Inspect qa_sheet.jpg & cover.png before rendering full 60fps MP4!');
      return;
    }

    if (!args.audio) throw new Error('--audio is required for full MP4 video render.');

    const fps = args.fps || sync.fps || 60;
    const totalFrames = sync.totalFrames;
    const maxFrames = args.maxSeconds ? Math.min(totalFrames, Math.ceil(args.maxSeconds * fps)) : totalFrames;
    const renderDuration = maxFrames / fps;

    // 3. Mix VO + subtle studio SFX
    const mixedAudioPath = path.join(outDir, '_mixed_audio.m4a');
    const sfxEvents = collectSfxEvents(sync.scenes, sync.opening || storyboard.opening, sync.words);
    console.log(`[AUDIO] Mixing VO + ${sfxEvents.length} SFX events...`);
    await runFfmpegAudioMix(path.resolve(args.audio), sfxEvents, mixedAudioPath, renderDuration);

    // 4. Pipe 60fps frames straight into FFmpeg H.264 + AAC MP4
    const videoPath = path.join(outDir, 'video.mp4');
    console.log(`[VIDEO] Rendering ${maxFrames} frames (${renderDuration.toFixed(2)}s @ ${fps}fps) -> ${videoPath}`);

    // Batas ukuran sekitar 45 MB, supaya video panjang pun masih bisa dikirim lewat Telegram
    const maxrate = Math.max(1500, Math.min(8000, Math.floor((45 * 8192) / renderDuration) - 200));
    const pekerja = Math.max(1, Math.min(Number(process.env.RENDER_PEKERJA) || Math.min(4, os.cpus().length), Math.ceil(maxFrames / (fps * 5))));
    console.log(`[VIDEO] ${pekerja} bagian dikerjakan bersamaan, maksimal ${maxrate} kbps`);
    // Potongan boleh lebih banyak daripada pekerja: potongan pendek memakai browser baru, jadi memori kembali kosong
    const jumlah = Math.max(pekerja, Math.min(Number(process.env.RENDER_POTONGAN) || pekerja, Math.ceil(maxFrames / fps)));
    const potongan = Array.from({ length: jumlah }, (_, i) => ({
      dari: Math.round((i * maxFrames) / jumlah),
      sampai: Math.round(((i + 1) * maxFrames) / jumlah),
    })).map((p) => ({ ...p, keluaran: path.join(outDir, `_potongan_${p.dari}-${p.sampai}.mp4`) }));
    // RENDER_LANJUT=1: potongan yang sudah selesai dari percobaan sebelumnya tidak dibuat lagi
    if (!process.env.RENDER_LANJUT) for (const p of potongan) fs.rmSync(p.keluaran, { force: true });
    const t0 = Date.now();
    let jadi = 0;
    const catat = () => {
      jadi += 1;
      if (jadi % (fps * 5) === 0 || jadi === maxFrames) {
        console.log(`[VIDEO] Progress: ${jadi}/${maxFrames} (${Math.round((jadi / maxFrames) * 100)}%) — ${((Date.now() - t0) / 1000).toFixed(0)}s`);
      }
    };
    await browser.close().catch(() => {});
    const antre = potongan.slice();
    await Promise.all(Array.from({ length: pekerja }, async () => {
      for (let p = antre.shift(); p; p = antre.shift()) {
        if (fs.existsSync(p.keluaran)) { jadi += p.sampai - p.dari; continue; }
        const sementara = p.keluaran.replace('.mp4', '.belum.mp4');
        for (let coba = 1; ; coba++) {
          const awal = jadi;
          let b;
          try {
            b = await bukaBrowser();
            browserTambahan.push(b);
            const hal = await batasWaktu(bukaPanggung(b, stageUrl, storyboard, sync), 'membuka panggung', 120000);
            await renderPotongan({ page: hal, ...p, keluaran: sementara, fps, sync, maxrate, catat });
            fs.renameSync(sementara, p.keluaran);
            break;
          } catch (e) {
            console.warn(`[VIDEO] Potongan ${p.dari}-${p.sampai} gagal (percobaan ${coba}): ${e.message.split('\n')[0]}`);
            if (pekerja === 1) jadi = awal;
            if (coba >= (Number(process.env.RENDER_COBA) || 3)) throw e;
            await new Promise((r) => setTimeout(r, 8000));
          } finally {
            if (b) await Promise.race([b.close().catch(() => {}), new Promise((r) => setTimeout(r, 10000))]);
          }
        }
      }
    }));

    const daftar = path.join(outDir, '_potongan.txt');
    fs.writeFileSync(daftar, potongan.map((p) => `file '${path.basename(p.keluaran)}'`).join('\n'));
    await runCmd('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', daftar, '-i', mixedAudioPath, '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', '-movflags', '+faststart', '-shortest', videoPath]);
    for (const f of [daftar, ...potongan.map((p) => p.keluaran)]) fs.unlinkSync(f);

    if (fs.existsSync(mixedAudioPath)) fs.unlinkSync(mixedAudioPath);
    console.log(`[DONE] ${fps}fps MP4 ready: ${videoPath}`);
  } finally {
    await Promise.race([Promise.all([browser, ...browserTambahan].map((b) => b.close().catch(() => {}))), new Promise((r) => setTimeout(r, 10000))]);
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
