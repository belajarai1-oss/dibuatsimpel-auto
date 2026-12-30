// Satu video promo produk per hari. Pengaturannya di antrean-jadwal.json: jadwal.promo = {aktif, jam, produk}.
// Fakta di sini harus sama dengan halaman jualan (05-lynkid-dan-konten/lynkid-admin-beres.md).
// Kalau harga di Lynk.id berubah, ubah `harga` di sini juga.
import {sekarangWIB} from './waktu.mjs';

const TOKO = 'lynk.id/dibuatsimpel';
// Link di bio TikTok belum bisa ditekan (follower belum cukup), jadi penonton diajak mengetik alamatnya.
const IG = '@dibuatsimpel26';

export const PRODUK = {
  'admin-beres': {
    nama: 'Paket Admin Beres',
    harga: 'Harga perkenalan Rp29.000 untuk 20 pembeli pertama, setelah itu Rp49.000.',
    syarat: 'Butuh laptop dan Microsoft Excel.',
    kartu: 'Excel kas, stok, dan laporan toko',
    fakta: [
      'Berkas Excel. Penjualan diisi satu baris per barang, lalu kas, sisa stok, untung, dan laporan mingguan terisi sendiri',
      'Belanja stok, biaya seperti listrik dan gaji, serta barang rusak tetap diisi sendiri di lembarnya',
      'Lembar BARANG menandai stok yang Menipis atau Habis',
      'Untung dihitung setelah harga modal, potongan toko online, biaya usaha, dan barang rusak',
      'Pembeli yang belum bayar dan barang retur bisa dicatat',
      'Lembar LAPORAN menyiapkan teks laporan mingguan yang tinggal disalin ke WhatsApp',
      'Ada rekap 12 bulan',
      'Isi paket: Excel kosong, Excel contoh toko, panduan bergambar 5 halaman, 3 instruksi AI, 20 contoh balasan chat',
      'Batasnya: 200 barang dan 3.000 baris penjualan, untuk satu orang yang mengisi, bukan aplikasi kasir, bukan laporan pajak',
    ],
    sudut: [
      'stok habis baru ketahuan waktu ada pesanan',
      'jualan ramai tetapi tidak tahu untungnya berapa',
      'laporan mingguan diketik ulang untuk atasan',
      'uang masuk dan keluar tercampur, saldo kas tidak jelas',
      'lupa siapa pembeli yang belum bayar',
      'potongan toko online tidak ikut dihitung',
      'catatan penjualan terpisah di buku, chat, dan kepala',
      'rekap akhir bulan dimulai dari nol',
    ],
    // Diambil dari Admin-Beres-CONTOH-TERISI.xlsx, jadi angkanya sama dengan yang diterima pembeli
    contoh: [
      {judul: 'Admin Beres: stok barang', kolom: ['Nama barang', 'Terjual', 'Sisa stok', 'Status'], baris: [['Kaos Hitam L', '33', '51', 'Aman'], ['Kemeja Flanel', '8', '17', 'Aman'], ['Celana Chino', '16', '6', 'Menipis'], ['Topi Baseball', '16', '29', 'Aman']], sel: 'D4'},
      {judul: 'Admin Beres: penjualan', kolom: ['Nama barang', 'Jumlah', 'Potongan', 'Untung'], baris: [['Topi Baseball', '2', '7.200', '40.800'], ['Celana Chino', '1', '12.700', '48.300'], ['Jaket Hoodie', '2', '0', '150.000']], sel: 'D2'},
      {judul: 'Admin Beres: laporan', kolom: ['Ringkasan', 'Minggu ini'], baris: [['Penjualan', '3.816.900'], ['Untung kotor', '1.522.900'], ['Biaya usaha', '664.000'], ['Barang rusak', '18.000'], ['Untung bersih', '840.900']], sel: 'B6'},
      {judul: 'Admin Beres: posisi kas', kolom: ['Posisi', 'Jumlah'], baris: [['Saldo kas', '11.279.200'], ['Belum dibayar', '175.000'], ['Nilai stok', '7.601.000']], sel: 'B2'},
    ],
  },
  'rekap-gratis': {
    nama: 'Rekap Penjualan Harian',
    harga: 'Gratis.',
    syarat: 'Paling nyaman dibuka di laptop dengan Microsoft Excel.',
    kartu: 'Excel rekap penjualan, gratis',
    fakta: [
      'Satu lembar Excel, muat 500 baris penjualan',
      'Isi tanggal, barang, jumlah, harga, dan cara bayar, lalu total hari itu langsung muncul',
      'Ada total 7 hari terakhir dan rincian tunai, transfer, QRIS, toko online, dan belum bayar',
      'Teks laporan harian tinggal disalin ke WhatsApp',
    ],
    sudut: [
      'menjumlah penjualan pakai kalkulator tiap malam',
      'total tunai dan QRIS tidak pernah dipisah',
      'laporan harian ke pemilik toko diketik manual',
    ],
    contoh: [
      {judul: 'Rekap Penjualan Harian', kolom: ['Laporan', 'Jumlah'], baris: [['Total penjualan', '130.000'], ['Barang terjual', '2'], ['Tunai', '0'], ['Transfer', '130.000']], sel: 'B2'},
    ],
  },
};

