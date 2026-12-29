# General MIDI Models: Audit and Plan

Start with the [instrument coverage tracker](INSTRUMENT-COVERAGE.md) for the current port list. The [GM table](../ui/os/doc/gm-table.js) now routes all 128 programs through 96 model-bank entries and 32 synth patches. Eighteen programs have a dedicated InstrumentKit declaration. Two more instruments, Cornett and Flugelhorn, sit outside the GM list.

## Summary

The first audit compared our models with Neural-DDSP at **48 kHz** in Node. It used `ui/s88engine.wasm` and subtracted an idle baseline of 1.55% of real time. **The tables below record the decisions at that time.** Later fitting rounds changed the program assignments. The network remains available as a separate instrument.

- **Initial selection.** The first pass chose 33 models and 32 SPL synth patches. The other 63 programs used the 196 KB Neural-DDSP bank in `ddsp-gm.bin` and `ddsp-fam-0..15.bin`. The synth patches cost about a third as much to run as the network and needed a listening pass.
- **Reasons for holding back 63 programs.** Six models scored better but failed a playability check. Thirteen scored worse. Sixteen lacked recordings in `../stellate-ref` and another 28 lacked a model preset. The next two tables name the first three groups.
- **Refit results.** Harpsichord improved from 6.29 to 6.24 dB in the struck fitter and from 23.23 to 22.76 dB on the audit WAVs. The network scored 21.7 dB. The team kept the new table in `src/stellate88/StruckKeysTables.inc`. They rejected the vibraphone (5.29 to 5.30 dB), steel pan (8.99 to 9.07 dB) and piccolo (9.32 to 11.89 dB on three recordings) candidates. Trombone improved from 22.66 to 18.86 dB but failed the attack and noise checks.
- **Measurements.** At that point 69 melodic programs had model presets and 18 drum notes used fitted skins from `Struck.cpp`. Of 52 programs with recordings for both versions, 38 models beat the network. Median loss fell from 27.1 to 19.1 dB and median CPU from 1.52% to 0.67%.
- **Listen again.** Run `node tools/fit/gm_listen.mjs` and open `build/gm-listen/index.html`. For a fresh measurement run `node tools/fit/audit.mjs --out build/gm-audit.md`. A separate output path keeps the later fitting notes in this document intact.

### Kept on Network: 16 Unmeasured Acoustic Models (For a Person to Hear)

| # | Program | Model preset | Reason |
|---|---|---|---|
| 7 | Clav | `Clav, model` | network kept: unmeasured (Clav, model, no recordings); listed for a person to hear |
| 10 | Music Box | `Music box, model` | network kept: unmeasured (Music box, model, no recordings); listed for a person to hear |
| 15 | Dulcimer | `Dulcimer, model` | network kept: unmeasured (Dulcimer, model, no recordings); listed for a person to hear |
| 16 | Drawbar Organ | `Tonewheel organ, model` | network kept: unmeasured (Tonewheel organ, model, no recordings); listed for a person to hear |
| 17 | Percussive Organ | `Tonewheel organ, model` | network kept: unmeasured (Tonewheel organ, model, no recordings); listed for a person to hear |
| 18 | Rock Organ | `Tonewheel organ, model` | network kept: unmeasured (Tonewheel organ, model, no recordings); listed for a person to hear |
| 23 | Tango Accordion | `Bandoneon, model` | network kept: unmeasured (Bandoneon, model, no recordings); listed for a person to hear |
| 48 | String Ensemble 1 | `String quartet, model` | network kept: unmeasured (String quartet, model, no recordings); listed for a person to hear |
| 59 | Muted Trumpet | `Muted trumpet, model` | network kept: unmeasured (Muted trumpet, model, no recordings); listed for a person to hear |
| 61 | Brass Section | `Brass section, model` | network kept: unmeasured (Brass section, model, no recordings); listed for a person to hear |
| 69 | English Horn | `English horn, model` | network kept: unmeasured (English horn, model, no recordings); listed for a person to hear |
| 75 | Pan Flute | `Pan pipes, model` | network kept: unmeasured (Pan pipes, model, no recordings); listed for a person to hear |
| 77 | Shakuhachi | `Shakuhachi, model` | network kept: unmeasured (Shakuhachi, model, no recordings); listed for a person to hear |
| 107 | Koto | `Koto, model` | network kept: unmeasured (Koto, model, no recordings); listed for a person to hear |
| 110 | Fiddle | `Violin, model` | network kept: unmeasured (Violin, model, no recordings); listed for a person to hear |
| 115 | Woodblock | `World kit, model (woodblock)` | network kept: unmeasured (World kit, model (woodblock), no recordings); listed for a person to hear |

### Kept on Network: 13 Refit Models + 6 Playability-Rail Holdbacks

| # | Program | Bucket | Model preset | Reason |
|---|---|---|---|---|
| 6 | Harpsichord | Refit (worse held-out) | `Harpsichord, model` | network kept: model worse on held-out notes (23 vs 21.7; refit improved to 22.8, still behind) |
| 21 | Accordion | Refit (worse held-out) | `Accordion, model` | network kept: model worse on held-out notes (20.6 vs 12.6) |
| 40 | Violin | Refit (worse held-out) | `Violin, model` | network kept: model worse on held-out notes (20.9 vs 20.5) |
| 41 | Viola | Refit (worse held-out) | `Viola, model` | network kept: model worse on held-out notes (34.5 vs 31.3) |
| 42 | Cello | Refit (worse held-out) | `Cello, model` | network kept: model worse on held-out notes (32.8 vs 28.3) |
| 43 | Contrabass | Refit (worse held-out) | `Double bass, model` | network kept: model worse on held-out notes (26.4 vs 22.8) |
| 52 | Choir Aahs | Refit (worse held-out) | `Wide choir, sung` | network kept: model worse on held-out notes (28.5 vs 27.9) |
| 57 | Trombone | Refit (worse held-out) | `Trombone, model` | network kept: model worse on held-out notes (19.1 vs 14.3; refit failed attack/noise rail) |
| 72 | Piccolo | Refit (worse held-out) | `Piccolo, model` | network kept: model worse on held-out notes (57.3 vs 57; only 3 valid recordings) |
| 74 | Recorder | Refit (worse held-out) | `Recorder, model` | network kept: model worse on held-out notes (24.4 vs 22.1) |
| 104 | Sitar | Refit (worse held-out) | `Sitar, model` | network kept: model worse on held-out notes (21 vs 18) |
| 114 | Steel Drums | Refit (worse held-out) | `Steel pan, model` | network kept: model worse on held-out notes (43.1 vs 38.9; refit did not improve held-out) |
| 117 | Melodic Tom | Refit (worse held-out) | `Jazz kit, model (tom)` | network kept: model worse on held-out notes (56.2 vs 49.4) |
| 5 | Electric Piano 2 | Playability rail | `Reed piano, model` | network kept: model beat network (14.7 vs 17.6) but failed key-range rail (note 108 drops 19 dB to -76 dB soft) |
| 33 | Electric Bass (finger) | Playability rail | `Finger bass, model` | network kept: model beat network (17.0 vs 33.5) but failed key-range rail (note 108 silent at -72 dB / -90 dB soft) |
| 53 | Voice Oohs | Playability rail | `Alto, sung` | network kept: model edged network (32.5 vs 33.6, higher CPU) but voice wander fails +-5c tuning rail (+-11c) |
| 58 | Tuba | Playability rail | `Tuba, model` | network kept: model beat network (17.5 vs 22.6) but failed key-range rail (23 dB drop at note 84; lip-only bend) |
| 60 | French Horn | Playability rail | `French horn, model` | network kept: model beat network (11.5 vs 21.0) but failed key-range rail (28 dB drop at note 96; lip-only bend) |
| 68 | Oboe | Playability rail | `Oboe, model` | network kept: model beat network (13.3 vs 15.7) but failed key-range rail (note 24 drops 21 dB to -63 dB) |

## Ten Worst Programs (Measured on Held-Out Notes)

Sorted by the network's held-out fitter loss (worst first). Score format: `fitter loss / wind_measure harmonic RMS dB` (lower is better).

