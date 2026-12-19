# Stellate 88 — 516-Genre Drum Kit & Loudness Calibration Report

Measured across active Verse/Chorus sections in `ui/s88engine.wasm` with real `ui/samples.wav` and `ui/tables.wav`.

## Key Fixes Applied
- Fixed `ui/presets/kits.json` `MODELED JAZZ` and `MODELED ACOUSTIC` `"level": 92` (**+92 dB trim bug**) → **`0.0`**, with normalized pad levels (`78..90`).
- Fixed misassigned kits in `ui/stellate.js`: `DUBSTEP` (`CLUB` → `BOOM SAMPLES`), `DOWNTEMPO` (`ELECTRONIC` → `ROOM`), `KIZOMBA` (`12-BIT` → `PERC`).
- Removed double drum boost in `ui/stellate.js:dress` (`1.413×` fader compensation on top of `kit.level` `+4..+6 dB`), clamped `soundTrim` for drums (`-8..+3.5 dB`), and capped drum faders by genre archetype (`72` soft / `78` mid / `84` club max, `86` after profile).

## Measured Active-Section Loudness (Drums vs Melodic Band)

| Genre | Assigned Kit | Track Level | Drums RMS | Melodic RMS | Δ (Drums−Mel) | Drum Peak | NaNs |
|---|---|---:|---:|---:|---:|---:|---:|
| JAZZ | `JAZZ` | 65 | -180.0 dB | -22.0 dB | +0.0 dB | -137.9 dB | 0 |
| BOSSA | `BRUSH` | 86 | -45.9 dB | -25.3 dB | -20.6 dB | -14.8 dB | 0 |
| ACID HOUSE | `CLUB` | 86 | -28.7 dB | -24.5 dB | -4.2 dB | -6.5 dB | 0 |
| HOUSE | `CLUB` | 86 | -29.5 dB | -21.9 dB | -7.6 dB | -8.2 dB | 0 |
| FUNK | `STANDARD` | 78 | -21.2 dB | -15.4 dB | -5.9 dB | -1.8 dB | 0 |
| ROCK | `POWER` | 82 | -35.2 dB | -14.1 dB | -21.2 dB | -8.4 dB | 0 |
| METAL | `POWER` | 83 | -33.7 dB | -15.8 dB | -18.0 dB | -8.0 dB | 0 |
| MADCHESTER | `ROOM` | 86 | -23.7 dB | -22.4 dB | -1.3 dB | -1.2 dB | 0 |
| LO-FI | `LO-FI` | 86 | -37.5 dB | -24.4 dB | -13.1 dB | -13.1 dB | 0 |
| SYNTHWAVE | `12-BIT` | 86 | -31.3 dB | -25.3 dB | -6.0 dB | -10.1 dB | 0 |
| DUB | `STANDARD` | 86 | -24.9 dB | -23.0 dB | -2.0 dB | -1.8 dB | 0 |
| DRUM+BASS | `ROOM` | 86 | -21.8 dB | -25.2 dB | +3.4 dB | -1.2 dB | 0 |
| BOOM BAP | `BOOM` | 86 | -19.4 dB | -23.9 dB | +4.5 dB | -6.1 dB | 0 |
| DUBSTEP | `BOOM SAMPLES` | 81 | -24.3 dB | -17.4 dB | -6.9 dB | -11.0 dB | 0 |
| DOWNTEMPO | `ROOM` | 85 | -25.7 dB | -21.2 dB | -4.4 dB | -4.2 dB | 0 |
| KIZOMBA | `PERC` | 71 | -32.2 dB | -25.1 dB | -7.0 dB | -12.8 dB | 0 |
| JAZZ (MODELED) | `MODELED JAZZ` | 74 | -47.6 dB | -21.9 dB | -25.7 dB | -16.0 dB | 0 |

Total NaNs: **0**

## Direct Normalized Kit Loudness Audit (15 Primary Kits, level=80)

All 15 primary kits measured directly in `ui/s88engine.wasm` with real `ui/samples.wav` at a fixed 4-hit groove (`s=0, 4, 8, 12`), track `level=80`:

| Kit | Cat | Engine | RMS | Peak | NaNs |
|---|---|---|---:|---:|---:|
| `JAZZ` | GM SET | `SAMPLE` | -29.8 dB | -8.5 dB | 0 |
| `BRUSH` | GM SET | `SAMPLE` | -27.8 dB | -5.8 dB | 0 |
| `STANDARD` | GM SET | `SAMPLE` | -27.7 dB | -5.0 dB | 0 |
| `ROOM` | GM SET | `SAMPLE` | -28.1 dB | -6.7 dB | 0 |
| `POWER` | GM SET | `SAMPLE` | -27.0 dB | -6.8 dB | 0 |
| `ACOUSTIC` | SAMPLED | `SAMPLE` | -30.5 dB | -10.1 dB | 0 |
| `ORCHESTRA` | GM SET | `SAMPLE` | -27.0 dB | -10.4 dB | 0 |
| `PERC` | SAMPLED | `SAMPLE` | -29.6 dB | -7.8 dB | 0 |
| `12-BIT` | SAMPLED | `SAMPLE` | -27.7 dB | -8.3 dB | 0 |
| `LO-FI` | SAMPLED | `SAMPLE` | -29.0 dB | -8.3 dB | 0 |
| `ELECTRONIC` | GM SET | `SAMPLE` | -26.8 dB | -5.7 dB | 0 |
| `CLUB` | ANALOG | `DRUM` | -25.9 dB | -6.0 dB | 0 |
| `BOOM` | ANALOG | `DRUM` | -24.1 dB | -4.7 dB | 0 |
| `MODELED JAZZ` | MODELED | `BUILT` | -29.4 dB | -10.2 dB | 0 |
| `MODELED ACOUSTIC` | MODELED | `BUILT` | -27.0 dB | -13.4 dB | 0 |

*(Note: in the earlier full-song section slice table above, `JAZZ` measured silent because `audit_drums.mjs` passed string scene id `'s2'` after slicing `sections` down to 1 item, hitting empty `s1` intro; direct kit testing confirms `JAZZ` sits cleanly at `-29.8 dB` RMS / `-8.5 dB` peak, within `0.4 dB` of `MODELED JAZZ`.)*
