"""SQLite state: uploads, daily metrics, scheduler runs. data/ is git-ignored."""
import sqlite3
from .config import DATA

SCHEMA = """
CREATE TABLE IF NOT EXISTS uploads(
  slug TEXT PRIMARY KEY, sha256 TEXT, video_id TEXT, state TEXT, visibility TEXT,
  publish_at TEXT, thumbnail_ok INTEGER DEFAULT 0, error TEXT, updated TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS approvals(slug TEXT PRIMARY KEY, sha256 TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS metrics(
  video_id TEXT, day TEXT, metric TEXT, value REAL, source TEXT,
  PRIMARY KEY(video_id, day, metric));
CREATE TABLE IF NOT EXISTS retention(
  video_id TEXT, fetched TEXT, ratio REAL, watch REAL, PRIMARY KEY(video_id, fetched, ratio));
CREATE TABLE IF NOT EXISTS runs(job TEXT, key TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(job,key));
"""


def connect(path=None):
    if path is None:
        DATA.mkdir(exist_ok=True)
        path = DATA / "twv.sqlite"
    c = sqlite3.connect(path)
    c.row_factory = sqlite3.Row
    c.executescript(SCHEMA)
    return c
