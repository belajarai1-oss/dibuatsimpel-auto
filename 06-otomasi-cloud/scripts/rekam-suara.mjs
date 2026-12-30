// Merekam suara khusus untuk satu video (beberapa pemeran) memakai Gemini 3.8 Flash TTS.
// Hasilnya disimpan sebagai aset GitHub Release, lalu dipasang permanen ke videonya.
// Pemakaian: node scripts/rekam-suara.mjs suara-khusus/ai-2027/naskah-suara.json folder-hasil
import fs from 'node:fs';
import path from 'node:path';

const [fileNaskah, folder] = process.argv.slice(2);
const kunci = process.env.GEMINI_API_KEY;
if (!kunci) throw new Error('GEMINI_API_KEY belum ada.');
const API = 'https://generativelanguage.googleapis.com/v1beta';
const naskah = JSON.parse(fs.readFileSync(fileNaskah, 'utf8'));
fs.mkdirSync(folder, {recursive: true});
const catatan = {putaran: naskah.putaran, bagian: []};
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
const bersih = (t) => String(t).replaceAll(kunci, '***').slice(0, 500);

async function daftarSuara() {
  const semua = [];
  for (const bahasa of ['id-ID', 'id']) {
    const res = await fetch(`${API}/voices?page_size=1000&language_code=${bahasa}`, {headers: {'x-goog-api-key': kunci}});
    const teks = await res.text();
    if (!res.ok) { catatan.galatDaftar = bersih(teks); continue; }
    semua.push(...(JSON.parse(teks).voices || []));
  }
  fs.writeFileSync(path.join(folder, 'daftar-suara.json'), JSON.stringify(semua, null, 1));
}

async function rekam(bagian) {
  const pemeran = [...new Set(bagian.baris.map(([p]) => p))];
  const dua = pemeran.length > 1;
  const badan = (model) => ({
    model,
    input: [{type: 'user_input', content: bagian.baris.map(([p, text, style]) => ({
      type: 'text', text, annotations: [{type: 'speech_metadata', ...(dua ? {speaker: p} : {}), ...(style ? {style} : {})}],
    }))}],
    response_format: {type: 'audio'},
    generation_config: {speech_config: dua ? {speakers: pemeran.map((p) => ({speaker: p, voice: naskah.suara[p]}))} : [{voice: naskah.suara[pemeran[0]]}]},
  });
  for (const model of ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']) {
    for (let i = 1; i <= 3; i++) {
      const res = await fetch(`${API}/interactions`, {
        method: 'POST', headers: {'x-goog-api-key': kunci, 'Content-Type': 'application/json'}, body: JSON.stringify(badan(model)),
      }).catch((e) => ({ok: false, status: 0, text: async () => String(e)}));
      const teks = await res.text();
      if (res.ok) {
        const audio = (JSON.parse(teks).steps || []).flatMap((s) => s.content || []).filter((c) => c.type === 'audio').pop();
        if (audio?.data) {
          fs.writeFileSync(path.join(folder, `${bagian.id}.wav`), Buffer.from(audio.data, 'base64'));
          catatan.bagian.push({id: bagian.id, model, percobaan: i});
          return;
        }
      }
      catatan.bagian.push({id: bagian.id, model, percobaan: i, status: res.status, galat: bersih(teks)});
      if ([400, 401, 403, 404].includes(res.status)) break;
      await tunggu(res.status === 429 ? 35_000 : 6_000);
    }
  }
}

if (naskah.tugas.includes('daftar')) await daftarSuara();
if (naskah.tugas.includes('rekam')) for (const b of naskah.bagian) if (!naskah.hanya || naskah.hanya.includes(b.id)) await rekam(b);
fs.writeFileSync(path.join(folder, 'catatan.json'), JSON.stringify(catatan, null, 1));
console.log(catatan.bagian.map((b) => `${b.id} ${b.model} ${b.status || 'OK'}`).join('\n'));