export const hariKe = (kini = new Date()) => Math.floor(Date.parse(sekarangWIB(kini).tanggalISO) / 86_400_000);

export const promoAktif = (antrean) => {
  const p = antrean.jadwal?.promo;
  return Boolean(p?.aktif && p.jam && (p.produk || []).some((id) => PRODUK[id]));
};

/** Produk bergantian setiap hari kalau yang terdaftar lebih dari satu. */
export function produkHariIni(antrean, kini = new Date()) {
  const daftar = antrean.jadwal.promo.produk.filter((id) => PRODUK[id]);
  return daftar[hariKe(kini) % daftar.length];
}

/** Bagian prompt berisi fakta produk, supaya AI tidak mengarang isi atau janji. */
export const faktaProduk = (id) => {
  const p = PRODUK[id];
  return `PRODUK YANG DIPROMOSIKAN: ${p.nama}
FAKTA (hanya ini yang boleh disebut tentang produknya):
${[...p.fakta, p.syarat].map((f) => `- ${f}`).join('\n')}`;
};

export const arahanPromo = (id) => {
  const p = PRODUK[id];
  return `Ini video promosi produk sendiri yang jujur dan tidak memaksa.
${faktaProduk(id)}
Susunan: masalahnya, satu tips singkat yang tetap berguna tanpa membeli, lalu perlihatkan hasil dari ${p.nama} dengan data contoh, lalu ajakan halus.
Sebut "${p.nama}" di dua atau tiga kalimat dan sebut bahwa ini berkas Excel. Kalimat terakhir mengajak mengetik alamat yang tampil di layar ke browser, contoh: "Ketik alamat di layar ini di browser kamu." Jangan mengeja alamatnya dan jangan menyebut bio atau link bio, juga di caption, karena link di bio TikTok belum bisa ditekan.
Untuk memperlihatkan isi produknya, pakai 1 atau 2 kartu "screen_sheet" yang disalin PERSIS dari pilihan ini (pilih yang cocok dengan kalimatnya, tambahkan "rumus":"" dan "callout" sendiri):
${p.contoh.map((c) => JSON.stringify({type: 'screen_sheet', ...c})).join('\n')}
Kalimat di scene itu harus cocok dengan angkanya. Tabel lain hanya boleh dipakai untuk tips, dan wajib berisi rumus.
JANGAN menyebut harga produk, diskon, jumlah pembeli, testimoni, jumlah waktu yang dihemat, kenaikan omzet, Google Sheets, WPS, atau pemakaian di HP.`;
};

