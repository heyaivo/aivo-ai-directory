"""Fast tests, no network and no real YouTube calls. Run: python -m pytest -q"""
import datetime as dt, json
from types import SimpleNamespace as NS
import numpy as np
import pytest
from twv import db as dbm
from twv.analytics import analytics as an
from twv.automation import scheduler as sch
from twv.editing import qc, sound
from twv.research import ideas, youtube_research as yr
from twv.scripting import validate as val
from twv.youtube import upload as up

SLUG = "001-rain-without-drag"


@pytest.fixture
def db(tmp_path):
    return dbm.connect(tmp_path / "t.sqlite")


class Yt:
    """Records calls and mimics the API surface the uploader uses."""
    def __init__(self, fail=(), existing=()):
        self.calls, self.fail, self.existing = [], list(fail), list(existing)

    def __getattr__(self, res):
        def resource():
            class R:
                def __getattr__(_, method):
                    def m(**kw):
                        self.calls.append((res, method, kw))
                        return NS(execute=lambda: self.reply(res, method), next_chunk=self.chunk)
                    return m
            return R()
        return resource

    def chunk(self):
        if self.fail:
            raise self.fail.pop(0)
        return None, {"id": "VIDEO000001"}

    def reply(self, res, method):
        if (res, method) == ("channels", "list"):
            return {"items": [{"contentDetails": {"relatedPlaylists": {"uploads": "UU1"}}}]}
        if (res, method) == ("playlistItems", "list"):
            return {"items": self.existing}
        return {"id": "x", "items": []}

    def inserts(self):
        return [k for r, m, k in self.calls if (r, m) == ("videos", "insert")]


@pytest.fixture
def ready(tmp_path, monkeypatch):
    b = tmp_path / "build"; b.mkdir()
    for f in ("final.mp4", "thumb_1.png", "subtitles.srt"):
        (b / f).write_bytes(b"x" * 100)
    monkeypatch.setattr(up, "build_dir", lambda s: b)
    cfg = up.config(); cfg["publishing"]["authorized"] = False
    monkeypatch.setattr(up, "config", lambda: cfg)
    def qcfile(passed=True, public=True):
        (b / "qc.json").write_text(json.dumps({"sha256": up.sha256(b / "final.mp4"), "passed": passed, "public_ready": public, "checks": []}))
    qcfile()
    return NS(b=b, cfg=cfg, qc=qcfile)


def go(yt, db, **k):
    return up.upload(SLUG, yt=yt, db=db, sleep=lambda s: None, **k)


def test_upload_is_explicitly_unlisted_and_never_repeated(ready, db):
    yt = Yt()
    assert go(yt, db) == "VIDEO000001"
    st = yt.inserts()[0]["body"]["status"]
    assert st["privacyStatus"] == "unlisted" and st["selfDeclaredMadeForKids"] is False and st["containsSyntheticMedia"] is False
    go(yt, db)
    assert len(yt.inserts()) == 1


def test_upload_retries_dropped_connection(ready, db):
    assert go(Yt(fail=[ConnectionError(), ConnectionError()]), db) == "VIDEO000001"


def test_crash_after_upload_adopts_existing_video(ready, db):
    with pytest.raises(ValueError):
        go(Yt(fail=[ValueError("killed")]), db)
    title = up.body(SLUG, "unlisted")["snippet"]["title"]
    yt = Yt(existing=[{"snippet": {"title": title, "publishedAt": "2099-01-01T00:00:00Z", "resourceId": {"videoId": "FOUND000001"}}}])
    assert go(yt, db) == "FOUND000001" and not yt.inserts()


@pytest.mark.parametrize("setup,msg", [
    (lambda r: r.qc(passed=False), "QC failed"),
    (lambda r: (r.b / "final.mp4").write_bytes(b"changed"), "changed after QC")])
def test_bad_files_are_blocked(ready, db, setup, msg):
    setup(ready)
    with pytest.raises(up.Blocked, match=msg):
        go(Yt(), db)


def test_public_needs_authorisation_quality_and_approval(ready, db):
    pub = dict(privacy="private", publish_at="2099-01-01T00:00:00Z")
    with pytest.raises(up.Blocked, match="authorized"): go(Yt(), db, **pub)
    with pytest.raises(up.Blocked, match="authorized"): go(Yt(), db, privacy="public")
    ready.cfg["publishing"]["authorized"] = True
    ready.qc(public=False)
    with pytest.raises(up.Blocked, match="public-ready"): go(Yt(), db, **pub)
    ready.qc()
    with pytest.raises(up.Blocked, match="not approved"): go(Yt(), db, **pub)
    db.execute("INSERT INTO approvals(slug,sha256) VALUES(?,?)", (SLUG, up.sha256(ready.b / "final.mp4")))
    yt = Yt(); go(yt, db, **pub)
    assert yt.inserts()[0]["body"]["status"]["publishAt"] == pub["publish_at"]


