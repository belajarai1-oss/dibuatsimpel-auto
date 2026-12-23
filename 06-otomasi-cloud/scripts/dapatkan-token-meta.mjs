// Helper sekali jalan di laptop untuk mendapatkan token permanen Instagram Reels (Meta Graph API v24.0).
// KHUSUS untuk Instagram Reels @dibuatsimpel26 (tanpa Facebook Page posting).
// Menghasilkan 2 secret siap salin ke GitHub Secrets:
//   - META_PAGE_ACCESS_TOKEN  (Never-Expiring Page Token untuk publish IG Reels)
//   - INSTAGRAM_ACCOUNT_ID    (ID akun IG Profesional @dibuatsimpel26 yang tertaut ke Facebook Page)
//
// Cara pakai:
//   node 06-otomasi-cloud/scripts/dapatkan-token-meta.mjs
//
// Opsi tambahan:
//   --with-business   Tambahkan izin business_management (jika Page berada di Meta Business Portfolio)
//   --localhost       Gunakan redirect http://localhost:53683/callback
//   --explorer        Jalur cepat: tempel Short-Lived User Token dari Meta Graph API Explorer
//   --no-browser      Hanya cetak tautan OAuth tanpa membuka browser otomatis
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

const GRAPH_VER = 'v24.0';
const PORT = 53683;

muatEnvLokal();

const args = process.argv.slice(2);
const pakaiLocalhost = args.includes('--localhost');
const pakaiExplorer = args.includes('--explorer');
const pakaiBusiness = args.includes('--with-business');
const tanpaBrowser = args.includes('--no-browser');
const modeAuto = args.includes('--auto');

const REDIRECT_URI = pakaiLocalhost
  ? `http://localhost:${PORT}/callback`
  : process.env.META_REDIRECT_URI || WORKER_OAUTH_CALLBACK;

async function fetchJson(url, opsi) {
  const res = await fetch(url, opsi);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const errMsg = data?.error?.message || data?.error_description || `HTTP ${res.status}`;
    const errCode = data?.error?.code ? ` (code ${data.error.code})` : '';
    throw new Error(`${errMsg}${errCode}`);
  }
  return data;
}

