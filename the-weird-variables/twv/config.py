"""Paths, config and logging shared by every module."""
import json, logging, os
from pathlib import Path
import yaml

ROOT = Path(__file__).resolve().parent.parent
VIDEOS, DATA, LOGS = ROOT / "videos", ROOT / "data", ROOT / "logs"
MODELS, SECRETS = ROOT / "models", ROOT / "secrets"


def load_env():
    f = ROOT / ".env"
    if f.exists():
        for line in f.read_text().splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                if v.strip():
                    os.environ.setdefault(k.strip(), v.strip().strip('"'))


def config():
    load_env()
    return yaml.safe_load((ROOT / "config/config.yaml").read_text())


def video_dir(slug):
    d = VIDEOS / slug
    if not (d / "video.json").exists():
        raise SystemExit(f"No such video: videos/{slug}/video.json")
    return d


def load_video(slug):
    return json.loads((video_dir(slug) / "video.json").read_text())


def build_dir(slug):
    b = video_dir(slug) / "build"
    b.mkdir(exist_ok=True)
    return b


def logger(name="twv", slug=None):
    LOGS.mkdir(exist_ok=True)
    log = logging.getLogger(f"{name}.{slug}" if slug else name)
    if not log.handlers:
        log.setLevel(logging.INFO)
        log.propagate = False
        fmt = logging.Formatter("%(asctime)s %(levelname)s %(name)s | %(message)s")
        for h in (logging.StreamHandler(), logging.FileHandler(LOGS / f"{slug or name}.log")):
            h.setFormatter(fmt)
            log.addHandler(h)
    return log