| # | Program | Family | Network score | Our model | Model score | Net CPU % | Model CPU % |
|---|---|---|---|---|---|---|---|
| 72 | Piccolo | Pipe | 57 / 11.6 dB | Flue.cpp (`Piccolo, model`) | 57.3 / 7.7 dB | 1.36% | 0.83% |
| 8 | Celesta | Chromatic Percussion | 53.7 / 30.6 dB | StruckKeys.cpp (`Celesta, model`) | 33.7 / 1.2 dB | 1.62% | 0.16% |
| 117 | Melodic Tom | Percussive | 49.4 / 24.5 dB | Struck.cpp (`Jazz kit, model (tom)`) | 56.2 / — | 1.69% | 1.21% |
| 45 | Pizzicato Strings | Strings | 46.5 / 28.2 dB | none | not measured | 1.46% | — |
| 105 | Banjo | Ethnic | 46.3 / 9 dB | Guitar.cpp (`Banjo, model`) | 35.3 / 6.3 dB | 1.52% | 0.27% |
| 11 | Vibraphone | Chromatic Percussion | 46.1 / 16.1 dB | StruckKeys.cpp (`Vibraphone, model`) | 43.4 / 9.2 dB | 1.71% | 0.2% |
| 112 | Tinkle Bell | Percussive | 45.3 / 27.2 dB | StruckKeys.cpp (`Crotales, model`) | 36.7 / 26.9 dB | 1.37% | 0.12% |
| 47 | Timpani | Strings | 43.4 / 17.8 dB | Struck.cpp (`Kettle drum, built`) | 25.3 / 14.7 dB | 1.71% | 2.23% |
| 13 | Xylophone | Chromatic Percussion | 43.2 / 24.3 dB | StruckKeys.cpp (`Xylophone, model`) | 34 / 2.7 dB | 1.63% | 0.01% |
| 114 | Steel Drums | Percussive | 38.9 / 25.8 dB | StruckKeys.cpp (`Steel pan, model`) | 43.1 / 31.2 dB | 1.62% | 0.18% |

## Audit by Family (Worst First in Each Family)

Columns: **Net CPU %** and **Model CPU %** are 1-voice % of real time at 48 kHz in `ui/s88engine.wasm` in Node. **Memory** is `per-voice RAM + per-instrument ROM table` (the network shares 20.5 KB `ddsp-gm.bin` + 11.0 KB per family card = 196.0 KB total). **Quality** is `fitter loss / wind_measure harmonic RMS dB` on held-out notes from `../stellate-ref`, or `not measured`.

### 1. Piano (Programs 0–7)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 3 | Honky-tonk Piano | none | no (network) | 1.62% | — | 34 KB/v + 11 KB / — | 37.6 / 19.9 dB | not measured |
| 1 | Bright Acoustic Piano | StruckKeys.cpp (`Upright piano, model`) | yes (model, +3.2 dB) | 1.48% | 0.79% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | 35.5 / 14.2 dB | 25.8 / 13.8 dB |
| 2 | Electric Grand Piano | StruckKeys.cpp (`Electric grand, model`) | yes (model, +0.9 dB) | 1.55% | 0.73% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | 27.3 / 19 dB | 11.1 / 8 dB |
| 0 | Acoustic Grand Piano | Piano.cpp (`Grand piano, model`) | yes (model, +18 dB) | 2.36% | 1.18% | 34 KB/v + 11 KB / 18 KB/v + 42 KB | 26.5 / 14.9 dB | 21.8 / 9.6 dB |
| 4 | Electric Piano 1 | StruckKeys.cpp (`Tine piano, model`) | yes (model, +5.8 dB) | 1.54% | 0.21% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | 21.7 / 16.4 dB | 9.1 / 3.9 dB |
| 6 | Harpsichord | StruckKeys.cpp (`Harpsichord, model`) | no (network) | 1.5% | 0.82% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | 21.7 / 12.9 dB | 23 / 13.7 dB |
| 5 | Electric Piano 2 | StruckKeys.cpp (`Reed piano, model`) | no (network) | 1.52% | 0.18% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | 17.6 / 13.2 dB | 14.7 / 5.6 dB |
| 7 | Clav | StruckKeys.cpp (`Clav, model`) | no (network) | 1.5% | 0.57% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | not measured | not measured |

### 2. Chromatic Percussion (Programs 8–15)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 8 | Celesta | StruckKeys.cpp (`Celesta, model`) | yes (model, -1.3 dB) | 1.62% | 0.16% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | 53.7 / 30.6 dB | 33.7 / 1.2 dB |
| 11 | Vibraphone | StruckKeys.cpp (`Vibraphone, model`) | yes (model, +16.3 dB) | 1.71% | 0.2% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | 46.1 / 16.1 dB | 43.4 / 9.2 dB |
| 13 | Xylophone | StruckKeys.cpp (`Xylophone, model`) | yes (model, +12.5 dB) | 1.63% | 0.01% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | 43.2 / 24.3 dB | 34 / 2.7 dB |
| 9 | Glockenspiel | StruckKeys.cpp (`Glockenspiel, model`) | yes (model, +18.7 dB) | 1.54% | 0.24% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | 37.5 / 34.3 dB | 24.4 / 29.5 dB |
| 12 | Marimba | StruckKeys.cpp (`Marimba, model`) | yes (model, +3.8 dB) | 1.69% | 0.19% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | 34.5 / 21.1 dB | 8.4 / 1.5 dB |
| 14 | Tubular Bells | StruckKeys.cpp (`Tubular bells, model`) | yes (model, +11.5 dB) | 1.67% | 0.12% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | 28 / 20.3 dB | 12.2 / 11.6 dB |
| 10 | Music Box | StruckKeys.cpp (`Music box, model`) | no (network) | 1.61% | 0.01% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | not measured | not measured |
| 15 | Dulcimer | Guitar.cpp (`Dulcimer, model`) | no (network) | 1.65% | 0.67% | 34 KB/v + 11 KB / 18 KB/v + 3.2 KB | not measured | not measured |

### 3. Organ (Programs 16–23)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 22 | Harmonica | FreeReed.cpp (`Harmonica, model`) | yes (model, +0.4 dB) | 1.43% | 0.51% | 34 KB/v + 11 KB / 18 KB/v + 0.3 KB | 31 / 18.8 dB | 12.3 / 5.9 dB |
| 20 | Reed Organ | FreeReed.cpp (`Harmonium, model`) | yes (model, +9.5 dB) | 1.55% | 0.46% | 34 KB/v + 11 KB / 18 KB/v + 0.3 KB | 24.9 / 11.8 dB | 17.2 / 7.5 dB |
| 19 | Church Organ | Organ.cpp (`Pipe organ, model`) | yes (model, +1.6 dB) | 1.39% | 1.66% | 34 KB/v + 11 KB / 18 KB/v + 0.5 KB | 20.7 / 8.3 dB | 19 / 17.2 dB |
| 21 | Accordion | FreeReed.cpp (`Accordion, model`) | no (network) | 1.47% | 0.48% | 34 KB/v + 11 KB / 18 KB/v + 0.3 KB | 12.6 / 8.9 dB | 20.6 / 10.1 dB |
| 16 | Drawbar Organ | Tonewheel.cpp (`Tonewheel organ, model`) | no (network) | 1.51% | 0.49% | 34 KB/v + 11 KB / 18 KB/v + 1.5 KB | not measured | not measured |
| 17 | Percussive Organ | Tonewheel.cpp (`Tonewheel organ, model`) | no (network) | 1.51% | 0.49% | 34 KB/v + 11 KB / 18 KB/v + 1.5 KB | not measured | not measured |
| 18 | Rock Organ | Tonewheel.cpp (`Tonewheel organ, model`) | no (network) | 1.49% | 0.49% | 34 KB/v + 11 KB / 18 KB/v + 1.5 KB | not measured | not measured |
| 23 | Tango Accordion | FreeReed.cpp (`Bandoneon, model`) | no (network) | 1.47% | 0.99% | 34 KB/v + 11 KB / 36 KB/v + 0.3 KB | not measured | not measured |

### 4. Guitar (Programs 24–31)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 24 | Acoustic Guitar (nylon) | Guitar.cpp (`Nylon guitar, model`) | yes (model, +20.1 dB) | 1.54% | 0.29% | 34 KB/v + 11 KB / 18 KB/v + 3.2 KB | 31.5 / 13 dB | 17.9 / 7.5 dB |
| 26 | Electric Guitar (jazz) | Guitar.cpp (`Electric guitar, model`) | yes (model, +22.3 dB) | 1.46% | 0.3% | 34 KB/v + 11 KB / 18 KB/v + 3.2 KB | 28.5 / 17 dB | 23.9 / 16 dB |
| 25 | Acoustic Guitar (steel) | Guitar.cpp (`Steel guitar, model`) | yes (model, +12.8 dB) | 1.55% | 0.44% | 34 KB/v + 11 KB / 18 KB/v + 3.2 KB | 24.2 / 13.6 dB | 12.7 / 8.6 dB |
| 27 | Electric Guitar (clean) | Guitar.cpp (`Electric guitar, model`) | yes (model, +22.2 dB) | 1.52% | 0.3% | 34 KB/v + 11 KB / 18 KB/v + 3.2 KB | 20.3 / 11 dB | 9.4 / 9.5 dB |
| 28 | Electric Guitar (muted) | none | no (network) | 1.58% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 29 | Overdriven Guitar | none | no (network) | 1.48% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 30 | Distortion Guitar | none | no (network) | 1.55% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 31 | Guitar Harmonics | none | no (network) | 1.46% | — | 34 KB/v + 11 KB / — | not measured | not measured |

