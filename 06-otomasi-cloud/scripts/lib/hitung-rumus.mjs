/**
 * Penghitung rumus kecil untuk kartu tabel. Angka di video dihitung di sini, bukan dipercayakan ke AI.
 * Rumus yang tidak dikenal menghasilkan undefined, dan kartunya tidak dipakai.
 */
class TidakBisa extends Error {}
const batal = () => {
  throw new TidakBisa();
};

/** "Rp12.500" -> 12500, "10%" -> 0.1, "Buku" -> "Buku" */
export function nilaiSel(teks) {
  const t = String(teks ?? '').trim();
  const m = /^(-?)(?:Rp\s?)?(-?)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(%?)$/i.exec(t);
  if (!m) return t;
  const n = Number(`${m[3].replace(/\./g, '')}.${m[4] || 0}`) * (m[1] || m[2] ? -1 : 1);
  return m[5] ? n / 100 : n;
}

const angka = (v) => (typeof v === 'number' ? v : v === '' ? 0 : typeof v === 'boolean' ? Number(v) : batal());
const teksDari = (v) => (typeof v === 'number' ? String(v).replace('.', ',') : String(v));
const rata = (args) => args.flatMap((a) => (Array.isArray(a) ? a.flat() : [a]));
const hanyaAngka = (args) => rata(args).filter((v) => typeof v === 'number');
const satu = (v) => (Array.isArray(v) ? batal() : v);

