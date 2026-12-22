# Niche findings and launch plan, 2026-12-22

Data: [feeds-2026-12-22.md](feeds-2026-12-22.md), 163 recent uploads from 12 channels, from YouTube's public feeds. Subscriber counts need the API (`python -m twv research`), so "large relative to subscribers" is not answered yet. The channels were chosen by hand and from web search: this is not a random sample of the niche.

## What the data shows

- **A newer "what if" channel can break out.** [What would happen?](https://www.youtube.com/channel/UCQVW6fQ-DDdSNXTJTWR-iug) has a median near 7,600 views, with one Short at 113,000: "What if you took the immortal snail deal?" Its other high points (Trojan Horse, Sisyphus's snowball) also start from something people already recognise.
- **Volume alone does not carry it.** [What If Animations](https://www.youtube.com/channel/UC9Y1gzJl13t9ltjzodyUvbQ) posts several times a day and sits near 1,000 views a video. [WhatIfAnimated](https://www.youtube.com/channel/UCvFthKwZx-jolmsC2oyWmVA) also posts at a high rate, with a median of zero shown in the feed.
- **Everyday questions travel.** MinuteEarth's top recent Short is "Can it actually be too cold to snow?" at 4.4 times its median within days.
- **The format is crowded.** Several small channels already use code animation or list their sources, so neither sets us apart.

These are patterns in a small sample, not rules.

## Search demand (YouTube autocomplete, 2026-12-22)

People already type "what if friction disappeared for 5 seconds" and "for 10 seconds", so that idea has demand and is well covered. "What if rain fell all at once" and "what if rain never stops" appear; **rain without air drag does not**. That suggests an open angle but also no proven search demand, so our first Short depends on its hook, not on search.

## Position

One variable per video, always shown as a physical switch. The number on screen is always calculated. A recurring test subject, Vari. When nobody knows, we say so. Whether viewers care is a hypothesis to test with retention data.

## Plan

1. Release rain without drag. Compare the retention curve with the beats in the weekly report.
2. Make four more Shorts, one from each other pillar and one more physics, each with a familiar starting point. Suggested: mercury balloon, flea jump, gecko, cylindrical train wheels.
3. Draw no conclusion before five videos have 500+ views at 7 days.
4. Animate the long pilot (what if ice sank?) once a Short in the same pillar has shown what holds attention.

## Name check

`@theweirdvariables` is in use: a channel called The Weird Variables with one upload, created 2026-12-17. `@weirdvariables`, `@theweirdvariable` and `@theweirdvariableshq` returned "not found" on 2026-12-22, which does not guarantee YouTube will grant them.

## Policy, read on Google's own pages 2026-12-22

- [Monetisation](https://support.google.com/youtube/answer/1311392): content must not be "mass-produced, generic, repetitive". A series with recurring characters is allowed if each video has a distinct storyline or focus. Characters "put in the same situation over and over again with the same outcome" are not.
- [Altered content](https://support.google.com/youtube/answer/14328491): fully animated video is listed as not needing disclosure. YouTube may add a label itself for AI audio.
- [Quota](https://developers.google.com/youtube/v3/determine_quota_cost): 100 uploads and 100 searches a day, plus 10,000 units for everything else.
- [API changes](https://developers.google.com/youtube/v3/revision_history): since 2026-11-02 uploads from unverified projects are no longer forced private. If visibility is not sent, the video is public.
