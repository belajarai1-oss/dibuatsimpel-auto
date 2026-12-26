// Cloudflare Worker (100% Gratis, Online 24/7 walaupun laptop mati)
// Jembatan persetujuan Telegram HP + OAuth HTTPS Callback (/oauth/callback, /privacy, /terms)
// khusus untuk otomasi @dibuatsimpel26 (Instagram Reels & TikTok).

export interface Env {
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_CHAT_ID: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  GITHUB_TOKEN: string;
  GITHUB_REPO: string; // format: "belajarai1-oss/dibuatsimpel-auto"
  GITHUB_BRANCH?: string; // default: "main"
}

interface TelegramUpdate {
  message?: {
    chat: {id: number};
    text?: string;
  };
  callback_query?: {
    id: string;
    data?: string;
    message?: {
      chat: {id: number};
      message_id: number;
    };
  };
}

async function panggilTelegram(token: string, method: string, body: Record<string, unknown>) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body),
  });
  return res.json().catch(() => ({}));
}

async function picuWorkflowGitHub(
  env: Env,
  workflowFile: string,
  inputs: Record<string, string>,
): Promise<{ok: boolean; pesan: string}> {
  const ref = env.GITHUB_BRANCH || 'main';
  const url = `https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/${workflowFile}/dispatches`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'DibuatSimpel-Bot-Worker/1.0',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ref, inputs}),
  });
  if (res.status === 204 || res.ok) {
    return {ok: true, pesan: 'Workflow dipicu di GitHub Actions.'};
  }
  const err = await res.text().catch(() => '');
  return {ok: false, pesan: `GitHub API error (${res.status}): ${err.slice(0, 200)}`};
}