def test_every_non_draft_video_passes_fact_gate():
    from twv.config import VIDEOS
    for f in VIDEOS.glob("*/video.json"):
        v = json.loads(f.read_text())
        err, _ = val.validate(v["slug"])
        assert not [e for e in err if not (v.get("status") == "draft" and e.startswith("missing"))], v["slug"]


def test_fact_gate_catches_wrong_number(monkeypatch):
    v = val.load_video(SLUG); v["claims"]["c_speed"]["expect"] = [900, 950]
    monkeypatch.setattr(val, "load_video", lambda s: v)
    assert any("c_speed" in e for e in val.validate(SLUG)[0])


def test_duplicate_topic_detected():
    assert ideas.covered(["raindrops", "terminal velocity"]) == [SLUG]
    assert not ideas.covered(["gecko", "van der waals"])


def test_backlog():
    b = json.loads(ideas.BACKLOG.read_text())
    assert len(b) >= 30 and len({i["title"] for i in b}) == len(b) and len({i["pillar"] for i in b}) == 4
    assert all(0 < ideas.score(i)[0] <= 100 for i in b)


def test_word_error_rate_reads_digits_as_words():
    assert qc.wer("four hundred and forty miles", "440 miles") == 0
    assert qc.wer("rain falls fast", "rain walls fast") == pytest.approx(1 / 3)


def test_slots_are_local_time_and_skip_taken():
    cfg = {"timezone": "Asia/Dhaka", "slots": [{"day": "tue", "time": "21:00"}, {"day": "thu", "time": "21:00"}]}
    now = dt.datetime(2026, 12, 22, 14, 0, tzinfo=dt.timezone.utc)   # Tuesday 20:00 in Dhaka: too close to 21:00
    assert sch.next_slots(cfg, now) == ["2026-12-24T15:00:00Z"]
    assert sch.next_slots(cfg, now, {"2026-12-24T15:00:00Z"}) == ["2026-12-29T15:00:00Z"]


def test_scheduler_claims_once(db):
    assert sch.once(db, "report", "d") and not sch.once(db, "report", "d")


def test_no_conclusions_from_small_samples():
    v = lambda p, n: {"pillar": p, "d7": {"views": n}}
    assert an.pillar_boost([v("a", 9000)] * 4 + [v("b", 600)] * 4) == {}
    b = an.pillar_boost([v("a", 9000)] * 5 + [v("b", 600)] * 5)
    assert b["a"] > 1 > b["b"] and max(b.values()) <= 1.15


def test_window_weights_averages_by_views(db):
    db.executemany("INSERT INTO metrics VALUES('v',?,?,?,'api')", [("2026-01-01", "views", 100), ("2026-01-01", "averageViewPercentage", 80), ("2026-01-02", "views", 300), ("2026-01-02", "averageViewPercentage", 40), ("2026-01-09", "views", 999)])
    assert an.window(db, "v", "2026-01-01", 7) == {"views": 400, "averageViewPercentage": 50}


def test_studio_import(db, tmp_path):
    f = tmp_path / "t.csv"; f.write_text("Content,Video title,Views,Impressions\nTotal,,10,20\nabcdefghijk,T,\"1,234\",5000\n")
    assert an.import_studio(f, "2026-01-01", db) == 2


def test_outlier_uses_channel_median():
    class Y(Yt):
        def reply(s, r, m):
            if r == "search": return {"items": [{"snippet": {"channelId": "C"}, "id": {"videoId": "v0"}}]}
            if r == "channels": return {"items": [{"id": "C", "snippet": {"title": "c"}, "statistics": {"subscriberCount": "1000"}, "contentDetails": {"relatedPlaylists": {"uploads": "U"}}}]}
            if r == "playlistItems": return {"items": [{"contentDetails": {"videoId": f"v{i}"}} for i in range(7)]}
            return {"items": [{"id": f"v{i}", "snippet": {"title": "t", "publishedAt": "2026-01-01T"}, "statistics": {"viewCount": str(50000 if i == 0 else 1000)}, "contentDetails": {"duration": "PT45S"}} for i in range(7)]}
    top = yr.research(Y())["videos"][0]
    assert (top["id"], top["outlier"], top["views_per_sub"], top["seconds"]) == ("v0", 50, 50, 45)


def test_sound_effects_are_finite():
    for f in sound.FX.values():
        assert np.isfinite(f()).all()
    assert np.abs(sound.music(5)).max() <= 1
