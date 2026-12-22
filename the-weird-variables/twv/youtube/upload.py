"""Safe uploads. Rules enforced here, not left to callers:
  * QC must have passed for these exact bytes.
  * visibility is always sent explicitly: the API's default is PUBLIC.
  * public or scheduled needs publishing.authorized, per-video approval and a public-ready QC.
  * the same file is never uploaded twice, even after a crash mid-upload.
"""
import json, random, time
from ..config import build_dir, config, logger, load_video, video_dir
from ..db import connect
from ..editing.edit import sha256

RETRY = {500, 502, 503, 504}
FOOTER = "\n\nSources:\n{sources}\n\nNarration is a synthetic voice. All animation, music and sound effects are original."


class Blocked(Exception):
    pass


def gate(slug, public, db=None):
    db, cfg, out = db or connect(), config()["publishing"], build_dir(slug)
    f, q = out / "final.mp4", out / "qc.json"
    if not (f.exists() and q.exists()):
        raise Blocked("build and QC first")
    qc, sha = json.loads(q.read_text()), sha256(f)
    if qc["sha256"] != sha:
        raise Blocked("the video changed after QC: run QC again")
    if not qc["passed"]:
        raise Blocked("QC failed: " + ", ".join(c["check"] for c in qc["checks"] if not c["ok"] and c["level"] == "fail"))
    if public:
        if not cfg["authorized"]:
            raise Blocked("publishing.authorized is false in config/config.yaml")
        if not qc["public_ready"]:
            raise Blocked("not public-ready: " + ", ".join(c["check"] for c in qc["checks"] if not c["ok"]))
        if cfg["require_approval_per_video"]:
            a = db.execute("SELECT sha256 FROM approvals WHERE slug=?", (slug,)).fetchone()
            if not a or a["sha256"] != sha:
                raise Blocked(f"not approved: watch it, then run `python -m twv approve {slug}`")
    return sha


def body(slug, privacy, publish_at=None):
    v, md, cfg = load_video(slug), json.loads((video_dir(slug) / "metadata.json").read_text()), config()["publishing"]
    src = json.loads((video_dir(slug) / "sources.json").read_text())
    desc = md["description"] + FOOTER.format(sources="\n".join(f"- {s['title']}: {s['url']}" for k, s in src.items() if not k.startswith("_")))
    if md.get("hashtags"):
        desc += "\n\n" + " ".join(md["hashtags"])
    if len(desc.encode()) > 5000 or "<" in desc or ">" in desc:
        raise Blocked("description is over 5000 bytes or contains < or >")
    st = {"privacyStatus": privacy, "selfDeclaredMadeForKids": cfg["made_for_kids"], "containsSyntheticMedia": md["contains_synthetic_media"]}
    if publish_at:
        assert privacy == "private", "scheduling needs private visibility"
        st["publishAt"] = publish_at
    return {"snippet": {"title": md["title"], "description": desc, "tags": md["tags"], "categoryId": cfg["category_id"], "defaultLanguage": "en", "defaultAudioLanguage": "en"}, "status": st}


def with_retry(call, tries=6, sleep=time.sleep):
    from googleapiclient.errors import HttpError
    for i in range(tries):
        try:
            return call()
        except HttpError as e:
            if e.resp.status not in RETRY or i == tries - 1:
                raise
        except (ConnectionError, TimeoutError, OSError):
            if i == tries - 1:
                raise
        sleep(2 ** i + random.random())


def find_existing(yt, title, since):
    """After an interrupted upload, look for the video on the channel before sending it again."""
    ch = with_retry(lambda: yt.channels().list(part="contentDetails", mine=True).execute())["items"][0]
    items = with_retry(lambda: yt.playlistItems().list(part="snippet", playlistId=ch["contentDetails"]["relatedPlaylists"]["uploads"], maxResults=20).execute()).get("items", [])
    return next((i["snippet"]["resourceId"]["videoId"] for i in items if i["snippet"]["title"] == title and i["snippet"]["publishedAt"][:19].replace("T", " ") >= since), None)


def put(db, slug, **kw):
    db.execute("INSERT OR IGNORE INTO uploads(slug) VALUES(?)", (slug,))
    db.execute(f"UPDATE uploads SET {','.join(k + '=?' for k in kw)}, updated=CURRENT_TIMESTAMP WHERE slug=?", (*kw.values(), slug))
    db.commit()