async function ambilStatusAntrean(env: Env): Promise<string> {
  const ref = env.GITHUB_BRANCH || 'main';
  const url = `https://api.github.com/repos/${env.GITHUB_REPO}/contents/06-otomasi-cloud/antrean-jadwal.json?ref=${encodeURIComponent(ref)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github.raw+json',
      'User-Agent': 'DibuatSimpel-Bot-Worker/1.0',
    },
  });
  if (!res.ok) return `⚠️ Tidak bisa membaca status antrean (${res.status}).`;
  const data = (await res.json()) as {
    jamTayangWIB?: string;
    jadwal?: {nomorBerikutnya?: number; hari?: string[]; platform?: string[]};
    pekerjaanAktif?: {
      slug?: string;
      judul?: string;
      status?: string;
      jadwalLabel?: string;
    } | null;
    riwayat?: Array<{slug?: string; judul?: string}>;
  };

  const aktif = data.pekerjaanAktif;
  const totalRiwayat = Array.isArray(data.riwayat) ? data.riwayat.length : 0;

  return [
    `📊 <b>STATUS OTOMASI @dibuatsimpel26</b>`,
    `🕛 Jam tayang harian: <b>${data.jamTayangWIB || '12:00'} WIB</b>`,
    `📱 Platform: <b>Instagram Reels &amp; TikTok</b>`,
    `🎞️ Nomor ide berikutnya: <b>DS-${String(data.jadwal?.nomorBerikutnya ?? 1).padStart(2, '0')}</b> (${(data.jadwal?.hari || []).join(', ')})`,
    `✅ Total tayang tercatat: <b>${totalRiwayat}</b>`,
    '',
    `<b>Sedang diproses:</b>`,
    aktif
      ? `• <code>${escHtml(aktif.slug || '-')}</code> — <b>${escHtml(aktif.status || '-')}</b>\n  ${escHtml(aktif.judul || '-')}\n  Jadwal: ${escHtml(aktif.jadwalLabel || '-')}`
      : '• Tidak ada pekerjaan aktif.',
  ].join('\n');
}

const MENU_UTAMA = [
  [{text: '🎬 Buat Storyboard Baru Sekarang', callback_data: 'baru:auto'}],
  [{text: '📊 Cek Status Antrean', callback_data: 'status:now'}],
];

function escHtml(teks: string): string {
  return teks
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function halamanInfoLegal(judul: string, isiHtml: string): Response {
  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escHtml(judul)} — DibuatSimpel (@dibuatsimpel26)</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 720px; margin: 40px auto; padding: 0 20px; line-height: 1.65; color: #0f172a; background: #f8fafc; }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 28px; }
    h1 { color: #0a1326; margin: 0 0 6px; }
    .meta { color: #0d9488; font-size: 14px; font-weight: 600; margin-bottom: 22px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${escHtml(judul)}</h1>
    <div class="meta">Aplikasi Otomasi Publikasi Konten Internal · dibuat simpel (@dibuatsimpel26)</div>
    ${isiHtml}
  </div>
</body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: {'Content-Type': 'text/html; charset=utf-8'},
  });
}

function tanganiOAuthCallback(url: URL): Response {
  const code = url.searchParams.get('code') || '';
  const state = url.searchParams.get('state') || '';
  const error = url.searchParams.get('error') || '';
  const errorDesc = url.searchParams.get('error_description') || url.searchParams.get('error_reason') || '';

  const headers = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  };

  if (!code && !error) {
    return new Response(
      `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>OAuth Callback — DibuatSimpel</title></head><body style="font-family:system-ui,sans-serif;max-width:600px;margin:48px auto;padding:0 20px"><h2>DibuatSimpel OAuth Callback</h2><p>Endpoint callback HTTPS aktif dan siap digunakan oleh skrip token lokal Instagram Reels (Meta) &amp; TikTok untuk @dibuatsimpel26.</p></body></html>`,
      {status: 200, headers},
    );
  }

  let portLokal: number | null = null;
  let namaPlatform = 'Platform';
  if (state.startsWith('meta_')) {
    portLokal = 53683;
    namaPlatform = 'Meta (Instagram Reels)';
  } else if (state.startsWith('tiktok_')) {
    portLokal = 53684;
    namaPlatform = 'TikTok';
  }

  const localUrl = portLokal ? `http://localhost:${portLokal}/callback?${url.searchParams.toString()}` : '';
  const fullCallbackUrl = url.toString();
  const safeLocalJson = JSON.stringify(localUrl).replace(/</g, '\\u003c');

  if (error) {
    const htmlError = `<!doctype html>
<html lang="id">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>OAuth Dibatalkan — DibuatSimpel</title></head>
<body style="font-family:system-ui,sans-serif;max-width:640px;margin:40px auto;padding:0 20px;line-height:1.6;color:#1f2937">
  <h2>❌ Persetujuan ${escHtml(namaPlatform)} Gagal / Dibatalkan</h2>
  <p><b>Error:</b> <code>${escHtml(error)}</code></p>
  ${errorDesc ? `<p><b>Detail:</b> ${escHtml(errorDesc)}</p>` : ''}
  <p>Silakan kembali ke terminal di laptop dan ulangi skripnya.</p>
</body>
</html>`;
    return new Response(htmlError, {status: 200, headers});
  }

  const htmlOk = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Izin OAuth Diterima — DibuatSimpel</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 680px; margin: 40px auto; padding: 0 20px; line-height: 1.6; color: #0f172a; }
    .card { border: 1px solid #cbd5e1; border-radius: 14px; padding: 24px; background: #f8fafc; }
    .btn { display: inline-block; padding: 10px 16px; border-radius: 8px; background: #0d9488; color: #fff; text-decoration: none; border: none; cursor: pointer; font-size: 14px; font-weight: 600; }
    .btn-sec { background: #1e293b; margin-left: 8px; }
    textarea { width: 100%; height: 92px; margin-top: 12px; font-family: ui-monospace, monospace; font-size: 12px; padding: 10px; border-radius: 8px; border: 1px solid #cbd5e1; box-sizing: border-box; }
    .hint { color: #475569; font-size: 14px; }
  </style>
</head>
<body>
  <div class="card">
    <h2>✅ Izin ${escHtml(namaPlatform)} Diterima!</h2>
    ${
      localUrl
        ? `<p>Sedang meneruskan otomatis ke skrip lokal di laptop (<code>localhost:${portLokal}</code>)...</p>
           <p><a class="btn" href="${escHtml(localUrl)}">Kirim ke Skrip Laptop</a> <button class="btn btn-sec" type="button" onclick="salin()">Salin URL Callback</button></p>`
        : `<p>Salin URL di bawah lalu tempel ke terminal laptop untuk menyelesaikan pengambilan token.</p>
           <p><button class="btn" type="button" onclick="salin()">Salin URL Callback</button></p>`
    }
    <p class="hint">Jika halaman tidak berpindah otomatis (atau kamu klik Allow dari HP), salin seluruh isi kotak di bawah lalu tempel langsung ke terminal laptop:</p>
    <textarea id="cb" readonly>${escHtml(fullCallbackUrl)}</textarea>
    <p id="status" class="hint"></p>
  </div>
  <script>
    function salin() {
      var el = document.getElementById('cb');
      el.select();
      navigator.clipboard?.writeText(el.value).then(function() {
        document.getElementById('status').textContent = '✅ URL callback tersalin! Tempel ke terminal lalu tekan Enter.';
      }).catch(function() {
        document.execCommand('copy');
        document.getElementById('status').textContent = '✅ URL callback tersalin!';
      });
    }
    var target = ${safeLocalJson};
    if (target) {
      setTimeout(function() { window.location.replace(target); }, 350);
    }
  </script>
</body>
</html>`;
  return new Response(htmlOk, {status: 200, headers});
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Healthcheck
    if (request.method === 'GET' && url.pathname === '/') {
      return new Response('DibuatSimpel (@dibuatsimpel26) Bot Persetujuan aktif 24/7.');
    }

    // Jembatan OAuth Callback HTTPS untuk Meta (Instagram Reels) & TikTok
    if (request.method === 'GET' && (url.pathname === '/oauth/callback' || url.pathname === '/oauth/callback/')) {
      return tanganiOAuthCallback(url);
    }

    // Halaman Privacy Policy & Terms of Service resmi untuk Meta & TikTok Developer Portal
    if (request.method === 'GET' && (url.pathname === '/privacy' || url.pathname === '/privacy/')) {
      return halamanInfoLegal(
        'Kebijakan Privasi (Privacy Policy)',
        `<p>Aplikasi otomasi <b>dibuat simpel (@dibuatsimpel26)</b> adalah alat internal milik pengelola akun edukasi AI <b>@dibuatsimpel26</b> yang digunakan khusus untuk menjadwalkan dan mempublikasikan video edukasi orisinal ke akun <b>Instagram Reels</b> dan <b>TikTok</b> milik sendiri.</p>
         <p>Aplikasi ini tidak mengumpulkan, menyimpan, menjual, atau membagikan data pribadi pengguna publik pihak ketiga. Token akses OAuth hanya dipakai untuk publikasi konten oleh pemilik akun dan dapat dicabut kapan saja melalui pengaturan akun Meta/Instagram dan TikTok.</p>
         <p>Kontak pengelola: <b>belajarai124@gmail.com</b>.</p>`,
      );
    }

    if (request.method === 'GET' && (url.pathname === '/terms' || url.pathname === '/terms/')) {
      return halamanInfoLegal(
        'Ketentuan Layanan (Terms of Service)',
        `<p>Aplikasi otomasi <b>dibuat simpel (@dibuatsimpel26)</b> digunakan secara eksklusif oleh pemilik akun <b>@dibuatsimpel26</b> untuk membantu proses penjadwalan dan publikasi konten edukasi AI orisinal ke akun resmi Instagram Reels dan TikTok.</p>
         <p>Seluruh integrasi mematuhi ketentuan resmi Meta Graph API dan TikTok Content Posting API. Tidak ada layanan komersial pihak ketiga yang disediakan melalui aplikasi internal ini.</p>
         <p>Kontak pengelola: <b>belajarai124@gmail.com</b>.</p>`,
      );
    }

    // Sekali klik di browser untuk mendaftarkan webhook Telegram ke Worker ini
    if (request.method === 'GET' && url.pathname === '/setup-webhook') {
      const key = url.searchParams.get('key') || '';
      if (env.TELEGRAM_WEBHOOK_SECRET && key !== env.TELEGRAM_WEBHOOK_SECRET) {
        return new Response('Kunci salah.', {status: 403});
      }
      const webhookUrl = `${url.origin}/telegram`;
      const payload: Record<string, unknown> = {url: webhookUrl};
      if (env.TELEGRAM_WEBHOOK_SECRET) payload.secret_token = env.TELEGRAM_WEBHOOK_SECRET;
      const hasil = await panggilTelegram(env.TELEGRAM_BOT_TOKEN, 'setWebhook', payload);
      return Response.json({webhookUrl, hasil});
    }

    // Endpoint Webhook Telegram
    if (request.method === 'POST' && url.pathname === '/telegram') {
      if (env.TELEGRAM_WEBHOOK_SECRET) {
        const headerToken = request.headers.get('X-Telegram-Bot-Api-Secret-Token');
        if (headerToken !== env.TELEGRAM_WEBHOOK_SECRET) {
          return new Response('Forbidden', {status: 403});
        }
      }

      const update = (await request.json().catch(() => ({}))) as TelegramUpdate;
      const allowedChatId = String(env.TELEGRAM_CHAT_ID);

      // 1. Tangani klik tombol inline dari HP
      if (update.callback_query) {
        const cq = update.callback_query;
        const chatId = String(cq.message?.chat?.id ?? '');
        if (chatId !== allowedChatId) {
          return new Response('OK');
        }

        const data = cq.data || '';
        const [aksi, target = '', extra = ''] = data.split(':');

        await panggilTelegram(env.TELEGRAM_BOT_TOKEN, 'answerCallbackQuery', {
          callback_query_id: cq.id,
          text: 'Perintah diterima, memproses di cloud...',
        });

        let balasan = '';
        if (aksi === 'render') {
          const r = await picuWorkflowGitHub(env, '02-render-setelah-setuju.yml', {target});
          balasan = r.ok
            ? `✅ <b>Disetujui!</b> Cloud mulai merender video 3D + cover 4:5 untuk <code>${escHtml(target)}</code>. Nanti pratinjaunya langsung dikirim ke sini.`
            : `❌ Gagal memicu render: ${escHtml(r.pesan)}`;
        } else if (aksi === 'ulang') {
          const r = await picuWorkflowGitHub(env, '01-storyboard-harian.yml', {
            target,
            ulang: 'true',
            revisi: '',
            paksa: 'true',
          });
          balasan = r.ok
            ? `🔄 Membuat ulang storyboard <code>${escHtml(target)}</code> dengan Gemini AI di cloud...`
            : `❌ Gagal memicu buat ulang: ${escHtml(r.pesan)}`;
        } else if (aksi === 'upload') {
          const mode = extra || 'jadwal';
          const r = await picuWorkflowGitHub(env, '03-upload-semua.yml', {target, mode});
          balasan = r.ok
            ? `🚀 <b>Disetujui!</b> Cloud memproses upload <code>${escHtml(target)}</code> ke <b>IG Reels &amp; TikTok</b> (mode: <b>${escHtml(mode)}</b>)...`
            : `❌ Gagal memicu upload: ${escHtml(r.pesan)}`;
        } else if (aksi === 'baru') {
          const r = await picuWorkflowGitHub(env, '01-storyboard-harian.yml', {
            target: '',
            ulang: 'false',
            revisi: '',
            paksa: 'true',
          });
          balasan = r.ok
            ? `📝 Sedang menyusun storyboard <code>@dibuatsimpel26</code> berikutnya di cloud...`
            : `❌ Gagal: ${escHtml(r.pesan)}`;
        } else if (aksi === 'status') {
          balasan = await ambilStatusAntrean(env);
        } else if (aksi === 'batal') {
          const r = await picuWorkflowGitHub(env, '05-batalkan.yml', {target});
          balasan = r.ok
            ? `⏳ Membatalkan <code>${escHtml(target)}</code>... Tunggu pesan konfirmasinya, biasanya sekitar 1 menit.`
            : `❌ <b>BELUM dibatalkan.</b> ${escHtml(r.pesan)}`;
        }

        if (balasan) {
          await panggilTelegram(env.TELEGRAM_BOT_TOKEN, 'sendMessage', {
            chat_id: allowedChatId,
            text: balasan,
            parse_mode: 'HTML',
          });
        }
        return new Response('OK');
      }

      // 2. Tangani pesan teks / perintah slash dari HP
      if (update.message?.text) {
        const chatId = String(update.message.chat.id);
        if (chatId !== allowedChatId) {
          return new Response('OK');
        }
        const teks = update.message.text.trim();

        if (teks === '/start' || teks === '/menu' || teks === '/mulai') {
          await panggilTelegram(env.TELEGRAM_BOT_TOKEN, 'sendMessage', {
            chat_id: allowedChatId,
            text: `👋 <b>Halo! Asisten Cloud @dibuatsimpel26 aktif 24/7.</b>\n\nJadwal otomatis harian (Sen–Min):\n• 08:00 WIB — Storyboard dikirim, lalu video dirender\n• 12:00 WIB — Tayang otomatis ke <b>Instagram Reels &amp; TikTok</b>\n\nPerintah cepat:\n• /status — cek antrean & pekerjaan aktif\n• /buat — buat storyboard berikutnya sekarang\n• /revisi [catatan] — revisi storyboard aktif pakai Gemini AI`,
            parse_mode: 'HTML',
            reply_markup: {inline_keyboard: MENU_UTAMA},
          });
        } else if (teks === '/status') {
          const status = await ambilStatusAntrean(env);
          await panggilTelegram(env.TELEGRAM_BOT_TOKEN, 'sendMessage', {
            chat_id: allowedChatId,
            text: status,
            parse_mode: 'HTML',
          });
        } else if (teks === '/buat' || teks === '/buat_video') {
          const r = await picuWorkflowGitHub(env, '01-storyboard-harian.yml', {
            target: '',
            ulang: 'false',
            revisi: '',
            paksa: 'true',
          });
          await panggilTelegram(env.TELEGRAM_BOT_TOKEN, 'sendMessage', {
            chat_id: allowedChatId,
            text: r.ok ? '📝 Menyiapkan storyboard @dibuatsimpel26 di cloud...' : `❌ ${r.pesan}`,
          });
        } else if (teks.startsWith('/revisi ')) {
          const catatan = teks.replace(/^\/revisi\s+/, '').trim();
          const r = await picuWorkflowGitHub(env, '01-storyboard-harian.yml', {
            target: '',
            ulang: 'true',
            revisi: catatan,
            paksa: 'true',
          });
          await panggilTelegram(env.TELEGRAM_BOT_TOKEN, 'sendMessage', {
            chat_id: allowedChatId,
            text: r.ok
              ? `✏️ Mengirim catatan revisi ke Gemini AI di cloud: "${catatan}"`
              : `❌ ${r.pesan}`,
          });
        }
      }

      return new Response('OK');
    }

    return new Response('Not Found', {status: 404});
  },
};
