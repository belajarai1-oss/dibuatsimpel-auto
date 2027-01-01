// Aturan mutu naskah: hook sejak kalimat pertama, isi yang terus maju, dan penutup yang singkat.
// Pola umumnya dirangkum dari skill terbuka vyralcontent/content-skills (MIT) dan mohitagw15856/pm-claude-skills,
// lalu disesuaikan dengan suara @dibuatsimpel26. Ini menaikkan peluang ditonton, bukan jaminan viral.

/** Bentuk kalimat pertama bergilir, supaya pembuka video tidak selalu "Sering pusing ...?" */
const POLA_HOOK = [
  ['ADEGAN', 'mulai di tengah kejadian yang spesifik (waktu, orang, benda)', 'Jam lima sore, bos minta notulen rapat tadi.'],
  ['HASIL DULU', 'tunjukkan hasil akhirnya, caranya menyusul', 'Catatan acak ini jadi daftar tugas rapi.'],
  ['KESALAHAN', 'sebut satu kebiasaan spesifik yang bikin hasilnya jelek', 'Perintah sependek ini bikin AI menebak-nebak.'],
  ['BANDINGAN', 'dua cara untuk tugas yang sama, hasilnya beda', 'Dua perintah, tugasnya sama, hasilnya beda jauh.'],
  ['BERLAWANAN', 'fakta yang berlawanan dengan dugaan penonton, tetapi benar', 'Jawaban AI paling rapi justru perlu dicurigai.'],
  ['SATU KUNCI', 'satu kalimat atau satu langkah yang mengubah hasilnya', 'Tambahkan satu kalimat ini di akhir perintahmu.'],
];

export const polaHook = (nomor) => POLA_HOOK[nomor % POLA_HOOK.length];

export function panduanStruktur(nomor, panduanOutro) {
  const [nama, cara, contoh] = polaHook(nomor);
  return `2. STRUKTUR PENAHAN PENONTON (15–22 SCENE · TOTAL 115–175 KATA · 42–65 DETIK):
   Targetkan 115–155 kata (sweet spot organik 42–55 detik) atau hingga 175 kata bila contoh nyatanya butuh lebih panjang. Isi waktunya dengan contoh nyata, bukan mengulang.
   Penonton memutuskan lanjut atau geser dalam 1–3 detik. Tulis 3 calon kalimat pertama di "calonHook", pilih yang paling konkret dan mengandung kata kunci pencarian audiens, baru tulis naskahnya.
   - Scene 1 (HOOK, 5–10 kata, "card": null, "closeup"): pakai pola ${nama}: ${cara}. Contoh nada (jangan disalin): "${contoh}" Sebut benda atau kejadian nyata. DILARANG menyapa (halo, hai, teman-teman), memperkenalkan video, atau membuka dengan "Sering", "Pernah", "Masih", "Pusing", "Capek", "Bingung", "Malas", "Apakah".
   - Scene 2 (TARUHAN): akibatnya kalau dibiarkan, atau detail yang bikin penonton merasa "ini aku". Jangan mengulang isi scene 1 dengan kata lain.
   - Scene 3 (INTIP HASIL, wajib pakai kartu): perlihatkan hasil akhir atau sebelum-sesudahnya dengan "card_comparison" atau layar contoh, supaya penonton tahu apa yang ditunggu.
   - Scene 4–5 (KENAPA CARA BIASA GAGAL): satu penyebab, dengan contoh singkat.
   - Scene 6–11 (CARA): langkah bertahap memakai "card_steps" (activeIndex 0 → 1 → 2) dan 2 scene "zoom_computer" berisi contoh yang bisa langsung ditiru ("screen_gemini" kalau mengetik pesan ke AI, "screen_sheet" kalau di Excel atau Google Sheets). Isi contohnya lengkap, bukan potongan.
   - Scene 11–12 (PENGAIT 1): satu kalimat yang membuka rasa ingin tahu baru dan dimulai dengan "Tapi", "Ternyata", "Masalahnya", atau "Justru". Scene berikutnya WAJIB langsung menjawabnya.
   - Scene 12–16 (NAIK SATU TINGKAT): contoh kedua yang berbeda, atau satu trik tambahan yang membuat hasilnya lebih pas. Pakai kartu baru.
   - Scene 16–17 (PENGAIT 2): satu lagi kalimat seperti Pengait 1 dengan kata pembuka yang berbeda. Cocok untuk pengingat mengecek hasil AI atau menghapus data pribadi, langsung dijelaskan di scene berikutnya.
   - Scene 18–21 (HASIL): keadaan sesudahnya secara konkret, lalu satu kalimat pelajaran yang gampang diingat.
   - Scene terakhir (PENUTUP, 5–12 kata): satu ajakan saja yang menyambung ke kejadian di scene 1, lalu selesai. Untuk video non-promo, prioritaskan pertanyaan pilihan super mudah dijawab 1 kata/angka di komentar (atau simpan + pertanyaan singkat) agar memicu diskusi alami. Pakai lagi satu kata penting dari scene 1 atau 2. Jangan menambah salam, terima kasih, atau harapan.
     ${panduanOutro}
   - Hubungkan antar-scene dengan sebab-akibat ("tapi", "jadi", "makanya"), bukan daftar yang berdiri sendiri. Setiap scene harus membawa informasi baru. Kalau kalimatnya bisa dihapus tanpa ada yang hilang, hapus.
   - DILARANG kalimat pengisi: "semoga membantu", "semoga bermanfaat", "sangat membantu", "cara sederhana ini", "lebih produktif", "jauh lebih tenang", "dalam sekejap", "pekerjaan jadi lebih mudah".`;
}

