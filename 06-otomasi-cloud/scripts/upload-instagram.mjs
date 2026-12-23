// Upload resmi ke Instagram Reels lewat Meta / Instagram Graph API v24.0 (100% gratis).
// Mendukung OTOMATIS 2 jenis token Meta:
//   1. Page Access Token via Facebook Login (diawali "EAA...") -> graph.facebook.com (permanen)
//   2. Instagram User Access Token via Instagram Login (diawali "IG...") -> graph.instagram.com (tanpa Facebook Page)
// Membutuhkan URL MP4 & Cover 4:5 publik (disediakan otomatis oleh GitHub Release di render-video.mjs).
const GRAPH_VER = 'v24.0';
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

export async function uploadInstagram({videoUrl, coverUrl = null, caption}) {
  const token = (process.env.INSTAGRAM_ACCESS_TOKEN || process.env.META_PAGE_ACCESS_TOKEN || '').trim();
  let igId = (process.env.INSTAGRAM_ACCOUNT_ID || '').trim();
  if (!token) {
    return {
      status: 'BELUM_DIATUR',
      pesan: 'Secret META_PAGE_ACCESS_TOKEN / INSTAGRAM_ACCESS_TOKEN belum diisi.',
    };
  }
  if (!videoUrl) {
    throw new Error('Instagram API butuh URL video MP4 publik (videoUrl kosong).');
  }

  const isIgLogin = token.startsWith('IG');
  const host = isIgLogin ? 'https://graph.instagram.com' : 'https://graph.facebook.com';

  // Jika pakai Instagram Login token dan INSTAGRAM_ACCOUNT_ID kosong / "me", ambil user_id otomatis
  if (!igId || igId.toLowerCase() === 'me') {
    if (!isIgLogin) {
      return {
        status: 'BELUM_DIATUR',
        pesan: 'Secret INSTAGRAM_ACCOUNT_ID belum diisi.',
      };
    }
    const meRes = await fetch(
      `${host}/${GRAPH_VER}/me?fields=user_id,username&access_token=${encodeURIComponent(token)}`,
    );
    const meData = await meRes.json().catch(() => ({}));
    if (!meRes.ok || (!meData.user_id && !meData.id)) {
      throw new Error(`IG /me gagal: ${meData?.error?.message || meRes.status}`);
    }
    igId = String(meData.user_id || meData.id);
  }

  // Langkah 1: Buat media container Reels (+ cover 4:5-safe otomatis bila tersedia)
  const createParams = new URLSearchParams({
    media_type: 'REELS',
    video_url: videoUrl,
    caption: caption.slice(0, 2200),
    share_to_feed: 'true',
    access_token: token,
  });
  if (coverUrl) createParams.set('cover_url', coverUrl);

  const createRes = await fetch(`${host}/${GRAPH_VER}/${igId}/media?${createParams}`, {
    method: 'POST',
  });
  const createData = await createRes.json().catch(() => ({}));
  if (!createRes.ok || !createData.id) {
    throw new Error(`IG create container gagal: ${createData?.error?.message || createRes.status}`);
  }

  const creationId = createData.id;

  // Langkah 2: Tunggu Instagram selesai mengunduh & memproses video (maks ~4 menit)
  let siap = false;
  for (let i = 0; i < 48; i++) {
    await tunggu(5000);
    const cekRes = await fetch(
      `${host}/${GRAPH_VER}/${creationId}?fields=status_code,status&access_token=${encodeURIComponent(token)}`,
    );
    const cekData = await cekRes.json().catch(() => ({}));
    if (cekData.status_code === 'FINISHED') {
      siap = true;
      break;
    }
    if (cekData.status_code === 'ERROR' || cekData.status_code === 'EXPIRED') {
      throw new Error(`IG gagal memproses video: ${cekData.status || cekData.status_code}`);
    }
  }
  if (!siap) throw new Error('IG timeout menunggu proses video.');

  // Langkah 3: Publish Reels
  const pubParams = new URLSearchParams({
    creation_id: creationId,
    access_token: token,
  });
  const pubRes = await fetch(`${host}/${GRAPH_VER}/${igId}/media_publish?${pubParams}`, {
    method: 'POST',
  });
  const pubData = await pubRes.json().catch(() => ({}));
  if (!pubRes.ok || !pubData.id) {
    throw new Error(`IG publish gagal: ${pubData?.error?.message || pubRes.status}`);
  }

  let permalink = 'https://www.instagram.com/dibuatsimpel26/';
  try {
    const pRes = await fetch(
      `${host}/${GRAPH_VER}/${pubData.id}?fields=permalink&access_token=${encodeURIComponent(token)}`,
    );
    const pData = await pRes.json().catch(() => ({}));
    if (pRes.ok && pData.permalink) permalink = pData.permalink;
  } catch {
    // Abaikan jika gagal ambil permalink
  }

  return {
    status: 'BERHASIL',
    id: pubData.id,
    url: permalink,
    pesan: coverUrl ? 'IG Reels berhasil tayang + cover 4:5 terpasang' : 'IG Reels berhasil tayang',
  };
}
