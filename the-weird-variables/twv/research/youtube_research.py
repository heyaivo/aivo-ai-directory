"""Competitor and outlier research from public YouTube data (needs YOUTUBE_API_KEY).

Outlier score = video views / median views of that channel's other recent uploads, so a small
channel's breakout counts more than a big channel's normal day. Nothing is estimated: hidden
subscriber counts stay null.
"""
import datetime as dt, json, os, re, statistics
from ..config import ROOT, config, logger

QUERIES = ["what if science animation", "what would happen if physics animation", "what if animals were bigger science",
           "engineering explained animation shorts", "strange physics everyday objects", "what would happen if shorts science"]


def seconds(iso):
    m = re.fullmatch(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", iso or "")
    d, h, mi, s = (int(x or 0) for x in m.groups()) if m else (0,) * 4
    return d * 86400 + h * 3600 + mi * 60 + s


def client():
    config()
    key = os.environ.get("YOUTUBE_API_KEY")
    if not key:
        raise SystemExit("Set YOUTUBE_API_KEY in .env (see docs/SETUP_BN.md, step 2)")
    from googleapiclient.discovery import build
    return build("youtube", "v3", developerKey=key, cache_discovery=False)


def chunks(x, n=50):
    x = list(x)
    return [x[i:i + n] for i in range(0, len(x), n)]


def research(yt=None, days=120, max_subs=1_000_000, per_channel=20, max_channels=40):
    yt, log = yt or client(), logger("research")
    after = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    found = {}
    for q in QUERIES:
        r = yt.search().list(part="snippet", q=q, type="video", order="viewCount", publishedAfter=after, relevanceLanguage="en", maxResults=50).execute()
        for i in r.get("items", []):
            found.setdefault(i["snippet"]["channelId"], set()).add(i["id"]["videoId"])
    chans = {}
    for c in chunks(found):
        for i in yt.channels().list(part="snippet,statistics,contentDetails", id=",".join(c), maxResults=50).execute().get("items", []):
            st = i["statistics"]
            chans[i["id"]] = {"id": i["id"], "name": i["snippet"]["title"], "url": f"https://www.youtube.com/channel/{i['id']}",
                              "subscribers": None if st.get("hiddenSubscriberCount") else int(st.get("subscriberCount", 0)),
                              "uploads": i["contentDetails"]["relatedPlaylists"]["uploads"]}
    small = [c for c in chans.values() if c["subscribers"] is not None and c["subscribers"] <= max_subs][:max_channels]
    videos = []
    for c in small:
        ids = {i["contentDetails"]["videoId"] for i in yt.playlistItems().list(part="contentDetails", playlistId=c["uploads"], maxResults=per_channel).execute().get("items", [])} | found[c["id"]]
        vs = []
        for ch in chunks(ids):
            for i in yt.videos().list(part="snippet,statistics,contentDetails", id=",".join(ch)).execute().get("items", []):
                if "viewCount" in i["statistics"]:
                    vs.append({"id": i["id"], "title": i["snippet"]["title"], "url": f"https://www.youtube.com/watch?v={i['id']}", "published": i["snippet"]["publishedAt"][:10],
                               "views": int(i["statistics"]["viewCount"]), "seconds": seconds(i["contentDetails"].get("duration")), "channel": c["name"], "channel_id": c["id"], "subscribers": c["subscribers"]})
        for v in vs:
            others = [o["views"] for o in vs if o is not v]
            v["channel_median"] = statistics.median(others) if len(others) >= 5 else None
            v["outlier"] = round(v["views"] / v["channel_median"], 1) if v["channel_median"] else None
            v["views_per_sub"] = round(v["views"] / c["subscribers"], 2) if c["subscribers"] else None
        videos += vs
    videos.sort(key=lambda v: -(v["outlier"] or 0))
    log.info("%d channels, %d videos", len(small), len(videos))
    return {"fetched": dt.date.today().isoformat(), "window_days": days, "channels": small, "videos": videos}


def write_report(data):
    out = ROOT / "research/competitors"
    (out / f"{data['fetched']}.json").write_text(json.dumps(data, indent=1, ensure_ascii=False))
    n = lambda x: "hidden" if x is None else f"{x:,}"
    L = [f"# Competitor data, {data['fetched']}", "", f"YouTube Data API, last {data['window_days']} days of search results. Outlier = views divided by the median of the channel's other fetched uploads.", "",
         "| Outlier | Views | Subs | Published | Length | Channel | Video |", "|--:|--:|--:|---|--:|---|---|"]
    for v in data["videos"][:60]:
        t = v["title"].replace("|", "/")
        L.append(f"| {v['outlier'] or 'n/a'}x | {n(v['views'])} | {n(v['subscribers'])} | {v['published']} | {v['seconds']}s | [{v['channel'].replace('|', '/')}](https://www.youtube.com/channel/{v['channel_id']}) | [{t}]({v['url']}) |")
    f = out / f"{data['fetched']}.md"
    f.write_text("\n".join(L) + "\n")
    return f


def check_handle(handle, yt=None):
    """True when no channel currently answers to the handle. YouTube can still refuse reserved names."""
    yt = yt or client()
    return not yt.channels().list(part="id", forHandle=handle).execute().get("items")


def evidence(yt=None, limit=12):
    """Fill `evidence` and `competition` for top backlog ideas from real search results (100 quota units each)."""
    from .ideas import BACKLOG, ranked
    yt, ideas = yt or client(), json.loads(BACKLOG.read_text())
    want = [i["id"] for i in ranked() if i["unknown"]][:limit]
    year = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=365)).strftime("%Y-%m-%dT%H:%M:%SZ")
    for i in ideas:
        if i["id"] not in want:
            continue
        r = yt.search().list(part="id", q=i["title"], type="video", order="relevance", publishedAfter=year, maxResults=25).execute()
        ids = [x["id"]["videoId"] for x in r.get("items", [])]
        vs = yt.videos().list(part="snippet,statistics", id=",".join(ids)).execute().get("items", []) if ids else []
        from .ideas import tokens
        rel = [int(v["statistics"].get("viewCount", 0)) for v in vs if len(tokens([v["snippet"]["title"]]) & tokens(i["keys"])) >= 1]
        med = statistics.median(rel) if rel else 0
        i["scores"]["evidence"] = sum(med >= x for x in (1e3, 1e4, 1e5, 1e6)) + 1
        i["scores"]["competition"] = 5 - sum(len(rel) >= x for x in (3, 7, 12, 18))
        i["evidence_data"] = {"date": dt.date.today().isoformat(), "relevant_results": len(rel), "median_views": med}
    BACKLOG.write_text(json.dumps(ideas, indent=1, ensure_ascii=False))