### 5. Bass (Programs 32–39)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 32 | Acoustic Bass | Guitar.cpp (`Upright bass, model`) | yes (model, +9 dB) | 1.51% | 0.43% | 34 KB/v + 11 KB / 18 KB/v + 3.2 KB | 34.6 / 18.9 dB | 14.9 / 7.9 dB |
| 33 | Electric Bass (finger) | Guitar.cpp (`Finger bass, model`) | no (network) | 1.52% | 0.4% | 34 KB/v + 11 KB / 18 KB/v + 3.2 KB | 33.5 / 25.3 dB | 17 / 17.2 dB |
| 34 | Electric Bass (pick) | Guitar.cpp (`Picked bass, model`) | yes (model, +14.3 dB) | 1.54% | 0.42% | 34 KB/v + 11 KB / 18 KB/v + 3.2 KB | 29.4 / 21.3 dB | 13.4 / 9.1 dB |
| 35 | Fretless Bass | none | no (network) | 1.53% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 36 | Slap Bass 1 | none | no (network) | 1.48% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 37 | Slap Bass 2 | none | no (network) | 1.5% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 38 | Synth Bass 1 | none | yes (synth: `GM synth bass 1`, -7 dB) | 1.56% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 39 | Synth Bass 2 | none | yes (synth: `GM synth bass 2`, -9.1 dB) | 1.67% | — | 34 KB/v + 11 KB / — | not measured | not measured |

### 6. Strings (Programs 40–47)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 45 | Pizzicato Strings | none | no (network) | 1.46% | — | 34 KB/v + 11 KB / — | 46.5 / 28.2 dB | not measured |
| 47 | Timpani | Struck.cpp (`Kettle drum, built`) | yes (model, +5.6 dB) | 1.71% | 2.23% | 34 KB/v + 11 KB / 18 KB/v + 1.5 KB | 43.4 / 17.8 dB | 25.3 / 14.7 dB |
| 41 | Viola | Bowed.cpp (`Viola, model`) | no (network) | 2.27% | 1.39% | 34 KB/v + 11 KB / 18 KB/v + 8 KB | 31.3 / 10.4 dB | 34.5 / 13.6 dB |
| 44 | Tremolo Strings | none | no (network) | 2.96% | — | 34 KB/v + 11 KB / — | 30.6 / 10.1 dB | not measured |
| 42 | Cello | Bowed.cpp (`Cello, model`) | no (network) | 2.51% | 1.4% | 34 KB/v + 11 KB / 18 KB/v + 8 KB | 28.3 / 9.9 dB | 32.8 / 8.9 dB |
| 46 | Orchestral Harp | Guitar.cpp (`Harp, model`) | yes (model, +15.5 dB) | 1.53% | 0.41% | 34 KB/v + 11 KB / 18 KB/v + 3.2 KB | 26.6 / 12.8 dB | 18.1 / 9.5 dB |
| 43 | Contrabass | Bowed.cpp (`Double bass, model`) | no (network) | 2.63% | 1.92% | 34 KB/v + 11 KB / 18 KB/v + 8 KB | 22.8 / 10.7 dB | 26.4 / 10 dB |
| 40 | Violin | Bowed.cpp (`Violin, model`) | no (network) | 1.47% | 1.38% | 34 KB/v + 11 KB / 18 KB/v + 8 KB | 20.5 / 7.2 dB | 20.9 / 9.5 dB |

### 7. Ensemble (Programs 48–55)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 53 | Voice Oohs | Speech.cpp (`Alto, sung`) | no (network) | 1.7% | 1.95% | 34 KB/v + 11 KB / 16 KB/v + 12 KB | 33.6 / 16.9 dB | 32.5 / 18.5 dB |
| 52 | Choir Aahs | Speech.cpp (`Wide choir, sung`) | no (network) | 1.47% | 4.06% | 34 KB/v + 11 KB / 16 KB/v + 12 KB | 27.9 / 14.7 dB | 28.5 / 16.8 dB |
| 48 | String Ensemble 1 | Bowed.cpp (`String quartet, model`) | no (network) | 1.61% | 5.33% | 34 KB/v + 11 KB / 72 KB/v + 8 KB | not measured | not measured |
| 49 | String Ensemble 2 | none | no (network) | 3.85% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 50 | Synth Strings 1 | none | yes (synth: `GM synth strings 1`, -5.3 dB) | 1.47% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 51 | Synth Strings 2 | none | yes (synth: `GM synth strings 2`, -0.5 dB) | 1.56% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 54 | Synth Choir | none | yes (synth: `GM synth choir`, -6.1 dB) | 1.47% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 55 | Orchestra Hit | none | no (network) | 1.53% | — | 34 KB/v + 11 KB / — | not measured | not measured |

### 8. Brass (Programs 56–63)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 58 | Tuba | Brass.cpp (`Tuba, model`) | no (network) | 1.45% | 0.62% | 34 KB/v + 11 KB / 18 KB/v + 0.8 KB | 22.6 / 10.2 dB | 17.5 / 6.9 dB |
| 60 | French Horn | Brass.cpp (`French horn, model`) | no (network) | 1.58% | 1.32% | 34 KB/v + 11 KB / 18 KB/v + 0.8 KB | 21 / 8 dB | 11.5 / 5.1 dB |
| 57 | Trombone | Brass.cpp (`Trombone, model`) | no (network) | 1.52% | 1% | 34 KB/v + 11 KB / 18 KB/v + 0.8 KB | 14.3 / 5 dB | 19.1 / 8.9 dB |
| 56 | Trumpet | Brass.cpp (`Trumpet, model`) | yes (model, +16.3 dB) | 1.66% | 1.04% | 34 KB/v + 11 KB / 18 KB/v + 0.8 KB | 13.2 / 5.1 dB | 8.8 / 3.7 dB |
| 59 | Muted Trumpet | Brass.cpp (`Muted trumpet, model`) | no (network) | 1.47% | 1.01% | 34 KB/v + 11 KB / 18 KB/v + 0.8 KB | not measured | not measured |
| 61 | Brass Section | Brass.cpp (`Brass section, model`) | no (network) | 1.44% | 3.98% | 34 KB/v + 11 KB / 72 KB/v + 0.8 KB | not measured | not measured |
| 62 | Synth Brass 1 | none | yes (synth: `GM synth brass 1`, -7.1 dB) | 1.47% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 63 | Synth Brass 2 | none | yes (synth: `GM synth brass 2`, -5.3 dB) | 1.48% | — | 34 KB/v + 11 KB / — | not measured | not measured |

### 9. Reed (Programs 64–71)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 70 | Bassoon | Reed.cpp (`Bassoon, model`) | yes (model, +2.9 dB) | 1.51% | 0.72% | 34 KB/v + 11 KB / 18 KB/v + 0.6 KB | 26.8 / 11.2 dB | 19.9 / 7.3 dB |
| 71 | Clarinet | Reed.cpp (`Clarinet, model`) | yes (model, +3.7 dB) | 1.49% | 0.67% | 34 KB/v + 11 KB / 18 KB/v + 0.6 KB | 22.8 / 11.7 dB | 14.6 / 8.2 dB |
| 66 | Tenor Sax | Reed.cpp (`Tenor sax, model`) | yes (model, +8.5 dB) | 1.5% | 0.71% | 34 KB/v + 11 KB / 18 KB/v + 0.6 KB | 19.3 / 11.3 dB | 14.2 / 8.4 dB |
| 65 | Alto Sax | Reed.cpp (`Alto sax, model`) | yes (model, +8 dB) | 1.48% | 0.7% | 34 KB/v + 11 KB / 18 KB/v + 0.6 KB | 17 / 9.3 dB | 16.4 / 9 dB |
| 64 | Soprano Sax | Reed.cpp (`Soprano sax, model`) | yes (model, +9.1 dB) | 1.46% | 0.67% | 34 KB/v + 11 KB / 18 KB/v + 0.6 KB | 16.6 / 9.7 dB | 14.2 / 9.3 dB |
| 68 | Oboe | Reed.cpp (`Oboe, model`) | no (network) | 1.45% | 0.74% | 34 KB/v + 11 KB / 18 KB/v + 0.6 KB | 15.7 / 8.5 dB | 13.3 / 8.7 dB |
| 67 | Baritone Sax | Reed.cpp (`Baritone sax, model`) | yes (model, +0 dB) | 1.54% | 0.67% | 34 KB/v + 11 KB / 18 KB/v + 0.6 KB | 14.5 / 7.9 dB | 12.5 / 10 dB |
| 69 | English Horn | Reed.cpp (`English horn, model`) | no (network) | 1.41% | 0.74% | 34 KB/v + 11 KB / 18 KB/v + 0.6 KB | not measured | not measured |