const TERLARANG = [
  [/google sheets?|spreadsheet online|\bwps\b/i, 'produknya belum diuji di Google Sheets atau WPS'],
  [/terlaris|testimoni|best ?seller|sudah (di)?(pakai|beli) (oleh )?(banyak|ribuan|ratusan)|(ratusan|ribuan) (pembeli|pengguna|orang)/i, 'mengaku sudah banyak dipakai'],
  [/dijamin|pasti (untung|laku|naik|cuan|akurat|benar)|omzet (naik|meningkat)|100 ?%|garansi/i, 'menjanjikan hasil pasti'],
  [/diskon produk|harga promo|harga perkenalan|cuma (seharga|rp)|hanya rp/i, 'menyebut harga produk di dalam video'],
];

/** Melempar galat kalau naskah promo tidak menyebut produk atau berisi klaim yang tidak bisa dipertanggungjawabkan. */
export function periksaNaskahPromo(id, storyboard, caption) {
  const p = PRODUK[id];
  const suara = storyboard.scenes.map((s) => s.text).join(' ');
  if (!suara.toLowerCase().includes(p.nama.toLowerCase())) throw new Error(`Naskah promo belum menyebut "${p.nama}"`);
  if (!/excel/i.test(suara)) throw new Error('Naskah promo belum menyebut bahwa produknya berkas Excel');
  const tabel = storyboard.scenes.map((s) => s.card).filter((c) => c?.type === 'screen_sheet');
  const sama = (c) => p.contoh.some((x) => JSON.stringify([x.kolom, x.baris]) === JSON.stringify([c.kolom, c.baris]));
  if (!tabel.some(sama)) throw new Error('Naskah promo belum memperlihatkan contoh isi produk yang disalin persis dari pilihan');
  if (tabel.some((c) => !c.rumus && !sama(c))) throw new Error('Naskah promo memakai tabel tanpa rumus yang bukan contoh isi produk');
  const semua = [suara, JSON.stringify(storyboard.scenes.map((s) => s.card)), JSON.stringify(storyboard.cover), storyboard.opening.hookText, caption.ig, caption.tiktok].join(' ');
  for (const [pola, sebab] of TERLARANG) {
    const kena = semua.match(pola);
    if (kena) throw new Error(`Naskah promo ${sebab}: "${kena[0]}"`);
  }
  const bio = [suara, caption.ig, caption.tiktok].join(' ').match(/\b(?:link|tautan|cek|di)\s+(?:di\s+)?bio\b/i);
  if (bio) throw new Error(`Naskah promo menyebut "${bio[0]}", padahal link di bio TikTok belum bisa ditekan. Ajak mengetik alamat yang ada di layar`);
  if (!/\b(?:ketik|alamat)/i.test(storyboard.scenes.at(-1).text)) throw new Error('Kalimat terakhir naskah promo belum mengajak mengetik alamat yang ada di layar');
  if (id !== 'rekap-gratis' && /\bgratis\b/i.test(semua)) throw new Error('Naskah promo menyebut "gratis", padahal produknya berbayar');
}

/** Kartu penutup dan keterangan produk ditulis dari sini, bukan oleh AI. */
export const kartuPenutup = (id) => ({
  type: 'card_cta',
  variant: 'save',
  promptLabel: '🔎 KETIK DI BROWSER',
  dmTitle: TOKO,
  dmBody: `${PRODUK[id].nama}: ${PRODUK[id].kartu}`,
});

export function captionPromo(id, caption) {
  const p = PRODUK[id];
  const info = `${p.nama} (buatan kami sendiri). ${p.harga} ${p.syarat} Ketik ${TOKO} di browser, atau tekan link di bio Instagram ${IG}.`;
  // Keterangan produk ditaruh sebelum tagar
  const sisipkan = (teks, pemisah) => {
    const i = teks.search(/#\w/);
    return (i < 0 ? [teks, info] : [teks.slice(0, i), info, teks.slice(i)]).map((t) => t.trim()).filter(Boolean).join(pemisah).slice(0, 2200);
  };
  return {...caption, ig: sisipkan(caption.ig, '\n\n'), tiktok: sisipkan(caption.tiktok, '\n')};
}
