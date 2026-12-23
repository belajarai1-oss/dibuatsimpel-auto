// Utilitas bersama untuk skrip pengambilan token OAuth lokal (Meta IG Reels & TikTok).
// Menyediakan: muat/simpan .env, buka browser aman di Windows/macOS/Linux,
// listener callback lokal + fallback paste manual di terminal, dan cetak ringkasan GitHub Secrets.
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import readline from 'node:readline/promises';
import {stdin as input, stdout as output} from 'node:process';
import {fileURLToPath} from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const ENV_PATH = path.join(ROOT, '06-otomasi-cloud', '.env');
export const WORKER_ORIGIN =
  (process.env.WORKER_ORIGIN || 'https://dibuatsimpel-bot-persetujuan.belajarai124.workers.dev').replace(/\/+$/, '');
export const WORKER_OAUTH_CALLBACK = `${WORKER_ORIGIN}/oauth/callback`;
export const GITHUB_REPO = process.env.GITHUB_REPO || 'belajarai1-oss/dibuatsimpel-auto';
export const GITHUB_SECRETS_URL = `https://github.com/${GITHUB_REPO}/settings/secrets/actions`;

export function muatEnvLokal() {
  if (!fs.existsSync(ENV_PATH)) return;
  const teks = fs.readFileSync(ENV_PATH, 'utf8');
  for (const baris of teks.split(/\r?\n/)) {
    const bersih = baris.trim();
    if (!bersih || bersih.startsWith('#')) continue;
    const eq = bersih.indexOf('=');
    if (eq === -1) continue;
    const kunci = bersih.slice(0, eq).trim();
    let nilai = bersih.slice(eq + 1).trim();
    if (
      (nilai.startsWith('"') && nilai.endsWith('"')) ||
      (nilai.startsWith("'") && nilai.endsWith("'"))
    ) {
      nilai = nilai.slice(1, -1);
    }
    if (kunci && (process.env[kunci] === undefined || process.env[kunci] === '')) {
      process.env[kunci] = nilai;
    }
  }
}

export function simpanKeEnvLokal(pasangan) {
  let baris = fs.existsSync(ENV_PATH) ? fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/) : [];
  if (baris.length === 1 && baris[0] === '') baris = [];

  for (const [kunci, nilaiMentah] of Object.entries(pasangan)) {
    if (nilaiMentah === undefined || nilaiMentah === null || nilaiMentah === '') continue;
    const nilai = String(nilaiMentah).replace(/[\r\n]/g, '');
    const formatNilai = /[\s#]/.test(nilai) ? `"${nilai.replace(/"/g, '\\"')}"` : nilai;
    const entri = `${kunci}=${formatNilai}`;
    const idx = baris.findIndex((b) => new RegExp(`^\\s*${kunci}\\s*=`).test(b));
    if (idx >= 0) {
      baris[idx] = entri;
    } else {
      baris.push(entri);
    }
  }

  fs.mkdirSync(path.dirname(ENV_PATH), {recursive: true});
  fs.writeFileSync(ENV_PATH, baris.join('\n').replace(/\n*$/, '\n'), 'utf8');
}

export function bukaBrowser(url) {
  try {
    if (process.platform === 'win32') {
      const aman = String(url).replace(/'/g, "''");
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', `Start-Process '${aman}'`],
        {detached: true, stdio: 'ignore', windowsHide: true},
      );
      child.unref();
    } else if (process.platform === 'darwin') {
      const child = spawn('open', [url], {detached: true, stdio: 'ignore'});
      child.unref();
    } else {
      const child = spawn('xdg-open', [url], {detached: true, stdio: 'ignore'});
      child.unref();
    }
    return true;
  } catch {
    return false;
  }
}

export async function tanya(pertanyaan) {
  const rl = readline.createInterface({input, output});
  try {
    const jawaban = await rl.question(pertanyaan);
    return jawaban.trim();
  } finally {
    rl.close();
  }
}

export async function pastikanKredensial(daftar) {
  const baruDiisi = {};
  for (const item of daftar) {
    let val = (process.env[item.env] || '').trim();
    if (!val) {
      console.log(`\n⚙️  ${item.env} belum ditemukan di 06-otomasi-cloud/.env`);
      if (item.petunjuk) console.log(`   (${item.petunjuk})`);
      val = await tanya(`   Masukkan ${item.env}: `);
      if (!val) {
        console.error(`⛔ ${item.env} wajib diisi untuk melanjutkan.`);
        process.exit(1);
      }
      process.env[item.env] = val;
      baruDiisi[item.env] = val;
    }
  }
  if (Object.keys(baruDiisi).length > 0) {
    simpanKeEnvLokal(baruDiisi);
    console.log(`💾 Tersimpan ke 06-otomasi-cloud/.env (${Object.keys(baruDiisi).join(', ')})`);
  }
}

function ekstrakDariInputManual(teks) {
  const bersih = teks.trim();
  if (!bersih) return null;
  if (/^https?:\/\//i.test(bersih)) {
    const u = new URL(bersih);
    return {
      code: u.searchParams.get('code') || '',
      state: u.searchParams.get('state') || '',
      error: u.searchParams.get('error') || '',
      errorDesc: u.searchParams.get('error_description') || u.searchParams.get('error_reason') || '',
      via: 'manual-url',
    };
  }
  if (bersih.includes('code=')) {
    const q = bersih.startsWith('?') ? bersih.slice(1) : bersih;
    const p = new URLSearchParams(q);
    return {
      code: p.get('code') || '',
      state: p.get('state') || '',
      error: p.get('error') || '',
      errorDesc: p.get('error_description') || '',
      via: 'manual-query',
    };
  }
  if (bersih.length < 20) return null;
  return {code: bersih, state: '', error: '', errorDesc: '', via: 'manual-code'};
}

