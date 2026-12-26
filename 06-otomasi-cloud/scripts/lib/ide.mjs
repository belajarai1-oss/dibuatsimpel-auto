// Membuat ide baru yang tidak mengulang topik lama.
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

// Arah konten: 05-lynkid-dan-konten/arah-konten-2027.md
export const PENONTON = 'admin toko online, admin kantor kecil, dan pemilik usaha yang mengurus catatannya sendiri di Indonesia, awam teknologi';

const PILAR = {
  admin: 'Kerjaan admin beres: rekap penjualan, stok barang, kas, tagihan, laporan ke atasan, notulen, arsip, dan jadwal, memakai Excel atau Google Sheets dan AI gratis',
  chat: 'Balas chat pelanggan: tawar-menawar, keluhan, retur, tagihan yang belum dibayar, dan pesanan yang belum jelas',
  salah: 'Kesalahan umum admin dan cara benarnya, termasuk salah memakai AI atau Excel dan membocorkan data pelanggan',
  banding: 'Banding A atau B untuk kerjaan admin: pilih sesuai kebutuhan',
  promo: 'Rekap penjualan harian yang masih dihitung manual, dibereskan dengan satu lembar rekap di Excel',
};

// Satu putaran = 10 video. Memakai nomor episode, jadi tetap seimbang saat jatah harian turun.
const URUTAN = ['promo', 'admin', 'chat', 'admin', 'salah', 'admin', 'banding', 'admin', 'chat', 'salah'];

/** Slot promo menjadi video admin biasa selama produk gratisnya belum terpasang di Lynk.id. */
export const pilarUntuk = (nomor, promoAktif) => {
  const p = URUTAN[nomor % 10];
  return p === 'promo' && !promoAktif ? 'admin' : p;
};

const arahanPromo = {
  outroMode: 'save',
  instruksiTambahan:
    'Isi video tetap berguna tanpa mengunduh apa pun. Di scene terakhir dan di caption, sebutkan dengan halus bahwa lembar rekap penjualan harian gratis ada di link bio. Jangan sebut produk berbayar atau harga.',
};

/**
 * @param {(prompt: string) => Promise<any>} tanyaAI
 * @param {number[]} nomor nomor episode yang butuh ide
 * @param {string[]} judulLama semua judul yang pernah dibuat
 * @param {{promoAktif?: boolean}} [opsi]
 * @returns {Promise<Map<number, any>>} ide per nomor episode
 */
export async function buatIdeBaru(tanyaAI, nomor, judulLama, {promoAktif = false} = {}) {
  const hasilIde = new Map();
  for (let putaran = 0; putaran < 3 && hasilIde.size < nomor.length; putaran++) {
    const kosong = nomor.filter((n) => !hasilIde.has(n)).map((n) => ({n, pilar: pilarUntuk(n, promoAktif)}));
    const jatah = {};
    for (const {pilar} of kosong) jatah[pilar] = (jatah[pilar] || 0) + 1;
    const semua = [...judulLama, ...[...hasilIde.values()].map((i) => i.judul)];
    let hasil;
    try {
      hasil = await tanyaAI(`Kamu perencana konten akun @dibuatsimpel26 (video pendek: kerjaan admin yang ribet dibuat simpel). Penonton: ${PENONTON}.

Buat ide video BARU. Setiap ide berangkat dari satu masalah kerja harian yang spesifik dan berbeda, dengan satu solusi yang bisa langsung ditiru dalam 45 detik.

JUMLAH PER KODE:
${Object.entries(jatah).map(([k, j]) => `- "${k}": ${j + 2} ide. ${PILAR[k]}.`).join('\n')}

ATURAN:
- Setiap ide harus berbeda MASALAH dan berbeda SOLUSI, bukan judul lama yang diganti kata-katanya.
- Tunjukkan keadaan sebelum dan sesudah: catatan berantakan menjadi hasil yang rapi.
- Janjikan hasil kerjanya, bukan kecanggihan AI. Hindari berita AI dan daftar prompt umum.
- Kalau memakai Excel, cukup langkah dasar atau rumus sederhana yang kamu yakin benar, seperti SUM, SUMIF, atau IF.
- Angka di dalam contoh harus disebut sebagai contoh. Jangan mengarang statistik, nama fitur, atau janji hasil pasti.
- Jangan membahas medis, hukum, pajak, investasi, politik, atau agama.
- Bahasa Indonesia santai tanpa singkatan. Judul maksimal 12 kata, jujur, tidak lebay.

TOPIK YANG SUDAH PERNAH DIBUAT (jangan diulang):
${semua.map((j) => `- ${j}`).join('\n')}

Keluarkan HANYA JSON:
{"ide":[{"kode":"${Object.keys(jatah).join('|')}","judul":"...","openingHook":"3-5 kata, maksimal 32 huruf","hook":"kalimat pembuka yang menyebut masalahnya","ringkasan":"2-3 kalimat: kenapa ribet, lalu langkah solusinya secara konkret","ctaTeks":"kalimat penutup ringan"}]}`);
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
      hasilIde.set(slot.n, {...isi, pilar: PILAR[kode].split(':')[0], ...(kode === 'promo' ? arahanPromo : {})});
    }
  }
  return hasilIde;
}