const SAPAAN = /^\W*(?:halo|hai|hi|hey|hello|selamat (?:pagi|siang|sore|malam|datang)|teman-teman|guys|kembali lagi|di video ini|kali ini|hari ini (?:aku|kita|saya)|aku mau|kita (?:akan )?bahas)\b/i;
const PEMBUKA_UMUM = /^\W*(?:sering|pernah|masih|pusing|capek|lelah|bingung|malas|apakah|kamu (?:sering|pernah|masih))\b/i;
const PENGISI = /semoga (?:membantu|bermanfaat|berguna)|sangat membantu|cara (?:sederhana|simpel|mudah) ini|lebih produktif|jauh lebih tenang|(?:dalam )?sekejap|pekerjaan(?:mu| kamu)? (?:jadi|menjadi) lebih (?:mudah|ringan)|terima kasih sudah/i;
const PENGAIT = /^\W*(?:tapi|tetapi|ternyata|masalahnya|justru|padahal|sayangnya|namun)\b/i;
const AJAKAN = /\b(?:simpan|bookmark)\b[^.?!]*\bvideo\b|\bdi (?:kolom )?komentar\b/i;
// Sweet spot organik akun @dibuatsimpel26 adalah 42–55 detik (~110–155 kata), tetap kompatibel hingga ~185 kata untuk naskah panjang
export const KATA_MIN = 110;
const jumlahKata = (t) => String(t).split(/\s+/).filter(Boolean).length;
const UMUM = new Set('yang untuk dengan tanpa kamu kami kita saya video simpan buat dulu biar nanti bisa akan sudah belum tidak bukan lebih juga satu dari pada atau tapi kalau karena jadi saja lagi sama coba tulis komentar cerita ketik alamat layar browser'.split(' '));
const kataPenting = (t) =>
  String(t).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
    .map((k) => (k.length > 5 ? k.replace(/(nya|mu|ku)$/, '') : k))
    .filter((k) => (k.length > 3 || k === 'ai' || k === 'bos') && !UMUM.has(k));

/** Daftar kekurangan mutu. Kosong berarti lolos. */
export function kekuranganNaskah(storyboard, {promo = false, menit = 1} = {}) {
  const s = storyboard.scenes;
  const kurang = [];
  const awal = s[0]?.text || '';
  if (SAPAAN.test(awal)) kurang.push(`kalimat pertama masih menyapa atau memperkenalkan video: "${awal}"`);
  else if (PEMBUKA_UMUM.test(awal)) kurang.push(`kalimat pertama terlalu umum: "${awal}". Mulai dari kejadian, benda, atau hasil yang spesifik`);
  if (jumlahKata(awal) > 11) kurang.push(`kalimat pertama ${jumlahKata(awal)} kata, paling banyak 10`);
  if (!s.slice(0, 4).some((x) => x.card)) kurang.push('hasilnya belum diperlihatkan di scene 3');
  const pengait = s.slice(6, -2).filter((x) => PENGAIT.test(x.text)).length;
  if (pengait < 2) kurang.push(`pengait di tengah baru ${pengait}, harus 2 (sekitar scene 11 dan 16), kalimatnya dimulai dengan "Tapi", "Ternyata", "Masalahnya", atau "Justru"`);
  for (const x of s) {
    const kena = x.text.match(PENGISI);
    if (kena) kurang.push(`ada kalimat pengisi "${kena[0]}": "${x.text}"`);
    if (jumlahKata(x.text) > 14) kurang.push(`kalimat terlalu panjang: "${x.text}"`);
  }
  const total = jumlahKata(s.map((x) => x.text).join(' '));
  if (total < KATA_MIN * menit * (menit > 1 ? 0.85 : 1)) kurang.push(`naskah baru ${total} kata, terlalu singkat. Tambah contoh nyata minimal ${KATA_MIN} kata (target 115–155 kata)`);
  if (total > 200 * menit) kurang.push(`naskah ${total} kata, kepanjangan. Target 115–175 kata`);
  const ajakan = s.slice(0, -1).find((x) => AJAKAN.test(x.text));
  if (ajakan) kurang.push(`ajakan muncul sebelum penutup: "${ajakan.text}"`);
  const akhir = s.at(-1)?.text || '';
  if (jumlahKata(akhir) > 14) kurang.push('kalimat penutup terlalu panjang, paling banyak 12 kata');
  if (!promo) {
    const depan = new Set(kataPenting([s[0]?.text, s[1]?.text, storyboard.opening?.hookText].join(' ')));
    if (!kataPenting(akhir).some((k) => depan.has(k))) kurang.push('penutup belum menyambung ke pembuka. Pakai lagi satu kata penting dari scene 1 atau 2');
  }
  return kurang;
}

/** Percobaan terakhir dilonggarkan, supaya soal gaya bahasa tidak membuat video hari itu kosong. */
export function periksaMutu(storyboard, {promo = false, longgar = false, menit = 1} = {}) {
  const kurang = kekuranganNaskah(storyboard, {promo, menit});
  if (!kurang.length) return;
  if (longgar) return console.warn(`⚠️ Naskah tetap dipakai walau: ${kurang.join('; ')}`);
  throw new Error(kurang.slice(0, 5).join('; '));
}
