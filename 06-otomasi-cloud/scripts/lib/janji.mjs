// Penjaga janji kosong: tidak ada yang mengirim DM atau berkas ke penonton, jadi naskah tidak boleh menjanjikannya.
const JANJI = [
  // "komen SIMPEL", "tulis komentar SIMPEL"
  /\b(?:[Kk]omen|[Kk]omentar)\w*\s+(?:\w+\s+){0,2}["“'‘]?[A-Z]{4,}\b/,
  /\b[Kk]etik\s+["“'‘]?[A-Z]{4,}["”'’]?\s+di\s+(?:kolom\s+)?komentar/,
  // "nanti aku kirimkan ke DM", "kukirim filenya"
  /\b(?:(?:aku|saya|kami)\s+(?:akan\s+|bakal\s+)?|ku)(?:kirimkan|kirimin|kirim|(?:bagikan|kasih|share)\s+(?:\w+\s+)?(?:catatan|file|berkas|panduan|template|link|tautan))\w*/i,
  /\b(?:ke|lewat|via|cek|kirim|minta)\s+DM\b/i,
  // "kalau mau catatannya, boleh komen"
  /\bmau\s+(?:\w+\s+)?(?:catatan|file|berkas|panduan|template|contoh|rumus)\w*[^.!]{0,40}\b(?:komen|komentar|DM)\b/i,
];

export const cariJanji = (teks) => JANJI.map((r) => String(teks || '').match(r)?.[0]).find(Boolean) || '';

/** Yang diperiksa hanya bagian ajakan (2 kalimat terakhir, kartu penutup, caption). Isi video boleh membahas DM pelanggan. */
export function periksaJanji(storyboard, caption) {
  const akhir = storyboard.scenes.slice(-2);
  const kartu = storyboard.scenes.at(-1)?.card || {};
  for (const t of [akhir.map((s) => s.text).join(' '), kartu.promptLabel, kartu.dmTitle, kartu.dmBody, caption?.ig, caption?.tiktok]) {
    const temuan = cariJanji(t);
    if (temuan) throw new Error(`Penutup atau caption menjanjikan kiriman yang tidak ada ("${temuan}"). Ajak simpan video atau cerita di komentar saja, tanpa kata kunci dan tanpa janji mengirim apa pun`);
  }
}