### 10. Pipe (Programs 72–79)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 72 | Piccolo | Flue.cpp (`Piccolo, model`) | no (network) | 1.36% | 0.83% | 34 KB/v + 11 KB / 18 KB/v + 0.5 KB | 57 / 11.6 dB | 57.3 / 7.7 dB |
| 79 | Ocarina | Flue.cpp (`Ocarina, model`) | yes (model, +5.7 dB) | 1.42% | 0.61% | 34 KB/v + 11 KB / 18 KB/v + 0.5 KB | 31.5 / 21.5 dB | 32 / 18.9 dB |
| 74 | Recorder | Flue.cpp (`Recorder, model`) | no (network) | 1.34% | 0.67% | 34 KB/v + 11 KB / 18 KB/v + 0.5 KB | 22.1 / 13.7 dB | 24.4 / 13.4 dB |
| 73 | Flute | Flue.cpp (`Flute, model`) | yes (model, +7.8 dB) | 1.44% | 0.74% | 34 KB/v + 11 KB / 18 KB/v + 0.5 KB | 16.8 / 7.6 dB | 12.5 / 5.4 dB |
| 75 | Pan Flute | Flue.cpp (`Pan pipes, model`) | no (network) | 1.5% | 0.68% | 34 KB/v + 11 KB / 18 KB/v + 0.5 KB | not measured | not measured |
| 76 | Blown Bottle | none | no (network) | 1.48% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 77 | Shakuhachi | Flue.cpp (`Shakuhachi, model`) | no (network) | 1.43% | 0.71% | 34 KB/v + 11 KB / 18 KB/v + 0.5 KB | not measured | not measured |
| 78 | Whistle | none | no (network) | 1.42% | — | 34 KB/v + 11 KB / — | not measured | not measured |

### 11. Synth Lead (Programs 80–87)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 80 | Lead 1 (square) | none | yes (synth: `GM square lead`, -8 dB) | 1.46% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 81 | Lead 2 (sawtooth) | none | yes (synth: `GM saw lead`, -3.1 dB) | 1.58% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 82 | Lead 3 (calliope) | none | yes (synth: `GM calliope lead`, -3.6 dB) | 1.54% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 83 | Lead 4 (chiff) | none | yes (synth: `GM chiff lead`, -12.9 dB) | 1.53% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 84 | Lead 5 (charang) | none | yes (synth: `GM charang lead`, -4.4 dB) | 1.53% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 85 | Lead 6 (voice) | none | yes (synth: `GM voice lead`, -9.7 dB) | 1.54% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 86 | Lead 7 (fifths) | none | yes (synth: `GM fifths lead`, -5.7 dB) | 1.51% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 87 | Lead 8 (bass + lead) | none | yes (synth: `GM bass and lead`, -7.9 dB) | 1.54% | — | 34 KB/v + 11 KB / — | not measured | not measured |

### 12. Synth Pad (Programs 88–95)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 88 | Pad 1 (new age) | none | yes (synth: `GM new age pad`, -1.7 dB) | 1.49% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 89 | Pad 2 (warm) | none | yes (synth: `GM warm pad`, -3.6 dB) | 1.68% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 90 | Pad 3 (polysynth) | none | yes (synth: `GM polysynth pad`, -3.7 dB) | 1.58% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 91 | Pad 4 (choir) | none | yes (synth: `GM choir pad`, +6.1 dB) | 1.59% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 92 | Pad 5 (bowed) | none | yes (synth: `GM bowed pad`, -4.9 dB) | 1.52% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 93 | Pad 6 (metallic) | none | yes (synth: `GM metallic pad`, -5.1 dB) | 1.57% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 94 | Pad 7 (halo) | none | yes (synth: `GM halo pad`, -7.4 dB) | 1.46% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 95 | Pad 8 (sweep) | none | yes (synth: `GM sweep pad`, -2.1 dB) | 1.53% | — | 34 KB/v + 11 KB / — | not measured | not measured |

### 13. Synth FX (Programs 96–103)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 96 | FX 1 (rain) | none | yes (synth: `GM rain`, -4.8 dB) | 1.51% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 97 | FX 2 (soundtrack) | none | yes (synth: `GM soundtrack`, -0.4 dB) | 1.54% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 98 | FX 3 (crystal) | none | yes (synth: `GM crystal`, -6.7 dB) | 1.54% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 99 | FX 4 (atmosphere) | none | yes (synth: `GM atmosphere`, +0.1 dB) | 1.5% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 100 | FX 5 (brightness) | none | yes (synth: `GM brightness`, -7.4 dB) | 1.51% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 101 | FX 6 (goblins) | none | yes (synth: `GM goblins`, -1.9 dB) | 1.48% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 102 | FX 7 (echoes) | none | yes (synth: `GM echoes`, -5.2 dB) | 1.5% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 103 | FX 8 (sci-fi) | none | yes (synth: `GM sci-fi`, -2.6 dB) | 1.47% | — | 34 KB/v + 11 KB / — | not measured | not measured |

### 14. Ethnic (Programs 104–111)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 105 | Banjo | Guitar.cpp (`Banjo, model`) | yes (model, +9.4 dB) | 1.52% | 0.27% | 34 KB/v + 11 KB / 18 KB/v + 3.2 KB | 46.3 / 9 dB | 35.3 / 6.3 dB |
| 108 | Kalimba | StruckKeys.cpp (`Kalimba, model`) | yes (model, +3.2 dB) | 1.7% | 0.16% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | 33 / 22.6 dB | 18.3 / 5.7 dB |
| 104 | Sitar | Guitar.cpp (`Sitar, model`) | no (network) | 1.51% | 0.5% | 34 KB/v + 11 KB / 18 KB/v + 3.2 KB | 18 / 7.5 dB | 21 / 7.5 dB |
| 106 | Shamisen | none | no (network) | 1.64% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 107 | Koto | Guitar.cpp (`Koto, model`) | no (network) | 1.56% | 0.36% | 34 KB/v + 11 KB / 18 KB/v + 3.2 KB | not measured | not measured |
| 109 | Bagpipe | none | no (network) | 1.56% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 110 | Fiddle | Bowed.cpp (`Violin, model`) | no (network) | 1.45% | 1.38% | 34 KB/v + 11 KB / 18 KB/v + 8 KB | not measured | not measured |
| 111 | Shanai | none | no (network) | 1.53% | — | 34 KB/v + 11 KB / — | not measured | not measured |

### 15. Percussive (Programs 112–119)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 117 | Melodic Tom | Struck.cpp (`Jazz kit, model (tom)`) | no (network) | 1.69% | 1.21% | 34 KB/v + 11 KB / 18 KB/v + 1.5 KB | 49.4 / 24.5 dB | 56.2 / — |
| 112 | Tinkle Bell | StruckKeys.cpp (`Crotales, model`) | yes (model, +13.5 dB) | 1.37% | 0.12% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | 45.3 / 27.2 dB | 36.7 / 26.9 dB |
| 114 | Steel Drums | StruckKeys.cpp (`Steel pan, model`) | no (network) | 1.62% | 0.18% | 34 KB/v + 11 KB / 18 KB/v + 2.7 KB | 38.9 / 25.8 dB | 43.1 / 31.2 dB |
| 113 | Agogo | none | no (network) | 1.72% | — | 34 KB/v + 11 KB / — | 36.3 / 30 dB | not measured |
| 115 | Woodblock | Struck.cpp (`World kit, model (woodblock)`) | no (network) | 1.56% | 0.71% | 34 KB/v + 11 KB / 18 KB/v + 1.5 KB | not measured | not measured |
| 116 | Taiko Drum | none | no (network) | 1.72% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 118 | Synth Drum | Drums.cpp (`Init kit (tom)`) | yes (synth: `GM synth drum`, -1 dB) | 1.73% | 0.3% | 34 KB/v + 11 KB / 2 KB/v + 0.2 KB | not measured | not measured |
| 119 | Reverse Cymbal | none | no (network) | 1.64% | — | 34 KB/v + 11 KB / — | not measured | not measured |

