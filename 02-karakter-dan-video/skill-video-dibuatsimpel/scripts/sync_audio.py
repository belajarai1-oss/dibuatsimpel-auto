"""
Global Audio Sync, SRT Parser, Anti-Abbreviation Validator & 60fps Lip-Sync Engine
for ~/.gemini/config/skills/video-dibuatsimpel/ (@dibuatsimpel26)

Supports 3 input modes:
1. --audio <vo.mp3/.wav>        : Auto-sync user's VO recording with original script text via faster-whisper
2. --srt <file.srt> [+ --audio] : Load exact timing & captions from .srt file (+ optional VO audio lip-sync)
3. (Default, no --audio/--srt)  : Generate Indonesian AI VO via edge-tts with natural Indonesian pronunciation
"""
import argparse
import asyncio
import base64
import json
import math
import os
import re
import subprocess
import tempfile
import urllib.error
import urllib.request
import wave
from difflib import SequenceMatcher
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

SR = 44100
SCENE_GAP_SEC = 0.14
SKILL_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


def load_skill_env() -> Dict[str, str]:
    """Load key=value pairs from skill's local .env without printing secrets."""
    env_vals: Dict[str, str] = {}
    env_path = os.path.join(SKILL_ROOT, ".env")
    if os.path.exists(env_path):
        with open(env_path, "r", encoding="utf-8") as f:
            for raw in f:
                line = raw.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                env_vals[k.strip()] = v.strip().strip('"').strip("'")
    return env_vals

# Anti-abbreviation dictionary (chat/SMS abbreviations banned from VO & captions)
BANNED_ABBREVS = {
    "yg": "yang", "dgn": "dengan", "tdk": "tidak", "gk": "enggak", "ga": "enggak",
    "gak": "enggak", "utk": "untuk", "krn": "karena", "bgt": "banget", "dlm": "dalam",
    "sm": "sama", "klo": "kalau", "jd": "jadi", "sdh": "sudah", "blm": "belum",
    "bs": "bisa", "tp": "tapi", "dr": "dari", "pd": "pada", "dpt": "dapat",
    "trs": "terus", "lg": "lagi", "aja": "saja", "bkn": "bukan", "org": "orang"
}

# Natural Indonesian TTS pronunciation map
# Note: in id-ID-ArdiNeural, "simpel" is read with e-taling (sim-pél),
# whereas "simple" is read with natural Indonesian e-pepet (sim-pêl)!
INDONESIAN_TTS_MAP = {
    "SIMPEL": "simple",
    "DIBUATSIMPEL": "dibuat simple",
    "GEMINI": "Gemini",
    "PROMPT": "prom",
    "CODING": "koding",
    "SETTINGS": "seting",
    "SETTING": "seting",
    "SAVED": "sef",
    "CHATGPT": "cet gi pi ti",
    "AI": "e ai",
    "DM": "de em",
    "VO": "vi o",
    "UI": "yu ai",
    "3D": "tiga de",
    "2D": "dua de",
}


def check_anti_abbreviations(scenes: List[Dict[str, Any]], strict: bool = False) -> None:
    issues = []
    for sc in scenes:
        sc_id = sc.get("id", "scene")
        txt = sc.get("text") or ""
        for raw in re.findall(r"[A-Za-z]+", txt):
            low = raw.lower()
            if low in BANNED_ABBREVS:
                issues.append(f"  - Scene '{sc_id}': '{raw}' -> gunakan '{BANNED_ABBREVS[low]}'")
    if issues:
        msg = "[ANTI-SINGKATAN] Ditemukan singkatan terlarang di naskah:\n" + "\n".join(issues)
        if strict:
            raise ValueError(msg)
        print(msg)
    else:
        print("[ANTI-SINGKATAN] Lolos! Tidak ada singkatan terlarang.")


def prepare_tts_indonesian(text: str) -> str:
    """Convert ALL-CAPS keywords & loanwords into natural Indonesian pronunciation for Edge-TTS."""
    def repl(match: re.Match) -> str:
        tok = match.group(0)
        if tok in INDONESIAN_TTS_MAP:
            return INDONESIAN_TTS_MAP[tok]
        if tok.upper() in INDONESIAN_TTS_MAP:
            return INDONESIAN_TTS_MAP[tok.upper()]
        # Prevent Edge-TTS from spelling out 4+ letter ALL-CAPS words
        if len(tok) >= 4 and tok.isupper():
            return tok.lower()
        return tok

    return re.sub(r"\b[A-Za-z0-9]+\b", repl, text)


def run_ffmpeg_to_wav(src: str, dst: str) -> None:
    cmd = ["ffmpeg", "-y", "-i", src, "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", dst]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg conversion failed for {src}:\n{proc.stderr}")


def read_wav_float(path: str) -> np.ndarray:
    with wave.open(path, "rb") as wf:
        arr = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
        if wf.getnchannels() > 1:
            arr = arr.reshape(-1, wf.getnchannels()).mean(axis=1)
        return arr


