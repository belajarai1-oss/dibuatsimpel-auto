// Helper sekali jalan di laptop untuk mendapatkan token OAuth v2 TikTok (Content Posting API).
// KHUSUS untuk akun @dibuatsimpel26 (mode default INBOX -> Draft HP via Sandbox).
// Menghasilkan 4 secret siap salin ke GitHub Secrets:
//   - TIKTOK_CLIENT_KEY
//   - TIKTOK_CLIENT_SECRET
//   - TIKTOK_REFRESH_TOKEN  (berlaku ~365 hari; dipakai cloud untuk menukar access_token otomatis)
//   - TIKTOK_PUBLISH_MODE   (default: INBOX -> masuk Draft/Inbox HP tanpa perlu audit produksi)
//
// Cara pakai:
//   node 06-otomasi-cloud/scripts/dapatkan-token-tiktok.mjs
//
// Opsi tambahan:
//   --direct       Sertakan scope video.publish (jika Direct Post sudah lolos audit produksi)
//   --pkce         Gunakan PKCE (S256) jika konfigurasi app mewajibkan PKCE
//   --minimal      Hanya minta scope video.upload (tanpa user.info.basic)
//   --no-browser   Hanya cetak tautan OAuth tanpa membuka browser otomatis
import crypto from 'node:crypto';
import {
  WORKER_OAUTH_CALLBACK,
  bukaBrowser,
  cetakRingkasanSecrets,
  muatEnvLokal,
  pastikanKredensial,
  simpanKeEnvLokal,
  tanya,
  tungguCallbackOAuth,
} from './lib/oauth-helper.mjs';

const PORT = 53684;

muatEnvLokal();

const args = process.argv.slice(2);
const modeDirect = args.includes('--direct');
const pakaiPkce = args.includes('--pkce');
const modeMinimal = args.includes('--minimal');
const tanpaBrowser = args.includes('--no-browser');
const modeAuto = args.includes('--auto');

const REDIRECT_URI = (process.env.TIKTOK_REDIRECT_URI || WORKER_OAUTH_CALLBACK).trim();

function buatPkce() {
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  return {verifier, challenge};
}

function formatHari(detik) {
  if (!detik || !Number.isFinite(Number(detik))) return '-';
  const d = Number(detik);
  if (d >= 86400) return `${Math.round(d / 86400)} hari`;
  return `${Math.round(d / 3600)} jam`;
}

