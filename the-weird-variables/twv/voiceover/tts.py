"""Narration: one audio file + word-level timeline per video.

Providers return (samples float32 mono, sample_rate, words) where words is
[(text, start, end)] or None; when a provider gives no timings we distribute them by
syllable-ish weight inside the spoken region, which stays within a beat and cannot drift.
"""
import base64, json, os, re, subprocess, urllib.request
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly
from ..config import MODELS, build_dir, config, load_video, logger

SR = 48000
_cache = {}


def _espeak(text, voice, speed):
    """Offline robotic voice for timing drafts only. QC refuses to pass a video that uses it."""
    import sys
    # Run in a child process: the espeak C library keeps global state.
    code = (
        "import sys,ctypes,espeakng_loader as e,numpy as np\n"
        "l=ctypes.CDLL(e.get_library_path());sr=l.espeak_Initialize(1,0,e.get_data_path().encode(),0)\n"
        "buf=[]\n"
        "CB=ctypes.CFUNCTYPE(ctypes.c_int,ctypes.POINTER(ctypes.c_short),ctypes.c_int,ctypes.c_void_p)\n"
        "def f(w,n,ev):\n"
        "  if w and n>0: buf.append(np.ctypeslib.as_array(w,(n,)).copy())\n"
        "  return 0\n"
        "cb=CB(f);l.espeak_SetSynthCallback(cb);l.espeak_SetVoiceByName(b'en-us');l.espeak_SetParameter(1,int(sys.argv[2]),0)\n"
        "t=sys.argv[1].encode()+b'\\0';l.espeak_Synth(t,len(t),0,0,0,1,None,None);l.espeak_Synchronize()\n"
        "sys.stdout.buffer.write(sr.to_bytes(4,'little')+np.concatenate(buf).tobytes())\n")
    raw = subprocess.run([sys.executable, "-c", code, text, str(int(165 * speed))], capture_output=True, check=True).stdout
    return np.frombuffer(raw[4:], np.int16).astype(np.float32) / 32768, int.from_bytes(raw[:4], "little"), None


def _kokoro(text, voice, speed):
    """Kokoro-82M (Apache-2.0), local CPU. Files are fetched by `twv setup-voice`."""
    from kokoro_onnx import Kokoro
    d = MODELS / "kokoro"
    if not (d / "model.onnx").exists():
        raise SystemExit("Kokoro voice model missing. Run: python -m twv setup-voice")
    if "k" not in _cache:
        _cache["k"] = Kokoro(str(d / "model.onnx"), str(d / "voices.npz"))
    audio, sr = _cache["k"].create(text, voice=voice, speed=speed, lang="en-us")
    return np.asarray(audio, np.float32).ravel(), sr, None


def _elevenlabs(text, voice, speed):
    cfg = config()
    if not cfg["budget"]["allow_paid_apis"]:
        raise SystemExit("ElevenLabs is a paid API. Set budget.allow_paid_apis: true to approve the cost.")
    key, vid = os.environ.get("ELEVENLABS_API_KEY"), os.environ.get("ELEVENLABS_VOICE_ID")
    if not (key and vid):
        raise SystemExit("Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in .env")
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{vid}/with-timestamps?output_format=pcm_24000",
        json.dumps({"text": text, "model_id": "eleven_multilingual_v2", "voice_settings": {"stability": 0.45, "similarity_boost": 0.75, "speed": speed}}).encode(),
        {"xi-api-key": key, "Content-Type": "application/json"})
    r = json.load(urllib.request.urlopen(req, timeout=120))
    a = r["alignment"]
    words, cur = [], None
    for ch, s, e in zip(a["characters"], a["character_start_times_seconds"], a["character_end_times_seconds"]):
        if ch.isspace():
            cur = None
        elif cur is None:
            cur = [ch, s, e]; words.append(cur)
        else:
            cur[0] += ch; cur[2] = e
    return np.frombuffer(base64.b64decode(r["audio_base64"]), np.int16).astype(np.float32) / 32768, 24000, [tuple(w) for w in words]


PROVIDERS = {"kokoro": _kokoro, "elevenlabs": _elevenlabs, "espeak-draft": _espeak}


def trim(x, sr, thresh=0.012, pad=0.03):
    """Drop leading/trailing silence so pacing is set by `gap`, not by the TTS engine."""
    loud = np.flatnonzero(np.abs(x) > thresh * max(1e-6, np.abs(x).max()) / 0.5)
    if not len(loud):
        raise RuntimeError("TTS returned silence")
    a, b = max(0, loud[0] - int(pad * sr)), min(len(x), loud[-1] + int(pad * sr))
    return x[a:b], a / sr


