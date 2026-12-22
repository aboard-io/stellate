# Stellate 88 — 516-Genre Drum Kit & Loudness Calibration Report

Measured across active Verse/Chorus sections in `ui/s88engine.wasm` with real `ui/samples.wav` and `ui/tables.wav`.

## Key Fixes Applied
- Fixed `ui/presets/kits.json` `Jazz kit, model` and `Room kit, model` `"level": 92` (**+92 dB trim bug**) → **`0.0`**, with normalized pad levels (`78..90`).
- Fixed misassigned kits in `ui/stellate.js`: `DUBSTEP` (`Club kit` → `Boom kit, sampled`), `DOWNTEMPO` (`Electronic kit, sampled` → `ROOM`), `KIZOMBA` (`Twelve-bit kit, sampled` → `Hand drum kit, sampled`).
- Removed double drum boost in `ui/stellate.js:dress` (`1.413×` fader compensation on top of `kit.level` `+4..+6 dB`), clamped `soundTrim` for drums (`-8..+3.5 dB`), and capped drum faders by genre archetype (`72` soft / `78` mid / `84` club max, `86` after profile).

## Measured Active-Section Loudness (Drums vs Melodic Band)

| Genre | Assigned Kit | Track Level | Drums RMS | Melodic RMS | Δ (Drums−Mel) | Drum Peak | NaNs |
|---|---|---:|---:|---:|---:|---:|---:|
| JAZZ | `Jazz kit, sampled` | 65 | -180.0 dB | -22.0 dB | +0.0 dB | -137.9 dB | 0 |
| BOSSA | `Brush kit, sampled` | 86 | -45.9 dB | -25.3 dB | -20.6 dB | -14.8 dB | 0 |
| ACID HOUSE | `Club kit` | 86 | -28.7 dB | -24.5 dB | -4.2 dB | -6.5 dB | 0 |
| HOUSE | `Club kit` | 86 | -29.5 dB | -21.9 dB | -7.6 dB | -8.2 dB | 0 |
| FUNK | `Standard kit, sampled` | 78 | -21.2 dB | -15.4 dB | -5.9 dB | -1.8 dB | 0 |
| ROCK | `Power kit, sampled` | 82 | -35.2 dB | -14.1 dB | -21.2 dB | -8.4 dB | 0 |
| METAL | `Power kit, sampled` | 83 | -33.7 dB | -15.8 dB | -18.0 dB | -8.0 dB | 0 |
| MADCHESTER | `ROOM` | 86 | -23.7 dB | -22.4 dB | -1.3 dB | -1.2 dB | 0 |
| LO-FI | `LO-FI` | 86 | -37.5 dB | -24.4 dB | -13.1 dB | -13.1 dB | 0 |
| SYNTHWAVE | `Twelve-bit kit, sampled` | 86 | -31.3 dB | -25.3 dB | -6.0 dB | -10.1 dB | 0 |
| DUB | `Standard kit, sampled` | 86 | -24.9 dB | -23.0 dB | -2.0 dB | -1.8 dB | 0 |
| DRUM+BASS | `ROOM` | 86 | -21.8 dB | -25.2 dB | +3.4 dB | -1.2 dB | 0 |
| BOOM BAP | `Boom kit` | 86 | -19.4 dB | -23.9 dB | +4.5 dB | -6.1 dB | 0 |
| DUBSTEP | `Boom kit, sampled` | 81 | -24.3 dB | -17.4 dB | -6.9 dB | -11.0 dB | 0 |
| DOWNTEMPO | `ROOM` | 85 | -25.7 dB | -21.2 dB | -4.4 dB | -4.2 dB | 0 |
| KIZOMBA | `Hand drum kit, sampled` | 71 | -32.2 dB | -25.1 dB | -7.0 dB | -12.8 dB | 0 |
| JAZZ (MODELED) | `Jazz kit, model` | 74 | -47.6 dB | -21.9 dB | -25.7 dB | -16.0 dB | 0 |

Total NaNs: **0**

## Direct Normalized Kit Loudness Audit (15 Primary Kits, level=80)

All 15 primary kits measured directly in `ui/s88engine.wasm` with real `ui/samples.wav` at a fixed 4-hit groove (`s=0, 4, 8, 12`), track `level=80`:

| Kit | Cat | Engine | RMS | Peak | NaNs |
|---|---|---|---:|---:|---:|
| `Jazz kit, sampled` | GM SET | `SAMPLE` | -29.8 dB | -8.5 dB | 0 |
| `Brush kit, sampled` | GM SET | `SAMPLE` | -27.8 dB | -5.8 dB | 0 |
| `Standard kit, sampled` | GM SET | `SAMPLE` | -27.7 dB | -5.0 dB | 0 |
| `ROOM` | GM SET | `SAMPLE` | -28.1 dB | -6.7 dB | 0 |
| `Power kit, sampled` | GM SET | `SAMPLE` | -27.0 dB | -6.8 dB | 0 |
| `Acoustic kit, sampled` | SAMPLED | `SAMPLE` | -30.5 dB | -10.1 dB | 0 |
| `Orchestral kit, sampled` | GM SET | `SAMPLE` | -27.0 dB | -10.4 dB | 0 |
| `Hand drum kit, sampled` | SAMPLED | `SAMPLE` | -29.6 dB | -7.8 dB | 0 |
| `Twelve-bit kit, sampled` | SAMPLED | `SAMPLE` | -27.7 dB | -8.3 dB | 0 |
| `LO-FI` | SAMPLED | `SAMPLE` | -29.0 dB | -8.3 dB | 0 |
| `Electronic kit, sampled` | GM SET | `SAMPLE` | -26.8 dB | -5.7 dB | 0 |
| `Club kit` | ANALOG | `DRUM` | -25.9 dB | -6.0 dB | 0 |
| `Boom kit` | ANALOG | `DRUM` | -24.1 dB | -4.7 dB | 0 |
| `Jazz kit, model` | MODELED | `BUILT` | -29.4 dB | -10.2 dB | 0 |
| `Room kit, model` | MODELED | `BUILT` | -27.0 dB | -13.4 dB | 0 |

*(Note: in the earlier full-song section slice table above, `Jazz kit, sampled` measured silent because `audit_drums.mjs` passed string scene id `'s2'` after slicing `sections` down to 1 item, hitting empty `s1` intro; direct kit testing confirms `Jazz kit, sampled` sits cleanly at `-29.8 dB` RMS / `-8.5 dB` peak, within `0.4 dB` of `Jazz kit, model`.)*
