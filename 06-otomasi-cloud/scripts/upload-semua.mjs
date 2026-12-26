// Tahap 3 & 4 Otomasi @dibuatsimpel26:
// Mengunggah video yang disetujui KHUSUS ke Instagram Reels & TikTok
// (tanpa YouTube dan tanpa Facebook Page posting) dengan jadwal harian 12:00 WIB.
//
// Pemakaian:
//   node 06-otomasi-cloud/scripts/upload-semua.mjs --target=DS-01 --mode=jadwal
//   node 06-otomasi-cloud/scripts/upload-semua.mjs --target=DS-01 --mode=sekarang
//   node 06-otomasi-cloud/scripts/upload-semua.mjs --khusus-tayang-terjadwal
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {sekarangWIB, hitungJadwalTayangWIB} from './lib/waktu.mjs';
import {kirimPesanTelegram, escHTML} from './lib/telegram.mjs';
import {rapikanCaption} from './lib/caption.mjs';
import {uploadInstagram} from './upload-instagram.mjs';
import {uploadTikTok} from './upload-tiktok.mjs';
import {bufferAktif, cariChannelBuffer, unggahVideoKeBuffer, uploadLewatBuffer} from './upload-buffer.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR_OTOMASI = path.join(ROOT, '06-otomasi-cloud');
const FILE_ANTREAN = path.join(DIR_OTOMASI, 'antrean-jadwal.json');

