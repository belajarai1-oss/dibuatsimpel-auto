// Tahap 3 & 4 Otomasi @dibuatsimpel26:
// Memasukkan video yang disetujui ke jadwal, lalu menayangkannya ke platform di jadwal.platform (antrean-jadwal.json).
//
// Pemakaian:
//   node 06-otomasi-cloud/scripts/upload-semua.mjs --target=DS-04 --mode=jadwal     (pilih jam kosong terdekat)
//   node 06-otomasi-cloud/scripts/upload-semua.mjs --target=DS-04 --mode=sekarang
//   node 06-otomasi-cloud/scripts/upload-semua.mjs --khusus-tayang-terjadwal        (yang jamnya sudah tiba)
import fs from 'node:fs';
import path from 'node:path';
import {kirimPesanTelegram, escHTML} from './lib/telegram.mjs';
import {rapikanCaption} from './lib/caption.mjs';
import {ROOT, NAMA_PLATFORM, bacaAntrean, ubahAntrean, pasangJadwal, platformAktif} from './lib/antrean.mjs';
import {uploadInstagram} from './upload-instagram.mjs';
import {uploadTikTok} from './upload-tiktok.mjs';
import {bufferAktif, cariChannelBuffer, unggahVideoKeBuffer, buatPostBuffer, perbaruiStatusBuffer} from './upload-buffer.mjs';

const DIR_OTOMASI = path.join(ROOT, '06-otomasi-cloud');
const envFile = path.join(DIR_OTOMASI, '.env');
if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') process.loadEnvFile(envFile);

const args = process.argv.slice(2);
const ambilArg = (kunci, def = '') => {
  const pref = `--${kunci}=`;
  const hit = args.find((a) => a.startsWith(pref));
  return hit ? hit.slice(pref.length) : def;
};
const modeCronTayang = args.includes('--khusus-tayang-terjadwal');
const targetArg = ambilArg('target', '').trim();
const modeArg = ambilArg('mode', 'jadwal').trim();

const PLATFORM = platformAktif();
const TUJUAN = PLATFORM.map((p) => NAMA_PLATFORM[p]).join(' dan ');
const NAMA = {instagram: 'IG Reels', tiktok: 'TikTok'};
const MACET_MS = 30 * 60_000;
const adaTelegram = Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
const kabari = async (teks, opsi) => {
  console.log(teks.replace(/<[^>]+>/g, ''));
  if (adaTelegram) await kirimPesanTelegram(teks, opsi);
};
const kode = (slug) => `<code>${escHTML(slug)}</code>`;

async function pulihkanDariGitHubRelease(slug) {
  const repo = process.env.GITHUB_REPOSITORY || 'belajarai1-oss/dibuatsimpel-auto';
  const tagNama = `render-${String(slug).replace(/[^a-zA-Z0-9._-]/g, '-')}`;
  const headers = {'User-Agent': 'DibuatSimpelBot/1.0', Accept: 'application/vnd.github+json'};
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const res = await fetch(`https://api.github.com/repos/${repo}/releases/tags/${encodeURIComponent(tagNama)}`, {headers});
  if (!res.ok) return null;
  const rel = await res.json().catch(() => null);
  const assets = rel?.assets || [];
  const mp4 = assets.find((a) => /\.mp4$/i.test(a.name));
  const cover = assets.find((a) => /\.(jpe?g|png)$/i.test(a.name));
  if (!mp4) return null;

  const fileMeta = path.join(DIR_OTOMASI, 'proyek', slug, 'meta.json');
  const meta = fs.existsSync(fileMeta) ? JSON.parse(fs.readFileSync(fileMeta, 'utf8')) : {};
  const judul = meta.judul || `DibuatSimpel ${slug}`;
  const caption = rapikanCaption(meta.caption, {judul});

  return {
    slug,
    nomor: Number(meta.nomor || slug.replace(/\D/g, '') || 1),
    judul,
    status: 'MENUNGGU_SETUJU_UPLOAD',
    videoUrl: mp4.browser_download_url,
    coverUrl: cover?.browser_download_url || null,
    releaseTag: tagNama,
    platform: PLATFORM,
    caption,
  };
}

