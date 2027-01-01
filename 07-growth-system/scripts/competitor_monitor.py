"""
Pemantau Kompetitor & Benchmark TikTok Indonesia (Outlier Hook & Format Finder).
100% gratis, lokal, read-only via yt-dlp tanpa login/cookies.

Cara jalankan:
    python 07-growth-system/scripts/competitor_monitor.py
"""
from __future__ import annotations

import csv
import datetime as dt
import json
import re
import statistics
import subprocess
from collections import Counter
from pathlib import Path

GROWTH_DIR = Path(__file__).resolve().parent.parent
CONFIG_FILE = GROWTH_DIR / "config" / "competitors.json"
DATA_DIR = GROWTH_DIR / "data"
REPORTS_DIR = GROWTH_DIR / "reports"
DATA_DIR.mkdir(parents=True, exist_ok=True)
REPORTS_DIR.mkdir(parents=True, exist_ok=True)


def fetch_account_videos(handle: str, limit: int = 15) -> list[dict]:
    url = f"https://www.tiktok.com/@{handle.lstrip('@')}"
    try:
        proc = subprocess.run(
            ["yt-dlp", "--flat-playlist", "--dump-json", "--no-warnings", "--playlist-end", str(limit), url],
            capture_output=True,
            text=True,
            timeout=60,
        )
        rows = []
        for line in proc.stdout.splitlines():
            line = line.strip()
            if line:
                try:
                    rows.append(json.loads(line))
                except json.JSONDecodeError:
                    continue
        return rows
    except Exception as exc:
        print(f"  [WARN] Gagal ambil @{handle}: {exc}")
        return []


