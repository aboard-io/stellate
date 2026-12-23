# Switchyard and Lunar Relay

Both scores run for twenty bars in five four-bar cues. In Buchla 100 the ten **Study patch** entries are the source loops, in score order. The three-deck cues and the film gestures live in [workshop.mjs](workshop.mjs). Deck numbers in the score start at zero. Each cue specifies source, speed, copies, level, reverse and entry time in seconds. Sources 0–4 are patches. Sources 5–7 are struck metal, sweep and pulses.

| Cue | Switchyard · 120 BPM | Lunar Relay · 96 BPM |
| --- | --- | --- |
| 1 | 0s · Points with a backwards answer and short bursts of noise | 0s · Reversed Uplink at half speed with a low sweep |
| 2 | 8s · Signal enters above the pulse | 10s · The bass turns forward under the reversed Beacon |
| 3 | 16s · A double-speed line slips in three sixteenths late | 20s · Orbit and Eclipse with a high answering phrase |
| 4 | 24s · Struck metal marks the offbeat | 30s · Both lines run backwards across the descending sweep |
| 5 | 32s · Last car with Signal stretched across the close | 40s · The low Return outlasts the high voice |

Run from the worktree with Playwright and FFmpeg installed. Choose an empty output directory. The first command drives the Studio in a private Chromium context. It writes each Workshop mix, each two-strip Film print and each Glitch insert. The second cuts those sheets with the Studio's wipes, adds the titles, then uses FFmpeg for delay, level, fades and encoding.

```sh
node docs/video-studies/workshop.mjs ./workshop-prints
node docs/video-studies/finish.mjs ./workshop-prints
```

Each master is a stereo 48 kHz WAV and an H.264/AAC MP4 at 24 fps. The film advances in discrete exposures. The two rates are eight and 6.4 exposures per second respectively.