def upload(slug, privacy="unlisted", publish_at=None, yt=None, db=None, sleep=time.sleep):
    from googleapiclient.http import MediaFileUpload
    log, db = logger("upload", slug), db or connect()
    sha = gate(slug, public=privacy == "public" or bool(publish_at), db=db)
    row = db.execute("SELECT * FROM uploads WHERE slug=?", (slug,)).fetchone()
    if row and row["state"] in ("uploaded", "complete"):
        if row["sha256"] != sha:
            raise Blocked(f"an older render is already on YouTube as {row['video_id']}; remove it there and run `twv forget {slug}`")
        vid = row["video_id"]
        log.info("already uploaded as %s", vid)
    else:
        if yt is None:
            from .auth import service
            yt = service()
        b, vid = body(slug, privacy, publish_at), None
        if row and row["state"] == "uploading":
            vid = find_existing(yt, b["snippet"]["title"], row["updated"])
        if not vid:
            put(db, slug, sha256=sha, state="uploading", visibility=privacy, publish_at=publish_at, error=None)
            req = yt.videos().insert(part="snippet,status", body=b, notifySubscribers=bool(publish_at), media_body=MediaFileUpload(str(build_dir(slug) / "final.mp4"), mimetype="video/mp4", chunksize=8 << 20, resumable=True))
            res = None
            try:
                while res is None:
                    prog, res = with_retry(lambda: req.next_chunk(), sleep=sleep)   # resumable: continues from the last good byte
                    if prog:
                        log.info("sent %d%%", prog.progress() * 100)
            except Exception as e:
                put(db, slug, error=str(e)[:300])
                raise
            vid = res["id"]
        put(db, slug, video_id=vid, state="uploaded", sha256=sha)
    extras(slug, vid, yt, db, log)
    return vid


def extras(slug, vid, yt, db, log):
    """Thumbnail, captions, playlist. A failure here is recorded but never triggers a second upload."""
    from googleapiclient.http import MediaFileUpload
    if db.execute("SELECT state FROM uploads WHERE slug=?", (slug,)).fetchone()["state"] == "complete":
        return
    if yt is None:
        from .auth import service
        yt = service()
    md, out, bad = json.loads((video_dir(slug) / "metadata.json").read_text()), build_dir(slug), []

    def thumb():
        yt.thumbnails().set(videoId=vid, media_body=MediaFileUpload(str(out / f"thumb_{md['thumbnail']}.png"), mimetype="image/png")).execute()

    def captions():
        if not yt.captions().list(part="id", videoId=vid).execute().get("items"):
            yt.captions().insert(part="snippet", body={"snippet": {"videoId": vid, "language": "en", "name": "English"}}, media_body=MediaFileUpload(str(out / "subtitles.srt"), mimetype="application/octet-stream")).execute()

    def playlist():
        lists = yt.playlists().list(part="snippet", mine=True, maxResults=50).execute().get("items", [])
        pid = next((p["id"] for p in lists if p["snippet"]["title"] == md["playlist"]), None) or yt.playlists().insert(part="snippet,status", body={"snippet": {"title": md["playlist"]}, "status": {"privacyStatus": "public"}}).execute()["id"]
        if not yt.playlistItems().list(part="id", playlistId=pid, videoId=vid).execute().get("items"):
            yt.playlistItems().insert(part="snippet", body={"snippet": {"playlistId": pid, "resourceId": {"kind": "youtube#video", "videoId": vid}}}).execute()
    for f in (thumb, captions, playlist):
        try:
            with_retry(f)
        except Exception as e:
            bad.append(f"{f.__name__}: {str(e)[:160]}"); log.warning("%s failed: %s", f.__name__, e)
    put(db, slug, thumbnail_ok=int(not any(x.startswith("thumb") for x in bad)), state="uploaded" if bad else "complete", error="; ".join(bad) or None)


def release(slug, publish_at, yt=None, db=None):
    """Move an already uploaded unlisted video to scheduled, then confirm YouTube accepted the date."""
    from .auth import service
    db = db or connect(); gate(slug, True, db)
    row = db.execute("SELECT * FROM uploads WHERE slug=?", (slug,)).fetchone()
    if not row or not row["video_id"]:
        return upload(slug, "private", publish_at, yt, db)
    yt, st = yt or service(), body(slug, "private", publish_at)["status"]
    with_retry(lambda: yt.videos().update(part="status", body={"id": row["video_id"], "status": st}).execute())
    got = yt.videos().list(part="status", id=row["video_id"]).execute()["items"][0]["status"]
    if not got.get("publishAt"):
        raise RuntimeError("YouTube did not keep the publish date; set it in YouTube Studio")
    put(db, slug, visibility="private", publish_at=publish_at)
    return row["video_id"]