export function tungguCallbackOAuth({port, expectedState, namaPlatform, timeoutMs = 10 * 60 * 1000}) {
  return new Promise((resolve, reject) => {
    let selesai = false;
    const rl = readline.createInterface({input, output});

    const tutupSemua = () => {
      if (selesai) return;
      selesai = true;
      clearTimeout(timer);
      try {
        rl.close();
      } catch {}
      try {
        server.close();
      } catch {}
    };

    const timer = setTimeout(() => {
      tutupSemua();
      reject(new Error(`Timeout menunggu persetujuan ${namaPlatform} (10 menit).`));
    }, timeoutMs);

    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', `http://localhost:${port}`);
      if (reqUrl.pathname !== '/callback' && reqUrl.pathname !== '/callback/') {
        res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'}).end('Not Found');
        return;
      }

      const code = reqUrl.searchParams.get('code') || '';
      const state = reqUrl.searchParams.get('state') || '';
      const error = reqUrl.searchParams.get('error') || '';
      const errorDesc =
        reqUrl.searchParams.get('error_description') || reqUrl.searchParams.get('error_reason') || '';

      if (error) {
        res
          .writeHead(400, {'Content-Type': 'text/html; charset=utf-8'})
          .end(`<h2>❌ Persetujuan ${namaPlatform} dibatalkan</h2><p>${error}: ${errorDesc}</p>`);
        tutupSemua();
        reject(new Error(`${namaPlatform} menolak/membatalkan OAuth: ${error} ${errorDesc}`.trim()));
        return;
      }

      if (!code) {
        res
          .writeHead(400, {'Content-Type': 'text/html; charset=utf-8'})
          .end('<h2>⚠️ Kode OAuth tidak ditemukan di URL callback.</h2>');
        return;
      }

      if (expectedState && state && state !== expectedState) {
        res
          .writeHead(400, {'Content-Type': 'text/html; charset=utf-8'})
          .end('<h2>⚠️ Parameter state tidak cocok. Ulangi login dari terminal.</h2>');
        return;
      }

      res
        .writeHead(200, {'Content-Type': 'text/html; charset=utf-8'})
        .end(
          `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Berhasil — DibuatSimpel</title></head><body style="font-family:system-ui,sans-serif;max-width:560px;margin:48px auto;padding:0 20px"><h2>✅ Kode OAuth ${namaPlatform} Diterima!</h2><p>Skrip di terminal sedang menukar kode menjadi token permanen untuk @dibuatsimpel26. Kembali ke terminal sekarang — tab ini boleh ditutup.</p></body></html>`,
        );

      tutupSemua();
      resolve({code, state, via: 'localhost-callback'});
    });

    server.on('error', (err) => {
      console.warn(
        `⚠️  Server lokal port ${port} tidak bisa dibuka (${err.code || err.message}). Tenang — tetap lanjut dengan tempel URL callback di bawah.`,
      );
    });

    server.listen(port, '127.0.0.1', () => {
      console.log(`👂 Menunggu klik Allow di browser (otomatis via localhost:${port})...`);
      console.log('   (Atau jika tidak otomatis kembali, tempel URL callback dari browser ke sini lalu Enter):');
    });

    rl.on('line', (line) => {
      if (selesai) return;
      const parsed = ekstrakDariInputManual(line);
      if (!parsed) return;
      if (parsed.error) {
        tutupSemua();
        reject(new Error(`${namaPlatform} OAuth error: ${parsed.error} ${parsed.errorDesc}`.trim()));
        return;
      }
      if (!parsed.code) {
        console.log('⚠️  Tidak ditemukan parameter "code" pada input tadi. Tempel seluruh URL callback ya.');
        return;
      }
      if (expectedState && parsed.state && parsed.state !== expectedState) {
        console.log('⚠️  State pada URL tidak cocok dengan sesi ini. Pastikan salin dari tab terbaru.');
        return;
      }
      tutupSemua();
      resolve(parsed);
    });
  });
}

export function cetakRingkasanSecrets(judul, daftar) {
  console.log('\n' + '═'.repeat(72));
  console.log(`✅ ${judul}`);
  console.log('═'.repeat(72));
  console.log(`Buka GitHub Secrets repo DibuatSimpel:\n👉 ${GITHUB_SECRETS_URL}\n`);
  console.log('Klik "New repository secret" untuk masing-masing baris berikut:\n');
  for (const item of daftar) {
    if (!item.nilai) {
      console.log(`• ${item.nama}: (BELUM TERSEDIA — ${item.catatan || 'lewati dulu'})`);
      continue;
    }
    console.log(`▸ Nama Secret : ${item.nama}`);
    console.log(`  Nilai       : ${item.nilai}`);
    if (item.catatan) console.log(`  Catatan     : ${item.catatan}`);
    console.log('');
  }
  console.log('═'.repeat(72) + '\n');
}
