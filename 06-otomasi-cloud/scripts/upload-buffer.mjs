// Menayangkan video ke TikTok & Instagram Reels lewat Buffer (https://developers.buffer.com).
// Dipakai otomatis kalau secret BUFFER_API_KEY terisi. Kalau kosong, otomasi memakai jalur lama.
//
// Catatan: repo & log GitHub Actions ini publik, jadi jangan mencetak nama akun lain atau isi kunci API.
import fs from 'node:fs';
import path from 'node:path';

const API = 'https://api.buffer.com';
const API_UNGGAH = 'https://uploads.buffer.com/uploads';
const BATAS_SEKALI_KIRIM = 100 * 1024 * 1024;
const NAMA_LAYANAN = {instagram: 'Instagram', tiktok: 'TikTok'};

const jeda = (ms) => new Promise((r) => setTimeout(r, ms));

export const bufferAktif = () => Boolean((process.env.BUFFER_API_KEY || '').trim());
const kunci = () => process.env.BUFFER_API_KEY.trim();

async function graphql(query, variables = {}) {
  const res = await fetch(API, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Authorization: `Bearer ${kunci()}`},
    body: JSON.stringify({query, variables}),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status === 403) {
    throw new Error('Buffer menolak kunci API. Buat kunci baru, lalu perbarui secret BUFFER_API_KEY.');
  }
  if (!res.ok || data.errors?.length) {
    throw new Error(`Buffer: ${data.errors?.[0]?.message || `HTTP ${res.status}`}`);
  }
  return data.data;
}