for (const envFile of [path.join(DIR_OTOMASI, '.env')]) {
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

const modeCronTayang = args.includes('--khusus-tayang-terjadwal');
const targetArg = ambilArg('target', '').trim();
const modeArg = ambilArg('mode', 'jadwal').trim();

const antrean = JSON.parse(fs.readFileSync(FILE_ANTREAN, 'utf8'));
const JAM_TAYANG = antrean.jamTayangWIB || '12:00';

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
    platform: ['instagram', 'tiktok'],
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

// Platform yang sudah berhasil (atau masih diproses Buffer) pada percobaan sebelumnya, supaya coba ulang tidak mengunggah dobel
function hasilBerhasilSebelumnya(slug) {
  const lama = (antrean.riwayat || []).find((r) => r.slug === slug)?.hasil || {};
  return Object.fromEntries(Object.entries(lama).filter(([, h]) => ['BERHASIL', 'DIPROSES'].includes(h?.status)));
}

async function prosesPekerjaan(mode) {
  let kerja = antrean.pekerjaanAktif;
  const slugDipakai = targetArg || kerja?.slug || '';

  // Pekerjaan lain yang masih aktif tidak boleh tertimpa saat episode lama dicoba ulang
  const kerjaLain = kerja && targetArg && kerja.slug !== targetArg ? kerja : null;
  if (kerjaLain && mode === 'jadwal') {
    const msg = `⚠️ ${targetArg} belum dijadwalkan karena ${kerjaLain.slug} masih aktif di antrean. Pakai tombol "Tayang Sekarang", atau tunggu ${kerjaLain.slug} selesai.`;
    console.log(msg);
    if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
      await kirimPesanTelegram(escHTML(msg));
    }
    return;
  }

  // Pulihkan otomatis dari GitHub Release jika klik ulang Upload atau state kosong
  if ((!kerja || !kerja.videoUrl || (targetArg && kerja.slug !== targetArg)) && slugDipakai) {
    const pulih = await pulihkanDariGitHubRelease(slugDipakai);
    if (pulih) {
      console.log(`♻️ Memulihkan video & cover dari GitHub Release (${pulih.releaseTag})...`);
      kerja = {
        ...(kerja && kerja.slug === slugDipakai ? kerja : {}),
        ...pulih,
        hasilUpload: hasilBerhasilSebelumnya(slugDipakai),
      };
      if (!kerjaLain) antrean.pekerjaanAktif = kerja;
    } else if (kerjaLain) {
      // Jangan sampai yang terunggah malah episode lain
      kerja = null;
    }
  }

  if (!kerja) {
    const msg = `⚠️ Tidak menemukan video siap upload (${slugDipakai || '-'}).`;
    console.log(msg);
    if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
      await kirimPesanTelegram(msg);
    }
    return;
  }

  let jadwal = hitungJadwalTayangWIB(JAM_TAYANG, kerja.tanggalTargetWIB);
  // Disetujui setelah (atau mepet) jam tayang: geser ke jadwal berikutnya supaya tanggal di laporan benar
  if (mode === 'jadwal' && jadwal.date.getTime() - Date.now() < 3 * 60 * 1000) {
    jadwal = hitungJadwalTayangWIB(JAM_TAYANG);
  }
  kerja.tanggalTargetWIB = jadwal.tanggalWIB;
  kerja.jadwalLabel = jadwal.labelWIB;

  // KHUSUS Instagram Reels & TikTok saja
  const platforms = ['instagram', 'tiktok'];
  const hasil = kerja.hasilUpload || {};
  const tiktokSudahBeres = hasil.tiktok?.status === 'BERHASIL';

  if (mode === 'jadwal') {
    for (const p of platforms) {
      if (hasil[p]?.status === 'BERHASIL') continue;
      hasil[p] = {
        status: 'TERJADWAL_WIB',
        pesan: `Dijadwalkan tayang otomatis oleh cron cloud tepat pukul ${JAM_TAYANG} WIB (${jadwal.tanggalWIB})`,
      };
    }
  } else {
    let fileVideo = null;
    let channelBuffer = {};
    let galatBuffer = null;
    if (bufferAktif()) {
      try {
        channelBuffer = await cariChannelBuffer(antrean.otomatis?.akunBuffer);
      } catch (err) {
        galatBuffer = err;
      }
    }
    const assetBuffer = {};
    for (const p of platforms) {
      if (hasil[p]?.status === 'BERHASIL') continue;
      try {
        // Buffer bermasalah: jangan pindah jalur diam-diam, laporkan supaya tidak berisiko tayang dobel
        if (galatBuffer) throw galatBuffer;
        const channel = channelBuffer[p];
        if (channel) {
          hasil[p] = await uploadLewatBuffer({
            platform: p,
            channel,
            caption: (p === 'instagram' ? kerja.caption?.ig : kerja.caption?.tiktok) || kerja.judul,
            labelAI: antrean.otomatis?.labelAI !== false,
            sebelumnya: hasil[p],
            ambilAssetId: async () => {
              if (!fileVideo) fileVideo = await pastikanFileVideoLokal(kerja);
              const org = channel.organizationId;
              assetBuffer[org] ||= await unggahVideoKeBuffer(fileVideo, org);
              return assetBuffer[org];
            },
          });
        } else if (hasil[p]?.status === 'DIPROSES') {
          throw new Error('Akun tidak ditemukan lagi di Buffer, jadi status tayangnya belum bisa dicek.');
        } else if (p === 'instagram') {
          hasil.instagram = await uploadInstagram({
            videoUrl: kerja.videoUrl,
            coverUrl: kerja.coverUrl || null,
            caption: kerja.caption?.ig || kerja.judul,
          });
        } else if (p === 'tiktok') {
          if (!fileVideo) fileVideo = await pastikanFileVideoLokal(kerja);
          hasil.tiktok = await uploadTikTok({
            fileVideo,
            caption: kerja.caption?.tiktok || kerja.judul,
          });
        }
      } catch (err) {
        // Post yang sudah diterima Buffer tetap diingat walau pengecekannya gagal
        hasil[p] =
          hasil[p]?.status === 'DIPROSES' ? {...hasil[p], pesan: err.message} : {status: 'GAGAL', pesan: err.message};
      }
    }
  }

  kerja.hasilUpload = hasil;
  const masihAdaTerjadwal = Object.values(hasil).some((h) => h?.status === 'TERJADWAL_WIB');
  kerja.status = masihAdaTerjadwal ? 'TERJADWAL_WIB' : 'SELESAI';
  kerja.diperbaruiPada = new Date().toISOString();

  // Majukan nomor antrean sekali saja saat pertama kali disetujui upload
  if (!kerja.antreanSudahDimajukan) {
    const n = Number(kerja.nomor || kerja.slug.replace(/\D/g, '') || 0);
    if (n >= Number(antrean.jadwal?.nomorBerikutnya || 1)) {
      antrean.jadwal.nomorBerikutnya = n + 1;
    }
    kerja.antreanSudahDimajukan = true;
  }

  const gagal = platforms.filter((p) => hasil[p]?.status === 'GAGAL');
  const diproses = platforms.filter((p) => hasil[p]?.status === 'DIPROSES');
  const perluManual = platforms.filter((p) => ['GAGAL', 'BELUM_DIATUR'].includes(hasil[p]?.status));

  if (kerja.status === 'SELESAI') {
    // Satu episode cukup satu catatan: hasil coba ulang menggantikan catatan lama
    antrean.riwayat = (antrean.riwayat || []).filter((r) => r.slug !== kerja.slug);
    antrean.riwayat.unshift({
      slug: kerja.slug,
      nomor: kerja.nomor,
      judul: kerja.judul,
      selesaiPada: kerja.diperbaruiPada,
      ...(perluManual.length ? {belumTayang: perluManual} : {}),
      hasil,
    });
    antrean.riwayat = antrean.riwayat.slice(0, 80);
    antrean.pekerjaanAktif = kerjaLain;
  }

  fs.writeFileSync(FILE_ANTREAN, JSON.stringify(antrean, null, 2) + '\n', 'utf8');

  const ikon = {BERHASIL: '✅', TERJADWAL_WIB: '🕛', BELUM_DIATUR: '⚙️', DIPROSES: '⏳', GAGAL: '❌'};
  const barisHasil = platforms.map((p) => {
    const h = hasil[p] || {status: 'GAGAL', pesan: '-'};
    const link = h.url ? ` → ${h.url}` : '';
    return `${ikon[h.status] || '•'} <b>${p === 'instagram' ? 'IG REELS' : 'TIKTOK'}</b>: ${escHTML(h.pesan || h.status)}${escHTML(link)}`;
  });

  const judulLaporan = modeCronTayang
    ? `🕛 <b>LAPORAN TAYANG ${JAM_TAYANG} WIB (@dibuatsimpel26)</b>`
    : mode === 'jadwal'
      ? `🕛 <b>DIJADWALKAN TAYANG ${JAM_TAYANG} WIB (@dibuatsimpel26)</b>`
      : `🚀 <b>LAPORAN UPLOAD LANGSUNG (@dibuatsimpel26)</b>`;

  const pesanLaporan = [
    judulLaporan,
    `🎬 <b>${escHTML(kerja.judul)}</b> (<code>${escHTML(kerja.slug)}</code>)`,
    '',
    ...barisHasil,
  ].join('\n');

  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    await kirimPesanTelegram(pesanLaporan);

    // Kirim caption TikTok siap tempel bila TikTok sukses masuk Inbox/Draft (mode INBOX tidak ikut mengisi caption otomatis)
    const tiktokInboxSukses =
      !tiktokSudahBeres &&
      hasil.tiktok?.status === 'BERHASIL' &&
      hasil.tiktok.via !== 'buffer' &&
      (process.env.TIKTOK_PUBLISH_MODE || 'INBOX').toUpperCase() !== 'DIRECT';
    if (tiktokInboxSukses) {
      await kirimPesanTelegram(
        `📋 <b>Caption TikTok Siap Tempel</b> (buka notifikasi TikTok di HP → tempel caption → Post):\n\n<code>${escHTML(kerja.caption?.tiktok || '')}</code>`,
      );
    }

    if (diproses.length > 0) {
      await kirimPesanTelegram(
        '⏳ Buffer masih memproses videonya. Jangan unggah manual dulu, supaya tidak dobel. Ketuk tombol ini beberapa menit lagi.',
        {tombol: [[{text: '🔎 Cek Lagi', callback_data: `upload:${kerja.slug}:sekarang`}]]},
      );
    }

    // Jika ada platform yang gagal atau secret API-nya belum diisi, kirim paket copy-paste + tombol coba lagi ke HP
    if (perluManual.length > 0) {
      const namaPlatform = {instagram: 'IG Reels', tiktok: 'TikTok'};
      const pesanManual = [
        `📋 <b>BELUM TAYANG DI: ${perluManual.map((p) => namaPlatform[p]).join(', ')}</b>`,
        'Unggah manual pakai paket ini, atau ketuk Coba Lagi setelah masalahnya beres. Jangan dua-duanya, supaya tidak dobel.',
        kerja.videoUrl ? `⬇️ Video MP4: ${escHTML(kerja.videoUrl)}` : '',
        kerja.coverUrl ? `🖼️ Cover 4:5: ${escHTML(kerja.coverUrl)}` : '',
        '',
        perluManual.includes('instagram')
          ? `<b>Caption IG Reels:</b>\n<code>${escHTML(kerja.caption?.ig || '')}</code>\n`
          : '',
        perluManual.includes('tiktok')
          ? `<b>Caption TikTok:</b>\n<code>${escHTML(kerja.caption?.tiktok || '')}</code>`
          : '',
      ]
        .filter(Boolean)
        .join('\n');
      await kirimPesanTelegram(pesanManual, {
        tombol: [[{text: '🔁 Coba Lagi yang Belum Tayang', callback_data: `upload:${kerja.slug}:sekarang`}]],
      });
    }
  }
  console.log(pesanLaporan.replace(/<[^>]+>/g, ''));
  // Tampil sebagai peringatan kuning di GitHub Actions; job tetap lanjut supaya status antrean tersimpan
  if (gagal.length > 0) console.log(`::warning::${kerja.slug} gagal tayang di: ${gagal.join(', ')}`);
}

try {
  if (modeCronTayang) {
    const wib = sekarangWIB();
    console.log(`🕛 Cron tayang ${JAM_TAYANG} WIB aktif (${wib.tanggalISO})`);
    const kerja = antrean.pekerjaanAktif;
    if (kerja && kerja.status === 'TERJADWAL_WIB' && kerja.tanggalTargetWIB <= wib.tanggalISO) {
      await prosesPekerjaan('sekarang');
    } else {
      console.log('ℹ️ Tidak ada video berstatus TERJADWAL_WIB untuk hari ini.');
    }
  } else {
    await prosesPekerjaan(modeArg);
  }
} catch (err) {
  console.error('⛔ Error upload-semua:', err);
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    await kirimPesanTelegram(
      `❌ <b>Upload GAGAL (${escHTML(targetArg || 'cron-tayang')})</b>\nPenyebab: <code>${escHTML(err.message)}</code>`,
    ).catch(() => {});
  }
  process.exit(1);
}