### 16. Sound FX (Programs 120–127)

| # | Program | Our model (file, preset) | GM uses it? | Net CPU % | Model CPU % | Memory (net / model) | Net quality | Model quality |
|---|---|---|---|---|---|---|---|---|
| 120 | Guitar Fret Noise | none | no (network) | 1.44% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 121 | Breath Noise | none | no (network) | 1.48% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 122 | Seashore | none | no (network) | 1.5% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 123 | Bird Tweet | Syrinx.cpp (unit only, no preset) | no (network) | 1.34% | — | 34 KB/v + 11 KB / 18 KB/v + 0.4 KB | not measured | not measured |
| 124 | Telephone Ring | none | no (network) | 1.46% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 125 | Helicopter | none | no (network) | 1.52% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 126 | Applause | none | no (network) | 1.43% | — | 34 KB/v + 11 KB / — | not measured | not measured |
| 127 | Gunshot | none | no (network) | 1.46% | — | 34 KB/v + 11 KB / — | not measured | not measured |

### 17. Channel 10: GM Drum Kit (Notes 35–81, 47 Pieces)

| Kit / Piece group | GM path today | Our model (file, preset) | GM uses it? | Net/Kit CPU % | Model CPU % | Memory (GM / model) | Quality |
|---|---|---|---|---|---|---|---|
| GM Drum Kit (47 zones, notes 35–81) | `ui/spl/instruments/gm-drums.spl` (osc.blep + osc.noise + osc.fm) | `Struck.cpp` (`Jazz kit, model`, `Room kit, model`, `Hand drum kit, model`, `World kit, model`: 18/47 pieces) + `Drums.cpp` (`Init kit`, `Boom kit`) | no | 1.95% | 1.1% | ~6 KB/v / 18 KB/v + 40 KB (27 skins) | not measured (unpitched percussion; harmonic/pitch objective does not apply — see `docs/STRUCK.md` / `StruckTables.h` for modal skin fits) |

Covered by our own `Struck.cpp` fitted skins (18 of 47 GM notes): Acoustic/Electric Bass Drum (35, 36), Side Stick (37), Acoustic/Electric Snare (38, 40), Floor/Rack Toms (41, 43, 45, 47, 48, 50), Closed/Open Hi-Hat (42, 46), Crash (49, 57), Ride (51, 59), Tambourine (54), Cowbell (56), Hi/Low Bongo (60, 61), Mute/Open/Low Conga (62–64), Cabasa/Maracas/Shaker (69–70 via Shaker), Claves (75), Woodblock (76–77), Triangle (80–81). Missing dedicated fitted skins: Pedal Hi-Hat (44), Chinese/Splash Cymbal (52, 55), Ride Bell (53), Vibraslap (58), Timbales (65–66), Agogo (67–68), Whistle (71–72), Guiro (73–74), Cuica (78–79), Hand Clap (39 — covered by analog `Drums.cpp`).

## Plucked strings: all fourteen on models (25 December 2026)

The harpsichord, clav, dulcimer, sitar, shamisen, koto and the eight guitars and basses still on the network. How each model works is in
[GUITAR.md](GUITAR.md) section 10 and [STRUCK.md](STRUCK.md). This section supersedes these programs' rows in the tables above and below.

Lower is nearer. **Fit score** is the first round's measure (`tools/fit/audit.mjs`: `s88fit score-wav`) on held-out notes. **Lab** is
the plucked lab's (`tools/pluck/lab.py` compare, mean dB in ear-wide bands and moments). CPU is one held note over an idle engine, on a busy machine.

| # | Program | Preset | Held-out notes | Fit score, network / model | Lab, network / model | CPU, network / model |
|---|---|---|---|---|---|---|
| 6 | Harpsichord | `Harpsichord, model` | 36, five instruments | see below | | 1.8 / 1.1 % |
| 7 | Clav | `Clav, model` | none | long spectrum 8.5 / 8.0 dB off | | 1.8 / 0.9 % |
| 15 | Dulcimer | `Dulcimer, model` | 14 / 16 | 21.0 / 20.7 | 14.2 / 5.4 | 1.9 / 1.3 % |
| 28 | Muted guitar | `Muted guitar, model` | 14 / 20 | 71.9 / 82.3 | 15.9 / 6.3 | 1.8 / 0.4 % |
| 29 | Overdriven guitar | `Overdriven guitar, model` | none | long spectrum 6.5 / 3.5 dB off | | 1.7 / 2.7 % |
| 30 | Distortion guitar | `Distortion guitar, model` | none | long spectrum 4.2 / 2.0 dB off | | 1.8 / 2.7 % |
| 31 | Guitar harmonics | `Guitar harmonics, model` | 3 | 36.8 / 15.7 | 15.3 / 6.8 | 1.8 / 0.6 % |
| 33 | Finger bass | `Finger bass, model` | 3 / 22 | 33.3 / 17.0 | 10.3 / 4.7 | 1.8 / 0.7 % |
| 35 | Fretless bass | `Fretless bass, model` | 14 / 15 | 31.9 / 7.1 | 12.7 / 4.4 | 1.8 / 0.6 % |
| 36 | Slap bass 1 | `Slap bass, model` | 11 | 30.8 / 12.8 | 14.4 / 6.9 | 1.8 / 0.6 % |
| 37 | Slap bass 2 | `Popped bass, model` | 12 | 30.9 / 11.5 | 13.2 / 6.0 | 1.8 / 0.7 % |
| 104 | Sitar | `Sitar, model` | 3 / 14 | 18.1 / 17.0 | 8.3 / 6.0 and 10.4 / 5.7 | 1.8 / 1.2 % |
| 106 | Shamisen | `Shamisen, model` | none | not measured | | 1.8 / 0.7 % |
| 107 | Koto | `Koto, model` | 8 | 24.7 / 15.1 | 14.3 / 4.9 | 2.0 / 1.5 % |

- **Harpsichord.** The first round used four notes of one French harpsichord, and there the network still leads, 21.3 to 23.2. All five
  recorded instruments were then measured, only on keys whose own recording the fit never had (four of the five it never had at all).
  Network / model: the fitted one 21.6 / 15.9, English 36.9 / 33.7, Flemish 26.9 / 23.0, French 22.0 / 21.3, Italian 23.2 / 18.4.
- **Muted guitar.** The two measures disagree. The first round's holds a note for 1.4 s and follows its pitch, and these notes are over in 0.4 s, so
  both scores are far off its scale. The network plays a held note that does not die, which is not a muted string.
- **Overdriven and distortion guitar** cost about 2.5 % for the amplifier once a track, whatever is played.
- **Clav, overdriven, distortion and shamisen** have no single recorded notes to judge by, and wait for a person to hear them.
- Two rails moved: the finger bass sounds up to key 108, and a harpsichord's loudness follows the velocity less than it did.


## Blown programs, second round

Fifteen programs, all played by our models now. Scores are the fitter's loss on held-out notes, model against network, lower
is better; CPU is one voice in WebAssembly as a share of real time, the lowest of three runs on a busy machine (model /
network). Where a second set of recordings was found (another player, library or
card) its score is given too. For the five fitted in this round (75, 77, 78, 109, 111) the first score counts only notes
the fit never saw. The brass, oboe, piccolo and recorder were fitted in earlier rounds with another split of their notes,
so some notes here may have been in those fits.

