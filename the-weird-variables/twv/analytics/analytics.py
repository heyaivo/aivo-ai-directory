"""Fetch, import and interpret performance. Comparisons are printed only when samples allow it."""
import csv, datetime as dt, json, re, statistics
from ..config import ROOT, VIDEOS, logger
from ..db import connect

CORE = "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,likes,comments,shares".split(",")
OPTIONAL = ["engagedViews"]   # thumbnail impressions are not in the Analytics API: use import-studio
MIN_VIDEOS, MIN_VIEWS = 5, 500   # per group, before any comparison is reported
AVERAGED = {"averageViewDuration", "averageViewPercentage", "videoThumbnailImpressionsClickRate"}


def fetch(db=None, ya=None):
    from googleapiclient.errors import HttpError
    from ..youtube.auth import service
    db, ya, log = db or connect(), ya or service("youtubeAnalytics", "v2"), logger("analytics")
    today, missing = dt.date.today(), set()
    for u in db.execute("SELECT * FROM uploads WHERE video_id IS NOT NULL").fetchall():
        q = dict(ids="channel==MINE", startDate="2026-01-01", endDate=today.isoformat(), filters=f"video=={u['video_id']}")
        for group in [CORE] + [[m] for m in OPTIONAL]:
            try:
                r = ya.reports().query(**q, metrics=",".join(group), dimensions="day").execute()
            except HttpError as e:
                if e.resp.status in (400, 403) and group is not CORE:
                    missing.add(group[0]); continue
                raise
            names = [h["name"] for h in r["columnHeaders"]]
            for row in r.get("rows", []):
                d = dict(zip(names, row)); day = d.pop("day")
                db.executemany("INSERT OR REPLACE INTO metrics VALUES(?,?,?,?,'api')", [(u["video_id"], day, k, v) for k, v in d.items()])
        r = ya.reports().query(**q, metrics="audienceWatchRatio", dimensions="elapsedVideoTimeRatio").execute()
        db.executemany("INSERT OR REPLACE INTO retention VALUES(?,?,?,?)", [(u["video_id"], today.isoformat(), a, b) for a, b in r.get("rows", [])])
        db.commit()
    if missing:
        log.warning("not available for this channel through the API: %s. Export from YouTube Studio and run `twv import-studio`", ", ".join(sorted(missing)))


STUDIO = {"views": "views", "engaged views": "engagedViews", "impressions": "videoThumbnailImpressions", "impressions click-through rate (%)": "videoThumbnailImpressionsClickRate",
          "average percentage viewed (%)": "averageViewPercentage", "subscribers": "subscribersGained", "likes": "likes", "shares": "shares", "stayed to watch (%)": "stayedToWatch"}