async function pastikanFileVideoLokal(kerja) {
  if (kerja.fileRelatif) {
    const lokal = path.join(ROOT, kerja.fileRelatif);
    if (fs.existsSync(lokal)) return lokal;
  }
  if (!kerja.videoUrl) {
    throw new Error('File video lokal tidak ditemukan dan videoUrl kosong.');
  }
  const folderTmp = path.join(DIR_OTOMASI, '.tmp');
  fs.mkdirSync(folderTmp, {recursive: true});
  const tujuan = path.join(folderTmp, `${kerja.slug}.mp4`);
  console.log(`⬇️ Mengunduh video dari ${kerja.videoUrl}...`);
  const headers = {};
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(kerja.videoUrl, {headers, redirect: 'follow'});
  if (!res.ok) throw new Error(`Gagal unduh MP4 sementara (${res.status})`);
  fs.writeFileSync(tujuan, Buffer.from(await res.arrayBuffer()));
  return tujuan;
}

/** Cari pekerjaan di antrean; kalau episode lama dicoba ulang, pulihkan dari GitHub Release. */
async function siapkan(slug) {
  const a = bacaAntrean();
  if (a.pekerjaan.some((k) => k.slug === slug)) return null;
  const lama = a.riwayat.find((r) => r.slug === slug)?.hasil || {};
  if (PLATFORM.every((p) => lama[p]?.status === 'BERHASIL')) return {sudahTayang: true};
  const pulih = await pulihkanDariGitHubRelease(slug);
  if (!pulih) return {tidakAda: true};
  // Platform yang sudah berhasil atau masih diproses diingat, supaya coba ulang tidak tayang dobel
  pulih.hasilUpload = Object.fromEntries(Object.entries(lama).filter(([, h]) => ['BERHASIL', 'DIPROSES'].includes(h?.status)));
  return {pulih};
}

/** Alasan sebuah pekerjaan belum boleh dijadwalkan atau ditayangkan, atau '' kalau boleh. */
function halangan(k) {
  if (k.status === 'SEDANG_TAYANG' && Date.now() - Date.parse(k.diklaimPada) < MACET_MS) return `⏳ ${kode(k.slug)} sedang dikirim. Tunggu laporannya ya.`;
  if (!k.videoUrl && !k.fileRelatif) return `⏳ Video ${kode(k.slug)} belum selesai dibuat. Tunggu videonya masuk ke sini dulu ya.`;
  return '';
}

const klaim = (k) => {
  k.status = 'SEDANG_TAYANG';
  k.diklaimPada = new Date().toISOString();
  return structuredClone(k);
};

async function jadwalkan(slug) {
  const s = await siapkan(slug);
  if (s?.sudahTayang) return kabari(`ℹ️ ${kode(slug)} sudah tayang.`);
  if (s?.tidakAda) return kabari(`⚠️ ${kode(slug)} tidak ada di antrean, mungkin sudah dibatalkan.`);
  let pesan = '';
  await ubahAntrean(`jadwalkan ${slug}`, (a) => {
    let k = a.pekerjaan.find((x) => x.slug === slug);
    if (!k && s?.pulih) a.pekerjaan.push((k = structuredClone(s.pulih)));
    pesan = k ? halangan(k) : `⚠️ ${kode(slug)} tidak ada di antrean, mungkin sudah dibatalkan.`;
    if (pesan) return false;
    if (k.status === 'TERJADWAL_WIB') {
      pesan = `ℹ️ ${kode(slug)} memang sudah dijadwalkan: <b>${escHTML(k.jadwalLabel)}</b>.`;
      return false;
    }
    pasangJadwal(a, k);
    pesan = `✅ ${kode(slug)} tayang <b>${escHTML(k.jadwalLabel)}</b>\n${escHTML(k.judul)}`;
    return true;
  });
  await kabari(pesan);
}

