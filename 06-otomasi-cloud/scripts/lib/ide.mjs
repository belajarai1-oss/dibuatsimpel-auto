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

const PILAR = [
  'Kerja kantor & administrasi',
  'Kuliah, sekolah & belajar',
  'Jualan & usaha kecil',
  'Chat, surat & komunikasi sehari-hari',
  'Urusan rumah, belanja & jadwal',
  'Kebiasaan pakai AI yang aman & hemat',
  'Kesalahan umum pakai AI + cara benarnya',
  'Banding A atau B: pilih sesuai kebutuhan',
];

/**
 * @param {(prompt: string) => Promise<any>} tanyaAI
 * @param {number} jumlah
 * @param {string[]} judulLama semua judul yang pernah dibuat
 */
export async function buatIdeBaru(tanyaAI, jumlah, judulLama) {
  const terpilih = [];
  for (let putaran = 0; putaran < 3 && terpilih.length < jumlah; putaran++) {
    const kurang = jumlah - terpilih.length;
    const semua = [...judulLama, ...terpilih.map((i) => i.judul)];
    let hasil;
    try {
      hasil = await tanyaAI(`Kamu perencana konten akun @dibuatsimpel26 (video pendek: hal ribet sehari-hari dibuat simpel dengan AI gratis). Penonton: pekerja, pelajar, dan pemilik usaha kecil di Indonesia yang awam teknologi.

Buat ${kurang + 4} ide video BARU. Setiap ide berangkat dari satu masalah harian yang spesifik dan berbeda, dengan satu solusi yang bisa langsung ditiru dalam 45 detik.

ATURAN:
- Sebar merata ke pilar ini: ${PILAR.join(' | ')}.
- Setiap ide harus berbeda MASALAH dan berbeda SOLUSI, bukan judul lama yang diganti kata-katanya.
- Jangan mengarang angka, statistik, harga, nama fitur, atau janji hasil pasti.
- Jangan membahas medis, hukum, investasi, politik, atau agama.
- Bahasa Indonesia santai tanpa singkatan. Judul maksimal 12 kata, jujur, tidak lebay.

TOPIK YANG SUDAH PERNAH DIBUAT (jangan diulang):
${semua.map((j) => `- ${j}`).join('\n')}

Keluarkan HANYA JSON:
{"ide":[{"pilar":"...","judul":"...","openingHook":"3-5 kata, maksimal 32 huruf","hook":"kalimat pembuka yang menyebut masalahnya","ringkasan":"2-3 kalimat: kenapa ribet, lalu langkah solusinya secara konkret","ctaTeks":"kalimat penutup ringan"}]}`);
    } catch (err) {
      console.warn(`⚠️ Ide baru gagal dibuat: ${err.message}`);
      continue;
    }
    const daftar = Array.isArray(hasil) ? hasil : hasil?.ide || [];
    for (const ide of daftar) {
      if (terpilih.length >= jumlah) break;
      if (!ide?.judul || !ide?.ringkasan) continue;
      if ([...judulLama, ...terpilih.map((i) => i.judul)].some((j) => mirip(j, ide.judul))) {
        console.log(`↩️ Ide dilewati karena mirip yang lama: ${ide.judul}`);
        continue;
      }
      terpilih.push(ide);
    }
  }
  return terpilih;
}
