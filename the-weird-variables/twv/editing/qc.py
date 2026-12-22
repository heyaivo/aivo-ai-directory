"""Quality gate. `fail` blocks upload, `block_public` allows only an unlisted test upload."""
import json, re, subprocess
from ..config import ROOT, build_dir, config, load_video, logger, video_dir
from ..voiceover.listen import transcribe
from .edit import SIZE, sha256, timeline

LIMITS = {"short": (20, 60), "long": (180, 600)}


def ff(*a):
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *map(str, a)], capture_output=True, text=True).stderr


def spelling(texts, allow):
    from spellchecker import SpellChecker
    sp = SpellChecker()
    ws = {w.lower().removesuffix("'s") for t in texts for w in re.findall(r"[A-Za-z][A-Za-z']+", t)}
    return sorted(w for w in sp.unknown(ws) if w.replace("'", "") not in allow and "'" not in w)


ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def say(n):
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + (" " + ONES[n % 10] if n % 10 else "")
    if n < 1000: return ONES[n // 100] + " hundred" + (" " + say(n % 100) if n % 100 else "")
    return say(n // 1000) + " thousand" + (" " + say(n % 1000) if n % 1000 else "")


def norm_words(t):
    t = re.sub(r"\d[\d,]*", lambda m: say(int(m[0].replace(",", ""))) if int(m[0].replace(",", "")) < 10**6 else m[0], t.lower().replace("-", " "))
    return [w for w in re.sub(r"[^a-z ]", "", t).split() if w != "and"]


def wer(ref, hyp):
    a, b = norm_words(ref), norm_words(hyp)
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        prev, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            prev, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, prev + (x != y))
    return row[-1] / max(1, len(a))


def check(slug):
    from ..scripting.validate import validate
    v, out, res = load_video(slug), build_dir(slug), []
    add = lambda name, ok, detail="", level="fail": res.append({"check": name, "ok": bool(ok), "level": level, "detail": "" if ok and str(detail).startswith("script changed") else str(detail)})
    final = out / "final.mp4"
    if not final.exists():
        raise SystemExit("Nothing rendered yet: run `twv build` first")
    tl, md = timeline(slug), json.loads((video_dir(slug) / "metadata.json").read_text())

    err, warn = validate(slug)
    add("facts and structure", not err, "; ".join(err))
    add("sources opened in full", not warn, "; ".join(warn), "block_public")
    add("render matches current script", tl["video"] == v, "script changed after the build: rebuild")

    p = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", final], capture_output=True, text=True).stdout)
    vs = next(s for s in p["streams"] if s["codec_type"] == "video"); au = [s for s in p["streams"] if s["codec_type"] == "audio"]
    w, h = SIZE[v["format"]]; dur = float(p["format"]["duration"]); lo, hi = LIMITS[v["format"]]
    add("resolution", (vs["width"], vs["height"]) == (w, h), f"{vs['width']}x{vs['height']}")
    add("frame rate", vs["avg_frame_rate"] == f"{config()['render']['fps']}/1", vs["avg_frame_rate"])
    add("audio track", len(au) == 1, len(au))
    add("duration", lo <= dur <= hi, f"{dur:.1f}s, allowed {lo}-{hi}s")
    add("audio and video same length", abs(float(vs["duration"]) - float(au[0]["duration"])) < .15 if au else False)

    log = ff("-i", final, "-vf", "blackdetect=d=0.1:pic_th=0.98,freezedetect=n=-60dB:d=2.5", "-af", "silencedetect=n=-45dB:d=1.2,ebur128=peak=true", "-f", "null", "-")
    add("no black frames", "black_start" not in log); add("no frozen picture", "freeze_start" not in log)
    add("no dead air", "silence_start" not in log)
    add("decodes without errors", not re.search(r"error while decoding|corrupt|invalid data", log, re.I))
    lufs, peak = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", log)[-1]), float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", log)[-1])
    add("loudness", abs(lufs - config()["audio"]["target_lufs"]) < 1.5 and peak < -.5, f"{lufs} LUFS, peak {peak} dB")

    ws = tl["words"]
    add("subtitles match script", " ".join(x["w"] for x in ws) == " ".join(b["text"] for b in v["beats"]))
    add("subtitle timing", all(a["s"] <= a["e"] <= b["s"] + .35 for a, b in zip(ws, ws[1:])) and ws[-1]["e"] <= dur)
    allow = set((ROOT / "config/dictionary.txt").read_text().split())
    bad = spelling([b["text"] for b in v["beats"]] + [md["title"], md["description"], md.get("pinned_comment", "")], allow)
    add("spelling", not bad, ", ".join(bad))
    add("title length", 5 < len(md["title"]) <= 100, len(md["title"]))
    add("5 title options", len(md["title_options"]) >= 5)
    add("thumbnails", all((out / f"thumb_{i}.png").exists() for i in (1, 2, 3)))
    add("asset licences logged", "Music and sound effects" in (ROOT / "assets/LICENSES.md").read_text())
    add("production voice", tl["provider"] != "espeak-draft", tl["provider"])
    t = transcribe(out / "mix.wav")
    ref = " ".join(b["text"] for b in v["beats"])
    if t is None:
        add("narration understandable (speech recognition)", False, "speech model not installed: run `twv setup-voice`, or listen yourself", "block_public")
    else:
        add("narration understandable (speech recognition)", wer(ref, t) < .12, f"word error rate {wer(ref, t):.1%}")
    fails = [r for r in res if not r["ok"] and r["level"] == "fail"]
    rep = {"slug": slug, "sha256": sha256(final), "passed": not fails, "public_ready": all(r["ok"] for r in res), "checks": res, "transcript": t}
    (out / "qc.json").write_text(json.dumps(rep, indent=1))
    log2 = logger("qc", slug)
    for r in res:
        (log2.info if r["ok"] else log2.warning)("%s %s %s", "PASS" if r["ok"] else r["level"].upper(), r["check"], r["detail"])
    return rep


def contact_sheet(slug, n=12):
    out, tl = build_dir(slug), timeline(slug)
    ff("-y", "-i", out / "final.mp4", "-vf", f"fps={n / tl['duration']},scale=360:-1,tile={(n + 1) // 2}x2", "-frames:v", "1", out / "contact.jpg")
    return out / "contact.jpg"
