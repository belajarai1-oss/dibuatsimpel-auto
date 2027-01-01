"""
Kirim ringkasan Evaluasi Mingguan @dibuatsimpel26 ke Telegram HP (1 layar, siap baca).
Dijalankan otomatis setiap Jumat 20:00 WIB oleh GitHub Actions (.github/workflows/08-evaluasi-mingguan.yml).

Pemakaian lokal (tes tanpa kirim):
    python 07-growth-system/scripts/kirim_evaluasi_telegram.py --dry-run
"""
from __future__ import annotations

import html
import json
import os
import sys
import urllib.request
from pathlib import Path

GROWTH_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = GROWTH_DIR / "data"


def fmt_msg(dash: dict, comp: dict | None) -> str:
    s = dash["summary"]
    p = s.get("profile", {})
    ov = s["overall"]
    mn = s["manual_era"]
    bf = s["buffer_era_ex_ds45"]
    vids = dash.get("videos", [])

    # 7 video terbaru untuk cek kondisi pemulihan minggu ini
    recent = vids[:7]
    rec_views = [v["views"] for v in recent]
    rec_le10 = sum(1 for v in rec_views if v <= 10)
    rec_cmts = sum(v["comments"] for v in recent)
    rec_ge500 = [v for v in recent if v["views"] >= 500 and "Promote" not in v.get("source", "")]
    rec_med = sorted(rec_views)[len(rec_views) // 2] if rec_views else 0

    if rec_le10 > 0:
        status = "🔴 BELUM PULIH — masih ada video kena <=10 views. Tahan iklan Rp50rb & pastikan upload manual HP."
    elif rec_ge500 and rec_cmts >= 5:
        status = "🟢 SIAP UJI PROMOTE Rp25.000 — ada video organik >=500 views & komentar mulai aktif! Cek retensi 3 dtk >=65% di TikTok Studio."
    else:
        status = "🟡 MASA PEMULIHAN — 0 throttle, teruskan upload manual 1-2/hari + pemicu komentar. Tahan dulu modal Rp50rb."

    lines = [
        "📊 <b>EVALUASI MINGGUAN @dibuatsimpel26</b>",
        f"👥 Followers: <b>{p.get('followers', 0):,}</b> / 1.000 (Bio Link: {'✅' if p.get('bio_link') else '❌'})",
        f"🎬 Total: <b>{ov['count']}</b> video · Views: <b>{ov['total_views']:,}</b> · Likes: <b>{ov['likes']:,}</b>",
        "",
        "<b>7 Video Terakhir:</b>",
        f"• Median Views: <b>{rec_med:,}</b> | Kena <=10v: <b>{rec_le10}</b> | Komentar: <b>{rec_cmts}</b>",
        f"• Baseline Manual: median <b>{mn['median_views']}</b> | Buffer Organik: median <b>{bf['median_views']}</b>",
        "",
        f"<b>Status Aksi:</b>\n{html.escape(status)}",
        "",
        "<b>Top 3 Video Terbaru:</b>",
    ]
    for v in sorted(recent, key=lambda x: x["views"], reverse=True)[:3]:
        j = html.escape((v.get("title") or "-")[:46])
        lines.append(f"• <b>{v['views']:,}v</b> ({v['likes']}❤️ {v['comments']}💬) — {j}")

    if comp and comp.get("top_outliers"):
        lines += ["", "<b>Top 3 Outlier Kompetitor Minggu Ini:</b>"]
        for o in comp["top_outliers"][:3]:
            h = html.escape((o.get("caption_hook") or "-")[:44])
            lines.append(f"• <b>{o['outlier_ratio']}x</b> {html.escape(o['handle'])} ({o['views']:,}v) — {h}")

    lines += [
        "",
        "💡 <i>Kalau mau bedah mendalam minggu ini, cukup kirim screenshot TikTok Studio &amp; Lynk.id ke chat Antigravity.</i>",
    ]
    return "\n".join(lines)


def send_telegram(token: str, chat_id: str, text: str) -> None:
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = json.dumps({
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }).encode("utf-8")
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        body = json.loads(resp.read().decode("utf-8"))
        if not body.get("ok"):
            raise RuntimeError(f"Telegram error: {body}")


def main() -> None:
    dry = "--dry-run" in sys.argv
    dash = json.loads((DATA_DIR / "dashboard_data.json").read_text(encoding="utf-8"))
    comp_file = DATA_DIR / "competitor_summary.json"
    comp = json.loads(comp_file.read_text(encoding="utf-8")) if comp_file.exists() else None
    msg = fmt_msg(dash, comp)

    if dry:
        print("=== DRY RUN TELEGRAM MESSAGE ===")
        print(msg)
        return

    token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    chat_id = os.environ.get("TELEGRAM_CHAT_ID", "").strip()
    if not token or not chat_id:
        print("TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID tidak diset; mencetak laporan ke log saja:\n")
        print(msg)
        return

    send_telegram(token, chat_id, msg)
    print("Laporan evaluasi mingguan berhasil dikirim ke Telegram!")


if __name__ == "__main__":
    main()
