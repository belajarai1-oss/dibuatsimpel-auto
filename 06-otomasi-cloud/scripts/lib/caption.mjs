// Pembuat caption santai, jujur, rendah hati, dan ramah algoritma FYP (komentar / simpan alami)
// khusus untuk Instagram Reels & TikTok (@dibuatsimpel26).

export function buatCaptionDefault({
  judul,
  hook = '',
  ringkasan = '',
  ctaKeyword = 'SIMPEL',
  outroMode = 'save',
}) {
  const kw = String(ctaKeyword || 'SIMPEL').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'SIMPEL';
  const mode = ['save', 'community', 'keyword'].includes(outroMode) ? outroMode : 'save';

  const kalimatAkhir =
    mode === 'keyword'
      ? `Kalau mau catatan lengkapnya (gratis), boleh komen "${kw}" ya atau cek di bio lynk.id/dibuatsimpel.`
      : mode === 'community'
        ? `Kamu paling sering pakai AI buat bantu kerjaan apa? Cerita di komentar ya, nanti aku buatkan versi simpelnya.`
        : `Simpan dulu video ini biar nanti pas lagi butuh tinggal langsung praktik.`;

  const pembuka = (hook || judul || 'Satu cara simpel biar pakai AI gratis makin terasa manfaatnya.').trim();
  const isi = (
    ringkasan ||
    'Enggak perlu langsung langganan mahal — cukup rapikan satu kebiasaan kecil ini biar hasil AI lebih sesuai kebutuhan sehari-hari.'
  ).trim();

  const ig = [
    pembuka,
    '',
    isi,
    '',
    kalimatAkhir,
    '',
    '#dibuatsimpel #dibuatsimpel26 #tipsai #aigratis #belajarai #produktivitas #carapakaiai',
  ]
    .join('\n')
    .slice(0, 2200);

  const tiktok = [
    pembuka,
    kalimatAkhir,
    '#dibuatsimpel #tipsai #aigratis #belajarai #produktivitas',
  ]
    .join(' ')
    .slice(0, 2200);

  return {ig, tiktok, ctaKeyword: kw, outroMode: mode};
}

export function rapikanCaption(captionObj, fallbackMeta) {
  const def = buatCaptionDefault(fallbackMeta);
  if (!captionObj || typeof captionObj !== 'object') return def;
  return {
    ig: String(captionObj.ig || def.ig).trim().slice(0, 2200),
    tiktok: String(captionObj.tiktok || def.tiktok).trim().slice(0, 2200),
    ctaKeyword: String(captionObj.ctaKeyword || def.ctaKeyword).toUpperCase(),
    outroMode: ['save', 'community', 'keyword'].includes(captionObj.outroMode)
      ? captionObj.outroMode
      : def.outroMode,
  };
}