function banding(a, op, b) {
  if (typeof a !== typeof b) {
    if (a === '' && typeof b === 'number') a = 0;
    else if (b === '' && typeof a === 'number') b = 0;
    else if (op === '=') return false;
    else if (op === '<>') return true;
    else batal();
  }
  if (typeof a === 'string') [a, b] = [a.toLowerCase(), b.toLowerCase()];
  return {'=': a === b, '<>': a !== b, '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b}[op];
}

function cocok(syarat) {
  if (typeof syarat === 'number') return (v) => v === syarat;
  const [, op, isi] = /^(<=|>=|<>|<|>|=)?(.*)$/.exec(String(syarat));
  if (/[*?]/.test(isi)) batal();
  const banding2 = nilaiSel(isi);
  return (v) => (typeof v === typeof banding2 ? banding(v, op || '=', banding2) : op === '<>');
}

function jumlahIf([rentang, syarat, hasil]) {
  if (!Array.isArray(rentang)) batal();
  const uji = cocok(satu(syarat));
  const sumber = (hasil || rentang).flat();
  return rentang.flat().flatMap((v, i) => (uji(v) && typeof sumber[i] === 'number' ? [sumber[i]] : []));
}

const jumlah = (arr) => arr.reduce((a, b) => a + b, 0);
const bagi = (a, b) => (b === 0 ? batal() : a / b);

const FUNGSI = {
  SUM: (a) => jumlah(hanyaAngka(a)),
  AVERAGE: (a) => bagi(jumlah(hanyaAngka(a)), hanyaAngka(a).length),
  MIN: (a) => Math.min(...(hanyaAngka(a).length ? hanyaAngka(a) : [0])),
  MAX: (a) => Math.max(...(hanyaAngka(a).length ? hanyaAngka(a) : [0])),
  COUNT: (a) => hanyaAngka(a).length,
  COUNTA: (a) => rata(a).filter((v) => v !== '').length,
  COUNTIF: ([r, s]) => (Array.isArray(r) ? r.flat().filter(cocok(satu(s))).length : batal()),
  SUMIF: (a) => jumlah(jumlahIf(a)),
  AVERAGEIF: (a) => bagi(jumlah(jumlahIf(a)), jumlahIf(a).length),
  ROUND: ([n, d = 0]) => Math.round(angka(satu(n)) * 10 ** d) / 10 ** d,
  AND: (a) => rata(a).every(Boolean),
  OR: (a) => rata(a).some(Boolean),
  TRIM: ([t]) => teksDari(satu(t)).trim().replace(/ +/g, ' '),
  UPPER: ([t]) => teksDari(satu(t)).toUpperCase(),
  LOWER: ([t]) => teksDari(satu(t)).toLowerCase(),
  PROPER: ([t]) => teksDari(satu(t)).toLowerCase().replace(/(^|[^a-z])([a-z])/g, (_, a, b) => a + b.toUpperCase()),
  LEFT: ([t, n = 1]) => teksDari(satu(t)).slice(0, n),
  RIGHT: ([t, n = 1]) => (n ? teksDari(satu(t)).slice(-n) : ''),
  MID: ([t, a, n]) => teksDari(satu(t)).slice(a - 1, a - 1 + n),
  LEN: ([t]) => teksDari(satu(t)).length,
  CONCATENATE: (a) => rata(a).map(teksDari).join(''),
  VLOOKUP: ([cari, tabel, kolom, mirip]) => {
    if (!Array.isArray(tabel) || (mirip !== false && mirip !== 0)) batal();
    const baris = tabel.find((r) => banding(r[0], '=', satu(cari)));
    return baris && kolom >= 1 && kolom <= baris.length ? baris[kolom - 1] : batal();
  },
};

function pecah(rumus) {
  const isi = rumus.slice(1);
  const desimalKoma = isi.includes(';') || !isi.includes('(');
  const pola = new RegExp(
    `\\s*(?:("[^"]*")|(\\$?[A-Z]{1,2}\\$?\\d+)(?![A-Z0-9(])|([A-Z]+)|(\\d+(?:${desimalKoma ? '[.,]' : '\\.'}\\d+)?)|(<=|>=|<>|[-+*/&=<>();,:%^]))`,
    'iy',
  );
  const hasil = [];
  const teks = isi.trimEnd();
  while (pola.lastIndex < teks.length) {
    const m = pola.exec(teks);
    if (!m) batal();
    if (m[1]) hasil.push({j: 'teks', v: m[1].slice(1, -1)});
    else if (m[2]) hasil.push({j: 'sel', v: m[2].toUpperCase()});
    else if (m[3]) hasil.push({j: 'nama', v: m[3].toUpperCase()});
    else if (m[4]) hasil.push({j: 'angka', v: Number(m[4].replace(',', '.'))});
    else hasil.push({j: m[5], v: m[5]});
  }
  return hasil;
}

function hitung(rumus, kisi, geser, tujuan) {
  const tok = pecah(rumus);
  let i = 0;
  const lihat = (...j) => j.includes(tok[i]?.j);
  const ambil = (j) => (tok[i]?.j === j ? tok[i++] : batal());
  const posisi = (ref) => {
    const [, k, kunci, b] = /^\$?([A-Z]+)(\$?)(\d+)$/.exec(ref);
    if (k.length > 1) batal();
    return [k.charCodeAt(0) - 65, Number(b) - 1 + (kunci ? 0 : geser)];
  };
  const isiSel = ([k, b]) => {
    // Di luar tabel, atau menunjuk kotaknya sendiri (melingkar)
    if (k >= kisi[0].length || b < 0 || b >= kisi.length || (k === tujuan[0] && b === tujuan[1])) batal();
    return b === 0 ? kisi[0][k] : nilaiSel(kisi[b][k]);
  };

  function dasar() {
    const t = tok[i++] || batal();
    if (t.j === 'angka' || t.j === 'teks') return t.v;
    if (t.j === '-') return -angka(satu(dasar()));
    if (t.j === '(') {
      const v = ungkapan();
      ambil(')');
      return v;
    }
    if (t.j === 'sel') {
      const a = posisi(t.v);
      if (!lihat(':')) return isiSel(a);
      i++;
      const b = posisi(ambil('sel').v);
      if (b[0] < a[0] || b[1] < a[1]) batal();
      return Array.from({length: b[1] - a[1] + 1}, (_, r) => Array.from({length: b[0] - a[0] + 1}, (_, c) => isiSel([a[0] + c, a[1] + r])));
    }
    if (t.j !== 'nama') batal();
    if (!lihat('(') && (t.v === 'TRUE' || t.v === 'FALSE')) return t.v === 'TRUE';
    ambil('(');
    const args = [];
    if (!lihat(')')) {
      args.push(ungkapan());
      while (lihat(';', ',')) {
        i++;
        args.push(ungkapan());
      }
    }
    ambil(')');
    if (t.v === 'IF') return args.length === 3 ? satu(satu(args[0]) ? args[1] : args[2]) : batal();
    return Object.hasOwn(FUNGSI, t.v) ? FUNGSI[t.v](args) : batal();
  }
  const persen = () => {
    let v = dasar();
    while (lihat('%')) {
      i++;
      v = angka(satu(v)) / 100;
    }
    return v;
  };
  const tingkat = (lanjut, ops, kerja) => () => {
    let kiri = lanjut();
    while (lihat(...ops)) {
      const op = tok[i++].j;
      kiri = kerja(satu(kiri), op, satu(lanjut()));
    }
    return kiri;
  };
  const kali = tingkat(persen, ['*', '/'], (a, op, b) => (op === '*' ? angka(a) * angka(b) : bagi(angka(a), angka(b))));
  const tambah = tingkat(kali, ['+', '-'], (a, op, b) => (op === '+' ? angka(a) + angka(b) : angka(a) - angka(b)));
  const gabung = tingkat(tambah, ['&'], (a, _, b) => teksDari(a) + teksDari(b));
  const ungkapan = tingkat(gabung, ['=', '<>', '<', '>', '<=', '>='], banding);

  const v = satu(ungkapan());
  if (i < tok.length || (typeof v === 'number' && !Number.isFinite(v))) batal();
  return v;
}

/** Tulis hasil dengan gaya angka yang sudah dipakai di tabel (Rp, titik ribuan, persen). */
function tulis(v, semula, kolom, semua) {
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'string') return v;
  const contoh = [semula, ...kolom].find((s) => typeof nilaiSel(s) === 'number' && s) || '';
  const persen = contoh.endsWith('%');
  const n = Math.round((persen ? v * 100 : v) * 100) / 100;
  const [utuh, pecahan] = String(Math.abs(n)).split('.');
  const bertitik = /^Rp/i.test(contoh) || semua.some((s) => /\d\.\d{3}/.test(s)) || !semua.some((s) => /^\d{4,}$/.test(s));
  const badan = (bertitik ? utuh.replace(/\B(?=(\d{3})+$)/g, '.') : utuh) + (pecahan ? `,${pecahan}` : '');
  return `${n < 0 ? '-' : ''}${/^Rp\s/i.test(contoh) ? 'Rp ' : /^Rp/i.test(contoh) ? 'Rp' : ''}${badan}${persen ? '%' : ''}`;
}