async function main() {
  console.log('\n╔══════════════════════════════════════════════════════════════════════╗');
  console.log('║    HELPER TOKEN INSTAGRAM REELS (META GRAPH v24) — DIBUATSIMPEL     ║');
  console.log('╚══════════════════════════════════════════════════════════════════════╝');

  await pastikanKredensial([
    {
      env: 'META_APP_ID',
      petunjuk: 'Meta for Developers -> App Settings -> Basic -> App ID',
    },
    {
      env: 'META_APP_SECRET',
      petunjuk: 'Meta for Developers -> App Settings -> Basic -> App Secret (klik Show)',
    },
  ]);

  const APP_ID = process.env.META_APP_ID.trim();
  const APP_SECRET = process.env.META_APP_SECRET.trim();
  const CONFIG_ID = (process.env.META_CONFIG_ID || '').trim();

  let shortUserToken = (process.env.META_SHORT_USER_TOKEN || '').trim();

  if (pakaiExplorer) {
    console.log('\n⚡ Mode Graph API Explorer aktif.');
    console.log('   Buka: https://developers.facebook.com/tools/explorer/');
    console.log('   Pilih App kamu -> Generate Access Token dengan izin:');
    console.log('   pages_show_list, pages_read_engagement, instagram_basic, instagram_content_publish');
    if (!shortUserToken) {
      shortUserToken = await tanya('\n   Tempel User Access Token dari Graph API Explorer: ');
    }
    if (!shortUserToken) {
      console.error('⛔ Token kosong.');
      process.exit(1);
    }
  } else {
    const state = `meta_${crypto.randomBytes(12).toString('hex')}`;
    const defaultScopes = [
      'pages_show_list',
      'pages_read_engagement',
      'instagram_basic',
      'instagram_content_publish',
    ];
    if (pakaiBusiness) defaultScopes.push('business_management');
    const scopes = (process.env.META_SCOPES || defaultScopes.join(',')).trim();

    const authUrl = new URL(`https://www.facebook.com/${GRAPH_VER}/dialog/oauth`);
    authUrl.searchParams.set('client_id', APP_ID);
    authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('auth_type', 'rerequest');
    if (CONFIG_ID) {
      authUrl.searchParams.set('config_id', CONFIG_ID);
      authUrl.searchParams.set('override_default_response_type', 'true');
    } else {
      authUrl.searchParams.set('scope', scopes);
    }

    console.log(`\n📌 Redirect URI yang dipakai:\n   ${REDIRECT_URI}`);
    console.log('   (Pastikan URL ini sudah masuk di "Valid OAuth Redirect URIs" pada Meta App kamu.)');
    console.log('\n🔑 Tautan Login Meta (khusus Instagram Reels @dibuatsimpel26):\n');
    console.log(authUrl.toString());
    console.log('');

    if (!tanpaBrowser) {
      const dibuka = bukaBrowser(authUrl.toString());
      if (dibuka) {
        console.log('🌐 Membuka browser otomatis... Login -> pilih Page yang tertaut ke @dibuatsimpel26 -> klik Allow/Save.');
      }
    }

    const cb = await tungguCallbackOAuth({
      port: PORT,
      expectedState: state,
      namaPlatform: 'Meta (Instagram Reels)',
    });

    console.log(`\n🔄 Kode OAuth diterima (${cb.via}). Menukar menjadi User Access Token...`);
    const tokenUrl = new URL(`https://graph.facebook.com/${GRAPH_VER}/oauth/access_token`);
    tokenUrl.searchParams.set('client_id', APP_ID);
    tokenUrl.searchParams.set('client_secret', APP_SECRET);
    tokenUrl.searchParams.set('redirect_uri', REDIRECT_URI);
    tokenUrl.searchParams.set('code', cb.code);

    const shortData = await fetchJson(tokenUrl.toString());
    shortUserToken = shortData.access_token;
    if (!shortUserToken) throw new Error('Meta tidak mengembalikan access_token.');
  }

  console.log('🔄 Meningkatkan menjadi Long-Lived User Token (~60 hari)...');
  const exchangeUrl = new URL(`https://graph.facebook.com/${GRAPH_VER}/oauth/access_token`);
  exchangeUrl.searchParams.set('grant_type', 'fb_exchange_token');
  exchangeUrl.searchParams.set('client_id', APP_ID);
  exchangeUrl.searchParams.set('client_secret', APP_SECRET);
  exchangeUrl.searchParams.set('fb_exchange_token', shortUserToken);

  const longData = await fetchJson(exchangeUrl.toString());
  const longUserToken = longData.access_token;
  if (!longUserToken) throw new Error('Gagal mendapatkan Long-Lived User Token.');

  console.log('🔎 Mencari akun Instagram Profesional (@dibuatsimpel26) yang terhubung ke Page...');
  const pagesUrl = new URL(`https://graph.facebook.com/${GRAPH_VER}/me/accounts`);
  pagesUrl.searchParams.set(
    'fields',
    'id,name,access_token,instagram_business_account{id,username,name},connected_instagram_account{id,username,name}',
  );
  pagesUrl.searchParams.set('limit', '50');
  pagesUrl.searchParams.set('access_token', longUserToken);

  const pagesData = await fetchJson(pagesUrl.toString());
  let pages = Array.isArray(pagesData.data) ? pagesData.data : [];

  // Fallback: jika Page berada di Meta Business Portfolio, coba ambil dari /me/businesses
  if (pages.length === 0) {
    try {
      const bizUrl = new URL(`https://graph.facebook.com/${GRAPH_VER}/me/businesses`);
      bizUrl.searchParams.set(
        'fields',
        'id,name,owned_pages{id,name,access_token,instagram_business_account{id,username,name},connected_instagram_account{id,username,name}}',
      );
      bizUrl.searchParams.set('access_token', longUserToken);
      const bizData = await fetchJson(bizUrl.toString());
      for (const b of bizData.data || []) {
        for (const p of b.owned_pages?.data || []) {
          pages.push(p);
        }
      }
    } catch {
      // Abaikan jika tidak ada izin business_management
    }
  }

  if (pages.length === 0) {
    try {
      const dbgUrl = new URL(`https://graph.facebook.com/${GRAPH_VER}/debug_token`);
      dbgUrl.searchParams.set('input_token', longUserToken);
      dbgUrl.searchParams.set('access_token', `${APP_ID}|${APP_SECRET}`);
      const dbg = await fetchJson(dbgUrl.toString());
      console.error('\n🔍 Diagnostik Token User:', JSON.stringify({
        scopes: dbg.data?.scopes || [],
        granular_scopes: dbg.data?.granular_scopes || [],
      }, null, 2));
    } catch {}
    console.error('\n⛔ Daftar Facebook Page kosong (data: []).');
    console.error('   Alternatif PALING CEPAT (tanpa Facebook Page):');
    console.error('   Buka Meta App Dashboard -> Use cases -> Manage messaging & content on Instagram -> Customize');
    console.error('   -> klik "Generate token" untuk @dibuatsimpel26, lalu masukkan token IG... itu ke GitHub Secret INSTAGRAM_ACCESS_TOKEN!');
    process.exit(1);
  }

  let pageTerpilih = pages[0];
  if (pages.length > 1) {
    console.log('\n📄 Ditemukan lebih dari 1 Facebook Page:');
    pages.forEach((p, i) => {
      const ig = p.instagram_business_account || p.connected_instagram_account;
      const igInfo = ig ? `IG: @${ig.username || ig.id}` : 'IG belum tertaut';
      console.log(`   [${i + 1}] ${p.name} (ID: ${p.id}) — ${igInfo}`);
    });
    const idxDibuatSimpel = pages.findIndex((p) => {
      const ig = p.instagram_business_account || p.connected_instagram_account;
      return ig && /dibuatsimpel/i.test(`${ig.username || ''} ${p.name || ''}`);
    });
    const idxIgAda = pages.findIndex((p) => p.instagram_business_account || p.connected_instagram_account);
    const defaultIdx = idxDibuatSimpel >= 0 ? idxDibuatSimpel + 1 : idxIgAda >= 0 ? idxIgAda + 1 : 1;

    if (modeAuto) {
      pageTerpilih = pages[defaultIdx - 1];
      console.log(`🤖 Mode --auto memilih [${defaultIdx}] ${pageTerpilih.name}`);
    } else {
      const pilihan = await tanya(`\nPilih nomor Page yang tertaut ke @dibuatsimpel26 [1-${pages.length}] (default ${defaultIdx}): `);
      const idx = Math.max(0, Math.min(pages.length - 1, (Number(pilihan) || defaultIdx) - 1));
      pageTerpilih = pages[idx];
    }
  }

  const pageId = pageTerpilih.id;
  const pageToken = pageTerpilih.access_token;
  let igObj = pageTerpilih.instagram_business_account || pageTerpilih.connected_instagram_account || null;

  if (!igObj && pageToken) {
    try {
      const cekIgUrl = new URL(`https://graph.facebook.com/${GRAPH_VER}/${pageId}`);
      cekIgUrl.searchParams.set(
        'fields',
        'instagram_business_account{id,username,name},connected_instagram_account{id,username,name}',
      );
      cekIgUrl.searchParams.set('access_token', pageToken);
      const cekIg = await fetchJson(cekIgUrl.toString());
      igObj = cekIg.instagram_business_account || cekIg.connected_instagram_account || null;
    } catch {
      // Abaikan
    }
  }

  let infoMasaBerlaku = 'Tidak diketahui';
  let scopesAktif = [];
  try {
    const debugUrl = new URL(`https://graph.facebook.com/${GRAPH_VER}/debug_token`);
    debugUrl.searchParams.set('input_token', pageToken);
    debugUrl.searchParams.set('access_token', `${APP_ID}|${APP_SECRET}`);
    const dbg = await fetchJson(debugUrl.toString());
    const d = dbg.data || {};
    infoMasaBerlaku =
      d.expires_at === 0
        ? 'PERMANEN (never expires selama password & peran admin tidak berubah)'
        : new Date(d.expires_at * 1000).toISOString();
    scopesAktif = Array.isArray(d.scopes) ? d.scopes : [];
  } catch {
    // Abaikan
  }

  console.log('\n📋 Hasil Verifikasi Instagram Reels:');
  console.log(`   • Page Tautan    : ${pageTerpilih.name} (hanya penghubung, TIDAK diposting ke FB)`);
  console.log(
    `   • Akun Instagram : ${igObj ? `@${igObj.username || '-'} (ID: ${igObj.id})` : 'BELUM TERDETEKSI'}`,
  );
  console.log(`   • Masa Berlaku   : ${infoMasaBerlaku}`);
  if (scopesAktif.length > 0) {
    console.log(`   • Izin Aktif     : ${scopesAktif.join(', ')}`);
    const wajib = ['instagram_basic', 'instagram_content_publish'];
    const kurang = wajib.filter((s) => !scopesAktif.includes(s));
    if (kurang.length > 0) {
      console.log(`   ⚠️ Izin belum aktif: ${kurang.join(', ')} (cek Permissions di Meta App Dashboard).`);
    }
  }

  if (!igObj) {
    console.log('\n⚠️  Akun Instagram belum terbaca pada Page ini.');
    console.log('   Pastikan akun @dibuatsimpel26 sudah diubah ke Akun Profesional (Creator/Business)');
    console.log('   dan ditautkan ke Facebook Page di atas lewat Meta Accounts Center / Business Suite, lalu ulangi skrip ini.');
  }

  const simpan = modeAuto
    ? 'y'
    : await tanya('\n💾 Simpan hasil ini ke 06-otomasi-cloud/.env untuk tes lokal juga? (Y/n): ');
  if (!simpan || simpan.toLowerCase().startsWith('y')) {
    simpanKeEnvLokal({
      META_PAGE_ACCESS_TOKEN: pageToken,
      ...(igObj?.id ? {INSTAGRAM_ACCOUNT_ID: igObj.id} : {}),
    });
    console.log('✅ Tersimpan ke 06-otomasi-cloud/.env');
  }

  cetakRingkasanSecrets('TOKEN INSTAGRAM REELS (@dibuatsimpel26) BERHASIL!', [
    {
      nama: 'META_PAGE_ACCESS_TOKEN',
      nilai: pageToken,
      catatan: infoMasaBerlaku,
    },
    {
      nama: 'INSTAGRAM_ACCOUNT_ID',
      nilai: igObj?.id || '',
      catatan: igObj
        ? `Akun IG: @${igObj.username || igObj.id} (sistem hanya upload IG Reels, tanpa FB Page)`
        : 'Tautkan dulu IG Profesional @dibuatsimpel26 ke FB Page lalu jalankan ulang skrip ini',
    },
  ]);
}

main().catch((err) => {
  console.error(`\n⛔ Gagal mengambil token Instagram/Meta: ${err.message}`);
  process.exit(1);
});
