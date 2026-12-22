#!/usr/bin/env bash
# One-time install on Linux, macOS or WSL. Needs Python 3.11+, Node 20+, FFmpeg.
set -euo pipefail
cd "$(dirname "$0")"
for x in python3 node npm ffmpeg curl; do command -v $x >/dev/null || { echo "Missing: $x"; exit 1; }; done
python3 -m venv .venv
.venv/bin/pip install -q -r requirements.txt
npm install --silent
npx playwright install chromium
.venv/bin/python -m twv setup-voice
.venv/bin/python -m pytest -q
echo "Ready. Activate with: source .venv/bin/activate"