/**
 * Hitung kotak `sel` (dan kotak sekolom kalau rumusnya memang disalin ke bawah), lalu kembalikan baris yang benar.
 * undefined = rumusnya tidak bisa dipastikan benar.
 */
export function betulkanTabel({kolom, baris, sel, rumus}) {
  const k = sel.charCodeAt(0) - 65;
  const b = Number(sel.slice(1)) - 1;
  const kisi = [kolom, ...baris.map((r) => [...r])];
  const semula = kisi.map((r) => [...r]);
  const acuan = rumus.replace(/"[^"]*"/g, '').toUpperCase().match(/\$?[A-Z]{1,2}\$?\d+/g) || [];
  const bergerak = acuan.filter((r) => !/\$\d+$/.test(r));
  const disalin = bergerak.length > 0 && bergerak.every((r) => Number(/\d+$/.exec(r)[0]) - 1 === b);
  const kolomAcuan = bergerak.map((r) => r.replace('$', '').charCodeAt(0) - 65);
  const sekolom = semula.slice(1).map((r) => r[k]);
  const semua = semula.slice(1).flat();
  try {
    for (let r = 1; r < kisi.length; r++) {
      if (r !== b && (!disalin || [k, ...kolomAcuan].some((c) => semula[r][c] === ''))) continue;
      kisi[r][k] = tulis(hitung(rumus, semula, r - b, [k, r]), semula[r][k], sekolom, semua);
    }
  } catch (e) {
    if (e instanceof TidakBisa) return undefined;
    throw e;
  }
  return kisi.slice(1);
}
