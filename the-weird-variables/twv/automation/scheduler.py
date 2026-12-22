"""Runs the channel without any chat session open. One `tick` is safe to repeat and safe to interrupt.

  python -m twv daemon      long-running loop (systemd unit in deploy/)
  python -m twv tick        one pass, for cron
"""
import datetime as dt, fcntl, json, shutil, subprocess, time
from zoneinfo import ZoneInfo
from ..config import DATA, ROOT, VIDEOS, build_dir, config, logger
from ..db import connect

DAYS = "mon tue wed thu fri sat sun".split()


def next_slots(cfg, now, taken=(), n=1, lead_h=2):
    """Next free publishing slots as UTC ISO strings, at least `lead_h` hours away."""
    tz, out = ZoneInfo(cfg["timezone"]), []
    for d in range(60):
        day = (now.astimezone(tz) + dt.timedelta(days=d)).date()
        for s in cfg["slots"]:
            if DAYS[day.weekday()] != s["day"]:
                continue
            at = dt.datetime.combine(day, dt.time.fromisoformat(s["time"]), tz).astimezone(dt.timezone.utc)
            iso = at.strftime("%Y-%m-%dT%H:%M:%SZ")
            if at > now + dt.timedelta(hours=lead_h) and iso not in taken:
                out.append(iso)
    return sorted(out)[:n]


def once(db, job, key):
    """True the first time a (job, key) pair is claimed."""
    ok = db.execute("INSERT OR IGNORE INTO runs(job,key) VALUES(?,?)", (job, key)).rowcount == 1
    db.commit(); return ok


def release_claim(db, job, key):
    db.execute("DELETE FROM runs WHERE job=? AND key=?", (job, key)); db.commit()


def create_next(cfg, log):
    """Ask a headless Claude Code run to write the next package. Off unless creative.provider is claude_cli."""
    from ..research.ideas import ranked
    from ..analytics.analytics import collect, pillar_boost
    if cfg["creative"]["provider"] != "claude_cli":
        log.info("no unbuilt video packages and creative.provider is off: nothing to produce"); return
    if not shutil.which("claude"):
        log.error("claude CLI not found"); return
    idea = ranked(pillar_boost(collect(connect())))[0]
    prompt = (ROOT / "docs/CREATE_VIDEO_PROMPT.md").read_text().replace("{{IDEA}}", json.dumps(idea))
    log.info("writing package for: %s", idea["title"])
    subprocess.run(["claude", "-p", prompt, "--max-turns", str(cfg["creative"]["claude_max_turns"]), "--permission-mode", "acceptEdits",
                    "--allowedTools", "Read,Write,Edit,Glob,Grep,WebSearch,WebFetch,Bash(python -m twv *)"], cwd=ROOT, timeout=5400, check=True)


def produce(log, db):
    from ..editing.edit import build
    from ..editing.qc import check, contact_sheet
    from ..scripting.validate import validate
    todo = [f.parent.name for f in sorted(VIDEOS.glob("*/video.json")) if json.loads(f.read_text()).get("status") != "draft" and not (f.parent / "build/qc.json").exists()]
    for slug in todo:
        key = f"{slug}:{(VIDEOS / slug / 'video.json').stat().st_mtime_ns}"
        if not once(db, "build", key):
            continue   # already tried this version; edit the script to retry
        err, _ = validate(slug)
        if err:
            log.error("%s rejected before rendering: %s", slug, "; ".join(err)); continue
        for attempt in (1, 2):
            try:
                build(slug); rep = check(slug); contact_sheet(slug)
                log.info("%s QC %s", slug, "passed" if rep["passed"] else "FAILED"); break
            except Exception:
                log.exception("%s build attempt %d failed", slug, attempt)
        return True
    return bool(todo)


def publish(log, db, cfg, now):
    from ..youtube.auth import TOKEN
    from ..youtube.upload import Blocked, release, upload
    if not TOKEN.exists():
        log.info("YouTube not connected: skipping uploads"); return
    pub, today, n = cfg["publishing"], now.strftime("%Y-%m-%d"), 0
    done = {r["slug"]: r for r in db.execute("SELECT * FROM uploads")}
    n = sum(1 for r in done.values() if r["video_id"] and r["updated"][:10] == today)
    for q in sorted(VIDEOS.glob("*/build/qc.json")):
        slug = q.parent.parent.name; r = done.get(slug)
        if not json.loads(q.read_text())["passed"] or (r and r["publish_at"]) or n >= pub["max_uploads_per_day"]:
            continue
        try:
            if pub["authorized"]:
                slot = next_slots(pub, now, {x["publish_at"] for x in db.execute("SELECT publish_at FROM uploads")})[0]
                release(slug, slot, db=db); log.info("%s scheduled for %s", slug, slot); n += 1
            elif not (r and r["state"] == "complete"):
                upload(slug, "unlisted", db=db); n += 1
        except Blocked as e:
            log.info("%s held: %s", slug, e)
        except Exception:
            log.exception("%s upload failed; will retry next tick", slug)


def tick(now=None):
    log, cfg = logger("scheduler"), config()
    DATA.mkdir(exist_ok=True)
    with open(DATA / "scheduler.lock", "w") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            log.info("another run is active"); return
        db, now = connect(), now or dt.datetime.now(dt.timezone.utc)
        local = now.astimezone(ZoneInfo(cfg["publishing"]["timezone"]))
        if not produce(log, db) and once(db, "create", local.strftime("%Y-%m-%d")):
            try:
                create_next(cfg, log)
            except Exception:
                log.exception("creative step failed")
        publish(log, db, cfg, now)
        from ..analytics import analytics
        from ..youtube.auth import TOKEN
        day = local.strftime("%Y-%m-%d")
        if TOKEN.exists() and once(db, "analytics", day):
            try:
                analytics.fetch(db)
            except Exception:
                release_claim(db, "analytics", day); log.exception("analytics fetch failed; will retry")
        wr = cfg["scheduler"]["weekly_report"]
        if DAYS[local.weekday()] == wr["day"] and local.strftime("%H:%M") >= wr["time"] and once(db, "report", day):
            log.info("report: %s", analytics.report(db))


def daemon():
    log = logger("scheduler")
    while True:
        try:
            tick()
        except Exception:
            log.exception("tick failed")
        time.sleep(config()["scheduler"]["poll_minutes"] * 60)