def import_studio(path, day=None, db=None):
    """Studio > Analytics > Advanced mode > Content > Export CSV > 'Table data.csv'. Stored as a dated snapshot."""
    db, day, n = db or connect(), day or dt.date.today().isoformat(), 0
    with open(path, encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            vid = row.get("Content", "")
            if not re.fullmatch(r"[\w-]{11}", vid):
                continue
            for k, v in row.items():
                m = STUDIO.get((k or "").strip().lower())
                if m and v not in ("", None):
                    db.execute("INSERT OR REPLACE INTO metrics VALUES(?,?,?,?,'studio')", (vid, day, "snapshot:" + m, float(v.replace(",", "")))); n += 1
    db.commit()
    return n


def window(db, vid, start, days):
    """Totals (or view-weighted averages) for the first `days` days after publication."""
    end = (dt.date.fromisoformat(start) + dt.timedelta(days=days)).isoformat()
    rows = {}
    for r in db.execute("SELECT day,metric,value FROM metrics WHERE video_id=? AND source='api' AND day>=? AND day<?", (vid, start, end)):
        rows.setdefault(r["day"], {})[r["metric"]] = r["value"]
    out, views = {}, sum(d.get("views", 0) for d in rows.values())
    for m in {k for d in rows.values() for k in d}:
        out[m] = (sum(d.get(m, 0) * d.get("views", 0) for d in rows.values()) / views if views else None) if m in AVERAGED else sum(d.get(m, 0) for d in rows.values())
    return out


def drops(db, vid, slug):
    """The two steepest falls in the retention curve, mapped to the beat on screen."""
    last = db.execute("SELECT MAX(fetched) FROM retention WHERE video_id=?", (vid,)).fetchone()[0]
    r = db.execute("SELECT ratio,watch FROM retention WHERE video_id=? AND fetched=? ORDER BY ratio", (vid, last)).fetchall()
    tlf = VIDEOS / slug / "build/timeline.json"
    if len(r) < 20 or not tlf.exists():
        return []
    tl = json.loads(tlf.read_text())
    falls = sorted(((a["watch"] - b["watch"], b["ratio"]) for a, b in zip(r, r[1:])), reverse=True)[:2]
    return [{"at": round(x * tl["duration"], 1), "drop": round(d, 3), "beat": next((b["id"] for b in tl["beats"] if x * tl["duration"] < b["end"]), "end")} for d, x in falls]


def collect(db, days=7):
    out = []
    for u in db.execute("SELECT * FROM uploads WHERE video_id IS NOT NULL").fetchall():
        f = VIDEOS / u["slug"] / "video.json"
        if not f.exists():
            continue
        v = json.loads(f.read_text())
        first = (u["publish_at"] or "")[:10] or db.execute("SELECT MIN(day) FROM metrics WHERE video_id=? AND metric='views' AND value>0", (u["video_id"],)).fetchone()[0]
        if not first:
            continue
        age = (dt.date.today() - dt.date.fromisoformat(first)).days
        out.append({"slug": u["slug"], "video_id": u["video_id"], "pillar": v["pillar"], "format": v["format"], "age": age,
                    **{f"d{n}": window(db, u["video_id"], first, n) if age >= n else None for n in (1, 7, 28)}, "drops": drops(db, u["video_id"], u["slug"])})
    return out


def pillar_boost(vids):
    """Topic weights for the backlog, limited to +/-15% and only from pillars with enough data."""
    ok = [v for v in vids if v["d7"] and v["d7"].get("views", 0) >= MIN_VIEWS]
    if len(ok) < 2 * MIN_VIDEOS:
        return {}
    base, out = statistics.median(v["d7"]["views"] for v in ok), {}
    for p in {v["pillar"] for v in ok}:
        x = [v["d7"]["views"] for v in ok if v["pillar"] == p]
        if len(x) >= MIN_VIDEOS:
            out[p] = round(min(1.15, max(.85, (statistics.median(x) / base) ** .25)), 3)
    return out


def report(db=None):
    from ..research.ideas import ranked
    db = db or connect(); vids, today = collect(db), dt.date.today()
    y, w, _ = today.isocalendar(); L = [f"# Weekly growth report {y}-W{w:02d}", ""]
    if not vids:
        L.append("No published videos with data yet. Nothing to conclude.")
    else:
        L += ["First 7 days after publication (videos younger than 7 days show `-`).", "", "| Video | Age | Views | Avg % viewed | Subs | Shares | Biggest drops |", "|---|--:|--:|--:|--:|--:|---|"]
        g = lambda d, k: "-" if not d or d.get(k) is None else f"{d[k]:.1f}" if k in AVERAGED else f"{d[k]:,.0f}"
        for v in vids:
            d = v["d7"]; L.append(f"| {v['slug']} | {v['age']}d | {g(d,'views')} | {g(d,'averageViewPercentage')} | {g(d,'subscribersGained')} | {g(d,'shares')} | {', '.join(f'{x['beat']} at {x['at']}s' for x in v['drops']) or '-'} |")
        ok = [v for v in vids if v["d7"] and v["d7"].get("views", 0) >= MIN_VIEWS]
        L += ["", "## What the data supports", ""]
        if len(ok) < MIN_VIDEOS:
            L.append(f"Only {len(ok)} videos have {MIN_VIEWS}+ views after 7 days. At least {MIN_VIDEOS} are needed before comparing, so no conclusions this week.")
        else:
            med = statistics.median(v["d7"]["views"] for v in ok); L.append(f"- Channel median: {med:,.0f} views in 7 days.")
            L += [f"- Outperformer: {v['slug']} at {v['d7']['views'] / med:.1f}x the median." for v in ok if v["d7"]["views"] >= 2 * med]
            for key in ("pillar", "format"):
                gr = {k: [v for v in ok if v[key] == k] for k in {v[key] for v in ok}}; gr = {k: x for k, x in gr.items() if len(x) >= MIN_VIDEOS}
                if len(gr) >= 2:
                    L += [f"- {key} {k}: median {statistics.median(v['d7']['views'] for v in x):,.0f} views, {statistics.median(v['d7'].get('averageViewPercentage') or 0 for v in x):.0f}% viewed (n={len(x)})." for k, x in gr.items()]
    b = pillar_boost(vids); L += ["", "## Next topics", "", f"Pillar weights: {b or 'none yet, not enough data'}", ""]
    L += [f"{n}. {i['title']} ({i['score']}{', no data yet for ' + ' and '.join(i['unknown']) if i['unknown'] else ''})" for n, i in enumerate(ranked(b)[:5], 1)]
    (ROOT / "reports").mkdir(exist_ok=True); f = ROOT / f"reports/weekly-{y}-W{w:02d}.md"; f.write_text("\n".join(L) + "\n")
    return f
