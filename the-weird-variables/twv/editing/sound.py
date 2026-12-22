"""Original music and sound effects, synthesised here. No samples, so nothing to license."""
import re
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
T = lambda d: np.arange(int(d * SR)) / SR
rng = np.random.default_rng(7)
noise = lambda d: rng.standard_normal(int(d * SR))


def filt(x, lo=None, hi=None):
    if lo and hi:
        return sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), x)
    return sosfilt(butter(2, lo or hi, "high" if lo else "low", fs=SR, output="sos"), x)


def sweep(f0, f1, d):
    f = f0 * (f1 / f0) ** (T(d) / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def fade(x, a=0.01, r=0.05):
    n, m = min(len(x), int(a * SR)), min(len(x), int(r * SR))
    x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[len(x) - m:] *= np.linspace(1, 0, m)
    return x


def whoosh(d=0.45):
    t = T(d); return np.sin(np.pi * t / d) ** 2 * (filt(noise(d), 300, 1400) + .6 * filt(noise(d), 1400, 5000) * t / d)
def pop(d=0.12): return sweep(320, 880, d) * np.exp(-T(d) * 32)
def drip(d=0.22): return sweep(620, 1500, d) * np.exp(-T(d) * 24)
def clunk(d=0.35):
    t = T(d); return np.sin(2*np.pi*95*t)*np.exp(-t*20) + .5*np.sin(2*np.pi*410*t)*np.exp(-t*45) + .5*filt(noise(d), 1500, 6000)*np.exp(-t*90)
def boom(d=1.1): return sweep(120, 34, d) * np.exp(-T(d) * 4.5) + .35 * filt(noise(d), hi=400) * np.exp(-T(d) * 9)
def splash(d=0.7): return filt(noise(d), 900, 7000) * np.exp(-T(d) * 7) + .5 * filt(noise(d), 200, 900) * np.exp(-T(d) * 11)
def rip(d=0.32):
    t = T(d); return filt(noise(d), 1200, 8000) * (.35 + .65 * (np.sin(2*np.pi*46*t + 5*t*t) > 0)) * np.exp(-t * 7)
def ting(d=0.6):
    t = T(d); return sum(a*np.sin(2*np.pi*f*t)*np.exp(-t*k) for f, a, k in ((2310,.5,9),(3720,.35,13),(5480,.2,18))) + .3*filt(noise(d), lo=5000)*np.exp(-t*70)
def spray(d=0.9): return filt(noise(d), 2500, 9000) * np.exp(-T(d) * 3.2) + .7 * clunk(d)
def stop(d=0.5): return sweep(700, 60, d) * np.exp(-T(d) * 5) + .4 * filt(noise(d), 400, 2500) * np.exp(-T(d) * 12)
def sparkle(d=0.9):
    y = np.zeros(int(d * SR))
    for i, s in enumerate((0, 4, 7, 12)):
        n = int(i * .075 * SR); t = T(d)[: len(y) - n]; y[n:] += np.sin(2*np.pi*1046.5*2**(s/12)*t) * np.exp(-t*8)
    return y * .5
def rattle(d=1.0):
    y = np.zeros(int(d * SR)); k = T(.03)
    for i in range(44):
        n = int((i / 44) ** .8 * (d - .04) * SR); y[n:n+len(k)] += np.sin(2*np.pi*(500 + 22*i)*k) * np.exp(-k*140)
    return y
# sustained: take a duration
def wind(d): return fade(filt(noise(d), 250, 1100) * (1 + .35 * np.sin(2*np.pi*.9*T(d))), .02, .03)
def rain(d): return fade(filt(noise(d), 1100, 9000) * .7, .1, .12)
def rise(d): return fade(sweep(140, 900, d) * .35 + filt(noise(d), 500, 3000) * .8, .02, .02) * (T(d) / d) ** 1.8
def turbine(d): t = T(d); return fade(.4*np.sin(2*np.pi*420*t) + .25*np.sin(2*np.pi*845*t) + .8*filt(noise(d), 300, 2500), .1, .15)


FX = {k: globals()[k] for k in "whoosh pop drip clunk boom splash rip ting spray stop sparkle rattle".split()}
SUSTAINED = {k: globals()[k] for k in "wind rain rise turbine".split()}


def when(tl, ref):
    """'beat' or 'beat:word' -> seconds. Raises if the script no longer contains the cue."""
    b, _, w = ref.partition(":")
    beat = next((x for x in tl["beats"] if x["id"] == b), None)
    if not beat:
        raise ValueError(f"sfx cue: no beat '{b}'")
    if not w:
        return beat["start"]
    n = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
    for x in tl["words"]:
        if x["b"] == b and n(x["w"]) == n(w):
            return x["s"]
    raise ValueError(f"sfx cue: '{w}' not spoken in beat '{b}'")


def add(y, x, at, g):
    a = int(at * SR)
    if a < 0:
        x, a = x[-a:], 0
    x = x[: max(0, len(y) - a)]
    y[a:a + len(x)] += x * g


def sfx_track(tl, n):
    y = np.zeros(n)
    for e in tl["video"].get("sfx", []):
        at = when(tl, e["at"]) + e.get("offset", 0)
        if e["fx"] in SUSTAINED:
            end = when(tl, e["until"]) + e.get("until_offset", 0) if "until" in e else tl["duration"]
            x = SUSTAINED[e["fx"]](end - at)
        else:
            x = FX[e["fx"]]()
        add(y, x / (np.abs(x).max() + 1e-9), at, e.get("gain", 1))
    return y


# ---- music ------------------------------------------------------------------
MOODS = {  # (scale, chord roots as scale degrees per bar)
    "curious": ([0, 2, 3, 5, 7, 9, 10], [0, 3, 5, 4]),   # dorian: puzzled but bright
    "wonder":  ([0, 2, 4, 6, 7, 9, 11], [0, 1, 4, 1]),   # lydian
    "tense":   ([0, 2, 3, 5, 7, 8, 10], [0, 5, 3, 4]),   # minor
}


def music(d, seed=1, bpm=104, root=50, mood="curious"):
    """Mallet + bass + shaker bed. Seed, key, tempo and mood change the piece per video."""
    r, (sc, prog) = np.random.default_rng(seed), MOODS[mood]
    y, beat = np.zeros(int(d * SR) + SR), 60 / bpm
    hz = lambda deg, o=0: 440 * 2 ** ((root + 12 * (o + deg // 7) + sc[deg % 7] - 69) / 12)

    def note(f, at, g, k, dur=1.2, h=((1, 1), (4, .28), (10, .06))):
        t = T(dur); add(y, sum(a * np.sin(2*np.pi*f*m*t) * np.exp(-t*k*(1 + .35*m)) for m, a in h) * np.minimum(1, t * 400), at, g)

    pats = [r.choice([0, 2, 4, 5, 7, 9], 8) for _ in range(2)]
    gate = [r.random(8) < .68 for _ in range(2)]
    bars = int(d / (4 * beat)) + 1
    for b in range(bars):
        t0, deg = b * 4 * beat, prog[b % 4]
        for s in range(8):
            if gate[b // 2 % 2][s] or s == 0:
                note(hz(deg + int(pats[b // 2 % 2][s]), 1), t0 + s * beat / 2 + (s % 2) * .02, .3 * (.8 + .4 * r.random()), 4.5)
        for s, g in ((0, 1), (1.5, .6), (2.5, .8)):
            note(hz(deg, -1), t0 + s * beat, .5 * g, 2.6, h=((1, 1), (2, .35), (3, .1)))
        if b >= 2:
            for s in range(8):
                x = filt(noise(.06), lo=6000) * np.exp(-T(.06) * 70); add(y, x, t0 + s * beat / 2, .05 if s % 2 else .025)
    y = y[: int(d * SR)]
    return fade(y / np.abs(y).max(), .05, 1.0)
