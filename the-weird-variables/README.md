# The Weird Variables

Production system for a faceless YouTube channel of science-backed visual thought experiments.
*Change one thing. Watch reality react.*

Setup in Bangla, including YouTube sign-in: [docs/SETUP_BN.md](docs/SETUP_BN.md)

## Make a video

```bash
./setup.sh && source .venv/bin/activate
python -m twv ideas                          # ranked topics
python -m twv validate 001-rain-without-drag # facts, sources, structure
python -m twv build    001-rain-without-drag # voice, sound, animation, thumbnails
python -m twv qc       001-rain-without-drag # quality gate
python -m twv upload   001-rain-without-drag # always unlisted
python -m twv approve  001-rain-without-drag # after you watched it
python -m twv schedule 001-rain-without-drag # needs publishing.authorized: true
```

`python -m twv -h` lists the rest (research, analytics, reports, scheduler).

## How a video is made

Each video is a folder in `videos/`:

| File | Purpose |
|---|---|
| `video.json` | Script as beats, claims behind each beat, assumptions, sound cues, music settings |
| `calc.py` | Recomputes every number in the script |
| `sources.json` | Source links, what each supports, and how it was checked |
| `scene.js` | The animation, original to this video |
| `metadata.json` | Titles, description, tags, thumbnail, disclosure decision |
| `build/` | Generated output, not in git |

Narration is made first, which gives the time of every word. Scenes and sound effects attach to words (`cue('race', 'twenty')`), so picture, sound and captions stay in sync when the voice or script changes. Frames are pure functions of time, drawn on canvas in headless Chromium by several tabs at once.

**Why not Remotion:** it needs a paid licence for larger companies. This renderer is about 100 lines with no licence condition.

## Code map

`engine/` renderer, drawing toolkit, recurring characters · `twv/scripting` fact gate · `twv/voiceover` narrator · `twv/editing` sound, mix, render, QC · `twv/youtube` sign-in and upload · `twv/analytics` data and reports · `twv/automation` scheduler · `twv/research` competitor data and backlog

## Run without a computer being open

The scheduler does not depend on any chat session, but the machine it runs on must stay on. On a VPS (2+ cores, 4 GB RAM):

```bash
sudo useradd -r -m twv; sudo cp -r . /opt/the-weird-variables; sudo chown -R twv /opt/the-weird-variables
sudo -u twv /opt/the-weird-variables/setup.sh
sudo cp deploy/twv.service /etc/systemd/system/ && sudo systemctl enable --now twv
```

Or by cron: `*/15 * * * * cd /opt/the-weird-variables && .venv/bin/python -m twv tick`. Sign in to YouTube on a computer with a browser, then copy `secrets/token.json` over `scp`.

What it does by itself: renders and checks finished packages, uploads, schedules, fetches analytics, writes the weekly report. Writing *new* scripts and animation needs a creative step: with `creative.provider: claude_cli` it runs Claude Code headlessly using your plan's usage. With `off` it waits for new packages.
