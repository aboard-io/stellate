# Stellate 88 Physical Modeling Report

Updated: **2026-12-19T13:51:36.794Z** · Models in catalog: **24** · Last run: **percussion** · Catalog Avg Fit Score: **57.4/100** · Total NaNs: **0**

## Family Summary
| Family | Avg Fit Score |
|---|---|
| DRUMS | **60** / 100 |
| CYMBALS | **64.8** / 100 |
| EP | **58** / 100 |
| ORGAN | **40.1** / 100 |
| STRINGS | **58.5** / 100 |
| WIND | **72** / 100 |
| MALLETS | **47.6** / 100 |

## Individual Fitted Models (`physId 31..54`, Neural9 `prog 159..182`)
| ID | Prog | Model | Family | Ref Sample | Before | After | Δ | RMS dB | NaNs |
|---|---|---|---|---|---|---|---|---|---|
| 31 | 159 | **Jazz Kick** | DRUMS | `JAZZ KICK` | 59.8 | **63.9** | +4.1 | -27.7 dB | 0 |
| 32 | 160 | **Room Kick** | DRUMS | `ROOM KICK` | 58.3 | **66.8** | +8.5 | -26.9 dB | 0 |
| 33 | 161 | **Jazz Snare** | DRUMS | `JAZZ SNARE` | 54.6 | **56.5** | +1.9 | -29.5 dB | 0 |
| 34 | 162 | **Room Snare** | DRUMS | `ROOM SNARE` | 60.8 | **64** | +3.2 | -28.7 dB | 0 |
| 35 | 163 | **Brush Snare** | DRUMS | `BRUSH SNARE` | 52 | **55** | +3 | -28.6 dB | 0 |
| 36 | 164 | **Jazz Tom** | DRUMS | `JAZZ TOM MID` | 46.6 | **57.5** | +10.9 | -22.6 dB | 0 |
| 37 | 165 | **Floor Tom** | DRUMS | `JAZZ TOM LO` | 55.6 | **58.1** | +2.5 | -24.1 dB | 0 |
| 38 | 166 | **Side Stick** | DRUMS | `JAZZ RIM` | 55 | **58.4** | +3.4 | -28.1 dB | 0 |
| 39 | 167 | **Jazz Closed Hat** | CYMBALS | `JAZZ HAT` | 55.1 | **60.1** | +5 | -43.7 dB | 0 |
| 40 | 168 | **Jazz Open Hat** | CYMBALS | `JAZZ OPEN HAT` | 43.3 | **68.8** | +25.5 | -30.2 dB | 0 |
| 41 | 169 | **Jazz Ride** | CYMBALS | `JAZZ RIDE` | 66.8 | **68** | +1.2 | -31.1 dB | 0 |
| 42 | 170 | **Acoustic Crash** | CYMBALS | `JAZZ CRASH` | 59.1 | **62.1** | +3 | -30.1 dB | 0 |
| 43 | 171 | **Rhodes MkI** | EP | `Tine piano, FM` | 40.8 | **53.4** | +12.6 | -16.5 dB | 0 |
| 44 | 172 | **Wurlitzer 200A** | EP | `FM piano, sampled` | 38 | **52.1** | +14.1 | -16 dB | 0 |
| 45 | 173 | **Clavinet D6** | EP | `Clav, sampled` | 64.1 | **68.6** | +4.5 | -17 dB | 0 |
| 46 | 174 | **Cathedral Pipe Organ** | ORGAN | `Church organ, sampled` | 42 | **43.1** | +1.1 | -19.4 dB | 0 |
| 47 | 175 | **Hammond B3 Tonewheel** | ORGAN | `DRAWBAR ORGAN` | 28.9 | **31.2** | +2.3 | -18.8 dB | 0 |
| 48 | 176 | **Baroque Positive** | ORGAN | `REED ORGAN` | 45.1 | **46.1** | +1 | -18.4 dB | 0 |
| 49 | 177 | **Solo Violin** | STRINGS | `VIOLIN` | 55.6 | **66.2** | +10.6 | -20.2 dB | 0 |
| 50 | 178 | **Solo Cello** | STRINGS | `Cello, sampled` | 55.9 | **56.8** | +0.9 | -17 dB | 0 |
| 51 | 179 | **Chamber Strings** | STRINGS | `STRINGS` | 50 | **52.6** | +2.6 | -26 dB | 0 |
| 52 | 180 | **Concert Flute** | WIND | `Flute, sampled` | 72 | **72** | +0 | -18.3 dB | 0 |
| 53 | 181 | **Concert Marimba** | MALLETS | `Marimba, sampled` | 39 | **41.4** | +2.4 | -19 dB | 0 |
| 54 | 182 | **Motor Vibraphone** | MALLETS | `VIBRAPHONE` | 47.5 | **53.8** | +6.3 | -17.8 dB | 0 |

Re-run fitting anytime with:
```sh
node tools/model_lab/fit_models.mjs --apply
sh wasm/build.sh
```
