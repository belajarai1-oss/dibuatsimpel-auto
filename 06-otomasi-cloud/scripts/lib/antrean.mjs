// Satu-satunya pintu untuk membaca dan mengubah antrean-jadwal.json.
// Banyak workflow bisa berjalan bersamaan (10 render, persetujuan, tayang), jadi setiap perubahan
// selalu diterapkan di atas versi TERBARU di GitHub, lalu diulang kalau keduluan workflow lain.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sekarangWIB} from './waktu.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const RELATIF = '06-otomasi-cloud/antrean-jadwal.json';
const FILE = path.join(ROOT, RELATIF);
const OFFSET_WIB_MS = 7 * 60 * 60 * 1000;
const git = (cwd, ...a) => execFileSync('git', a, {cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe']});
const jeda = (ms) => new Promise((r) => setTimeout(r, ms));

function rapikan(a) {
  // Format lama hanya menampung satu video (pekerjaanAktif)
  if (!Array.isArray(a.pekerjaan)) a.pekerjaan = a.pekerjaanAktif ? [a.pekerjaanAktif] : [];
  delete a.pekerjaanAktif;
  a.riwayat ||= [];
  a.jadwal ||= {};
  return a;
}

const ambilDariGitHub = () => {
  git(ROOT, 'fetch', '-q', 'origin', '+main:refs/remotes/origin/main');
};

/** Isi antrean terbaru. Di laptop (bukan CI) cukup membaca berkas lokal. */
export function bacaAntrean() {
  if (!process.env.CI) return rapikan(JSON.parse(fs.readFileSync(FILE, 'utf8')));
  ambilDariGitHub();
  return rapikan(JSON.parse(git(ROOT, 'show', `origin/main:${RELATIF}`)));
}

export const NAMA_PLATFORM = {instagram: 'Instagram', tiktok: 'TikTok'};

/** Tujuan tayang sesuai jadwal.platform. Menghapus satu nama di sana mematikan platform itu di semua tahap. */
export function platformAktif(antrean = JSON.parse(fs.readFileSync(FILE, 'utf8'))) {
  const dipilih = Object.keys(NAMA_PLATFORM).filter((p) => (antrean.jadwal?.platform || Object.keys(NAMA_PLATFORM)).includes(p));
  if (!dipilih.length) throw new Error('jadwal.platform di antrean-jadwal.json kosong. Isi dengan "tiktok" dan/atau "instagram".');
  return dipilih;
}

/**
 * @param {string} pesan judul commit
 * @param {(antrean: object) => any} ubah fungsi biasa (bukan async), bisa dipanggil lebih dari sekali. Kembalikan false = jangan simpan.
 * @param {Record<string,string>} berkas berkas lain yang ikut disimpan {path relatif: isi}
 * @returns nilai yang dikembalikan `ubah`
 */
export async function ubahAntrean(pesan, ubah, berkas = {}) {
  const tulis = (dasar, antrean) => {
    fs.writeFileSync(path.join(dasar, RELATIF), JSON.stringify(antrean, null, 2) + '\n', 'utf8');
    for (const [rel, isi] of Object.entries(berkas)) {
      fs.mkdirSync(path.dirname(path.join(dasar, rel)), {recursive: true});
      fs.writeFileSync(path.join(dasar, rel), isi, 'utf8');
    }
  };

  if (!process.env.CI) {
    const antrean = bacaAntrean();
    const hasil = ubah(antrean);
    if (hasil !== false) tulis(ROOT, antrean);
    return hasil;
  }

  // Salinan kerja terpisah, supaya hasil render di folder utama tidak terganggu
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'antrean-')), 'repo');
  let galat = '';
  try {
    ambilDariGitHub();
    git(ROOT, 'worktree', 'add', '-q', '--detach', tmp, 'origin/main');
    for (let i = 0; i < 20; i++) {
      try {
        if (i > 0) ambilDariGitHub();
        git(tmp, 'reset', '-q', '--hard', 'origin/main');
      } catch (err) {
        galat = String(err.stderr || err.message);
        await jeda(1000 + Math.random() * 3000);
        continue;
      }
      const antrean = rapikan(JSON.parse(fs.readFileSync(path.join(tmp, RELATIF), 'utf8')));
      const hasil = ubah(antrean);
      if (hasil === false) return false;
      tulis(tmp, antrean);
      git(tmp, 'add', '--', RELATIF, ...Object.keys(berkas));
      if (!git(tmp, 'status', '--porcelain').trim()) return hasil;
      git(
        tmp,
        '-c', 'user.name=DibuatSimpel Bot',
        '-c', 'user.email=bot@dibuatsimpel.local',
        'commit', '-q', '-m', `chore(otomasi): ${pesan} [skip ci]`,
      );
      try {
        git(tmp, 'push', '-q', 'origin', 'HEAD:main');
        return hasil;
      } catch (err) {
        galat = String(err.stderr || err.message);
        await jeda(800 + Math.random() * 3500);
      }
    }
  } finally {
    try {
      git(ROOT, 'worktree', 'remove', '--force', tmp);
    } catch {}
  }
  throw new Error(`Antrean gagal disimpan ke GitHub: ${galat.trim().split('\n').pop()?.slice(0, 160)}`);
}

/** Target video per hari; angka tinggi hanya berlaku sampai tanggal di jadwal.lonjakan.sampai. */
export function targetPerHari(antrean, kini = new Date()) {
  const {videoPerHari = 1, lonjakan} = antrean.jadwal;
  return lonjakan?.sampai >= sekarangWIB(kini).tanggalISO ? Number(lonjakan.videoPerHari) : Number(videoPerHari);
}

/** Pasang jam tayang kosong terdekat ke sebuah pekerjaan. Video promo memakai jam khusus di jadwal.promo.jam. Panggil di dalam ubahAntrean supaya tidak ada jam ganda. */
export function pasangJadwal(antrean, kerja, kini = Date.now()) {
  const jamBiasa = antrean.jadwal.jamTayang?.length ? antrean.jadwal.jamTayang : ['12:00'];
  const jam = kerja.promo && antrean.jadwal.promo?.jam ? [antrean.jadwal.promo.jam] : [...jamBiasa].sort();
  const terpakai = new Set(
    antrean.pekerjaan.filter((k) => k.slug !== kerja.slug && k.status === 'TERJADWAL_WIB').map((k) => k.tayangPada),
  );
  for (let hari = 0; hari < 60; hari++) {
    const w = sekarangWIB(new Date(kini + hari * 86_400_000));
    for (const j of jam) {
      const [h, m] = j.split(':').map(Number);
      const waktu = new Date(Date.UTC(w.tahun, w.bulan - 1, w.tanggal, h, m) - OFFSET_WIB_MS);
      const iso = waktu.toISOString();
      if (waktu.getTime() < kini + 5 * 60_000 || terpakai.has(iso)) continue;
      kerja.status = 'TERJADWAL_WIB';
      kerja.tayangPada = iso;
      kerja.tanggalTargetWIB = w.tanggalISO;
      kerja.jadwalLabel = `${w.hariKode}, ${w.tanggalISO} pukul ${j} WIB`;
      return kerja;
    }
  }
  throw new Error('Tidak ada jam tayang kosong dalam 60 hari.');
}