def main() -> None:
    cfg = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
    limit = int(cfg.get("max_videos_per_account", 15))
    all_rows: list[dict] = []
    summaries: list[dict] = []
    all_hashtags: Counter = Counter()

    for acc in cfg.get("accounts", []):
        handle = acc["handle"].lstrip("@")
        print(f"Memantau @{handle} ({acc.get('niche', '')})...")
        raw = fetch_account_videos(handle, limit=limit)
        if not raw:
            summaries.append({"handle": handle, "status": "TIDAK_TERAMBIL", "videos": 0})
            continue

        views_list = [int(r.get("view_count") or 0) for r in raw]
        med_v = max(1, int(statistics.median(views_list)))
        durs = [int(r.get("duration") or 0) for r in raw if r.get("duration")]

        acct_items = []
        for r in raw:
            vid = str(r.get("id") or "")
            v = int(r.get("view_count") or 0)
            l = int(r.get("like_count") or 0)
            c = int(r.get("comment_count") or 0)
            s = int(r.get("repost_count") or 0)
            dur = int(r.get("duration") or 0)
            title = (r.get("title") or r.get("description") or "").replace("\n", " ").strip()
            tags = [t.lower() for t in re.findall(r"#[\w]+", title)]
            all_hashtags.update(tags)
            outlier = round(v / med_v, 2)
            er = round(((l + c + s) / v * 100), 2) if v else 0.0
            row = {
                "handle": f"@{handle}",
                "role": acc.get("role", ""),
                "video_id": vid,
                "duration": dur,
                "views": v,
                "likes": l,
                "comments": c,
                "shares": s,
                "er_pct": er,
                "account_median_views": med_v,
                "outlier_ratio": outlier,
                "hashtags": " ".join(tags[:6]),
                "caption_hook": title[:140],
                "url": f"https://www.tiktok.com/@{handle}/video/{vid}",
            }
            acct_items.append(row)
            all_rows.append(row)

        tot_v = sum(x["views"] for x in acct_items)
        tot_e = sum(x["likes"] + x["comments"] + x["shares"] for x in acct_items)
        summaries.append({
            "handle": f"@{handle}",
            "niche": acc.get("niche", ""),
            "status": "OK",
            "videos_sampled": len(acct_items),
            "median_views": med_v,
            "avg_views": round(tot_v / len(acct_items), 1),
            "avg_duration_s": round(sum(durs) / len(durs), 1) if durs else 0,
            "er_pct": round(tot_e / tot_v * 100, 2) if tot_v else 0,
            "avg_comments": round(sum(x["comments"] for x in acct_items) / len(acct_items), 1),
            "avg_shares": round(sum(x["shares"] for x in acct_items) / len(acct_items), 1),
        })
        print(f"  -> {len(acct_items)} video | Median={med_v:,} views | Avg Dur={summaries[-1]['avg_duration_s']}s | ER={summaries[-1]['er_pct']}%")

    csv_path = DATA_DIR / "competitor_videos.csv"
    if all_rows:
        fieldnames = list(all_rows[0].keys())
        with csv_path.open("w", newline="", encoding="utf-8-sig") as f:
            w = csv.DictWriter(f, fieldnames=fieldnames)
            w.writeheader()
            w.writerows(sorted(all_rows, key=lambda x: x["outlier_ratio"], reverse=True))

    outliers = sorted(all_rows, key=lambda x: x["outlier_ratio"], reverse=True)[:12]
    payload = {
        "updated_at": dt.datetime.now().isoformat(timespec="seconds"),
        "summaries": summaries,
        "top_outliers": outliers,
        "top_hashtags": all_hashtags.most_common(20),
    }
    (DATA_DIR / "competitor_summary.json").write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    (DATA_DIR / "competitor_summary.js").write_text(
        "window.DIBUATSIMPEL_COMPETITORS = " + json.dumps(payload, ensure_ascii=False) + ";\n",
        encoding="utf-8",
    )

    lines = [
        f"# Laporan Pemantauan Kompetitor & Benchmark ({dt.date.today().isoformat()})",
        "",
        "## 1. Ringkasan Benchmark Akun Niche",
        "| Akun | Niche | Sampel | Median Views | Rata-rata Durasi | ER% | Rata-rata Komen | Rata-rata Share |",
        "|---|---|---:|---:|---:|---:|---:|---:|",
    ]
    for s in summaries:
        if s["status"] == "OK":
            lines.append(
                f"| {s['handle']} | {s['niche']} | {s['videos_sampled']} | {s['median_views']:,} | {s['avg_duration_s']}s | {s['er_pct']}% | {s['avg_comments']} | {s['avg_shares']} |"
            )
        else:
            lines.append(f"| {s['handle']} | - | 0 | Gagal diambil | - | - | - | - |")

    lines += [
        "",
        "## 2. Top 12 Video Outlier (Meledak di Atas Median Akunnya Sendiri)",
        "> **Cara membaca Outlier Ratio:** `>= 2.0x` berarti topik/hook tersebut performa views-nya 2 kali lipat di atas performa normal akun itu — kandidat kuat untuk diadaptasi sudut pandangnya (BUKAN dijiplak) dengan gaya karakter `@dibuatsimpel26`.",
        "",
        "| Outlier | Akun | Durasi | Views | Komen | Share | ER% | Cuplikan Hook / Caption |",
        "|---:|---|---:|---:|---:|---:|---:|---|",
    ]
    for o in outliers:
        lines.append(
            f"| **{o['outlier_ratio']}x** | {o['handle']} | {o['duration']}s | {o['views']:,} | {o['comments']} | {o['shares']} | {o['er_pct']}% | {o['caption_hook'][:68].replace('|', '/')} |"
        )

    lines += [
        "",
        "## 3. Hashtag Paling Sering Dipakai Benchmark",
        ", ".join(f"`{tag}` ({cnt})" for tag, cnt in all_hashtags.most_common(15)) or "_Belum ada data_",
        "",
    ]
    rep_path = REPORTS_DIR / "competitor_insights.md"
    rep_path.write_text("\n".join(lines), encoding="utf-8")
    print(f"Selesai! Laporan kompetitor tersimpan di {rep_path}")


if __name__ == "__main__":
    main()
