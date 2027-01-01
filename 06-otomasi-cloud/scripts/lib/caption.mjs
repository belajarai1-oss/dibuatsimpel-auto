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
  const mode = ['save', 'community'].includes(outroMode) ? outroMode : 'save';

  const kalimatAkhir =
    mode === 'community'
      ? `Kamu sendiri biasanya pakai cara apa? Tulis singkat di komentar ya, nanti kita bahas bareng!`
      : `Simpan dulu biar nanti tinggal praktik — kamu paling sering pakai buat kerjaan apa? Tulis di komentar ya!`;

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
    '#dibuatsimpel #carapakaiai #tipsai #aigratis #tipskerja',
  ]
    .join('\n')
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
    outroMode: ['save', 'community'].includes(captionObj.outroMode)
      ? captionObj.outroMode
      : def.outroMode,
  };
}