| # | Program | Before | Now | CPU % | What changed |
|---|---|---|---|---|---|
| 57 | Trombone | 19.1 vs 14.3 | 12.4 vs 14.4; second player 14.8 vs 18.1 | 0.91 / 2.29 | blown less hard (BREATH 90 to 76), more air in the noise |
| 58 | Tuba | 17.5 vs 22.6 | 17.1 vs 22.8 | 0.50 / 1.45 | whole keyboard, bend by tubing |
| 59 | Muted Trumpet | not measured | 26.5 vs 22.7 (one note) | 0.80 / 1.40 | softer cut, so the low notes keep a fundamental; blown harder |
| 60 | French Horn | 11.5 vs 21 | 12.4 vs 21 | 1.05 / 1.44 | whole keyboard, bend by tubing |
| 61 | Brass Section | not measured | 21 vs 17.4; second set 16.7 vs 19.3 | 2.30 / 1.48 | seven players off two horns |
| 68 | Oboe | 13.3 vs 15.7 | 13.4 vs 15.8 | 0.68 / 1.36 | whole keyboard |
| 69 | English Horn | not measured | 17.1 vs 15.5 (means 16 vs 16.2); second note 13.8 vs 11.6 | 0.64 / 1.50 | more air |
| 72 | Piccolo | 57.3 vs 57 | 57.3 vs 56.9 (means 48.7 vs 52.9) | 0.78 / 1.19 | in tune to the top |
| 74 | Recorder | 24.4 vs 22.1 | 22 vs 22; second set 21 vs 22.3 | 0.61 / 1.40 | blown less hard |
| 75 | Pan Flute | not measured | 15.1 vs 19.2 (six notes); second 7.6 vs 12.3 | 0.75 / 1.33 | fitted |
| 76 | Blown Bottle | no model | 14.5 vs 20.9 (one note, and the model was set by it) | 0.60 / 1.49 | new |
| 77 | Shakuhachi | not measured | 8.5 vs 20.3 (six notes); second 17.4 vs 19 | 0.64 / 1.41 | fitted |
| 78 | Whistle | no model | 13 vs 38.6 (five notes); second 14.1 vs 31.7 | 0.60 / 1.33 | new |
| 109 | Bagpipe | no model | chanter alone 12.7 vs 15.7 (two notes); second 13.1 vs 15.2 | 0.97 / 1.53 | new, with drones |
| 111 | Shanai | no model | 11 vs 29.1 (two notes); second 21.6 vs 21.3 | 0.63 / 1.40 | new |

- **Outside the range** the next size of the family carries on (WIND.md 16), so 21 to 108 plays, level and in tune.
- **A chord on one horn** is a player a note (WIND.md 17). Before, every blown program, switched or not,
  kept one note of a chord on a POLY track.
- **Levels.** The rule moved the ends of the saxophones, bassoon, clarinet, trumpet, flute and ocarina, so their trims
  were measured again; their scores did not get worse.
- **BREATH was the largest error left.** Trombone and recorder presets were blown harder than the recordings, the
  section and the muted trumpet softer. The breath was chosen on the held-out notes for these four, so their scores are
  a little kind to them; the second sets were looked at in the same runs. The bands of the bagpipe and the whistle were
  finished by hand, with their recordings in view.
- **Not decided by the measure:** the muted trumpet (one note, of a mute that may not be a harmon), the brass section (the
  two sets disagree) and the English horn (behind on the harmonics, 10.8 against 9.8 dB rms). They wait for an ear.
- **The bagpipe** is scored without its drones: the recordings are of a chanter alone.
- **Weak:** the section is a unison, where a studio section often plays in octaves; its loudest notes over B6 are up to 27
  cents sharp. The drones are three steady pipes that do not start or stop with a squeal. No recordings of a bottle blown by a
  player were found, only the note of a General MIDI card.

## The Plan: What Deserves a Model, in Order, by Family

Every program falls into one of three buckets: **(1) Dedicated physical model** (wired directly into GM, sharing core parts across families), **(2) Ordinary synth patch** (VA/FM/wavetable/filter — faster, cleaner, and truer than either a physical model or a DDSP network), or **(3) Stay with the network** (complex one-shot/ambient acoustic textures where physical simulation costs more than it gains).

### Priority Order & Shared Parts

1. **Wire existing fitted models into the GM path first (biggest immediate quality win, zero new DSP):** Brass (56–61), Reeds (64–71), Pipes (72–75, 77, 79), Piano & Keys (0–2, 4–7), Chromatic Percussion (8–15), Organs (16–23), Acoustic/Clean Guitars & Basses (24–27, 32–34), Bowed Strings & Harp (40–43, 46–48, 110), Choir (52–53), Ethnic plucked/kalimba (104–105, 107–108), Steel Pan & Toms/Woodblock (112, 114–115, 117), and the 18 fitted `Struck.cpp` drum kit pieces. This immediately upgrades **66 melodic programs + 18 drum pieces** using models already built and measured.
2. **Replace Synth Leads, Synth Pads, Synth FX, Synth Bass/Strings/Brass with ordinary synth patches (32 programs):** Programs 38–39, 50–51, 54, 62–63, 80–103, 118. VA PolyBLEP, 6-op FM, wavetable, and SVF/ladder filters sound cleaner and cost < 0.8% of a core per voice — neither a physical model nor a neural network is needed.
3. **Fill the high-value acoustic gaps by sharing existing physical parts (in family order below):**
   - **Plucked string (`Guitar.cpp` + shared bridge/body):** Electric Guitar Muted/Overdriven/Distortion/Harmonics (28–31: palm-mute damping + amp/cab insert + harmonic touch node), Fretless & Slap Bass (35–37: fretless fingerboard loss + thumb-slap nonlinearity), Pizzicato Strings (45: bowed string body driven by pluck exciter), Shamisen (106: sawari buzz bridge shared with Sitar).
   - **Bowed string (`Bowed.cpp` + `Wood.cpp` shared body):** Tremolo Strings (44: bow-stroke reversal player on existing violin/cello), String Ensemble 2 (49: slow-attack 4-voice section sharing one wood body).
   - **Struck bar / membrane / bell (`StruckKeys.cpp` + `Struck.cpp`):** Honky-tonk Piano (3: detuned double-string chorus + tack hammer on `StruckKeys.cpp`), Agogo & Taiko Drum (113, 116: modal bell/membrane skins in `Struck.cpp`), and remaining GM Drum Kit skins (Timbales, Guiro, Vibraslap, Splash/China cymbals, Ride Bell).
   - **Reed & air column (`Reed.cpp` + `Flue.cpp` + `AirJet.h`):** Blown Bottle & Whistle (76, 78: `AirJet` on Helmholtz cavity / narrow tube, shared with Ocarina & Recorder), Bagpipe & Shanai (109, 111: double reed on drone + chanter bores, shared with Oboe).
4. **Keep with the network (or compact noise/sample FX) — 9 programs:** Orchestra Hit (55), Reverse Cymbal (119), Guitar Fret Noise (120), Breath Noise (121), Seashore (122), Telephone Ring (124), Helicopter (125), Applause (126), Gunshot (127). (Bird Tweet 123 can use our existing `Syrinx.cpp` unit once wrapped as a preset.)

### Family-by-Family Plan, Recordings, and Voice CPU Targets

