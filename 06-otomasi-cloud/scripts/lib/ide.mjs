// Membuat ide baru yang tidak mengulang topik lama.
import {PRODUK, arahanPromo, faktaProduk, hariKe} from './promo.mjs';

const KATA_UMUM = new Set(
  'ai yang dan di ke dari ini itu biar buat bikin pakai cara trik kamu mu aku saja cukup untuk dengan tanpa jadi cuma lebih langsung enggak tidak jangan bisa mau pas lagi satu dua tiga menit simpel gratis minta suruh a vs atau dalam kalau tapi padahal begini kenapa'.split(' '),
);

const kataInti = (teks) =>
  new Set(
    String(teks)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .map((k) => (k.length > 5 ? k.replace(/(nya|mu|ku)$/, '') : k))
      .filter((k) => k.length > 2 && !KATA_UMUM.has(k)),
  );

/** true kalau separuh atau lebih kata inti judul yang lebih pendek sama. */
export function mirip(a, b) {
  const x = kataInti(a);
  const y = kataInti(b);
  if (!x.size || !y.size) return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  const sama = [...x].filter((k) => y.has(k)).length;
  return sama >= 2 && sama / Math.min(x.size, y.size) >= 0.6;
}

// Arah konten sejak 30 Des 2026: AI untuk kerjaan sehari-hari jadi yang utama, Excel pelengkap (sesuai janji di profil).
export const PENONTON = 'pekerja kantor, admin, pemilik usaha kecil, guru, dan mahasiswa di Indonesia yang memakai AI gratis di HP atau laptop, awam teknologi';

const PILAR = {
  kerja: 'AI bereskan kerjaan: notulen, laporan ke atasan, email, SOP, daftar tugas, dan bahan presentasi. Bahan mentah masuk, hasil siap pakai keluar',
  atur: 'Atur AI sekali, enak dipakai terus: cara memberi peran, contoh, batasan, dan bentuk hasil, supaya tidak menjelaskan dari nol',
  tulis: 'AI bantu menulis: balas chat pelanggan, pesan sopan, pengumuman, dan caption yang tetap terdengar seperti manusia',
  salah: 'Kesalahan memakai AI dan cara benarnya: perintah terlalu umum, percaya mentah-mentah, dan membocorkan data pribadi',
  belajar: 'AI bantu belajar: memahami materi, latihan soal, persiapan ujian, presentasi, dan wawancara kerja',
  excel: 'AI ketemu Excel: minta AI menjelaskan rumus, membuat rumus dasar, atau merapikan data, lalu dicek di tabel',
};

// Satu putaran = 10 video biasa. Video promo dibuat terpisah (lib/promo.mjs).
const URUTAN = ['kerja', 'atur', 'tulis', 'kerja', 'salah', 'excel', 'kerja', 'belajar', 'atur', 'salah'];

/** Ambil ide yang sudah disiapkan pemilik, urut dari atas, dan lewati yang judulnya sudah pernah dibuat. */
export function ambilIdeSiap(ideSiap, nomor, judulLama) {
  const sisa = ideSiap.filter((i) => i?.judul && i.ringkasan && !judulLama.includes(i.judul));
  return new Map(nomor.slice(0, sisa.length).map((n, i) => [n, sisa[i]]));
}

export const pilarUntuk = (nomor) => URUTAN[nomor % 10];

/**
 * @param {(prompt: string) => Promise<any>} tanyaAI
 * @param {number[]} nomor nomor episode yang butuh ide
 * @param {string[]} judulLama semua judul yang pernah dibuat
 * @returns {Promise<Map<number, any>>} ide per nomor episode
 */
