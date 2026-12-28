// Membatalkan episode yang belum tayang (tombol 🗑️ Batalkan di Telegram).
// Konfirmasi baru dikirim setelah perubahan benar-benar tersimpan di GitHub.
//   node 06-otomasi-cloud/scripts/batalkan.mjs --target=DS-04
import {kirimPesanTelegram, escHTML} from './lib/telegram.mjs';
import {NAMA_PLATFORM, platformAktif, ubahAntrean} from './lib/antrean.mjs';

const target = (process.argv.find((a) => a.startsWith('--target=')) || '').slice(9).trim();
const tujuan = platformAktif().map((p) => NAMA_PLATFORM[p]);
const kode = `<code>${escHTML(target)}</code>`;
const kabari = async (t) => {
  console.log(t.replace(/<[^>]+>/g, ''));
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) await kirimPesanTelegram(t);
};

try {
  let sebab = '';
  const hasil = await ubahAntrean(`batalkan ${target}`, (a) => {
    const kerja = a.pekerjaan.find((k) => k.slug === target);
    if (!kerja) {
      sebab = a.riwayat.some((r) => r.slug === target)
        ? `⚠️ ${kode} sudah diproses tayang, jadi tidak bisa dibatalkan dari sini. Kalau perlu, hapus langsung di ${tujuan.join(' atau ')}.`
        : `ℹ️ ${kode} memang sudah tidak ada di antrean.`;
      return false;
    }
    if (kerja.status === 'SEDANG_TAYANG') {
      sebab = `⚠️ ${kode} sedang dikirim ke ${tujuan.join(' dan ')}, jadi sudah tidak bisa dibatalkan. Kalau perlu, hapus langsung di aplikasinya.`;
      return false;
    }
    a.pekerjaan = a.pekerjaan.filter((k) => k !== kerja);
    return true;
  });
  await kabari(hasil ? `🗑️ ${kode} <b>benar-benar dibatalkan</b> dan tidak akan tayang.` : sebab);
} catch (err) {
  await kabari(`❌ ${kode} <b>BELUM berhasil dibatalkan</b>. Ketuk Batalkan sekali lagi.\n<code>${escHTML(err.message)}</code>`);
  process.exit(1);
}
