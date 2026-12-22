"""Local speech recognition: an independent check that narration is clear, and real word times for captions."""
import difflib, re, subprocess
import numpy as np
from ..config import MODELS

_m = {}


def words(audio):
    """[(word, start, end)] or None when the model is not installed."""
    d = MODELS / "whisper"
    if not (d / "model.bin").exists():
        return None
    from faster_whisper import WhisperModel
    if "m" not in _m:
        _m["m"] = WhisperModel(str(d), device="cpu", compute_type="int8")
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(audio), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    seg, _ = _m["m"].transcribe(np.frombuffer(pcm, np.float32), language="en", beam_size=5, word_timestamps=True)
    return [(w.word.strip(), w.start, w.end) for s in seg for w in s.words]


def transcribe(audio):
    w = words(audio)
    return None if w is None else " ".join(x[0] for x in w)


def align(tl, audio):
    """Replace estimated word times with heard ones. Words the recogniser wrote differently
    (numbers, mostly) are spread between their nearest matched neighbours, inside the beat."""
    heard = words(audio)
    if not heard:
        return 0
    n = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
    ws, beats, hit = tl["words"], {b["id"]: b for b in tl["beats"]}, {}
    for blk in difflib.SequenceMatcher(None, [n(w["w"]) for w in ws], [n(h[0]) for h in heard], autojunk=False).get_matching_blocks():
        for k in range(blk.size):
            w, (_, s, e) = ws[blk.a + k], heard[blk.b + k]
            b = beats[w["b"]]
            if b["start"] - .25 <= s <= b["speech_end"]:
                hit[blk.a + k] = (max(s, b["start"]), min(max(e, s + .06), b["speech_end"]))
    i = 0
    while i < len(ws):
        if i in hit:
            ws[i]["s"], ws[i]["e"] = (round(x, 3) for x in hit[i]); i += 1; continue
        j = i
        while j < len(ws) and j not in hit and ws[j]["b"] == ws[i]["b"]:
            j += 1
        b = beats[ws[i]["b"]]
        lo = ws[i - 1]["e"] if i and ws[i - 1]["b"] == b["id"] else b["start"]
        hi = hit[j][0] if j < len(ws) and ws[j]["b"] == b["id"] and j in hit else b["speech_end"]
        span, t = [w["e"] - w["s"] for w in ws[i:j]], lo
        for w, d in zip(ws[i:j], span):
            w["s"] = round(t, 3); t += d / sum(span) * max(.01, hi - lo); w["e"] = round(t, 3)
        i = j
    return len(hit) / len(ws)
