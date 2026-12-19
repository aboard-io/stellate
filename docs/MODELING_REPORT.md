# Stellate 88 Physical Modeling Report

Updated: **2026-12-19T06:21:04.011Z** · Models fitted: **24** · Avg Fit Score: **55.1/100** · Total NaNs: **0**

## Family Summary
| Family | Avg Fit Score |
|---|---|
| DRUMS | **52.7** / 100 |
| CYMBALS | **65.7** / 100 |
| EP | **58** / 100 |
| ORGAN | **40.1** / 100 |
| STRINGS | **58.5** / 100 |
| WIND | **72** / 100 |
| MALLETS | **47.6** / 100 |

## Individual Fitted Models (`physId 31..54`, Neural9 `prog 159..182`)
| ID | Prog | Model | Family | Ref Sample | Before | After | Δ | RMS dB | NaNs |
|---|---|---|---|---|---|---|---|---|---|
| 31 | 159 | **Jazz Kick** | DRUMS | `JAZZ KICK` | 33.6 | **51.8** | +18.2 | -27.4 dB | 0 |
| 32 | 160 | **Room Kick** | DRUMS | `ROOM KICK` | 33.4 | **45.4** | +12 | -25.6 dB | 0 |
| 33 | 161 | **Jazz Snare** | DRUMS | `JAZZ SNARE` | 37.8 | **51.5** | +13.7 | -29.4 dB | 0 |
| 34 | 162 | **Room Snare** | DRUMS | `ROOM SNARE` | 34 | **49.1** | +15.1 | -28.5 dB | 0 |
| 35 | 163 | **Brush Snare** | DRUMS | `BRUSH SNARE` | 39.4 | **50.4** | +11 | -28.4 dB | 0 |
| 36 | 164 | **Jazz Tom** | DRUMS | `JAZZ TOM MID` | 44.7 | **61.8** | +17.1 | -28.8 dB | 0 |
| 37 | 165 | **Floor Tom** | DRUMS | `JAZZ TOM LO` | 42.3 | **53.2** | +10.9 | -24.2 dB | 0 |
| 38 | 166 | **Side Stick** | DRUMS | `JAZZ RIM` | 41 | **58.6** | +17.6 | -29.2 dB | 0 |
| 39 | 167 | **Jazz Closed Hat** | CYMBALS | `JAZZ HAT` | 71.7 | **73.7** | +2 | -52.8 dB | 0 |
| 40 | 168 | **Jazz Open Hat** | CYMBALS | `JAZZ OPEN HAT` | 52.5 | **66.1** | +13.6 | -45.4 dB | 0 |
| 41 | 169 | **Jazz Ride** | CYMBALS | `JAZZ RIDE` | 54.6 | **61.4** | +6.8 | -39.9 dB | 0 |
| 42 | 170 | **Acoustic Crash** | CYMBALS | `JAZZ CRASH` | 49.1 | **61.6** | +12.5 | -38.7 dB | 0 |
| 43 | 171 | **Rhodes MkI** | EP | `TINE EP` | 40.8 | **53.4** | +12.6 | -16.5 dB | 0 |
| 44 | 172 | **Wurlitzer 200A** | EP | `FM EP` | 38 | **52.1** | +14.1 | -16 dB | 0 |
| 45 | 173 | **Clavinet D6** | EP | `CLAV` | 64.1 | **68.6** | +4.5 | -17 dB | 0 |
| 46 | 174 | **Cathedral Pipe Organ** | ORGAN | `CHURCH ORGAN` | 42 | **43.1** | +1.1 | -19.4 dB | 0 |
| 47 | 175 | **Hammond B3 Tonewheel** | ORGAN | `DRAWBAR ORGAN` | 28.9 | **31.2** | +2.3 | -18.8 dB | 0 |
| 48 | 176 | **Baroque Positive** | ORGAN | `REED ORGAN` | 45.1 | **46.1** | +1 | -18.4 dB | 0 |
| 49 | 177 | **Solo Violin** | STRINGS | `VIOLIN` | 55.6 | **66.2** | +10.6 | -20.2 dB | 0 |
| 50 | 178 | **Solo Cello** | STRINGS | `CELLO` | 55.9 | **56.8** | +0.9 | -17 dB | 0 |
| 51 | 179 | **Chamber Strings** | STRINGS | `STRINGS` | 50 | **52.6** | +2.6 | -26 dB | 0 |
| 52 | 180 | **Concert Flute** | WIND | `FLUTE` | 72 | **72** | +0 | -18.3 dB | 0 |
| 53 | 181 | **Concert Marimba** | MALLETS | `MARIMBA` | 39 | **41.4** | +2.4 | -19 dB | 0 |
| 54 | 182 | **Motor Vibraphone** | MALLETS | `VIBRAPHONE` | 47.5 | **53.8** | +6.3 | -17.8 dB | 0 |

Re-run fitting anytime with:
```sh
node tools/model_lab/fit_models.mjs --apply
sh wasm/build.sh
```