async function channelBuffer(antrean) {
  const simpanan = antrean.bufferChannel;
  const akun = antrean.otomatis?.akunBuffer;
  const segar = simpanan?.akun === akun && Date.now() - Date.parse(simpanan.diperiksa) < 3 * 86_400_000;
  if (segar && PLATFORM.every((p) => simpanan.channel[p])) return {channel: simpanan.channel};
  const channel = await cariChannelBuffer(akun);
  const ringkas = Object.fromEntries(
    Object.entries(channel).map(([p, c]) => [p, {id: c.id, organizationId: c.organizationId, type: c.type}]),
  );
  const sehat = PLATFORM.every((p) => channel[p] && !channel[p].isDisconnected && !channel[p].isLocked);
  return {channel, simpan: sehat ? {akun, diperiksa: new Date().toISOString(), channel: ringkas} : null};
}

/** Tayangkan satu pekerjaan yang sudah diklaim. */
async function tayangkan(kerja) {
  const antrean = bacaAntrean();
  const hasil = {...(kerja.hasilUpload || {})};
  const tiktokSudahBeres = hasil.tiktok?.status === 'BERHASIL';
  // Post yang sudah ada di Buffer hanya dicek, tidak dibuat lagi
  const perluKirim = PLATFORM.filter((p) => !['BERHASIL', 'DIPROSES'].includes(hasil[p]?.status));

  let buffer = {channel: {}};
  let galatBuffer = null;
  if (bufferAktif() && perluKirim.length) {
    try {
      buffer = await channelBuffer(antrean);
    } catch (err) {
      galatBuffer = err;
    }
  }
  let fileVideo = null;
  let assetId = null;
  for (const p of perluKirim) {
    try {
      // Buffer bermasalah: jangan pindah jalur diam-diam, laporkan supaya tidak berisiko tayang dobel
      if (galatBuffer) throw galatBuffer;
      const channel = buffer.channel[p];
      if (channel) {
        hasil[p] = await buatPostBuffer({
          platform: p,
          channel,
          caption: (p === 'instagram' ? kerja.caption?.ig : kerja.caption?.tiktok) || kerja.judul,
          labelAI: antrean.otomatis?.labelAI !== false,
          promo: Boolean(kerja.promo),
          ambilAssetId: async () => {
            fileVideo ||= await pastikanFileVideoLokal(kerja);
            return (assetId ||= await unggahVideoKeBuffer(fileVideo, channel.organizationId));
          },
        });
      } else if (p === 'instagram') {
        hasil.instagram = await uploadInstagram({videoUrl: kerja.videoUrl, coverUrl: kerja.coverUrl || null, caption: kerja.caption?.ig || kerja.judul});
      } else {
        fileVideo ||= await pastikanFileVideoLokal(kerja);
        hasil.tiktok = await uploadTikTok({fileVideo, caption: kerja.caption?.tiktok || kerja.judul});
      }
    } catch (err) {
      hasil[p] = {status: 'GAGAL', pesan: err.message};
    }
  }

  if (PLATFORM.some((p) => hasil[p]?.status === 'DIPROSES')) {
    // Nomor post dicatat dulu: kalau proses ini terputus, percobaan berikutnya tidak membuat post dobel
    if (perluKirim.length) {
      await ubahAntrean(`terkirim ${kerja.slug}`, (a) => {
        const k = a.pekerjaan.find((x) => x.slug === kerja.slug);
        if (!k) return false;
        k.hasilUpload = hasil;
        return true;
      }).catch((err) => console.warn(`⚠️ ${err.message}`));
    }
    await perbaruiStatusBuffer(hasil, perluKirim.length ? undefined : [0, 60_000]);
  }

  const perluManual = PLATFORM.filter((p) => !['BERHASIL', 'DIPROSES'].includes(hasil[p]?.status));
  await ubahAntrean(`selesai tayang ${kerja.slug}`, (a) => {
    a.pekerjaan = a.pekerjaan.filter((k) => k.slug !== kerja.slug);
    // Satu episode cukup satu catatan: hasil coba ulang menggantikan catatan lama
    a.riwayat = a.riwayat.filter((r) => r.slug !== kerja.slug);
    a.riwayat.unshift({
      slug: kerja.slug,
      nomor: kerja.nomor,
      judul: kerja.judul,
      selesaiPada: new Date().toISOString(),
      ...(perluManual.length ? {belumTayang: perluManual} : {}),
      hasil,
    });
    a.riwayat = a.riwayat.slice(0, 400);
    // Ada kegagalan: periksa ulang sambungan akun pada percobaan berikutnya
    if (perluManual.length) delete a.bufferChannel;
    else if (buffer.simpan) a.bufferChannel = buffer.simpan;
    return true;
  });
  await laporkan(kerja, hasil, perluManual, tiktokSudahBeres);
}

