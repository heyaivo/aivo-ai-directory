"""Backlog scoring and duplicate-topic detection."""
import json, re
from ..config import ROOT, VIDEOS

BACKLOG = ROOT / "research/ideas/backlog.json"
WEIGHTS = {"curiosity": .22, "visual": .20, "originality": .14, "evidence": .14, "competition": .08, "evergreen": .08, "accuracy": .09, "simplicity": .05}


def stem(w):
    return re.sub(r"(ing|es|s|ed)$", "", w.lower())


def tokens(keys):
    stop = {"the", "a", "of", "if", "what", "with", "no", "and", "in", "on", "air"}
    return {stem(w) for k in keys for w in re.findall(r"[a-zA-Z]+", k)} - stop


def similarity(a, b):
    a, b = tokens(a), tokens(b)
    return len(a & b) / max(1, min(len(a), len(b)))


def covered(keys, exclude=None, threshold=.6):
    out = []
    for f in VIDEOS.glob("*/video.json"):
        v = json.loads(f.read_text())
        if v["slug"] != exclude and similarity(keys, v["topic_keys"]) >= threshold:
            out.append(v["slug"])
    return out


def score(idea, pillar_boost=None):
    """0-100. A null factor (no data yet) counts as neutral 2.5 and is reported, never guessed."""
    s = idea["scores"]
    unknown = {k for k in WEIGHTS if s.get(k) is None}
    total = sum(w * (s[k] if s.get(k) is not None else 2.5) for k, w in WEIGHTS.items()) / 5 * 100
    return round(total * (pillar_boost or {}).get(idea["pillar"], 1), 1), sorted(unknown)


def ranked(pillar_boost=None):
    out = []
    for i in json.loads(BACKLOG.read_text()):
        if covered(i["keys"]) or i.get("status") == "dropped":
            continue
        sc, unk = score(i, pillar_boost)
        out.append({**i, "score": sc, "unknown": unk})
    return sorted(out, key=lambda x: -x["score"])