| Family | Decision | Shared part | Recordings we have (`../stellate-ref`) | Missing recordings | Target 1-voice CPU (48 kHz) |
|---|---|---|---|---|---|
| 1. Piano (0–7) | Own models (wire 0–2, 4–7; add Honky-tonk 3; optional FM EP 2) | Struck string (`Piano.cpp`, `StruckKeys.cpp`) + hammer + pickup | Grand (`piano-iowa`, `grand-salamander`, `grand-vcsl-kawai`), Upright (`upright-vcsl-*`, `upright-vsco2-player`), CP-80, Rhodes, Wurlitzer, Harpsichord (5 sets) | Clavinet (multi-dynamic) | <= 2.5% (grand), <= 1.5% (EP/clav/harpsi) |
| 2. Chromatic Perc (8–15) | Own models for all 8 (wire now) | Struck bar / bell (`StruckKeys.cpp`) + plucked zither (`Guitar.cpp`) | Celesta, Glockenspiel, Vibraphone, Marimba, Xylophone, Tubular Bells | Music Box, Hammered Dulcimer | <= 1.5% |
| 3. Organ (16–23) | Own models for all 8 (wire now) | Air-jet pipe (`Organ.cpp`), tonewheel (`Tonewheel.cpp`), free reed (`FreeReed.cpp`) | Pipe Organ (`pipeorgan-vcsl`), Harmonium, Accordion (`accordion-tinysol`, `freepats`), Harmonica (3 sets) | Tonewheel Organ (drawbar/perc/rotary), Bandoneon | <= 2.5% (pipes), <= 1.5% (wheels/reeds) |
| 4. Guitar (24–31) | Own models (wire 24–27; extend `Guitar.cpp` + amp/mute/node for 28–31) | Plucked string (`Guitar.cpp`) + pickup + amp insert | Nylon (`classical-iowa`, `freepats`), Steel (`martin`), Jazz archtop, Clean electric (`fsbs`, `egfxset`, `karoryfer`) | Palm-muted electric, Overdriven/Distorted DI+amp, Natural guitar harmonics | <= 1.5% |
| 5. Bass (32–39) | Own models for 32–37 (wire 32–34; add fretless/slap); ordinary synth patch for 38–39 | Plucked string (`Guitar.cpp`) + VA/FM synth for 38–39 | Upright pizz (`upright-dsmolken`, `meatbass`), Fingered & Picked electric bass | Fretless bass, Slap/Pop bass | <= 1.5% (acoustic/electric), <= 0.6% (synth) |
| 6. Strings (40–47) | Own models for all 8 (wire 40–43, 46–47; add tremolo/pizzicato 44–45) | Bowed string (`Bowed.cpp` + `Wood.cpp`), plucked (`Guitar.cpp`), membrane (`Struck.cpp`) | Violin, Viola, Cello, Contrabass (`*-iowa`, `tinysol`, `vsco2` incl. Pizz & Trem), Harp (`harp-vcsl`), Timpani | Non-vibrato violin/viola/cello pizzicato & tremolo across all 4 sizes | <= 2.5% (bowed), <= 1.5% (harp/timpani) |
| 7. Ensemble (48–55) | Own models for 48–49, 52–53; synth patch for 50–51, 54; keep network for 55 | Shared wood body (`Bowed.cpp`), vocal tract (`Speech.cpp`), VA/FM synth | VocalSet (`voice/vocalset` Aahs/Oohs) | Real string ensemble (non-solo section), choir ensemble (multi-singer Aah/Ooh) | <= 4.0% (4-voice section), <= 2.0% (choir), <= 0.8% (synth) |
| 8. Brass (56–63) | Own models for 56–61 (wire now); ordinary synth patch for 62–63 | Lip valve + flaring bore (`Brass.cpp`) + mute filters | Trumpet, Trombone, French Horn, Tuba (`winds-iowa`) | Muted trumpet (straight/harmon multi-dynamic), Flugelhorn, Brass section | <= 2.0% (solo), <= 4.0% (section), <= 0.8% (synth) |
| 9. Reed (64–71) | Own models for all 8 (wire now) | Single/double reed + conical/cylindrical bore (`Reed.cpp`) | Soprano/Alto/Tenor/Bari Sax, Oboe, Bassoon, Bb/Bass Clarinet | Pitched English Horn (only extended FX in `archive-org/CorAnglais`), anechoic Tenor/Bari Sax | <= 2.0% |
| 10. Pipe (72–79) | Own models for all 8 (wire 72–75, 77, 79; add bottle/whistle 76, 78) | Air jet (`AirJet.h`) + open/stopped/cavity pipe (`Flue.cpp`) | Piccolo, Concert/Alto/Bass Flute, Recorder (4 sizes), Ocarina | Pan Flute, Shakuhachi, Blown Bottle, Whistle | <= 1.5% |
| 11. Synth Lead (80–87) | Ordinary synth patches (all 8) | PolyBLEP VA, 6-op FM, wavetable, SVF/ladder | Not needed (electronic) | None | <= 0.8% |
| 12. Synth Pad (88–95) | Ordinary synth patches (all 8) | VA + chorus, wavetable, granular, formant | Not needed (electronic) | None | <= 1.0% |
| 13. Synth FX (96–103) | Ordinary synth patches (all 8) | FM, wavefolder, granular, resonant filter | Not needed (electronic) | None | <= 1.0% |
| 14. Ethnic (104–111) | Own models for all 8 (wire 104–105, 107–108, 110; add shamisen 106, bagpipe 109, shanai 111) | Plucked string + buzz bridge (`Guitar.cpp`), struck tine (`StruckKeys.cpp`), reed (`Reed.cpp`), bowed (`Bowed.cpp`) | Sitar, Banjo (`ganjo`), Kalimba (`kalimba-freepats`, `vcsl`) | Shamisen, Koto (chromatic pitched), Bagpipe, Shanai | <= 1.8% |
| 15. Percussive (112–119) | Own models for 112–117; synth patch for 118; keep network for 119 | Struck bar/bell (`StruckKeys.cpp`), modal membrane (`Struck.cpp`), drum circuit (`Drums.cpp`) | Crotales, Agogo (`vcsl`), Steel Pan, Woodblock, Toms | Taiko Drum, Reverse Cymbal | <= 1.5% |
| 16. Sound FX (120–127) | Wrap `Syrinx.cpp` for Bird Tweet (123); keep network / procedural noise for 120–122, 124–127 | Bird syrinx (`Syrinx.cpp`), procedural noise/synth | Applause (`archive-org/Red_Library_Crowds_Applause`) | Fret noise, breath, seashore, bird, phone, helicopter, gunshot | <= 1.0% |
| 17. Drum Kit (Ch 10) | Own `Struck.cpp` skins + `Drums.cpp` clap; expand from 18 to 47 pieces | Modal membrane/plate + noise bands (`Struck.cpp`) | `kit-virtuosity`, `drums/vcsl` (30+ perc sets), `cymbals-iowa`, `handpercussion-iowa`, `tabla-zenodo` | Cuica, Pedal Hi-Hat (clean closed/chick), Ride Bell isolated, China/Splash multi-vel | <= 1.2% |

## WebAssembly & Browser Worker Readiness (`tools/fit/fit.cpp`)

### Already done now (native build verified)

- **Pure core separated from CLI:** `tools/fit/fit_core.h` and `tools/fit/fit_core.cpp` contain all DSP, PocketFFT spectrum/features, objective scoring, model rendering, in-memory WAV/AIFF decoding (`decodeAudio`), JSON job parsing (`parseJobJson`), and CMA-ES — with **zero** `<fstream>`, `<thread>`, `<mutex>`, `<sys/stat.h>`, `clock_gettime`, `getenv`, `exit`, or `printf`.
- **Steppable ask/tell CMA-ES (`CmaSession`):** `askCheap()` → `tellCheap()` → `tellFull()` separates candidate generation from evaluation so a browser main thread can fan out `(candidate, note)` pairs across Web Workers with `postMessage` without requiring `pthreads` or `SharedArrayBuffer`.
- **Explicit per-worker scratch (`Scratch`):** FFT plans, windows, bin-to-band lookup tables, voice memory, and audio buffers live in a caller-owned `Scratch` object instead of hidden globals.
- **Deterministic evaluation budgets:** `maxEvals` stops search identically across runs with the same seed instead of depending on `steady_clock`.

### In the browser

