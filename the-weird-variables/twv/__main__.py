import argparse, json, sys
from .config import ROOT, build_dir


def main():
    p = argparse.ArgumentParser(prog="python -m twv", description="The Weird Variables production system")
    s = p.add_subparsers(dest="cmd", required=True)
    def c(name, help, *args):
        q = s.add_parser(name, help=help)
        for a in args:
            q.add_argument(a[0], **(a[1] if len(a) > 1 else {}))
    slug = ("slug",)
    c("setup-voice", "download the local narrator and speech-check models (free)")
    c("ideas", "ranked topic backlog"); c("research", "competitor report from YouTube (API key)"); c("snapshot", "competitor report from public feeds (no key)"); c("evidence", "add real search data to top ideas (API key)")
    c("check-handle", "is the @handle free? (API key)", ("handle", {"nargs": "?"}))
    c("validate", "facts, sources and structure", slug)
    c("build", "voice, sound, animation, final video", slug, ("--provider", {})); c("qc", "quality gate", slug); c("preview", "contact sheet image", slug)
    c("brand", "render logo, banner, watermark")
    c("auth", "connect YouTube (one time)")
    c("upload", "upload as unlisted", slug); c("approve", "approve this exact render for public release", slug); c("schedule", "schedule public release in the next free slot", slug); c("forget", "forget an upload record", slug)
    c("analytics", "fetch performance data"); c("import-studio", "import a YouTube Studio CSV", ("csv",)); c("report", "weekly growth report")
    c("status", "all videos and where they are"); c("tick", "run the scheduler once"); c("daemon", "run the scheduler forever")
    a = p.parse_args()
    if a.cmd == "setup-voice":
        from .voiceover.setup import main as f; f()
    elif a.cmd == "ideas":
        from .research.ideas import ranked
        for i in ranked(): print(f"{i['score']:5} {i['pillar']:17} {i['title']}" + ("   [no market data yet]" if i["unknown"] else ""))
    elif a.cmd == "research":
        from .research.youtube_research import research, write_report; print(write_report(research()))
    elif a.cmd == "snapshot":
        from .research.feeds import snapshot, write; print(write(snapshot()))
    elif a.cmd == "evidence":
        from .research.youtube_research import evidence; evidence()
    elif a.cmd == "check-handle":
        from .config import config
        from .research.youtube_research import check_handle
        h = a.handle or config()["channel"]["handle"]; print(h, "no channel uses it" if check_handle(h) else "TAKEN")
    elif a.cmd == "validate":
        from .scripting.validate import validate
        e, w = validate(a.slug); print("\n".join(["ERROR " + x for x in e] + ["WARN  " + x for x in w]) or "OK"); sys.exit(bool(e))
    elif a.cmd == "build":
        from .scripting.validate import validate
        e, _ = validate(a.slug)
        if e: sys.exit("Fix first:\n" + "\n".join(e))
        from .editing.edit import build; build(a.slug, a.provider)
    elif a.cmd == "qc":
        from .editing.qc import check, contact_sheet
        r = check(a.slug); contact_sheet(a.slug); print("PASSED" if r["passed"] else "FAILED", "| ready for public" if r["public_ready"] else "| not ready for public"); sys.exit(not r["passed"])
    elif a.cmd == "preview":
        from .editing.qc import contact_sheet; print(contact_sheet(a.slug))
    elif a.cmd == "brand":
        import subprocess; subprocess.run(["node", "engine/render.mjs", "still", "branding/job.json"], cwd=ROOT, check=True)
    elif a.cmd == "auth":
        from .youtube.auth import login; login()
    elif a.cmd in ("upload", "schedule"):
        from .youtube.upload import Blocked, release, upload
        try:
            if a.cmd == "upload":
                print("https://youtu.be/" + upload(a.slug))
            else:
                import datetime as dt
                from .automation.scheduler import next_slots
                from .config import config
                from .db import connect
                t = next_slots(config()["publishing"], dt.datetime.now(dt.timezone.utc), {r[0] for r in connect().execute("SELECT publish_at FROM uploads")})[0]
                print("https://youtu.be/" + release(a.slug, t), "goes public", t)
        except Blocked as e:
            sys.exit(f"BLOCKED: {e}")
    elif a.cmd == "approve":
        from .db import connect
        from .editing.edit import sha256
        d = connect(); d.execute("INSERT OR REPLACE INTO approvals(slug,sha256) VALUES(?,?)", (a.slug, sha256(build_dir(a.slug) / "final.mp4"))); d.commit(); print("approved", a.slug)
    elif a.cmd == "forget":
        from .db import connect
        d = connect(); d.execute("DELETE FROM uploads WHERE slug=?", (a.slug,)); d.commit()
    elif a.cmd == "analytics":
        from .analytics.analytics import fetch; fetch()
    elif a.cmd == "import-studio":
        from .analytics.analytics import import_studio; print(import_studio(a.csv), "values imported")
    elif a.cmd == "report":
        from .analytics.analytics import report; print(report())
    elif a.cmd == "status":
        from .config import VIDEOS
        from .db import connect
        up = {r["slug"]: r for r in connect().execute("SELECT * FROM uploads")}
        for f in sorted(VIDEOS.glob("*/video.json")):
            n, q = f.parent.name, f.parent / "build/qc.json"
            st = json.loads(f.read_text()).get("status"); u = up.get(n)
            print(f"{n:34} {'draft' if st == 'draft' else ('QC ok' if json.loads(q.read_text())['passed'] else 'QC FAILED') if q.exists() else 'not built':10} {(u['video_id'] or '') + ' ' + (u['publish_at'] or u['visibility'] or '') if u else 'not uploaded'}")
    else:
        from .automation import scheduler; getattr(scheduler, a.cmd)()


try:
    main()
except BrokenPipeError:
    sys.stderr.close()