def pauses(x, sr, min_s=0.12):
    """Silent stretches inside a clip: they anchor estimated word times at punctuation."""
    n = int(sr * 0.01)
    env = np.sqrt(np.mean(x[: len(x) // n * n].reshape(-1, n) ** 2, axis=1))
    quiet, out, start = env < 0.04 * env.max(), [], None
    for i, q in enumerate(np.append(quiet, False)):
        if q and start is None:
            start = i
        elif not q and start is not None:
            if (i - start) * 0.01 >= min_s and start > 0:
                out.append((start * 0.01, i * 0.01))
            start = None
    return out


def weight(w):
    return 1.0 + 1.6 * len(re.findall(r"[aeiouy]+", w.lower())) + 0.12 * len(w)


def estimate_words(text, x, sr):
    """Spread words by weight between pauses, assigning phrases to real pauses when counts match."""
    words = text.split()
    phrases, cur = [], []
    for w in words:
        cur.append(w)
        if w[-1] in ".,!?;:":
            phrases.append(cur); cur = []
    if cur:
        phrases.append(cur)
    dur, gaps = len(x) / sr, pauses(x, sr)
    # keep the longest pauses, one per phrase boundary
    gaps = sorted(sorted(gaps, key=lambda g: g[0] - g[1])[: len(phrases) - 1])
    if len(gaps) == len(phrases) - 1:
        edges = [0.0] + [e for g in gaps for e in g] + [dur]
        spans = list(zip(edges[::2], edges[1::2]))
    else:
        phrases, spans = [words], [(0.0, dur)]
    out = []
    for ph, (a, b) in zip(phrases, spans):
        tot, t = sum(map(weight, ph)), a
        for w in ph:
            d = (b - a) * weight(w) / tot
            out.append((w, t, t + d)); t += d
    return out


def synthesize(slug, provider=None):
    cfg, v, log = config(), load_video(slug), logger("voice", slug)
    prov = provider or cfg["voice"]["provider"]
    say, gap = PROVIDERS[prov], cfg["voice"]["gap_s"]
    lead = v.get("lead_in", 0.05)
    tracks, beats, words, t = [np.zeros(int(lead * SR), np.float32)], [], [], lead
    for b in v["beats"]:
        spoken = b["text"]
        for k, r in v.get("pronounce", {}).items():
            spoken = re.sub(rf"\b{re.escape(k)}\b", r, spoken)
        x, sr, tw = say(spoken, cfg["voice"]["voice"], b.get("speed", cfg["voice"]["speed"]))
        x, off = trim(x, sr)
        tw = [(w, max(0, s - off), e - off) for w, s, e in tw] if tw else estimate_words(b["text"], x, sr)
        x = resample_poly(x, SR // np.gcd(SR, sr), sr // np.gcd(SR, sr)).astype(np.float32)
        x *= 0.7 / np.abs(x).max()
        d, g = len(x) / SR, b.get("gap", gap)
        beats.append({"id": b["id"], "start": round(t, 3), "speech_end": round(t + d, 3), "end": round(t + d + g, 3)})
        words += [{"w": w, "s": round(t + s, 3), "e": round(t + e, 3), "b": b["id"]} for w, s, e in tw]
        tracks += [x, np.zeros(int(g * SR), np.float32)]
        t += len(x) / SR + int(g * SR) / SR
    tail = v.get("tail", 0.5)
    tracks.append(np.zeros(int(tail * SR), np.float32))
    beats[-1]["end"] = round(t + tail, 3)
    y = np.concatenate(tracks)
    out = build_dir(slug)
    sf.write(out / "narration.wav", y, SR)
    tl = {"slug": slug, "provider": prov, "voice": cfg["voice"]["voice"], "duration": round(len(y) / SR, 3), "beats": beats, "words": words, "video": v}
    if prov == "kokoro":   # eSpeak drafts are too robotic to align; ElevenLabs returns its own times
        from .listen import align
        log.info("%.0f%% of words timed from the audio", 100 * align(tl, out / "narration.wav"))
    (out / "timeline.json").write_text(json.dumps(tl, indent=1))
    log.info("narration %.1fs via %s", tl["duration"], prov)
    return tl
