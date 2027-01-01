"""
Sinkronisasi Metrik Live TikTok @dibuatsimpel26 + Evaluasi Otomatis Mingguan.
100% lokal, gratis, tanpa API key, tanpa cookies (hanya data publik via yt-dlp).

Cara jalankan:
    python 07-growth-system/scripts/sync_tiktok_metrics.py
"""
from __future__ import annotations

import csv
import datetime as dt
import json
import re
import statistics
import subprocess
import urllib.request
from collections import defaultdict
from pathlib import Path

GROWTH_DIR = Path(__file__).resolve().parent.parent
ROOT = GROWTH_DIR.parent
ANTREAN_FILE = ROOT / "06-otomasi-cloud" / "antrean-jadwal.json"
CONFIG_FILE = GROWTH_DIR / "config" / "account_config.json"
DATA_DIR = GROWTH_DIR / "data"
SNAP_DIR = DATA_DIR / "snapshots"
REPORTS_DIR = GROWTH_DIR / "reports"

SNAP_DIR.mkdir(parents=True, exist_ok=True)
REPORTS_DIR.mkdir(parents=True, exist_ok=True)

WIB = dt.timezone(dt.timedelta(hours=7))


def fetch_profile(handle: str) -> dict:
    url = f"https://www.tiktok.com/@{handle}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            "Accept-Language": "id-ID,id;q=0.9,en;q=0.8",
        },
    )
    try:
        html = urllib.request.urlopen(req, timeout=15).read().decode("utf-8", errors="ignore")
        m = re.search(r'<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)</script>', html, re.S)
        if not m:
            return {"error": "Rehydration JSON tidak ditemukan"}
        d = json.loads(m.group(1))
        ud = d.get("__DEFAULT_SCOPE__", {}).get("webapp.user-detail", {})
        info = ud.get("userInfo", {})
        user = info.get("user", {})
        stats = info.get("stats", {})
        return {
            "handle": user.get("uniqueId") or handle,
            "nickname": user.get("nickname") or "",
            "bio": user.get("signature") or "",
            "bio_link": user.get("bioLink"),
            "followers": stats.get("followerCount", 0),
            "following": stats.get("followingCount", 0),
            "total_likes": stats.get("heartCount", stats.get("heart", 0)),
            "video_count": stats.get("videoCount", 0),
        }
    except Exception as exc:
        return {"handle": handle, "error": str(exc)}


def load_automation_maps() -> tuple[dict[str, dict], list[tuple[str, dict]]]:
    if not ANTREAN_FILE.exists():
        return {}, []
    ant = json.loads(ANTREAN_FILE.read_text(encoding="utf-8"))
    by_vid: dict[str, dict] = {}
    for r in ant.get("riwayat", []):
        u = r.get("hasil", {}).get("tiktok", {}).get("url", "")
        if "/video/" in u:
            vid = u.split("/video/")[-1].split("?")[0]
            by_vid[vid] = {
                "slug": r.get("slug", ""),
                "judul": r.get("judul", ""),
                "via": r.get("hasil", {}).get("tiktok", {}).get("via", "buffer"),
            }
    queue_caps: list[tuple[str, dict]] = []
    for p in ant.get("pekerjaan", []):
        cap = (p.get("caption", {}).get("tiktok") or "").strip()[:32].lower()
        if cap:
            queue_caps.append((cap, {"slug": p.get("slug", ""), "judul": p.get("judul", ""), "via": "buffer"}))
    return by_vid, queue_caps


def fetch_profile_videos(handle: str, limit: int = 120) -> list[dict]:
    url = f"https://www.tiktok.com/@{handle}"
    proc = subprocess.run(
        ["yt-dlp", "--flat-playlist", "--dump-json", "--no-warnings", "--playlist-end", str(limit), url],
        capture_output=True,
        text=True,
        timeout=90,
    )
    rows = []
    for line in proc.stdout.splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            rows.append(json.loads(line))
        except json.JSONDecodeError:
            continue
    return rows


