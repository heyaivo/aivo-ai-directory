"""Fact and structure gate for a video package. Runs before anything is rendered."""
import importlib.util, json, re
from ..config import video_dir, load_video
from ..research.ideas import covered

KINDS = {"calculated", "sourced", "uncertain"}
NUMBER = re.compile(r"\b(\d|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|times|half|percent|double|twice)", re.I)
BANNED = re.compile(r"\b(don't forget to subscribe|smash (that|the) like|welcome back|hey guys|in this video)\b", re.I)


def calc_results(slug):
    f = video_dir(slug) / "calc.py"
    if not f.exists():
        return {}
    spec = importlib.util.spec_from_file_location("calc", f)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m.results()


def validate(slug):
    """Returns (errors, warnings)."""
    v, d, err, warn = load_video(slug), video_dir(slug), [], []
    src = json.loads((d / "sources.json").read_text()) if (d / "sources.json").exists() else {}
    calc, claims = calc_results(slug), v.get("claims", {})
    for f in ("scene.js", "metadata.json"):
        if not (d / f).exists():
            err.append(f"missing {f}")
    ids = [b["id"] for b in v["beats"]]
    if len(set(ids)) != len(ids):
        err.append("duplicate beat ids")
    for b in v["beats"]:
        for c in b.get("claims", []):
            if c not in claims:
                err.append(f"beat {b['id']}: unknown claim {c}")
        if NUMBER.search(b["text"]) and not b.get("claims"):
            err.append(f"beat {b['id']}: states a quantity but lists no claim")
        if BANNED.search(b["text"]):
            err.append(f"beat {b['id']}: filler phrase")
    used = {c for b in v["beats"] for c in b.get("claims", [])}
    for k, c in claims.items():
        if k not in used:
            warn.append(f"claim {k} is never used")
        if c["kind"] not in KINDS:
            err.append(f"claim {k}: kind must be one of {sorted(KINDS)}")
        if c["kind"] == "sourced" and not c.get("sources"):
            err.append(f"claim {k}: no source")
        if c["kind"] == "calculated" and "calc" not in c:
            err.append(f"claim {k}: no calculation")
        for s in c.get("sources", []):
            if s not in src or not src[s].get("url", "").startswith("https://"):
                err.append(f"claim {k}: source {s} missing or has no https url")
            elif src[s].get("access") != "opened":
                warn.append(f"source {s} was not opened in full (access={src[s].get('access')})")
        if "calc" in c:
            lo, hi = c["expect"]
            x = calc.get(c["calc"])
            if x is None or not lo <= x <= hi:
                err.append(f"claim {k}: calc {c['calc']}={x} outside {lo}..{hi}")
    if not v.get("assumptions"):
        err.append("no assumptions listed")
    for hit in covered(v["topic_keys"], exclude=slug):
        err.append(f"topic overlaps existing video {hit}")
    return err, sorted(set(warn))
