# The Weird Variables: working notes

Read README.md for the structure. Explain things to the owner in simple Bangla; everything public is natural English.

## Hard rules
- Never upload anything public or scheduled unless `publishing.authorized` is true, and never flip that yourself. The owner does.
- No paid API unless `budget.allow_paid_apis` is true. No voice cloning.
- Every number in a script needs a claim with a calculation or a source. Set a source's `access` to `opened` only after reading the actual page.
- Never invent statistics. Backlog `evidence` and `competition` stay null until `twv evidence` fills them.
- Never commit `.env`, `secrets/`, or tokens.

## Making a video
Follow docs/CREATE_VIDEO_PROMPT.md. Draft timing offline with `--provider espeak-draft` (QC blocks that voice from upload). Look at `build/contact.jpg` and single frames before calling it done.

## Gotchas
- The YouTube API makes a video PUBLIC when privacy is omitted. `upload.body` always sends it.
- `cue()` and sfx cues throw if a word left the script. That is intended.
- Do not add `.ts` files here while this folder lives inside the aivo-ai-directory site: its tsconfig includes `**/*.ts`.
- Editorial scores in the backlog (curiosity, visual, originality…) are judgement, not data.