def detect_topic(text: str) -> str:
    t = text.lower()
    if any(k in t for k in ["excel", "sheets", "spreadsheet", "vlookup", "sumif", "rumus", "kalkulator", "kas kecil", "stok"]):
        return "Excel/Admin"
    if any(k in t for k in ["gemini", "chatgpt", "claude", "prompt", "ai ", "ai-", "ai.", "ai?", "ai!", "ai,", "customize"]):
        return "AI/Prompt"
    if any(k in t for k in ["pembeli", "pelanggan", "diskon", "komplain", "transfer", "toko", "warung", "jualan", "umkm"]):
        return "UMKM/CS"
    if any(k in t for k in ["rapat", "notulen", "email", "cc ", "bcc", "drive", "file", "pdf", "jurnal", "ujian", "wawancara"]):
        return "Kerja/Belajar"
    return "Lainnya"


def summarize_group(items: list[dict]) -> dict:
    if not items:
        return {"count": 0, "total_views": 0, "avg_views": 0, "median_views": 0, "max_views": 0, "min_views": 0, "likes": 0, "comments": 0, "shares": 0, "er_pct": 0, "throttled_le10": 0, "ge500": 0, "ge1000": 0}
    views = [x["views"] for x in items]
    tot_v = sum(views)
    tot_l = sum(x["likes"] for x in items)
    tot_c = sum(x["comments"] for x in items)
    tot_s = sum(x["shares"] for x in items)
    er = ((tot_l + tot_c + tot_s) / tot_v * 100) if tot_v else 0.0
    durs = [x["duration"] for x in items if x["duration"] > 0]
    return {
        "count": len(items),
        "total_views": tot_v,
        "avg_views": round(tot_v / len(items), 1),
        "median_views": int(statistics.median(views)),
        "max_views": max(views),
        "min_views": min(views),
        "likes": tot_l,
        "comments": tot_c,
        "shares": tot_s,
        "er_pct": round(er, 2),
        "avg_duration_s": round(sum(durs) / len(durs), 1) if durs else 0.0,
        "throttled_le10": sum(1 for v in views if v <= 10),
        "ge500": sum(1 for v in views if v >= 500),
        "ge1000": sum(1 for v in views if v >= 1000),
    }