def write_wav_float(path: str, samples: np.ndarray) -> None:
    pcm = (np.clip(samples, -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def compute_lipsync_curve(samples: np.ndarray, fps: int) -> List[float]:
    total_frames = max(1, math.ceil(len(samples) / SR * fps))
    win = max(1, int(SR / fps))
    raw_rms = np.zeros(total_frames, dtype=np.float32)
    for f in range(total_frames):
        s0 = f * win
        s1 = min(len(samples), s0 + win)
        if s1 > s0:
            seg = samples[s0:s1]
            raw_rms[f] = float(np.sqrt(np.mean(seg * seg)))

    active = raw_rms[raw_rms > 0.008]
    ref = float(np.percentile(active, 92)) if len(active) > 5 else max(float(raw_rms.max()), 0.05)
    norm = np.clip((raw_rms - 0.010) / max(ref - 0.010, 0.02), 0.0, 1.0)

    # Scale smoothing rate for 60fps vs 30fps so lip movement speed feels identical & crisp
    scale = 30.0 / max(15.0, float(fps))
    att = min(0.85, 0.72 * (scale ** 0.5))
    rel = min(0.70, 0.46 * (scale ** 0.5))
    smooth = np.zeros_like(norm)
    val = 0.0
    for i, x in enumerate(norm):
        alpha = att if x > val else rel
        val = val + alpha * (float(x) - val)
        smooth[i] = 0.0 if val < 0.07 else min(1.0, val)
    return [round(float(v), 3) for v in smooth]


def normalize_token(word: str) -> str:
    return re.sub(r"[^\w]+", "", word.lower())


def reconcile_with_script(words: List[Dict[str, Any]], script_text: str) -> List[Dict[str, Any]]:
    """Map ASR/TTS phonetic words cleanly back onto original script display spelling & exact time spans."""
    script_tokens = [t.strip() for t in script_text.split() if t.strip()]
    if not words or not script_tokens:
        return words
    asr_norm = [normalize_token(w["word"]) for w in words]
    scr_norm = [normalize_token(t) for t in script_tokens]
    sm = SequenceMatcher(None, asr_norm, scr_norm)
    out: List[Dict[str, Any]] = []
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                item = dict(words[i1 + k])
                item["word"] = script_tokens[j1 + k]
                out.append(item)
        elif tag == "replace" and i2 > i1 and j2 > j1:
            # Collapse/expand phonetic tokens (e.g. "e ai mu" -> "AI-mu!") across the exact same time span
            span_start = words[i1]["start"]
            span_end = words[i2 - 1]["end"]
            n_disp = j2 - j1
            step = max(0.05, (span_end - span_start) / n_disp)
            for k in range(n_disp):
                out.append({
                    **words[i1],
                    "word": script_tokens[j1 + k],
                    "start": round(span_start + k * step, 3),
                    "end": round(span_start + (k + 1) * step, 3),
                })
        elif tag == "insert" and j2 > j1:
            anchor_t = out[-1]["end"] if out else words[0]["start"]
            for k in range(j2 - j1):
                out.append({"word": script_tokens[j1 + k], "start": anchor_t, "end": round(anchor_t + 0.08, 3)})
        # "delete": drop stray phonetic filler tokens not in display script
    return out if out else words


def parse_srt_timestamp(ts: str) -> float:
    h, m, s_ms = ts.strip().split(":")
    s, ms = s_ms.replace(".", ",").split(",")
    return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000.0


def parse_srt_file(srt_path: str) -> Tuple[List[Dict[str, Any]], float]:
    with open(srt_path, "r", encoding="utf-8-sig") as f:
        raw = f.read()
    blocks = re.split(r"\r?\n\s*\r?\n", raw.strip())
    words: List[Dict[str, Any]] = []
    max_end = 0.0
    for blk in blocks:
        lines = [ln.strip() for ln in blk.splitlines() if ln.strip()]
        if len(lines) < 2:
            continue
        time_idx = 1 if "-->" in lines[1] else (0 if "-->" in lines[0] else -1)
        if time_idx == -1:
            continue
        t_parts = lines[time_idx].split("-->")
        start_s = parse_srt_timestamp(t_parts[0])
        end_s = parse_srt_timestamp(t_parts[1])
        max_end = max(max_end, end_s)
        text = " ".join(lines[time_idx + 1:])
        text = re.sub(r"<[^>]+>", "", text).strip()
        toks = [t for t in text.split() if t]
        if not toks:
            continue
        step = max(0.05, (end_s - start_s) / len(toks))
        for i, tok in enumerate(toks):
            words.append({
                "word": tok,
                "start": round(start_s + i * step, 3),
                "end": round(start_s + (i + 1) * step, 3),
            })
    return words, max_end


def group_karaoke_subtitles(
    words: List[Dict[str, Any]],
    highlight_words: List[str],
    max_words: int = 3,
    max_chars: int = 24,
) -> List[Dict[str, Any]]:
    hl_set = {normalize_token(w) for w in highlight_words if normalize_token(w)}
    chunks: List[Dict[str, Any]] = []
    buf: List[Dict[str, Any]] = []

    def flush() -> None:
        nonlocal buf
        if not buf:
            return
        chunks.append({
            "start": round(buf[0]["start"], 3),
            "end": round(buf[-1]["end"], 3),
            "words": [
                {
                    "word": item["word"],
                    "start": round(item["start"], 3),
                    "end": round(item["end"], 3),
                    "highlight": normalize_token(item["word"]) in hl_set,
                }
                for item in buf
            ],
        })
        buf = []

    for w in words:
        text = w["word"].strip()
        if not text:
            continue
        cur_chars = sum(len(x["word"]) + 1 for x in buf)
        scene_changed = bool(buf and w.get("sceneId") != buf[-1].get("sceneId"))
        big_pause = bool(buf and (w["start"] - buf[-1]["end"]) > 0.38)
        if buf and (scene_changed or big_pause or len(buf) >= max_words or cur_chars + len(text) > max_chars):
            flush()
        buf.append(w)
        if re.search(r"[.!?,;:]$", text) and len(buf) >= 2:
            flush()
    flush()
    return chunks


def transcribe_with_whisper(wav_path: str, model_name: str = "small") -> List[Dict[str, Any]]:
    from faster_whisper import WhisperModel

    print(f"[Whisper] Loading model '{model_name}' (CPU int8)...")
    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    segments, _ = model.transcribe(wav_path, language="id", word_timestamps=True, vad_filter=True)
    words: List[Dict[str, Any]] = []
    for seg in segments:
        if not seg.words:
            continue
        for w in seg.words:
            tok = (w.word or "").strip()
            if tok:
                words.append({"word": tok, "start": float(w.start), "end": float(w.end)})
    return words


# Dynamic Intonation Presets per scene `tone` (pitch + speaking rate for expressive Indonesian Edge-TTS!)
TONE_PROFILES = {
    "hook": {"pitch": "+5Hz", "rate": "+8%"},
    "semangat": {"pitch": "+6Hz", "rate": "+9%"},
    "excited": {"pitch": "+6Hz", "rate": "+9%"},
    "sedih": {"pitch": "-4Hz", "rate": "-2%"},
    "reflektif": {"pitch": "-3Hz", "rate": "-1%"},
    "jelaskan": {"pitch": "+0Hz", "rate": "+4%"},
    "serius": {"pitch": "-1Hz", "rate": "+3%"},
    "tanya": {"pitch": "+4Hz", "rate": "+5%"},
    "cta": {"pitch": "+4Hz", "rate": "+5%"},
    "santai": {"pitch": "+2Hz", "rate": "+1%"},
    "tagline": {"pitch": "+2Hz", "rate": "+1%"},
}

async def synth_scene_edge_tts(
    text: str, voice: str, rate: str, mp3_path: str, pitch: str = "+0Hz", retries: int = 7
) -> List[Dict[str, Any]]:
    import edge_tts

    last_err: Optional[Exception] = None
    for attempt in range(1, retries + 1):
        try:
            comm = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch, boundary="WordBoundary")
            words: List[Dict[str, Any]] = []
            with open(mp3_path, "wb") as f:
                async for chunk in comm.stream():
                    if chunk.get("type") == "audio":
                        f.write(chunk["data"])
                    elif chunk.get("type") == "WordBoundary":
                        off = float(chunk["offset"]) / 1e7
                        dur = float(chunk["duration"]) / 1e7
                        words.append({"word": str(chunk["text"]).strip(), "start": off, "end": off + max(dur, 0.08)})
            return words
        except Exception as exc:
            last_err = exc
            wait_s = 1.2 * attempt
            print(f"[Edge-TTS] Koneksi terputus (percobaan {attempt}/{retries}), coba lagi dalam {wait_s:.1f}s...")
            await asyncio.sleep(wait_s)
    raise RuntimeError(f"Edge-TTS gagal setelah {retries} percobaan: {last_err}")


def synthesize_tts_mode(
    scenes: List[Dict[str, Any]], voice: str, rate: str, out_wav: str, whisper_model: str
) -> Tuple[np.ndarray, List[Dict[str, Any]], List[Dict[str, Any]]]:
    all_samples: List[np.ndarray] = []
    all_words: List[Dict[str, Any]] = []
    resolved_scenes: List[Dict[str, Any]] = []
    gap_samples = np.zeros(int(SR * SCENE_GAP_SEC), dtype=np.float32)
    cursor_sec = 0.0

    with tempfile.TemporaryDirectory() as tmpdir:
        for idx, sc in enumerate(scenes):
            sc_id = sc.get("id", f"scene_{idx}")
            display_text = (sc.get("text") or "").strip()
            tts_text = (sc.get("ttsText") or prepare_tts_indonesian(display_text)).strip()
            if not display_text:
                dur = float(sc.get("durationHint", 2.0))
                all_samples.append(np.zeros(int(SR * dur), dtype=np.float32))
                resolved_scenes.append({**sc, "start": round(cursor_sec, 3), "end": round(cursor_sec + dur, 3)})
                cursor_sec += dur
                continue

            mp3_path = os.path.join(tmpdir, f"sc_{idx}.mp3")
            wav_path = os.path.join(tmpdir, f"sc_{idx}.wav")
            tone_key = (sc.get("tone") or "").strip().lower()
            t_prof = TONE_PROFILES.get(tone_key)
            sc_rate = sc.get("rate") or (t_prof["rate"] if t_prof else rate)
            sc_pitch = sc.get("pitch") or (t_prof["pitch"] if t_prof else "+0Hz")
            print(f"[Edge-TTS] Scene {idx+1}/{len(scenes)} ({sc_id}, tone={tone_key or 'default'}, pitch={sc_pitch}, rate={sc_rate}): {tts_text[:48]}...")
            scene_words = asyncio.run(synth_scene_edge_tts(tts_text, voice, sc_rate, mp3_path, pitch=sc_pitch))
            run_ffmpeg_to_wav(mp3_path, wav_path)
            seg = read_wav_float(wav_path)

            nz = np.where(np.abs(seg) > 0.008)[0]
            if len(nz) > 0:
                seg = seg[:min(len(seg), int(nz[-1]) + int(SR * 0.10))]
            dur = len(seg) / SR

            if not scene_words:
                scene_words = transcribe_with_whisper(wav_path, whisper_model)
            if not scene_words:
                toks = display_text.split()
                step = dur / max(1, len(toks))
                scene_words = [{"word": t, "start": i * step, "end": (i + 1) * step} for i, t in enumerate(toks)]
            else:
                # Reconcile display spelling back to original storyboard display_text (e.g. "SIMPEL" visually while spoken naturally!)
                scene_words = reconcile_with_script(scene_words, display_text)

            start_s = cursor_sec
            for w in scene_words:
                all_words.append({
                    "word": w["word"],
                    "start": round(start_s + min(w["start"], dur), 3),
                    "end": round(start_s + min(max(w["end"], w["start"] + 0.06), dur), 3),
                    "sceneId": sc_id,
                })

            all_samples.append(seg)
            cursor_sec += dur
            if idx < len(scenes) - 1:
                all_samples.append(gap_samples)
                cursor_sec += SCENE_GAP_SEC
            else:
                all_samples.append(np.zeros(int(SR * 0.35), dtype=np.float32))
                cursor_sec += 0.35

            resolved_scenes.append({**sc, "start": round(start_s, 3), "end": round(cursor_sec, 3)})

    merged = np.concatenate(all_samples) if all_samples else np.zeros(SR, dtype=np.float32)
    write_wav_float(out_wav, merged)
    return merged, all_words, resolved_scenes


def align_words_to_scenes(
    scenes: List[Dict[str, Any]], words: List[Dict[str, Any]], total_dur: float
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    if not scenes:
        return words, []
    if not words:
        step = total_dur / len(scenes)
        return [], [{**sc, "start": round(i * step, 3), "end": round((i + 1) * step, 3)} for i, sc in enumerate(scenes)]

    scene_toks = [[normalize_token(t) for t in (sc.get("text") or "").split() if normalize_token(t)] for sc in scenes]
    total_expected = max(1, sum(len(t) for t in scene_toks))
    n_words = len(words)

    resolved: List[Dict[str, Any]] = []
    w_cursor = 0
    for idx, sc in enumerate(scenes):
        sc_id = sc.get("id", f"scene_{idx}")
        if idx == len(scenes) - 1:
            end_idx = n_words
        else:
            share = max(1, round(n_words * (len(scene_toks[idx]) / total_expected)))
            target = min(n_words - (len(scenes) - 1 - idx), w_cursor + share)
            next_first = scene_toks[idx + 1][0] if scene_toks[idx + 1] else ""
            best_pos, best_score = target, -1.0
            if next_first:
                for cand in range(max(w_cursor + 1, target - 2), min(n_words, target + 3)):
                    score = SequenceMatcher(None, normalize_token(words[cand]["word"]), next_first).ratio()
                    if score > best_score:
                        best_score = score
                        best_pos = cand
            end_idx = best_pos if best_score >= 0.6 else target

        seg_words = words[w_cursor:end_idx]
        # Reconcile spelling with original scene script text
        if sc.get("text"):
            seg_words = reconcile_with_script(seg_words, sc["text"])
            words[w_cursor:end_idx] = seg_words
        for w in seg_words:
            w["sceneId"] = sc_id
        start_s = 0.0 if idx == 0 else resolved[-1]["end"]
        end_s = total_dur if idx == len(scenes) - 1 else (seg_words[-1]["end"] if seg_words else start_s + 2.0)
        resolved.append({**sc, "start": round(start_s, 3), "end": round(end_s, 3)})
        w_cursor = end_idx

    return words, resolved


def align_with_gemini_flash(
    wav_path: str,
    scenes: List[Dict[str, Any]],
    samples: np.ndarray,
    api_key: str,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Use Gemini 2.5 Flash multimodal audio understanding to align exact scene & word timestamps."""
    total_dur = len(samples) / SR
    scene_list = [{"id": sc.get("id", f"scene_{i}"), "text": sc.get("text", "")} for i, sc in enumerate(scenes)]

    with tempfile.TemporaryDirectory() as td:
        mp3_path = os.path.join(td, "align_16k.mp3")
        subprocess.run(
            ["ffmpeg", "-y", "-i", wav_path, "-ac", "1", "-ar", "16000", "-b:a", "48k", mp3_path],
            check=True, capture_output=True,
        )
        with open(mp3_path, "rb") as f:
            b64_audio = base64.b64encode(f.read()).decode("ascii")

    prompt = (
        f"This Indonesian voice-over audio has total duration {total_dur:.2f} seconds. "
        "Listen carefully and return ONLY valid JSON listing the exact start and end timestamps "
        "(in seconds, float with 2 decimals, monotonically increasing from 0.00 to "
        f"{total_dur:.2f}) for every scene sentence below. "
        'JSON schema: {"scenes": [{"id": "...", "start": 0.00, "end": 2.85}]}.\n\n'
        + json.dumps(scene_list, ensure_ascii=False)
    )
    align_models = [
        os.environ.get("GEMINI_MODEL") or "",
        "gemini-3-flash-preview",
        "gemini-3.5-flash-lite",
        "gemini-flash-latest",
        "gemini-3.8-flash",
    ]
    align_models = [m for i, m in enumerate(align_models) if m and m not in align_models[:i]]
    body = {
        "contents": [{"parts": [
            {"inlineData": {"mimeType": "audio/mpeg", "data": b64_audio}},
            {"text": prompt},
        ]}],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.0},
    }

    rj = None
    last_align_err = ""
    for am in align_models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{am}:generateContent"
        print(f"[Gemini Align] Mengekstrak timestamp presisi setiap adegan via {am}...")
        req = urllib.request.Request(
            url,
            data=json.dumps(body).encode("utf-8"),
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                rj = json.loads(resp.read().decode("utf-8"))
            break
        except urllib.error.HTTPError as he:
            last_align_err = f"{am} HTTP {he.code}: {he.read().decode('utf-8', errors='ignore')[:220]}"
            print(f"[Gemini Align] Gagal {last_align_err}")
        except Exception as exc:
            last_align_err = f"{am}: {exc}"
            print(f"[Gemini Align] Gagal {last_align_err}")
    if rj is None:
        raise RuntimeError(f"Gemini Align gagal semua model: {last_align_err}")
    raw_txt = rj["candidates"][0]["content"]["parts"][0]["text"]
    parsed = json.loads(raw_txt)
    timed = parsed.get("scenes", []) if isinstance(parsed, dict) else parsed
    by_id = {str(item.get("id")): item for item in timed if isinstance(item, dict)}

    # Build monotonic resolved scenes + energy-weighted word timestamps inside each scene!
    resolved_scenes: List[Dict[str, Any]] = []
    all_words: List[Dict[str, Any]] = []
    prev_end = 0.0

    for idx, sc in enumerate(scenes):
        sc_id = sc.get("id", f"scene_{idx}")
        item = by_id.get(sc_id) or (timed[idx] if idx < len(timed) else {})
        raw_s = float(item.get("start", prev_end))
        raw_e = float(item.get("end", min(total_dur, raw_s + 2.5)))
        start_s = 0.0 if idx == 0 else max(prev_end, min(raw_s, total_dur - 0.2))
        end_s = total_dur if idx == len(scenes) - 1 else max(start_s + 0.4, min(raw_e, total_dur))

        # Refine active speaking window inside [start_s, end_s] using numpy audio energy
        s_idx0 = max(0, int(start_s * SR))
        s_idx1 = min(len(samples), int(end_s * SR))
        seg = samples[s_idx0:s_idx1]
        nz = np.where(np.abs(seg) > 0.012)[0]
        speak_start = start_s + (int(nz[0]) / SR if len(nz) > 0 else 0.0)
        speak_end = start_s + (int(nz[-1]) / SR if len(nz) > 0 else max(0.3, end_s - start_s))
        if speak_end <= speak_start + 0.15:
            speak_start, speak_end = start_s, end_s

        toks = [t for t in (sc.get("text") or "").split() if t]
        if toks:
            weights = [max(2, len(re.sub(r"[^\w]", "", t))) for t in toks]
            w_sum = float(sum(weights))
            cur_t = speak_start
            span = max(0.2, speak_end - speak_start)
            for tok, wt in zip(toks, weights):
                w_dur = span * (wt / w_sum)
                all_words.append({
                    "word": tok,
                    "start": round(cur_t, 3),
                    "end": round(cur_t + max(0.06, w_dur), 3),
                    "sceneId": sc_id,
                })
                cur_t += w_dur

        resolved_scenes.append({**sc, "start": round(start_s, 3), "end": round(end_s, 3)})
        prev_end = end_s

    return all_words, resolved_scenes


def synthesize_gemini_tts_mode(
    scenes: List[Dict[str, Any]],
    voice: str,
    out_wav: str,
    whisper_model: str,
    api_key: str,
    model_name: str,
) -> Tuple[np.ndarray, List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Generate 1 cohesive expressive Indonesian VO take via Gemini TTS API (e.g. Puck) + align with faster-whisper."""
    if not api_key or api_key == "TEMPEL_API_KEY_DI_SINI":
        raise RuntimeError(
            "GEMINI_API_KEY belum diisi! Buka file ~/.gemini/config/skills/video-dibuatsimpel/.env "
            "dan ganti TEMPEL_API_KEY_DI_SINI dengan API Key dari Google AI Studio."
        )

    # Build a natural expressive Indonesian script with subtle emotion guide for Gemini TTS
    tone_notes = []
    lines = []
    for idx, sc in enumerate(scenes):
        txt = (sc.get("text") or "").strip()
        if not txt:
            continue
        lines.append(txt)
        tn = (sc.get("tone") or "").strip().lower()
        if tn:
            tone_notes.append(f"Kalimat {idx+1} ({tn})")

    full_script = " ".join(lines)
    director_prompt = (
        "Bacakan naskah Bahasa Indonesia berikut dengan suara kreator muda Indonesia yang sangat natural, "
        "hangat, ekspresif, santai seperti mengobrol akrab ke penonton TikTok/Reels (bukan kaku seperti pembaca berita). "
        "Atur naik-turun intonasi dan jeda napas sesuai emosi tiap kalimat: "
        "agak pelan & rendah hati saat cerita kesulitan/masa lalu, bersemangat & bangga saat momen pencapaian, "
        "ramah & interaktif saat bertanya ke penonton, serta hangat dan santai pada kalimat penutup. "
        "Lafalkan kata 'simpel' dengan bunyi e pepet alami Indonesia (sim-pêl), 'AI' sebagai 'e-ai', dan 'coding' sebagai 'koding'. "
        "Bacakan HANYA teks naskah di bawah ini tanpa menambahkan kata pembuka atau penutup lain:\n\n"
        + full_script
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
    body = {
        "contents": [{"parts": [{"text": director_prompt}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {
                "voiceConfig": {
                    "prebuiltVoiceConfig": {"voiceName": voice}
                }
            },
        },
    }
    payload_bytes = json.dumps(body).encode("utf-8")

    print(f"[Mode Gemini TTS] Model={model_name}, Voice={voice} ({len(scenes)} scenes dalam 1 take ekspresif)...")
    resp_json = None
    last_err: Optional[Exception] = None
    for att in range(1, 5):
        try:
            req = urllib.request.Request(
                url,
                data=payload_bytes,
                headers={
                    "Content-Type": "application/json",
                    "x-goog-api-key": api_key,
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=90) as resp:
                resp_json = json.loads(resp.read().decode("utf-8"))
            break
        except urllib.error.HTTPError as he:
            err_body = he.read().decode("utf-8", errors="ignore")
            last_err = RuntimeError(f"HTTP {he.code}: {err_body[:350]}")
            if he.code in (400, 401, 403, 404):
                raise last_err
            print(f"[Gemini TTS] Percobaan {att}/4 gagal ({he.code}), coba lagi...")
            import time
            time.sleep(2.0 * att)
        except Exception as exc:
            last_err = exc
            print(f"[Gemini TTS] Percobaan {att}/4 gagal ({exc}), coba lagi...")
            import time
            time.sleep(2.0 * att)

    if resp_json is None:
        raise RuntimeError(f"Gemini TTS gagal: {last_err}")

    # Extract inline audio payload
    inline_data = None
    for cand in resp_json.get("candidates", []):
        for part in cand.get("content", {}).get("parts", []):
            if "inlineData" in part and part["inlineData"].get("data"):
                inline_data = part["inlineData"]
                break
        if inline_data:
            break
    if not inline_data:
        raise RuntimeError(f"Gemini TTS tidak mengembalikan data audio: {json.dumps(resp_json)[:400]}")

    raw_bytes = base64.b64decode(inline_data["data"])
    mime = (inline_data.get("mimeType") or "audio/L16;codec=pcm;rate=24000").lower()
    print(f"[Gemini TTS] Audio diterima ({len(raw_bytes)/1024:.1f} KB, mime={mime})")

    with tempfile.TemporaryDirectory() as tmpdir:
        if "l16" in mime or "pcm" in mime:
            rate_m = re.search(r"rate=(\d+)", mime)
            pcm_sr = int(rate_m.group(1)) if rate_m else 24000
            raw_pcm = os.path.join(tmpdir, "gemini_raw.pcm")
            with open(raw_pcm, "wb") as f:
                f.write(raw_bytes)
            cmd = [
                "ffmpeg", "-y",
                "-f", "s16le", "-ar", str(pcm_sr), "-ac", "1", "-i", raw_pcm,
                "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le",
                out_wav,
            ]
            proc = subprocess.run(cmd, capture_output=True, text=True)
            if proc.returncode != 0:
                raise RuntimeError(f"FFmpeg PCM convert failed:\n{proc.stderr}")
        else:
            ext = ".wav" if "wav" in mime else (".mp3" if "mpeg" in mime or "mp3" in mime else ".bin")
            raw_file = os.path.join(tmpdir, "gemini_audio" + ext)
            with open(raw_file, "wb") as f:
                f.write(raw_bytes)
            run_ffmpeg_to_wav(raw_file, out_wav)

    samples = read_wav_float(out_wav)
    # Trim excess leading/trailing silence & add clean 0.30s outro pad
    nz = np.where(np.abs(samples) > 0.008)[0]
    if len(nz) > 0:
        s0 = max(0, int(nz[0]) - int(SR * 0.06))
        s1 = min(len(samples), int(nz[-1]) + int(SR * 0.12))
        samples = np.concatenate([samples[s0:s1], np.zeros(int(SR * 0.30), dtype=np.float32)])
        write_wav_float(out_wav, samples)

    words, resolved_scenes = align_with_gemini_flash(out_wav, scenes, samples, api_key)
    return samples, words, resolved_scenes


def main() -> None:
    parser = argparse.ArgumentParser(description="Global VO/SRT sync & 60fps lip-sync for video-dibuatsimpel")
    parser.add_argument("--storyboard", required=True)
    parser.add_argument("--out-dir", required=True)
    parser.add_argument("--audio", default=None, help="User VO audio file (.mp3/.wav/.m4a)")
    parser.add_argument("--srt", default=None, help="Optional .srt subtitle file")
    parser.add_argument("--tts", default=None, choices=["gemini", "edge"], help="AI TTS engine: gemini (Puck) or edge (ArdiNeural)")
    parser.add_argument("--voice", default=None, help="TTS voice name (e.g. Puck for gemini, id-ID-ArdiNeural for edge)")
    parser.add_argument("--rate", default=None, help="Edge-TTS speaking rate (e.g. +6%%)")
    parser.add_argument("--fps", type=int, default=None, help="Target FPS (default 60)")
    parser.add_argument("--whisper-model", default="small")
    parser.add_argument("--strict-anti-abbrev", action="store_true")
    args = parser.parse_args()

    env_cfg = load_skill_env()
    with open(args.storyboard, "r", encoding="utf-8") as f:
        sb = json.load(f)

    os.makedirs(args.out_dir, exist_ok=True)
    out_wav = os.path.join(args.out_dir, "vo.wav")
    out_sync = os.path.join(args.out_dir, "sync.json")

    fps = int(args.fps or sb.get("fps") or 60)
    scenes = sb.get("scenes", [])
    highlight_words = sb.get("highlightWords", [])

    # 1. Enforce Anti-Abbreviation Rule
    check_anti_abbreviations(scenes, strict=args.strict_anti_abbrev)

    # 2. Process Audio / SRT / Gemini TTS / Edge-TTS
    if args.srt:
        print(f"[Mode SRT] Parsing {args.srt}...")
        words, srt_dur = parse_srt_file(args.srt)
        if args.audio:
            run_ffmpeg_to_wav(args.audio, out_wav)
            samples = read_wav_float(out_wav)
            duration = max(len(samples) / SR, srt_dur)
            lip_sync = compute_lipsync_curve(samples, fps)
        else:
            duration = max(srt_dur + 0.3, 2.0)
            samples = np.zeros(int(SR * duration), dtype=np.float32)
            write_wav_float(out_wav, samples)
            total_f = math.ceil(duration * fps)
            lip_sync = []
            for f_idx in range(total_f):
                t = f_idx / fps
                speaking = any(w["start"] <= t <= w["end"] for w in words)
                lip_sync.append(round(0.35 + 0.45 * abs(math.sin(t * 14.0)), 3) if speaking else 0.0)
        words, resolved_scenes = align_words_to_scenes(scenes, words, duration)
        vo_mode = "srt_plus_audio" if args.audio else "srt_only"
    elif args.audio:
        print(f"[Mode User Audio] Auto-syncing {args.audio} with original script...")
        run_ffmpeg_to_wav(args.audio, out_wav)
        samples = read_wav_float(out_wav)
        duration = len(samples) / SR
        api_key = os.environ.get("GEMINI_API_KEY") or env_cfg.get("GEMINI_API_KEY", "")
        if api_key and api_key != "TEMPEL_API_KEY_DI_SINI":
            words, resolved_scenes = align_with_gemini_flash(out_wav, scenes, samples, api_key)
        else:
            words = transcribe_with_whisper(out_wav, args.whisper_model)
            words, resolved_scenes = align_words_to_scenes(scenes, words, duration)
        lip_sync = compute_lipsync_curve(samples, fps)
        vo_mode = "user_audio"
    else:
        api_key = os.environ.get("GEMINI_API_KEY") or env_cfg.get("GEMINI_API_KEY", "")
        has_gemini_key = bool(api_key and api_key != "TEMPEL_API_KEY_DI_SINI")
        tts_engine = args.tts or sb.get("tts") or ("gemini" if has_gemini_key else "edge")

        if tts_engine == "gemini":
            g_voice = args.voice or sb.get("geminiVoice") or os.environ.get("SUARA") or env_cfg.get("GEMINI_VOICE") or "Puck"
            g_model = os.environ.get("GEMINI_TTS_MODEL") or env_cfg.get("GEMINI_TTS_MODEL") or "gemini-2.5-flash-preview-tts"
            tts_candidates = [g_model, "gemini-2.5-flash-preview-tts", "gemini-3.1-flash-tts-preview", "gemini-3.8-flash-tts"]
            tts_candidates = [m for i, m in enumerate(tts_candidates) if m and m not in tts_candidates[:i]]
            last_tts_exc = None
            for tm in tts_candidates:
                try:
                    samples, words, resolved_scenes = synthesize_gemini_tts_mode(
                        scenes, g_voice, out_wav, args.whisper_model, api_key, tm
                    )
                    last_tts_exc = None
                    break
                except Exception as exc:
                    last_tts_exc = exc
                    print(f"[Gemini TTS] Model {tm} gagal ({exc}), mencoba model cadangan...")
            if last_tts_exc is not None:
                raise last_tts_exc
            duration = len(samples) / SR
            lip_sync = compute_lipsync_curve(samples, fps)
            vo_mode = f"gemini_tts:{g_voice}"
        else:
            voice = args.voice or sb.get("voice") or "id-ID-ArdiNeural"
            rate = args.rate or sb.get("rate") or "+6%"
            print(f"[Mode Edge-TTS] Voice={voice}, Rate={rate}, FPS={fps}")
            samples, words, resolved_scenes = synthesize_tts_mode(scenes, voice, rate, out_wav, args.whisper_model)
            duration = len(samples) / SR
            lip_sync = compute_lipsync_curve(samples, fps)
            vo_mode = f"edge_tts:{voice}"

    # 3. Optional Isometric Whole-Room Opening lead-in (shifts VO, subtitles, lipSync & scenes cleanly!)
    opening_cfg = sb.get("opening") or {}
    opening_meta = None
    if isinstance(opening_cfg, dict) and opening_cfg.get("enabled"):
        open_dur = max(1.8, float(opening_cfg.get("duration", 3.0)))
        vo_overlap = max(0.0, min(open_dur - 0.3, float(opening_cfg.get("voOverlap", 0.0))))
        lead_sec = round(open_dur - vo_overlap, 3)
        if lead_sec > 0.0:
            pad_samples = np.zeros(int(round(SR * lead_sec)), dtype=np.float32)
            samples = np.concatenate([pad_samples, samples])
            write_wav_float(out_wav, samples)
            duration = len(samples) / SR
            lead_frames = int(round(lead_sec * fps))
            lip_sync = ([0.0] * lead_frames) + lip_sync
            for w in words:
                w["start"] = round(float(w["start"]) + lead_sec, 3)
                w["end"] = round(float(w["end"]) + lead_sec, 3)
            for sc in resolved_scenes:
                sc["start"] = round(float(sc["start"]) + lead_sec, 3)
                sc["end"] = round(float(sc["end"]) + lead_sec, 3)
        opening_meta = {
            "enabled": True,
            "duration": open_dur,
            "voOverlap": vo_overlap,
            "targetBgMode": opening_cfg.get("targetBgMode") or sb.get("defaultBgMode") or "studio_corner",
            "pose": opening_cfg.get("pose") or "melambai",
            "hookText": opening_cfg.get("hookText") or "",
            "hookBadge": opening_cfg.get("hookBadge") or "",
            "gaya": opening_cfg.get("gaya") or "",
            "tema": opening_cfg.get("tema") or "",
        }
        print(f"[OPENING] Aktif: Diorama Kamar 3D ({open_dur:.2f}s -> {opening_meta['targetBgMode']}, lead VO +{lead_sec:.2f}s)")

    # Duration & Rhythm checks
    if duration < 40.0:
        print(f"[DURASI INFO] Durasi total {duration:.2f}s (<40s standar konten penuh @dibuatsimpel26).")
    for sc in resolved_scenes:
        d = sc["end"] - sc["start"]
        if d > 3.6:
            print(f"[RITME WARNING] Scene '{sc.get('id')}' berdurasi {d:.2f}s (>3s). Pertimbangkan pecah jadi 2 visual!")

    subtitles = group_karaoke_subtitles(words, highlight_words)
    payload = {
        "voMode": vo_mode,
        "fps": fps,
        "duration": round(duration, 3),
        "totalFrames": len(lip_sync),
        "opening": opening_meta,
        "words": words,
        "subtitles": subtitles,
        "lipSync": lip_sync,
        "scenes": resolved_scenes,
    }
    with open(out_sync, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(f"[DONE] Audio: {out_wav} ({duration:.2f}s @ {fps}fps = {len(lip_sync)} frames)")
    print(f"[DONE] Sync:  {out_sync} ({len(words)} words, {len(subtitles)} subtitle chunks, {len(resolved_scenes)} scenes)")


if __name__ == "__main__":
    main()
