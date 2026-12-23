// Upload resmi ke TikTok lewat TikTok Content Posting API v2 (100% gratis).
// Mode default: INBOX (masuk ke Draft/Inbox aplikasi TikTok di HP — langsung jalan via Sandbox tanpa audit app).
// Setelah app TikTok Developer lolos audit produksi, ubah TIKTOK_PUBLISH_MODE=DIRECT untuk langsung tayang publik.
import fs from 'node:fs';

async function ambilTokenTikTok() {
  if (process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET && process.env.TIKTOK_REFRESH_TOKEN) {
    const body = new URLSearchParams({
      client_key: process.env.TIKTOK_CLIENT_KEY,
      client_secret: process.env.TIKTOK_CLIENT_SECRET,
      grant_type: 'refresh_token',
      refresh_token: process.env.TIKTOK_REFRESH_TOKEN,
    });
    const res = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body,
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.access_token) {
      const rotasi = Boolean(data.refresh_token && data.refresh_token !== process.env.TIKTOK_REFRESH_TOKEN);
      if (rotasi) {
        console.warn('⚠️ TikTok merotasi refresh_token. Jika upload berikutnya gagal, jalankan ulang dapatkan-token-tiktok.mjs.');
      }
      return {accessToken: data.access_token, rotasi};
    }
    if (!process.env.TIKTOK_ACCESS_TOKEN) {
      throw new Error(`TikTok refresh token gagal: ${data.error_description || data.error || res.status}`);
    }
  }
  if (process.env.TIKTOK_ACCESS_TOKEN) {
    return {accessToken: process.env.TIKTOK_ACCESS_TOKEN, rotasi: false};
  }
  return null;
}

export async function uploadTikTok({fileVideo, caption}) {
  const tokenInfo = await ambilTokenTikTok();
  if (!tokenInfo?.accessToken) {
    return {
      status: 'BELUM_DIATUR',
      pesan: 'Secret TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET / TIKTOK_REFRESH_TOKEN belum diisi.',
    };
  }
  const accessToken = tokenInfo.accessToken;

  const videoBuf = fs.readFileSync(fileVideo);
  const ukuran = videoBuf.length;
  const modeDirect = (process.env.TIKTOK_PUBLISH_MODE || 'INBOX').toUpperCase() === 'DIRECT';

  const endpoint = modeDirect
    ? 'https://open.tiktokapis.com/v2/post/publish/video/init/'
    : 'https://open.tiktokapis.com/v2/post/publish/inbox/video/init/';

  const payload = modeDirect
    ? {
        post_info: {
          title: caption.slice(0, 2200),
          privacy_level: 'PUBLIC_TO_EVERYONE',
          disable_duet: false,
          disable_comment: false,
          disable_stitch: false,
        },
        source_info: {
          source: 'FILE_UPLOAD',
          video_size: ukuran,
          chunk_size: ukuran,
          total_chunk_count: 1,
        },
      }
    : {
        source_info: {
          source: 'FILE_UPLOAD',
          video_size: ukuran,
          chunk_size: ukuran,
          total_chunk_count: 1,
        },
      };

  const initRes = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify(payload),
  });
  const initData = await initRes.json().catch(() => ({}));
  if (!initRes.ok || initData?.error?.code !== 'ok') {
    throw new Error(`TikTok init gagal: ${initData?.error?.message || initRes.status}`);
  }

  const uploadUrl = initData?.data?.upload_url;
  const publishId = initData?.data?.publish_id;
  if (!uploadUrl) throw new Error('TikTok tidak mengembalikan upload_url.');

  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Length': String(ukuran),
      'Content-Range': `bytes 0-${ukuran - 1}/${ukuran}`,
    },
    body: videoBuf,
  });

  if (!putRes.ok) {
    const errText = await putRes.text().catch(() => '');
    throw new Error(`TikTok upload MP4 gagal (${putRes.status}): ${errText.slice(0, 250)}`);
  }

  const catatanRotasi = tokenInfo.rotasi
    ? ' (Catatan: TikTok merotasi refresh_token; jika upload berikutnya gagal, jalankan ulang dapatkan-token-tiktok.mjs)'
    : '';

  return {
    status: 'BERHASIL',
    id: publishId,
    url: 'https://www.tiktok.com/@dibuatsimpel26',
    pesan:
      (modeDirect
        ? 'TikTok langsung tayang publik'
        : 'Terkirim ke Inbox/Draft TikTok di HP (tinggal tempel caption & tap Post)') + catatanRotasi,
  };
}