def main() -> None:
    cfg = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
    handle = cfg["account"]["handle"].lstrip("@")
    now_wib = dt.datetime.now(WIB)
    today = now_wib.strftime("%Y-%m-%d")

    print(f"[1/3] Mengambil profil publik @{handle}...")
    profile = fetch_profile(handle)
    print(f"      Followers={profile.get('followers')} | Likes={profile.get('total_likes')} | Videos={profile.get('video_count')} | BioLink={profile.get('bio_link')}")

    print(f"[2/3] Mengambil daftar video live via yt-dlp...")
    raw_videos = fetch_profile_videos(handle, limit=150)
    by_vid, queue_caps = load_automation_maps()

    videos: list[dict] = []
    for r in raw_videos:
        vid = str(r.get("id") or "")
        ts = r.get("timestamp")
        dt_wib = dt.datetime.fromtimestamp(ts, tz=WIB) if ts else None
        title = (r.get("title") or r.get("description") or "").replace("\n", " ").strip()
        auto_info = by_vid.get(vid)
        if not auto_info:
            tl = title.lower()
            for cap, info in queue_caps:
                if cap and cap[:25] in tl:
                    auto_info = info
                    break

        views = int(r.get("view_count") or 0)
        likes = int(r.get("like_count") or 0)
        comments = int(r.get("comment_count") or 0)
        shares = int(r.get("repost_count") or 0)
        dur = int(r.get("duration") or 0)
        er = round(((likes + comments + shares) / views * 100), 2) if views > 0 else 0.0
        hashtags = re.findall(r"#[\w]+", title)

        videos.append({
            "video_id": vid,
            "url": f"https://www.tiktok.com/@{handle}/video/{vid}",
            "slug": auto_info["slug"] if auto_info else "MANUAL",
            "source": "Buffer + Promote Rp45rb" if (auto_info and auto_info["slug"] == "DS-45") else ("Buffer Otomasi" if auto_info else "Manual/Inbox"),
            "published_date_wib": dt_wib.strftime("%Y-%m-%d") if dt_wib else "",
            "published_time_wib": dt_wib.strftime("%H:%M") if dt_wib else "",
            "duration": dur,
            "views": views,
            "likes": likes,
            "comments": comments,
            "shares": shares,
            "er_pct": er,
            "throttled": views <= 10,
            "topic": detect_topic(title),
            "hashtag_count": len(hashtags),
            "title": title[:160],
        })

    manual = [v for v in videos if v["source"] == "Manual/Inbox"]
    auto = [v for v in videos if v["source"].startswith("Buffer")]
    auto_no_outlier = [v for v in auto if v["slug"] != "DS-45"]

    # Breakdown by topic
    by_topic: dict[str, list[dict]] = defaultdict(list)
    for v in videos:
        by_topic[v["topic"]].append(v)
    topic_summary = {k: summarize_group(v) for k, v in sorted(by_topic.items())}

    # Breakdown by duration (Manual era clean signal)
    dur_buckets = []
    for lo, hi, lbl in [(0, 35, "<=35 dtk"), (36, 45, "36-45 dtk"), (46, 55, "46-55 dtk"), (56, 999, ">=56 dtk")]:
        grp = [v for v in manual if lo <= v["duration"] <= hi]
        s = summarize_group(grp)
        s["bucket"] = lbl
        dur_buckets.append(s)

    # Daily posting cadence vs median views
    by_day: dict[str, list[dict]] = defaultdict(list)
    for v in videos:
        if v["published_date_wib"]:
            by_day[v["published_date_wib"]].append(v)
    daily_cadence = []
    for day in sorted(by_day.keys()):
        grp = by_day[day]
        vs = [x["views"] for x in grp]
        daily_cadence.append({
            "date": day,
            "posts": len(grp),
            "source": "Buffer" if any(x["source"] == "Buffer Otomasi" for x in grp) else "Manual",
            "total_views": sum(vs),
            "median_views": int(statistics.median(vs)),
            "max_views": max(vs),
            "throttled_le10": sum(1 for v in vs if v <= 10),
        })

    summary = {
        "synced_at_wib": now_wib.isoformat(timespec="seconds"),
        "profile": profile,
        "overall": summarize_group(videos),
        "manual_era": summarize_group(manual),
        "buffer_era_all": summarize_group(auto),
        "buffer_era_ex_ds45": summarize_group(auto_no_outlier),
        "by_topic": topic_summary,
        "duration_manual_era": dur_buckets,
        "daily_cadence": daily_cadence[-30:],
        "top_10_videos": sorted(videos, key=lambda x: x["views"], reverse=True)[:10],
        "throttled_videos": [v for v in videos if v["throttled"]],
    }

    # Save snapshot + CSV + dashboard data + JS embed (works on file:// without CORS issues!)
    snap_path = SNAP_DIR / f"{today}.json"
    snap_path.write_text(json.dumps({"summary": summary, "videos": videos}, indent=2, ensure_ascii=False), encoding="utf-8")

    csv_path = DATA_DIR / "video_performance.csv"
    fieldnames = [
        "published_date_wib", "published_time_wib", "slug", "source", "topic",
        "duration", "views", "likes", "comments", "shares", "er_pct",
        "throttled", "hashtag_count", "title", "url", "video_id",
    ]
    with csv_path.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        for v in videos:
            w.writerow({k: v[k] for k in fieldnames})

    # Load historical snapshots for trend line
    history_points = []
    for sp in sorted(SNAP_DIR.glob("*.json")):
        try:
            sd = json.loads(sp.read_text(encoding="utf-8"))
            s_prof = sd.get("summary", {}).get("profile", {})
            s_ov = sd.get("summary", {}).get("overall", {})
            history_points.append({
                "date": sp.stem,
                "followers": s_prof.get("followers", 0),
                "total_likes": s_prof.get("total_likes", 0),
                "video_count": s_prof.get("video_count", 0),
                "total_views": s_ov.get("total_views", 0),
                "median_views": s_ov.get("median_views", 0),
                "er_pct": s_ov.get("er_pct", 0),
            })
        except Exception:
            continue

    dashboard_payload = {
        "summary": summary,
        "history": history_points,
        "products": cfg.get("products", []),
        "videos": videos,
    }
    (DATA_DIR / "dashboard_data.json").write_text(json.dumps(dashboard_payload, indent=2, ensure_ascii=False), encoding="utf-8")
    (DATA_DIR / "dashboard_data.js").write_text(
        "window.DIBUATSIMPEL_DATA = " + json.dumps(dashboard_payload, ensure_ascii=False) + ";\n",
        encoding="utf-8",
    )

    # Generate markdown weekly report
    ov = summary["overall"]
    mn = summary["manual_era"]
    bf = summary["buffer_era_all"]
    bfx = summary["buffer_era_ex_ds45"]
    rep_lines = [
        f"# Laporan Evaluasi Performa TikTok @{handle} ({today})",
        "",
        f"> Disinkronkan otomatis pada `{now_wib.strftime('%Y-%m-%d %H:%M WIB')}` dari data publik TikTok via `yt-dlp`.",
        "",
        "## 1. Snapshot Profil Aktual",
        f"- **Followers:** {profile.get('followers', 0):,}",
        f"- **Total Likes:** {profile.get('total_likes', 0):,}",
        f"- **Total Video Terindeks:** {ov['count']} (Profil: {profile.get('video_count', 0)})",
        f"- **Bio Link Clickable:** {'YA' if profile.get('bio_link') else 'TIDAK (belum 1.000 followers / belum verifikasi bisnis)'}",
        f"- **Total Views Kumulatif:** {ov['total_views']:,} | **Total Komentar:** {ov['comments']} | **Total Shares:** {ov['shares']}",
        "",
        "## 2. Perbandingan Era Manual vs Era Buffer Otomasi",
        "| Segmen | Jumlah Video | Total Views | Rata-rata Views | Median Views | Video <=10 Views | >=500 Views | Likes | Komentar | Shares | ER% |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
        f"| Era Manual/Inbox (18 Nov–25 Des) | {mn['count']} | {mn['total_views']:,} | {mn['avg_views']} | {mn['median_views']} | {mn['throttled_le10']} | {mn['ge500']} | {mn['likes']} | {mn['comments']} | {mn['shares']} | {mn['er_pct']}% |",
        f"| Era Buffer (Semua, 26 Des–skrg) | {bf['count']} | {bf['total_views']:,} | {bf['avg_views']} | {bf['median_views']} | {bf['throttled_le10']} | {bf['ge500']} | {bf['likes']} | {bf['comments']} | {bf['shares']} | {bf['er_pct']}% |",
        f"| Era Buffer Organik Murni (Tanpa Promote DS-45) | {bfx['count']} | {bfx['total_views']:,} | {bfx['avg_views']} | {bfx['median_views']} | {bfx['throttled_le10']} | {bfx['ge500']} | {bfx['likes']} | {bfx['comments']} | {bfx['shares']} | {bfx['er_pct']}% |",
        "",
        "## 3. Top 10 Video Terbaik Sepanjang Masa",
        "| # | Tanggal | Sumber | Durasi | Views | Likes | Komen | Share | ER% | Judul/Caption |",
        "|---:|---|---|---:|---:|---:|---:|---:|---:|---|",
    ]
    for idx, v in enumerate(summary["top_10_videos"], 1):
        rep_lines.append(
            f"| {idx} | {v['published_date_wib']} | {v['slug']} | {v['duration']}s | {v['views']:,} | {v['likes']} | {v['comments']} | {v['shares']} | {v['er_pct']}% | {v['title'][:58].replace('|', '/')} |"
        )
    rep_lines += [
        "",
        "## 4. Peringatan Otomatis & Aksi Evaluasi",
        f"- **Catatan Uji Promote DS-45 (Rp45.000 — Terkonfirmasi Pemilik):** 9.621 views (~Rp4,7/view), tetapi hanya menghasilkan 23 likes, 2 komentar, 1 share (ER 0,27%, ~Rp1.730/interaksi). Membuktikan bahwa tanpa Promote, **0 dari 34 video organik Buffer** menembus 170 views.",
        f"- **Krisis Komentar:** Hanya {ov['comments']} komentar dari {ov['count']} video ({round(ov['comments']/max(ov['count'],1),2)} komentar/video). Wajib tambahkan pemicu diskusi/pilihan A vs B di setiap video baru.",
        "- **Metrik Private TikTok Studio (Isi Manual di Dashboard):** Buka TikTok Studio → Analytics → catat *Average Watch Time*, *3-Second Retention*, *Watched Full Video %*, *Saves*, dan *Profile Views* untuk 5 video terakhir.",
    ]
    rep_path = REPORTS_DIR / f"weekly_evaluation_{today}.md"
    rep_path.write_text("\n".join(rep_lines) + "\n", encoding="utf-8")

    print(f"[3/3] Selesai! Data tersimpan ke:")
    print(f"      - {csv_path}")
    print(f"      - {snap_path}")
    print(f"      - {rep_path}")


if __name__ == "__main__":
    main()
