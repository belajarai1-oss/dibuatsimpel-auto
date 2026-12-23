// Helper Bot Telegram (100% gratis, native fetch Node 20+)
import fs from 'node:fs';
import path from 'node:path';

function ambilKonfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    throw new Error('TELEGRAM_BOT_TOKEN atau TELEGRAM_CHAT_ID belum diisi.');
  }
  return {token, chatId};
}

export async function kirimPesanTelegram(teks, {tombol = null, parseMode = 'HTML'} = {}) {
  const {token, chatId} = ambilKonfig();
  const payload = {
    chat_id: chatId,
    text: teks.slice(0, 4000),
    disable_web_page_preview: true,
  };
  if (parseMode) payload.parse_mode = parseMode;
  if (tombol) payload.reply_markup = {inline_keyboard: tombol};

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(`Telegram sendMessage gagal: ${data.description || res.status}`);
  }
  return data.result;
}

export async function kirimVideoTelegram(filePath, caption, {tombol = null} = {}) {
  const {token, chatId} = ambilKonfig();
  const ukuranMB = fs.statSync(filePath).size / (1024 * 1024);

  // Bot Telegram gratis maksimal kirim video 50 MB langsung lewat API
  if (ukuranMB > 48) {
    return kirimPesanTelegram(
      `${caption}\n\n📦 <i>Ukuran video ${ukuranMB.toFixed(1)} MB (melebihi batas 50 MB Telegram). Gunakan tautan pratinjau di atas.</i>`,
      {tombol},
    );
  }

  const form = new FormData();
  form.append('chat_id', chatId);
  form.append('caption', caption.slice(0, 1000));
  form.append('parse_mode', 'HTML');
  form.append('supports_streaming', 'true');
  if (tombol) form.append('reply_markup', JSON.stringify({inline_keyboard: tombol}));
  const buf = fs.readFileSync(filePath);
  form.append('video', new Blob([buf], {type: 'video/mp4'}), path.basename(filePath));

  const res = await fetch(`https://api.telegram.org/bot${token}/sendVideo`, {
    method: 'POST',
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    return kirimPesanTelegram(
      `${caption}\n\n⚠️ <i>Pratinjau video gagal diunggah ke Telegram (${data.description || res.status}).</i>`,
      {tombol},
    );
  }
  return data.result;
}

export async function kirimFotoTelegram(filePath, caption = '') {
  const {token, chatId} = ambilKonfig();
  const form = new FormData();
  form.append('chat_id', chatId);
  if (caption) {
    form.append('caption', caption.slice(0, 1000));
    form.append('parse_mode', 'HTML');
  }
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : 'image/jpeg';
  form.append('photo', new Blob([buf], {type: mime}), path.basename(filePath));

  const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
    method: 'POST',
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    console.warn(`⚠️ sendPhoto Telegram gagal: ${data.description || res.status}`);
    return null;
  }
  return data.result;
}

export function escHTML(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
