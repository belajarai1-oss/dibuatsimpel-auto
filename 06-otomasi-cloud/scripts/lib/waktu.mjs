// Utilitas zona waktu WIB (Asia/Jakarta, UTC+7) tanpa library eksternal.

const OFFSET_WIB_MS = 7 * 60 * 60 * 1000;
const NAMA_HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export function sekarangWIB(baseDate = new Date()) {
  const wib = new Date(baseDate.getTime() + OFFSET_WIB_MS);
  return {
    tahun: wib.getUTCFullYear(),
    bulan: wib.getUTCMonth() + 1,
    tanggal: wib.getUTCDate(),
    jam: wib.getUTCHours(),
    menit: wib.getUTCMinutes(),
    hariKode: NAMA_HARI[wib.getUTCDay()],
    tanggalISO: `${wib.getUTCFullYear()}-${String(wib.getUTCMonth() + 1).padStart(2, '0')}-${String(wib.getUTCDate()).padStart(2, '0')}`,
  };
}

/**
 * Menghitung timestamp jadwal tayang jam 12:00 WIB (atau jam lain dari konfigurasi).
 * Jika waktu saat ini sudah melewati atau kurang dari 10 menit sebelum jam tayang hari ini,
 * otomatis geser ke besok pada jam tayang yang sama.
 */
export function hitungJadwalTayangWIB(jamTayang = '12:00', tanggalTargetISO = null) {
  const [jamStr, menitStr = '0'] = jamTayang.split(':');
  const jam = Number(jamStr);
  const menit = Number(menitStr);
  const kini = new Date();

  let target;
  if (tanggalTargetISO) {
    const [y, m, d] = tanggalTargetISO.split('-').map(Number);
    target = new Date(Date.UTC(y, m - 1, d, jam, menit, 0) - OFFSET_WIB_MS);
  } else {
    const w = sekarangWIB(kini);
    target = new Date(Date.UTC(w.tahun, w.bulan - 1, w.tanggal, jam, menit, 0) - OFFSET_WIB_MS);
  }

  const batasMinimal = new Date(kini.getTime() + 10 * 60 * 1000);
  if (!tanggalTargetISO && target < batasMinimal) {
    target = new Date(target.getTime() + 24 * 60 * 60 * 1000);
  }

  const wTarget = sekarangWIB(target);
  return {
    date: target,
    isoUTC: target.toISOString(),
    unixSeconds: Math.floor(target.getTime() / 1000),
    tanggalWIB: wTarget.tanggalISO,
    labelWIB: `${wTarget.hariKode}, ${wTarget.tanggalISO} pukul ${jamTayang} WIB`,
  };
}
