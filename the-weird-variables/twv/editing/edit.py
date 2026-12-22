"""Mix audio, write subtitles, render frames, mux the final file, make thumbnails."""
import hashlib, json, re, subprocess
import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from ..config import ROOT, build_dir, config, logger, video_dir
from . import sound

SR, SIZE = 48000, {"short": (1080, 1920), "long": (1920, 1080)}
db = lambda x: 10 ** (x / 20)


def run(cmd):
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, cwd=ROOT)
    if r.returncode:
        raise RuntimeError(f"{cmd[0]} failed: {(r.stderr or r.stdout)[-1500:]}")
    return r


def sha256(path):
    with open(path, "rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def timeline(slug):
    return json.loads((build_dir(slug) / "timeline.json").read_text())


def mix(slug):
    cfg, tl, out = config()["audio"], timeline(slug), build_dir(slug)
    voice, sr = sf.read(out / "narration.wav")
    assert sr == SR
    n = len(voice)
    m = sound.music(n / SR, **tl["video"].get("music", {}))[:n]
    m = np.pad(m, (0, n - len(m)))
    fx = sound.sfx_track(tl, n)
    # Duck music under speech: envelope with a 250 ms hold, smoothed so it never pumps
    env = uniform_filter1d(maximum_filter1d((np.abs(voice) > .02).astype(float), int(.25 * SR)), int(.2 * SR))
    y = voice + m * db(cfg["music_db"]) * (1.7 - env) + fx * db(cfg["sfx_db"]) * (1 - .45 * env)
    raw = out / "mix_raw.wav"
    sf.write(raw, np.clip(y * .8, -1, 1), SR, subtype="PCM_24")
    # Gain to the loudness target, then a true limiter for transients; repeat because limiting costs a little level
    gain, tgt = 0.0, cfg["target_lufs"]
    for _ in range(4):
        run(["ffmpeg", "-y", "-v", "error", "-i", raw, "-af", f"volume={gain:.2f}dB,alimiter=limit={db(-2):.4f}:attack=3:release=60:level=disabled",
             "-ar", str(SR), "-ac", "2", out / "mix.wav"])
        lufs = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", run(["ffmpeg", "-hide_banner", "-nostats", "-i", out / "mix.wav", "-af", "ebur128", "-f", "null", "-"]).stderr)[-1])
        if abs(lufs - tgt) < .4:
            break
        gain += tgt - lufs


def subtitles(slug):
    tl, out = timeline(slug), build_dir(slug)
    f = lambda s: "%02d:%02d:%02d,%03d" % (s // 3600, s // 60 % 60, s % 60, round(s % 1 * 1000) % 1000)
    cues, cur = [], []
    for i, w in enumerate(tl["words"]):
        cur.append(w)
        nxt = tl["words"][i + 1] if i + 1 < len(tl["words"]) else None
        if not nxt or nxt["b"] != w["b"] or re.search(r"[.!?,]$", w["w"]) or len(" ".join(x["w"] for x in cur)) > 38:
            cues.append(cur); cur = []
    (out / "subtitles.srt").write_text("\n".join(
        f"{i}\n{f(c[0]['s'])} --> {f(c[-1]['e'])}\n{' '.join(w['w'] for w in c)}\n" for i, c in enumerate(cues, 1)))


def render(slug):
    cfg, tl, out = config()["render"], timeline(slug), build_dir(slug)
    w, h = SIZE[tl["video"]["format"]]
    job = {"scene": str(video_dir(slug) / "scene.js"), "timeline": str(out / "timeline.json"), "width": w, "height": h,
           "fps": cfg["fps"], "crf": cfg["crf"], "workers": cfg["workers"], "duration": tl["duration"], "out": str(out / "silent.mp4")}
    (out / "job.json").write_text(json.dumps(job))
    run(["node", "engine/render.mjs", "video", out / "job.json"])


def mux(slug):
    out = build_dir(slug)
    run(["ffmpeg", "-y", "-v", "error", "-i", out / "silent.mp4", "-i", out / "mix.wav", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k",
         "-shortest", "-movflags", "+faststart", out / "final.mp4"])


def thumbnails(slug):
    tl, out = timeline(slug), build_dir(slug)
    stills = [{"fn": "thumb", "args": {"v": v}, "width": 1280, "height": 720, "out": str(out / f"thumb_{v}.png")} for v in (1, 2, 3)]
    if tl["video"]["format"] == "short":
        stills.append({"fn": "thumb", "args": {}, "width": 1080, "height": 1920, "out": str(out / "cover.png")})
    (out / "thumbs.json").write_text(json.dumps({"scene": str(video_dir(slug) / "scene.js"), "timeline": str(out / "timeline.json"), "stills": stills}))
    run(["node", "engine/render.mjs", "still", out / "thumbs.json"])


def build(slug, provider=None):
    from ..voiceover.tts import synthesize
    log = logger("build", slug)
    for name, fn in (("voice", lambda s: synthesize(s, provider)), ("mix", mix), ("subtitles", subtitles), ("render", render), ("mux", mux), ("thumbnails", thumbnails)):
        log.info("stage %s", name)
        fn(slug)
    log.info("built %s", build_dir(slug) / "final.mp4")
