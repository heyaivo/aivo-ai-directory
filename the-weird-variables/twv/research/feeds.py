"""Competitor snapshot without an API key: YouTube's public RSS feed gives each channel's latest
15 uploads with view counts and dates. Subscriber counts are not in the feed, and channel pages mix in other
channels' numbers, so they stay null here; `twv research` gets them from the official API."""
import datetime as dt, json, re, statistics, time, urllib.error, urllib.request
import xml.etree.ElementTree as ET
from ..config import ROOT, logger

NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015", "m": "http://search.yahoo.com/mrss/"}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"Accept-Language": "en-US"}), timeout=25).read()


def snapshot():
    log, chans, videos = logger("research"), [], []
    now = dt.datetime.now(dt.timezone.utc)
    for ref in json.loads((ROOT / "research/competitors/channels.json").read_text()):
        try:
            cid = ref if not ref.startswith("@") else re.search(r'"externalId":"(UC[\w-]{22})"', get(f"https://www.youtube.com/{ref}").decode("utf8", "ignore"))[1]
            root = ET.fromstring(get(f"https://www.youtube.com/feeds/videos.xml?channel_id={cid}"))
        except (urllib.error.URLError, TypeError, ET.ParseError) as e:
            log.warning("%s skipped: %s", ref, e); continue
        c = {"id": cid, "name": root.find("a:title", NS).text, "url": f"https://www.youtube.com/channel/{cid}", "subscribers": None}
        vs = []
        for e in root.findall("a:entry", NS):
            pub = dt.datetime.fromisoformat(e.find("a:published", NS).text)
            vs.append({"id": e.find("yt:videoId", NS).text, "title": e.find("a:title", NS).text, "url": e.find("a:link", NS).get("href"), "published": pub.date().isoformat(), "age_days": (now - pub).days,
                       "views": int(e.find(".//m:statistics", NS).get("views")), "short": "/shorts/" in e.find("a:link", NS).get("href"), "channel": c["name"], "channel_id": cid, "subscribers": c["subscribers"], "seconds": None})
        for v in vs:   # compare with uploads of the same kind, at least 3 days old
            o = [x["views"] for x in vs if x is not v and x["short"] == v["short"] and x["age_days"] >= 3]
            v["channel_median"] = statistics.median(o) if len(o) >= 4 else None
            v["outlier"] = round(v["views"] / v["channel_median"], 1) if v["channel_median"] else None
        c["median_views"] = statistics.median(x["views"] for x in vs) if vs else None
        c["uploads_per_week"] = round((len(vs) - 1) / max(1, vs[0]["age_days"] * -1 + vs[-1]["age_days"]) * 7, 1) if len(vs) > 1 else None
        chans.append(c); videos += vs; time.sleep(.5)
    videos.sort(key=lambda v: -(v["outlier"] or 0))
    return {"fetched": now.date().isoformat(), "source": "youtube rss", "channels": chans, "videos": videos}


def write(d):
    out, n = ROOT / "research/competitors", lambda x: "not shown" if x is None else f"{x:,.0f}"
    (out / f"feeds-{d['fetched']}.json").write_text(json.dumps(d, indent=1, ensure_ascii=False))
    esc = lambda s: s.replace("|", "/")
    L = [f"# Competitor snapshot, {d['fetched']}", "", f"{len(d['videos'])} recent uploads from {len(d['channels'])} channels. Views and dates come from YouTube's public RSS feeds. The feeds carry no subscriber counts; run `twv research` with an API key for those.", "",
         "Outlier = views divided by the median of the same channel's other recent uploads of the same kind (Short or long).", "", "## Channels", "", "| Channel | Median views, latest 15 | Uploads per week |", "|---|--:|--:|"]
    L += [f"| [{esc(c['name'])}]({c['url']}) | {n(c['median_views'])} | {c['uploads_per_week'] or '-'} |" for c in sorted(d["channels"], key=lambda c: c["median_views"] or 0)]
    L += ["", "## Strongest outliers", "", "| Outlier | Views | Published | Kind | Channel | Video |", "|--:|--:|---|---|---|---|"]
    L += [f"| {v['outlier']}x | {n(v['views'])} | {v['published']} | {'Short' if v['short'] else 'Long'} | {esc(v['channel'])} | [{esc(v['title'])}]({v['url']}) |" for v in d["videos"][:45] if v["outlier"]]
    f = out / f"feeds-{d['fetched']}.md"; f.write_text("\n".join(L) + "\n"); return f