Done: `wasm/build_fit.sh` builds `ui/s88fit.wasm`, `ui/fit-search.js` shares it out among workers, and the page is Model a
recording. See [FIT.md, section 11](FIT.md#11-in-the-browser). It fits an instrument's own settings, so every kind that plays
pitched notes is in it: winds, brass, bowed, plucked, struck bars, pianos. Drums and voices are not.

## The bowed strings (programs 40–45, 48, 49 and 110)

All nine play a model. This section replaces what the tables above say of them. `node tools/fit/bowed_gm.mjs score` gives the held-out
scores (`tools/fit/audit.mjs`'s notes and objective; lower is better), `cpu` the time of a voice in a chord of eight, `listen` a page
with each program before and now (`build/gm-listen-bowed/index.html`).

| # | Program | Before | Now | Score, median (mean) | Network, median (mean) | CPU a voice, model / network |
|---|---|---|---|---|---|---|
| 40 | Violin | network | `Violin, model` | 20.3 (21.2) | 20.4 (20.1) | 0.51% / 1.51% |
| 41 | Viola | network | `Viola, model` | 30.2 (33.7) | 31.3 (31.9) | 0.50% / 1.64% |
| 42 | Cello | network | `Cello, model` | 26.8 (26.4) | 28.2 (29.7) | 0.50% / 1.46% |
| 43 | Contrabass | network | `Double bass, model` | 19.0 (20.3) | 23.3 (24.7) | 0.57% / 1.58% |
| 44 | Tremolo Strings | network | `Tremolo strings, model` | 26.5 (two notes) | 30.8 | 1.85% / 1.68% |
| 45 | Pizzicato Strings | network | `Pizzicato strings, model` | 34.3 (two notes) | 46.6 | 1.29% / 1.63% |
| 48 | String Ensemble 1 | network | `String ensemble, model` | no recordings | no recordings | 2.36% / 1.60% |
| 49 | String Ensemble 2 | network | `Slow strings, model` | no recordings | no recordings | 1.86% / 1.58% |
| 110 | Fiddle | network | `Fiddle, model` | no recordings | no recordings | 0.47% / 1.65% |

- **The first scores of the solo strings were wrong, against the model.** A note played while a voice of another patch was still
  letting go took that voice up with the bow at no place on the string, and roared for a quarter of a second, 12 to 20 dB over the
  note. The audit renders the network and then the model, so it scored the roar: viola 34.5, cello 32.8 and double bass 26.4. The bow
  now has a place from the start (`Bowed.cpp`).
- **Six violin notes and four viola notes cannot decide.** Both models are ahead by the median and behind by the mean, by 1.1 and 1.8,
  about one standard error of the paired notes. The violin loses on keys 72 and 82 and the viola on key 49. They are switched
  because the model has the bow, the wood and the vibrato. Each score is the mean of three to eight renders, since a note differs each time.
- **The violin preset is a little softer than it was**: less force, further from the bridge, more wood. The setting was chosen on 14 other
  notes of the same recordings, where the score went from 20.8 to 19.4.
- **High solo notes are in tune.** Above 1000 Hz the solo model listens to its own pitch and corrects it. From key 88 to 105 it was up to 16
  cents off and is now within 3. Key 108 of the violin can still be 28 cents sharp.
- **Sections** are new: `src/stellate88/Section.cpp`, described in [BOWED-STRINGS.md](BOWED-STRINGS.md#sections).
- **What the held-out notes do not say.** Programs 44 and 45 are scored on two double bass notes each. Nothing here measures the
  sections against a recorded section, or the fiddle against a fiddle.

## Second Round: Keys, Organs and Voices (3, 5, 10, 16, 17, 18, 21, 23, 52, 53)

All ten play our own models. Loss is the fitter's, on notes held out of every fit (lower is better). CPU is one voice at
48 kHz on a shared machine; the network beside them took 1.76%.

| Program | Now plays | Model | Network | CPU | Judged by |
|---|---|---|---|---|---|
| 3 Honky-tonk | Honky-tonk piano, model | 27.3 | 37.8 | 1.6% | recordings of an upright in tune |
| 5 Electric Piano 2 | FM piano, 6-op | 25.6 to 29.8 | 17.9 | 0.7% | what the program asks for (see below) |
| 10 Music Box | Music box, model | none | none | 0.3% | physics |
| 16 Drawbar Organ | Drawbar organ, model | none | none | 1.3% | physics |
| 17 Percussive Organ | Percussion organ, model | none | none | 0.9% | physics |
| 18 Rock Organ | Rock organ, model | none | none | 1.9% | physics |
| 21 Accordion | Accordion, model | 17.8 | 19.3 | 0.7% | the median of 34 takes of the held-out keys |
| 23 Tango Accordion | Bandoneon, model | none | none | 1.3% | physics |
| 52 Choir Aahs | Choir aahs, model | 19.0 | 24.4 | 0.8% | recordings |
| 53 Voice Oohs | Choir oohs, model | 26.4 | 33.9 | 0.7% | recordings |

- **5 is behind the network on the score.** The recordings held are of a reed piano, and the second electric piano of
  General MIDI is an FM one. The reed piano model, whose top octave now sounds, scores 14.6 and beats the network: put
  `Reed piano, model` in the row to have it instead.
- **21 is close.** On the first take of each key alone the network is nearer (12.7 against 20.2). Over all 34 takes the
  model is nearer in 19. Two takes of one note by the same player differ by as much (18.2). A new fit did worse on the
  held-out notes and was not kept.
- **The choir** (`Choir.cpp`, FORMANT's CHOIR) is up to eight singers, each with a pitch, a throat, a vibrato and a time of
  coming in and leaving. Aahs are eight, oohs four. The note's centre stays within 3 cents from key 36 to 84.
- **The honky-tonk** is the upright with each key's three strings slipped apart (OUT OF TUNE), the middle one strongest, so
  that it beats and the note stays in tune.
- **The music box** has the partials of a bar clamped at one end: 1, 6.28 and 17.4 measured, 1, 6.27 and 17.55 in theory
  (Euler and Bernoulli's beam). A tooth rings on after its key, as a tooth does. The pin lets go in 0.03 ms. At 0.3 ms, as first
  made, the high partials were never set going and the box sounded like a sine.
- **The organs** read the wheels' own gears. Their rotors were measured at 0.82 and 6.7 turns a second; a real cabinet's
  horn turns at about 48 and 400 a minute, 0.8 and 6.7. The percussion is the third harmonic, 17 dB up at the stroke.
- **What a patch's notes share now follows the wheel.** A part that all notes play into heard its knobs as written, never
  as a route moved them. It takes them from the newest note, as it takes the pitch.

What is weak: the percussion strikes on every key, where the real one waits for all keys to be up. The rock organ reads
10 to 12 cents flat above key 84, in the swing of the fast horn and the scanner. The organ has five octaves
and folds back past them. No recording of a music box, a tonewheel organ or a bandoneon was held to judge these by.

## Struck things and effects (55, 113 to 117, 119 to 127)

2026-12-25. All fifteen play models of ours. Four of them (113, 114, 115, 117) could be measured against recordings that were
not fitted, by the audit's own objective (`s88fit score-wav`, lower is better), the network beside it with its better octave named.
The other eleven have no pitched recordings here, so they rest on published physics, on the rails and on their spectrograms.
**Nobody has listened to them yet.** CPU is one voice at 48 kHz in the WebAssembly engine, on a busy machine.

| # | Program | Before | Now | Model | Network | CPU | Trim |
|---|---|---|---|---|---|---|---|
| 55 | Orchestra hit | network | `Orchestra hit, model` | | | 0.6% | 10.0 |
| 113 | Agogo | network | `Agogo, model` | 37.5 | 53.9 (50.7 an octave down) | 0.7% | 8.5 |
| 114 | Steel drums | network | `Steel pan, model` | 22.4 hard, 29.0 middling, 56.6 soft | 39.1, 36.2, 62.4 | 0.6% | 6.8 |
| 115 | Woodblock | network | `Woodblock, model` | 45.5 | 59.9 (45.1 an octave down) | 0.6% | 17.9 |
| 116 | Taiko | network | `Taiko, model` | | | 0.7% | 8.3 |
| 117 | Melodic tom | network | `Melodic tom, model` | 24.7 | 52.1 (48.3 an octave down) | 0.7% | 3.6 |
| 119 | Reverse cymbal | network | `Reverse cymbal, model` | | | 1.3 to 2.3% | 10.2 |
| 120 | Fret noise | network | `Fret noise, model` | | | 0.8% | 3.4 |
| 121 | Breath noise | network | `Breath noise, model` | | | 0.7% | 3.0 |
| 122 | Seashore | network | `Seashore, model` | | | 0.8% | 5.8 |
| 123 | Bird tweet | network | `Bird tweet, model` | | | 0.8% | 10.4 |
| 124 | Telephone | network | `Telephone, model` | | | 0.7% | 1.2 |
| 125 | Helicopter | network | `Helicopter, model` | | | 0.8% | 11.0 |
| 126 | Applause | network | `Applause, model` | | | 1.1% | 12.2 |
| 127 | Gunshot | network | `Gunshot, model` | | | 0.8% | 8.2 |

What each is, and what a listener knows it by:

- **Orchestra hit.** Remade twice. The first was four players on one note, and the owner called it anemic. The second was a tidy chord of octaves and a fifth
  in a small hall, and he wanted it to hit a lot harder, as the famous sampled one did. Now a whole orchestra strikes a scored minor chord as hard as it can,
  and an old record and an old sampler flatten it (docs/WILD.md, "The orchestra hit"). It stands 5 to 8 dB over its neighbours on purpose:
  the test's `OVER` allows this one program 8 dB.
- **Applause.** Remade too. The crowd behind the first twenty people was filtered noise, and it hid them: its unevenness was that of plain
  hiss (kurtosis 3.2). Now all of it is claps, each with a place (docs/WILD.md, "Things that happen").
- **The effects** are eight models of the WILD kind and the syrinx (docs/WILD.md, "Things that happen").

Two equal blows differ: by 6 to 17 dB below the sound itself on the struck ones, and wholly on the effects.

**How the pan was put right.** It was behind the network at first (48.6 against 32.3 hard). The fit had read only half the recordings,
and its upper partials were 15 to 20 dB too loud. The table's numbers for it are for the recordings now read, five keys never fitted;
an earlier table's 43.1 against 38.9 was measured on other strokes.

**Weak.** The pan's softest notes, one of five of which scored 126. The woodblock, level with the network when that is played an octave down;
some of its strokes were in its skin's own fit, so 45.5 is not wholly held out. The agogo's recordings are nearly all loud, so its soft notes
are set by hand, as are the taiko's. Nothing over 8 kHz in the applause could be compared,
because the audiences held are from old film. The orchestra hit's minor chord will clash
in a major song played straight from a MIDI file; CHORD has plainer ones.
