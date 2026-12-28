// Cek sambungan Buffer tanpa menayangkan apa pun. Hasil dikirim ke Telegram.
import fs from 'node:fs';
import {bufferAktif, cariChannelBuffer} from './upload-buffer.mjs';
import {NAMA_PLATFORM, platformAktif} from './lib/antrean.mjs';
import {kirimPesanTelegram, escHTML} from './lib/telegram.mjs';

const antrean = JSON.parse(fs.readFileSync(new URL('../antrean-jadwal.json', import.meta.url), 'utf8'));
const baris = [];
let aman = true;
try {
  if (!bufferAktif()) throw new Error('Secret BUFFER_API_KEY belum diisi.');
  const ch = await cariChannelBuffer(antrean.otomatis?.akunBuffer);
  for (const p of platformAktif(antrean)) {
    const nama = NAMA_PLATFORM[p];
    const c = ch[p];
    const masalah = !c
      ? `belum terhubung sebagai @${antrean.otomatis?.akunBuffer}`
      : c.isDisconnected
        ? 'sambungan terputus'
        : c.isLocked
          ? 'terkunci di Buffer'
          : p === 'instagram' && c.type === 'profile'
            ? 'masih akun pribadi, ubah ke Kreator atau Bisnis'
            : '';
    if (masalah) aman = false;
    baris.push(`${masalah ? '❌' : '✅'} ${nama}: ${masalah || 'siap'}`);
  }
} catch (err) {
  aman = false;
  baris.push(`❌ ${err.message}`);
}
const pesan = [`🔌 <b>CEK SAMBUNGAN BUFFER</b>`, ...baris.map(escHTML), '', 'Tidak ada yang ditayangkan.'].join('\n');
console.log(pesan.replace(/<[^>]+>/g, ''));
if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) await kirimPesanTelegram(pesan);
process.exitCode = aman ? 0 : 1;