async function main() {
  console.log('\n╔══════════════════════════════════════════════════════════════════════╗');
  console.log('║     HELPER TOKEN TIKTOK (CONTENT POSTING API v2) — DIBUATSIMPEL     ║');
  console.log('╚══════════════════════════════════════════════════════════════════════╝');

  await pastikanKredensial([
    {
      env: 'TIKTOK_CLIENT_KEY',
      petunjuk: 'TikTok for Developers -> App kamu (Sandbox/Production) -> Client key',
    },
    {
      env: 'TIKTOK_CLIENT_SECRET',
      petunjuk: 'TikTok for Developers -> App kamu (Sandbox/Production) -> Client secret',
    },
  ]);

  const CLIENT_KEY = process.env.TIKTOK_CLIENT_KEY.trim();
  const CLIENT_SECRET = process.env.TIKTOK_CLIENT_SECRET.trim();

  const defaultScopes = modeMinimal
    ? ['video.upload']
    : modeDirect
      ? ['user.info.basic', 'video.upload', 'video.publish']
      : ['user.info.basic', 'video.upload'];

  const scopes = (process.env.TIKTOK_SCOPES || defaultScopes.join(',')).trim();
  const state = `tiktok_${crypto.randomBytes(12).toString('hex')}`;
  const pkce = pakaiPkce ? buatPkce() : null;

  const authUrl = new URL('https://www.tiktok.com/v2/auth/authorize/');
  authUrl.searchParams.set('client_key', CLIENT_KEY);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', scopes);
  authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
  authUrl.searchParams.set('state', state);
  if (pkce) {
    authUrl.searchParams.set('code_challenge', pkce.challenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
  }

  console.log(`\n📌 Redirect URI yang dipakai:\n   ${REDIRECT_URI}`);
  console.log(`📌 Scope yang diminta : ${scopes}`);
  if (pakaiPkce) console.log('📌 Mode PKCE          : Aktif (S256)');
  console.log('   (Pastikan Redirect URI di atas sama persis di TikTok Portal -> Login Kit -> Web Redirect URI,');
  console.log('    dan bila memakai Sandbox, akun TikTok @dibuatsimpel26 sudah masuk di "Target Users".)');
  console.log('\n🔑 Tautan Login TikTok:\n');
  console.log(authUrl.toString());
  console.log('');

  if (!tanpaBrowser) {
    const dibuka = bukaBrowser(authUrl.toString());
    if (dibuka) {
      console.log('🌐 Membuka browser otomatis... Login akun TikTok @dibuatsimpel26 -> klik Authorize / Continue.');
    }
  }

  const cb = await tungguCallbackOAuth({
    port: PORT,
    expectedState: state,
    namaPlatform: 'TikTok',
  });

  console.log(`\n🔄 Kode OAuth diterima (${cb.via}). Menukar menjadi Access Token & Refresh Token...`);

  const body = new URLSearchParams({
    client_key: CLIENT_KEY,
    client_secret: CLIENT_SECRET,
    code: cb.code,
    grant_type: 'authorization_code',
    redirect_uri: REDIRECT_URI,
  });
  if (pkce) body.set('code_verifier', pkce.verifier);

  const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Cache-Control': 'no-cache',
    },
    body,
  });
  const tokenData = await tokenRes.json().catch(() => ({}));

  if (!tokenRes.ok || tokenData.error || !tokenData.access_token) {
    const err = tokenData.error_description || tokenData.error || `HTTP ${tokenRes.status}`;
    const logId = tokenData.log_id ? ` [log_id: ${tokenData.log_id}]` : '';
    throw new Error(`Tukar token TikTok gagal: ${err}${logId}`);
  }

  const accessToken = tokenData.access_token;
  const refreshToken = tokenData.refresh_token || '';
  const scopeDiberikan = tokenData.scope || scopes;

  let infoAkun = tokenData.open_id ? `open_id: ${tokenData.open_id}` : '-';
  if (scopeDiberikan.includes('user.info.basic')) {
    try {
      const uRes = await fetch('https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,username', {
        headers: {Authorization: `Bearer ${accessToken}`},
      });
      const uData = await uRes.json().catch(() => ({}));
      const u = uData?.data?.user;
      if (u) {
        const handle = u.username ? `@${u.username}` : '';
        infoAkun = `${u.display_name || '-'} ${handle} (open_id: ${u.open_id || tokenData.open_id})`.trim();
      }
    } catch {
      // Abaikan
    }
  }

  let infoCreator = '';
  try {
    const cRes = await fetch('https://open.tiktokapis.com/v2/post/publish/creator_info/query/', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: '{}',
    });
    const cData = await cRes.json().catch(() => ({}));
    if (cRes.ok && cData?.data?.creator_username) {
      infoCreator = `@${cData.data.creator_username} (maks durasi: ${cData.data.max_video_post_duration_sec || '-'} detik)`;
    }
  } catch {
    // Abaikan
  }

  console.log('\n📋 Hasil Verifikasi TikTok:');
  console.log(`   • Akun TikTok         : ${infoAkun}`);
  if (infoCreator) console.log(`   • Creator Posting API : ${infoCreator}`);
  console.log(`   • Izin Aktif          : ${scopeDiberikan}`);
  console.log(`   • Access Token aktif  : ${formatHari(tokenData.expires_in)}`);
  console.log(`   • Refresh Token aktif : ${formatHari(tokenData.refresh_expires_in)}`);

  const publishMode = modeDirect && scopeDiberikan.includes('video.publish') ? 'DIRECT' : 'INBOX';

  const simpan = modeAuto
    ? 'y'
    : await tanya('\n💾 Simpan hasil ini ke 06-otomasi-cloud/.env untuk tes lokal juga? (Y/n): ');
  if (!simpan || simpan.toLowerCase().startsWith('y')) {
    simpanKeEnvLokal({
      TIKTOK_CLIENT_KEY: CLIENT_KEY,
      TIKTOK_CLIENT_SECRET: CLIENT_SECRET,
      ...(refreshToken ? {TIKTOK_REFRESH_TOKEN: refreshToken} : {}),
      TIKTOK_ACCESS_TOKEN: accessToken,
      TIKTOK_PUBLISH_MODE: publishMode,
    });
    console.log('✅ Tersimpan ke 06-otomasi-cloud/.env');
  }

  cetakRingkasanSecrets('TOKEN TIKTOK (@dibuatsimpel26) BERHASIL!', [
    {
      nama: 'TIKTOK_CLIENT_KEY',
      nilai: CLIENT_KEY,
    },
    {
      nama: 'TIKTOK_CLIENT_SECRET',
      nilai: CLIENT_SECRET,
    },
    {
      nama: 'TIKTOK_REFRESH_TOKEN',
      nilai: refreshToken,
      catatan: refreshToken
        ? `Berlaku ${formatHari(tokenData.refresh_expires_in)} (otomatis tukar access_token saat upload di cloud)`
        : 'TikTok tidak mengembalikan refresh_token — gunakan TIKTOK_ACCESS_TOKEN sementara',
    },
    {
      nama: 'TIKTOK_PUBLISH_MODE',
      nilai: publishMode,
      catatan:
        publishMode === 'INBOX'
          ? 'Masuk Inbox/Draft TikTok di HP jam 12:00 WIB (langsung jalan via Sandbox tanpa audit app)'
          : 'Langsung tayang publik (pastikan app sudah lolos audit TikTok)',
    },
  ]);
}

main().catch((err) => {
  console.error(`\n⛔ Gagal mengambil token TikTok: ${err.message}`);
  console.error('   Tips: jika error menyebut "code_challenge" / "PKCE", jalankan ulang dengan flag --pkce');
  console.error('   Tips: jika error "scope_not_authorized", pastikan Content Posting API aktif di TikTok Portal.');
  process.exit(1);
});