const IKON = {BERHASIL: '✅', BELUM_DIATUR: '⚙️', DIPROSES: '⏳', GAGAL: '❌'};
const barisHasil = (hasil) =>
  PLATFORM.map((p) => {
    const h = hasil[p] || {status: 'GAGAL', pesan: '-'};
    return `${IKON[h.status] || '•'} <b>${NAMA[p]}</b>: ${escHTML(h.pesan || h.status)}${h.url ? ` → ${escHTML(h.url)}` : ''}`;
  });

async function laporkan(kerja, hasil, perluManual, tiktokSudahBeres) {
  await kabari([`🚀 <b>${escHTML(kerja.judul)}</b> (${kode(kerja.slug)})`, '', ...barisHasil(hasil)].join('\n'));

  // Mode Inbox TikTok (jalur lama) tidak ikut mengisi caption
  if (!tiktokSudahBeres && hasil.tiktok?.status === 'BERHASIL' && hasil.tiktok.via !== 'buffer' && (process.env.TIKTOK_PUBLISH_MODE || 'INBOX').toUpperCase() !== 'DIRECT') {
    await kabari(`📋 <b>Caption TikTok Siap Tempel</b> (buka notifikasi TikTok di HP → tempel caption → Post):\n\n<code>${escHTML(kerja.caption?.tiktok || '')}</code>`);
  }
  if (PLATFORM.some((p) => hasil[p]?.status === 'DIPROSES')) {
    await kabari('⏳ Buffer masih memproses videonya. Jangan unggah manual, supaya tidak dobel. Nanti dicek lagi otomatis.', {
      tombol: [[{text: '🔎 Cek Lagi', callback_data: `upload:${kerja.slug}:sekarang`}]],
    });
  }
  if (perluManual.length) {
    await kabari(
      [
        `📋 <b>BELUM TAYANG DI: ${perluManual.map((p) => NAMA[p]).join(', ')}</b>`,
        'Ketuk Coba Lagi setelah masalahnya beres, atau unggah manual pakai paket ini. Jangan dua-duanya, supaya tidak dobel.',
        kerja.videoUrl ? `⬇️ Video MP4: ${escHTML(kerja.videoUrl)}` : '',
        kerja.coverUrl ? `🖼️ Cover 4:5: ${escHTML(kerja.coverUrl)}` : '',
        perluManual.includes('instagram') ? `\n<b>Caption IG Reels:</b>\n<code>${escHTML(kerja.caption?.ig || '')}</code>` : '',
        perluManual.includes('tiktok') ? `\n<b>Caption TikTok:</b>\n<code>${escHTML(kerja.caption?.tiktok || '')}</code>` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      {tombol: [[{text: '🔁 Coba Lagi yang Belum Tayang', callback_data: `upload:${kerja.slug}:sekarang`}]]},
    );
    // Tampil sebagai peringatan kuning di GitHub Actions
    console.log(`::warning::${kerja.slug} belum tayang di: ${perluManual.join(', ')}`);
  }
}

async function tayangSekarang(slug) {
  const s = await siapkan(slug);
  if (s?.sudahTayang) return kabari(`ℹ️ ${kode(slug)} sudah tayang di ${TUJUAN}.`);
  if (s?.tidakAda) return kabari(`⚠️ ${kode(slug)} tidak ada di antrean, mungkin sudah dibatalkan.`);
  let pesan = '';
  // Klaim di GitHub dulu: ketukan ganda atau jadwal yang bersamaan tidak akan mengirim dua kali
  const kerja = await ubahAntrean(`mulai tayang ${slug}`, (a) => {
    let k = a.pekerjaan.find((x) => x.slug === slug);
    if (!k && s?.pulih) {
      // Proses lain bisa saja baru menyelesaikan episode ini
      const lama = a.riwayat.find((r) => r.slug === slug)?.hasil || {};
      if (PLATFORM.every((p) => ['BERHASIL', 'DIPROSES'].includes(lama[p]?.status) && lama[p]?.status !== s.pulih.hasilUpload[p]?.status)) {
        pesan = `ℹ️ ${kode(slug)} sudah tayang.`;
        return false;
      }
      a.pekerjaan.push((k = structuredClone(s.pulih)));
    }
    pesan = k ? halangan(k) : `⚠️ ${kode(slug)} tidak ada di antrean, mungkin sudah dibatalkan.`;
    return pesan ? false : klaim(k);
  });
  return kerja ? tayangkan(kerja) : kabari(pesan);
}

/** Post yang tadinya masih diproses Buffer: cek lagi tanpa perlu ketukan. */
async function cekYangDiproses() {
  if (!bufferAktif()) return;
  const batas = Date.now() - 24 * 60 * 60_000;
  const daftar = bacaAntrean().riwayat.filter(
    (r) => Date.parse(r.selesaiPada) > batas && Object.values(r.hasil || {}).some((h) => h?.status === 'DIPROSES' && h.id),
  );
  for (const r of daftar.slice(0, 3)) {
    const hasil = structuredClone(r.hasil);
    await perbaruiStatusBuffer(hasil, [0]);
    if (JSON.stringify(hasil) === JSON.stringify(r.hasil)) continue;
    const belum = PLATFORM.filter((p) => !['BERHASIL', 'DIPROSES'].includes(hasil[p]?.status));
    const berubah = await ubahAntrean(`status ${r.slug}`, (a) => {
      const x = a.riwayat.find((y) => y.slug === r.slug);
      if (!x) return false;
      x.hasil = hasil;
      if (belum.length) x.belumTayang = belum;
      return true;
    });
    if (!berubah) continue;
    await kabari([`🔎 <b>${escHTML(r.judul)}</b> (${kode(r.slug)})`, '', ...barisHasil(hasil)].join('\n'), belum.length ? {tombol: [[{text: '🔁 Coba Lagi yang Belum Tayang', callback_data: `upload:${r.slug}:sekarang`}]]} : {});
  }
}

async function tayangTerjadwal() {
  let macet = [];
  const kerja = await ubahAntrean('mulai tayang terjadwal', (a) => {
    const kini = Date.now();
    macet = a.pekerjaan.filter((k) => k.status === 'SEDANG_TAYANG' && kini - Date.parse(k.diklaimPada) >= MACET_MS);
    for (const k of macet) k.status = 'PERLU_DICEK';
    const giliran = a.pekerjaan
      .filter((k) => k.status === 'TERJADWAL_WIB' && Date.parse(k.tayangPada) <= kini)
      .sort((x, y) => Date.parse(x.tayangPada) - Date.parse(y.tayangPada))[0];
    if (giliran) return klaim(giliran);
    return macet.length ? {kosong: true} : false;
  });
  for (const k of macet) {
    await kabari(`⚠️ Pengiriman ${kode(k.slug)} terputus di tengah jalan. Cek dulu di ${TUJUAN} apakah videonya sudah ada. Kalau belum ada, ketuk tombol ini.`, {
      tombol: [[{text: '⚡ Tayang Sekarang', callback_data: `upload:${k.slug}:sekarang`}], [{text: '🗑️ Batalkan', callback_data: `batal:${k.slug}`}]],
    });
  }
  if (kerja && !kerja.kosong) await tayangkan(kerja);
  else console.log('ℹ️ Belum ada video yang jam tayangnya tiba.');
  await cekYangDiproses();
}

try {
  if (modeCronTayang) await tayangTerjadwal();
  else if (!targetArg) throw new Error('Kode episode belum disebutkan.');
  else if (modeArg === 'sekarang') await tayangSekarang(targetArg);
  else await jadwalkan(targetArg);
} catch (err) {
  console.error('⛔ Error upload-semua:', err);
  if (adaTelegram) {
    await kirimPesanTelegram(`❌ <b>Gagal memproses ${escHTML(targetArg || 'jadwal tayang')}</b>\nPenyebab: <code>${escHTML(err.message)}</code>`).catch(() => {});
  }
  process.exit(1);
}