export async function buatIdeBaru(tanyaAI, nomor, judulLama) {
  const hasilIde = new Map();
  for (let putaran = 0; putaran < 3 && hasilIde.size < nomor.length; putaran++) {
    const kosong = nomor.filter((n) => !hasilIde.has(n)).map((n) => ({n, pilar: pilarUntuk(n)}));
    const jatah = {};
    for (const {pilar} of kosong) jatah[pilar] = (jatah[pilar] || 0) + 1;
    const semua = [...judulLama, ...[...hasilIde.values()].map((i) => i.judul)];
    let hasil;
    try {
      hasil = await tanyaAI(`Kamu perencana konten akun @dibuatsimpel26 (video pendek: kerjaan sehari-hari yang ribet dibuat simpel memakai AI gratis). Penonton: ${PENONTON}.

Buat ide video BARU. Setiap ide berangkat dari satu masalah kerja harian yang spesifik dan berbeda, dengan satu solusi yang bisa langsung ditiru dalam video 1 menit lebih.

JUMLAH PER KODE:
${Object.entries(jatah).map(([k, j]) => `- "${k}": ${j + 2} ide. ${PILAR[k]}.`).join('\n')}

ATURAN:
- Setiap ide harus berbeda MASALAH dan berbeda SOLUSI, bukan judul lama yang diganti kata-katanya.
- Tunjukkan keadaan sebelum dan sesudah: catatan berantakan menjadi hasil yang rapi.
- Uji setiap ide: kalau tidak bisa dibuka dengan satu kalimat konkret yang bikin orang berhenti menggeser, ganti idenya.
- Janjikan hasil kerjanya, bukan kecanggihan AI. Hindari berita AI dan daftar prompt umum.
- Kalau memakai Excel, cukup langkah dasar atau rumus sederhana yang kamu yakin benar, seperti SUM, SUMIF, atau IF.
- Angka di dalam contoh harus disebut sebagai contoh. Jangan mengarang statistik, nama fitur, atau janji hasil pasti.
- Jangan membahas medis, hukum, pajak, investasi, politik, atau agama.
- Bahasa Indonesia santai tanpa singkatan. Judul maksimal 12 kata, jujur, tidak lebay.

TOPIK YANG SUDAH PERNAH DIBUAT (jangan diulang):
${semua.map((j) => `- ${j}`).join('\n')}

Keluarkan HANYA JSON:
{"ide":[{"kode":"${Object.keys(jatah).join('|')}","judul":"...","openingHook":"3-5 kata, maksimal 32 huruf","hook":"kalimat pertama 5-10 kata: kejadian, benda, atau hasil yang spesifik, bukan sapaan dan bukan diawali Sering atau Pernah","ringkasan":"2-3 kalimat: kenapa ribet, lalu langkah solusinya secara konkret","ctaTeks":"kalimat penutup ringan"}]}`);
    } catch (err) {
      console.warn(`⚠️ Ide baru gagal dibuat: ${err.message}`);
      continue;
    }
    const daftar = Array.isArray(hasil) ? hasil : hasil?.ide || [];
    for (const ide of daftar) {
      if (!ide?.judul || !ide?.ringkasan) continue;
      const slot = kosong.find((s) => s.pilar === ide.kode && !hasilIde.has(s.n));
      if (!slot) continue;
      if ([...judulLama, ...[...hasilIde.values()].map((i) => i.judul)].some((j) => mirip(j, ide.judul))) {
        console.log(`↩️ Ide dilewati karena mirip yang lama: ${ide.judul}`);
        continue;
      }
      const {kode, ...isi} = ide;
      hasilIde.set(slot.n, {...isi, pilar: PILAR[kode].split(':')[0]});
    }
  }
  return hasilIde;
}

/** Satu ide video promo untuk produk tertentu. Masalahnya bergilir, supaya promo harian tidak terasa sama. */
export async function buatIdePromo(tanyaAI, produk, judulLama) {
  const p = PRODUK[produk];
  const sudut = [0, 1, 2].map((i) => p.sudut[(hariKe() + i) % p.sudut.length]);
  const jadikanIde = (ide) => ({...ide, pilar: `Promo ${p.nama}`, promo: produk, outroMode: 'save', instruksiTambahan: arahanPromo(produk)});
  let galat;
  let cadangan;
  for (const masalah of sudut) {
    try {
      const h = await tanyaAI(`Kamu perencana konten akun @dibuatsimpel26. Penonton: ${PENONTON}.

Buat 1 ide video promosi yang jujur, 1 menit lebih.
MASALAH YANG DIANGKAT: ${masalah}.
${faktaProduk(produk)}

ATURAN:
- Judul membahas masalah penonton, bukan nama produk. Maksimal 12 kata, jujur, tidak lebay.
- Solusinya: satu tips yang berguna tanpa membeli, lalu contoh hasil dari ${p.nama}.
- Jangan menyebut harga, diskon, testimoni, jumlah pembeli, waktu yang dihemat, atau janji hasil pasti.
- Bahasa Indonesia santai tanpa singkatan.

JUDUL YANG SUDAH ADA (jangan diulang):
${judulLama.slice(-60).map((j) => `- ${j}`).join('\n')}

Keluarkan HANYA JSON:
{"judul":"...","openingHook":"2-4 kata tentang masalahnya, maksimal 26 huruf","hook":"kalimat pertama 5-10 kata: kejadian atau benda yang spesifik, bukan sapaan","ringkasan":"2-3 kalimat: masalah, tips, lalu hasil dari produknya","ctaTeks":"ajakan halus mengetik alamat yang tampil di layar"}`);
      const ide = Array.isArray(h) ? h[0] : h?.ide?.[0] || h;
      if (!ide?.judul || !ide?.ringkasan) throw new Error('Ide promo kosong');
      if (judulLama.some((j) => mirip(j, ide.judul))) {
        cadangan ||= ide;
        throw new Error(`Ide promo mirip judul lama: ${ide.judul}`);
      }
      return jadikanIde(ide);
    } catch (err) {
      galat = err;
      console.warn(`⚠️ ${err.message}`);
    }
  }
  if (cadangan) return jadikanIde(cadangan);
  throw galat;
}
