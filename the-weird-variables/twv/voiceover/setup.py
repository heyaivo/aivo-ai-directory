"""Download the narrator (Kokoro, ~330 MB) and the QC listener (Whisper base.en, ~145 MB) once."""
import subprocess
import numpy as np
from ..config import MODELS, logger

BASE = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main"
VOICES = ["am_michael", "am_fenrir", "am_puck", "af_heart", "bm_george"]


def fetch(url, out, tries=30):
    for _ in range(tries):
        r = subprocess.run(["curl", "-fsSL", "-C", "-", "--speed-limit", "20000", "--speed-time", "8", "-o", str(out), url])
        if r.returncode == 0:
            return
        if r.returncode in (22, 56):  # HTTP error or proxy refusal: retrying will not help
            break
    raise SystemExit(f"Download failed: {url}")


def main():
    log, d = logger("setup"), MODELS / "kokoro"
    d.mkdir(parents=True, exist_ok=True)
    if not (d / "model.onnx").exists():
        fetch(f"{BASE}/onnx/model.onnx", d / "model.part")
        (d / "model.part").rename(d / "model.onnx")
    vs = {}
    for v in VOICES:
        f = d / f"{v}.bin"
        fetch(f"{BASE}/voices/{v}.bin", f)
        vs[v] = np.fromfile(f, np.float32).reshape(-1, 1, 256)
    np.savez(d / "voices.npz", **vs)
    w = MODELS / "whisper"
    w.mkdir(exist_ok=True)
    for f in ("config.json", "tokenizer.json", "vocabulary.txt", "model.bin"):
        if not (w / f).exists():
            fetch(f"https://huggingface.co/Systran/faster-whisper-base.en/resolve/main/{f}", w / (f + ".part"))
            (w / (f + ".part")).rename(w / f)
    log.info("voice and speech-check models ready in %s", MODELS)
