Create one new video package for The Weird Variables from this backlog idea:

{{IDEA}}

Read CLAUDE.md, then study `videos/001-rain-without-drag/` as the quality bar, and `engine/lib.js` and `engine/characters.js` for the drawing toolkit.

1. **Research.** Find primary or institutional sources and open them. If the premise is wrong or cannot be supported, set the idea's `status` to `dropped` in `research/ideas/backlog.json` and stop.
2. **Write** `videos/NNN-short-name/` with `video.json`, `calc.py`, `sources.json`, `metadata.json`, `scene.js`. Shorts: 110 to 140 spoken words, one changed variable, the most striking consequence in the first sentence, escalation, then a payoff that reframes the start. Say so where the science is uncertain.
3. **Animate** something new. Reuse Vari, the variable switch, colours and captions. Do not reuse another video's scene structure, gags or script shape: YouTube's monetisation policy names "characters put in the same situation over and over again with the same outcome" as not allowed. Real computed motion where the topic allows. At least 7 distinct scenes, 3 thumbnails in `still('thumb')`. Keep important content between y=200 and y=1400 on Shorts.
4. **Sound**: choose a different seed, tempo, key and mood from recent videos; put effects on spoken words.
5. **Check**: `python -m twv validate <slug>`, `python -m twv build <slug>`, `python -m twv qc <slug>`. Open `build/contact.jpg` and look for overlaps, cut-off text and empty scenes. Fix and repeat until it passes and looks right.

Do not upload, approve, or change config.
