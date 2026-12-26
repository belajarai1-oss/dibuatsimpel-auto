// Membatalkan episode yang belum tayang (tombol 🗑️ Batalkan di Telegram).
// Konfirmasi baru dikirim setelah perubahan benar-benar tersimpan di GitHub.
//   node 06-otomasi-cloud/scripts/batalkan.mjs --target=DS-04
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {kirimPesanTelegram, escHTML} from './lib/telegram.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RELATIF = '06-otomasi-cloud/antrean-jadwal.json';
const FILE = path.join(ROOT, RELATIF);
const target = (process.argv.find((a) => a.startsWith('--target=')) || '').slice(9).trim();
const git = (...a) => execFileSync('git', a, {cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
const kabari = async (t) => {
  console.log(t.replace(/<[^>]+>/g, ''));
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) await kirimPesanTelegram(t);
};

if (!process.env.CI) {
  console.error('⛔ Skrip ini hanya untuk GitHub Actions karena menimpa salinan kerja dengan versi GitHub.');
  process.exit(1);
}

const kode = `<code>${escHTML(target)}</code>`;
let tersimpan = false;
for (let i = 0; i < 5 && !tersimpan; i++) {
  git('fetch', '-q', 'origin', 'main');
  git('reset', '-q', '--hard', 'origin/main');
  const antrean = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const kerja = antrean.pekerjaanAktif;
  if (!target || kerja?.slug !== target) {
    const pernahTayang = (antrean.riwayat || []).some((r) => r.slug === target);
    await kabari(
      pernahTayang
        ? `⚠️ ${kode} sudah diproses tayang, jadi tidak bisa dibatalkan dari sini. Kalau perlu, hapus langsung di TikTok atau Instagram.`
        : `ℹ️ ${kode} memang sudah tidak ada di antrean.`,
    );
    process.exit(0);
  }
  antrean.pekerjaanAktif = null;
  // Topiknya belum tayang, jadi storyboard berikutnya menulis ulang topik yang sama
  if (kerja.nomor && antrean.jadwal?.nomorBerikutnya === kerja.nomor + 1) antrean.jadwal.nomorBerikutnya = kerja.nomor;
  fs.writeFileSync(FILE, JSON.stringify(antrean, null, 2) + '\n', 'utf8');
  git('add', RELATIF);
  git('commit', '-q', '-m', `chore(otomasi): batalkan ${target} [skip ci]`);
  try {
    git('push', '-q', 'origin', 'HEAD:main');
    tersimpan = true;
  } catch {
    await new Promise((r) => setTimeout(r, 3000));
  }
}
if (tersimpan) {
  await kabari(`🗑️ ${kode} <b>benar-benar dibatalkan</b> dan tidak akan tayang. Storyboard berikutnya menulis ulang topik ini.`);
} else {
  await kabari(`❌ ${kode} <b>BELUM berhasil dibatalkan</b>. Ketuk Batalkan sekali lagi.`);
  process.exit(1);
}