/** Cari channel TikTok & Instagram milik akun ini saja, supaya tidak salah kirim ke akun lain di Buffer yang sama. */
export async function cariChannelBuffer(namaAkun) {
  const cocok = String(namaAkun || '').replace(/^@/, '').toLowerCase();
  if (!cocok) throw new Error('Nama akun untuk Buffer belum diatur di antrean-jadwal.json.');
  const {account} = await graphql('query { account { organizations { id } } }');
  const hasil = {};
  for (const org of account?.organizations || []) {
    const {channels} = await graphql(
      `query Channel($organizationId: OrganizationId!) {
        channels(input: {organizationId: $organizationId}) {
          id name displayName service type externalLink isDisconnected isLocked
        }
      }`,
      {organizationId: org.id},
    );
    for (const ch of channels || []) {
      const tautan = String(ch.externalLink || '').toLowerCase().split(/[/?#]/).map((s) => s.replace(/^@/, ''));
      const nama = [ch.name, ch.displayName].map((s) => String(s || '').replace(/^@/, '').toLowerCase());
      if (!NAMA_LAYANAN[ch.service] || ![...nama, ...tautan].includes(cocok)) continue;
      hasil[ch.service] ||= {...ch, organizationId: org.id};
    }
  }
  return hasil;
}

export async function unggahVideoKeBuffer(fileVideo, organizationId) {
  const isi = fs.readFileSync(fileVideo);
  if (isi.length > BATAS_SEKALI_KIRIM) throw new Error('Video lebih dari 100 MB, terlalu besar untuk sekali kirim ke Buffer.');
  const b64 = (s) => Buffer.from(s).toString('base64');
  const res = await fetch(API_UNGGAH, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${kunci()}`,
      'Tus-Resumable': '1.0.0',
      'Content-Type': 'application/offset+octet-stream',
      'Upload-Length': String(isi.length),
      'Upload-Metadata': `filename ${b64(path.basename(fileVideo))},organizationId ${b64(organizationId)}`,
    },
    body: isi,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 403) throw new Error('Kunci API Buffer belum punya izin mengunggah (assets:write).');
  if (!res.ok || !data.id || data.status !== 'ready') {
    throw new Error(`Unggah video ke Buffer gagal: ${data.error || data.status || `HTTP ${res.status}`}`);
  }
  return data.id;
}

const ambilPost = async (id) =>
  (
    await graphql(
      `query Post($id: PostId!) { post(input: {id: $id}) { id status externalLink error { message } } }`,
      {id},
    )
  ).post;

async function tungguTayang(id, {percobaan = 30, jedaMs = 10_000} = {}) {
  let post = null;
  for (let i = 0; i < percobaan; i++) {
    // Gangguan jaringan saat mengecek bukan berarti gagal tayang
    post = await ambilPost(id).catch(() => post);
    if (post?.status === 'sent' || post?.status === 'error') break;
    await jeda(jedaMs);
  }
  return post;
}

function jadikanHasil(id, post) {
  if (post?.status === 'sent') {
    return {status: 'BERHASIL', via: 'buffer', id, url: post.externalLink || null, pesan: 'Tayang otomatis lewat Buffer'};
  }
  if (post?.status === 'error') {
    return {status: 'GAGAL', via: 'buffer', pesan: `Buffer gagal menayangkan: ${post.error?.message || 'tanpa keterangan'}`};
  }
  return {
    status: 'DIPROSES',
    via: 'buffer',
    id,
    pesan: 'Sudah diterima Buffer, tapi belum ada kabar tayang. Cek lagi beberapa menit lagi.',
  };
}

/**
 * @param {object} o
 * @param {'instagram'|'tiktok'} o.platform
 * @param {object} o.channel hasil cariChannelBuffer()[platform]
 * @param {() => Promise<string>} o.ambilAssetId dipanggil hanya kalau memang perlu membuat post baru
 * @param {object|null} o.sebelumnya hasil percobaan sebelumnya, supaya tidak tayang dobel
 */
export async function uploadLewatBuffer({platform, channel, ambilAssetId, caption, labelAI = true, sebelumnya = null, opsiTunggu}) {
  if (sebelumnya?.status === 'DIPROSES' && sebelumnya.id) {
    const post = await ambilPost(sebelumnya.id);
    // Kalau ternyata gagal, dilaporkan dulu; percobaan berikutnya baru membuat post baru
    return jadikanHasil(post.id, post.status === 'error' ? post : await tungguTayang(post.id, opsiTunggu));
  }

  const nama = NAMA_LAYANAN[platform];
  if (channel.isDisconnected) throw new Error(`Sambungan ${nama} di Buffer terputus. Hubungkan ulang di Buffer.`);
  if (channel.isLocked) throw new Error(`Akun ${nama} terkunci di Buffer (biasanya karena batas paket).`);
  if (platform === 'instagram' && channel.type === 'profile') {
    throw new Error('Akun Instagram masih akun pribadi. Ubah ke Kreator atau Bisnis, lalu hubungkan ulang di Buffer.');
  }

  const input = {
    channelId: channel.id,
    text: caption.slice(0, 2200),
    schedulingType: 'automatic',
    mode: 'shareNow',
    aiAssisted: true,
    // Buffer tidak menerima gambar cover terpisah, jadi cover diambil dari detik ke-1 (judul pembuka)
    assets: [{video: {id: await ambilAssetId(), metadata: {thumbnailOffset: 1000}}}],
    metadata:
      platform === 'instagram'
        ? {instagram: {type: 'reel', shouldShareToFeed: true, isAiGenerated: labelAI}}
        : {tiktok: {isAiGenerated: labelAI}},
  };

  let createPost;
  try {
    ({createPost} = await graphql(
      `mutation Tayang($input: CreatePostInput!) {
        createPost(input: $input) {
          ... on PostActionSuccess { post { id status } }
          ... on MutationError { message }
        }
      }`,
      {input},
    ));
  } catch (err) {
    throw new Error(`${err.message} (Cek dulu di Buffer apakah videonya sudah masuk sebelum mencoba lagi.)`);
  }
  if (!createPost?.post?.id) throw new Error(`Buffer menolak ${nama}: ${createPost?.message || 'tanpa keterangan'}`);
  return jadikanHasil(createPost.post.id, await tungguTayang(createPost.post.id, opsiTunggu));
}
