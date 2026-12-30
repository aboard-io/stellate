# THE FIT: a modelled instrument fitted to recordings, by one command

A fit estimates model parameters from recordings. Reserve some notes before the search. Those **held-out notes** tell you whether the fit improves notes the search never saw. Also check that the instrument still plays across its range.

**Choose the right fitter.** The command below handles the saxophone and brass workflow. The [piano](PIANO.md), [plucked strings](GUITAR.md), [struck keyboards](STRUCK.md) and [bowed strings](BOWED-STRINGS.md) use their own routines. Section 9 evaluates presets through the entire engine. Section 10 adds [listening tests](LISTENING-TESTS.md).

Start from the repository root with a reference directory that matches a [description](../tools/fit/instruments/). The fitter uses CMake to build the native `s88fit` target. Replace the example path with your recording directory.

```sh
node tools/fit/fit.mjs trumpet --ref /path/to/trumpet --budget 300 --out build/fit/trumpet
```

The budget is in seconds. Review `report.md`, `report.json` and the before and after WAV files. Use `--from <report.json>` to judge an earlier search again. Use `--threads N` to limit workers and `--seed N` to repeat a search. Only `--apply` updates the fitted tables after acceptance. Section 3 explains how a failed check rolls back the update.

To run a family, use `node tools/fit/fit.mjs all trumpet horn trombone tuba sax -- --budget 600`. Each description supplies its own reference directory. A rejected or rolled-back fit gets one more attempt with a different seed. The family report is `summary.md`.

Set `STELLATE_REF` to the recording directory. The general fitter defaults to `../stellate-ref` relative to the repository root. Default output goes to `$STELLATE_REF/fit-reports/<instrument>/`. The measurements cache is `$STELLATE_REF/fit-cache/`. Keep reference audio outside the repository.

## 1. The parts

| part | file | what it does |
|---|---|---|
| the command | `tools/fit/fit.mjs` | the recordings indexed, notes chosen, the linear parts solved, the search run, the fit judged, reported, applied |
| the engine | `tools/fit/fit.cpp` (`build/s88fit`) | renders a kind with given values and a gesture, measures, scores. CMA-ES with restarts on every core |
| the measurer | `tools/wind_measure.mjs` | AIFF and WAV reading, a recording cut into notes, each note's pitch, attack, level, noise and centroid |
| the descriptions | `tools/fit/instruments/*.mjs` | one instrument each: its model, values, rails, how it is played, its recordings |
| the shipped values | `tools/fit/fitted/<TABLE>.json` | the fitted values, written by `--apply`, turned into `src/stellate88/FitTables.h` |
| the hook | `src/stellate88/Fit.h` | `FITP(name, value)`: the shipped value in the engine, the fitter's value in `s88fit` |
| the test | `tests/fit.test.mjs` | a synthetic instrument with known values: recovered, a rail broken, held-out notes worse |

A model reads each fitted value through `FITP`, for example in `Brass.cpp`:

    const double fPm = FITP("pm", fit(fitted::BRASS_PM));

In the engine this is the value in `FitTables.h`, a line over the model's keys (its lowest key to its highest). In
`build/s88fit` (built with `S88_FIT`) the fitter can set it for one render. The shipped values in `FitTables.h` are
never edited by hand: `--apply` writes them from `tools/fit/fitted/*.json`.

## 2. Describing an instrument

A description is a JavaScript module whose default export is an object. `tools/fit/instruments/brass.mjs` builds one
per brass instrument. `sax.mjs` is one object for two saxophones. The fields:

| field | meaning |
|---|---|
| `name`, `kind` | the report's name, and the renderer: `brass`, `wind` (the saxophones), or `synth` (the test's) |
| `table`, `models`, `modelNames` | the table in `tools/fit/fitted/` and the rows (models) fitted |
| `carry` | rows with no recordings that take the fitted values too (the tenor and baritone saxophones) |
| `range`, `tuneRange` | each model's lowest and highest key (a line's ends), and the keys its tuning table covers |
| `op` | the operator's settings a note is played with: the model's preset (`presetOp('MODEL TRUMPET')`) |
| `recordings` | `[{ match, model }]`: which file names are which model. The dynamic is the name's `pp`, `mf` or `ff` |
| `params` | the fitted values (below) |
| `play` | the gesture's own values, fitted with the model but never shipped: the breath of each dynamic, the tongue, the lip, a factor on the recorded attack |
| `gesture(note)` | how a recorded note is played: `breath` (a number, a `play.` value's name, or a curve `[[s, v], ...]`), `vel`, `tongue`, `lip`, `attack` (ms) |
| `musts` | notes no recording shows that must still sound: `{ model, key, breath, minLevel }`, added to the fitter's own (section 3) |
| `heldOut(note)` | optional: which notes are held out. The default: every fifth note of each model and dynamic in key order, from the second |
| `masks` | optional: `{ folder: { A: 0, ... } }`, loss terms a folder's recordings cannot measure (a room's). Levelled folders are found by rule |
| `maxNotes`, `dur` | the most notes used (thinned evenly), the seconds rendered |
| `weights` | optional: the loss's terms (section 4). The default, and the rule: from the recordings' repeatability |
| `cpu` | `{ nsPerSample, slack }`: the CPU bound |
| `tests` | commands run after `--apply`. A failure puts the old values back |

Each entry of `params`:

| field | meaning |
|---|---|
| `name` | the table's row (`PM`), and lower-cased the `FITP` name (`pm`), unless `fitp` gives another |
| `rail` | the guard rail: the physical range, from the literature where there is one. A fit outside it is rejected |
| `src` | the rail's source; a rail with none is listed in the report as set by judgement |
| `search` | a wider range for the search than the rail (only the test uses this, to prove the rail holds) |
| `line` | fitted as a line over the keys (two numbers), otherwise one number for all keys |
| `log` | searched on a log scale |
| `linear` | measured first: solved alone (section 3), on the dynamics and loss terms it names, then held |

A new instrument of a kind the fitter knows is a new file here and a row in a table. A new kind needs a renderer in
`fit.cpp` (`renderModel`: about twenty lines per kind) and its `FITP` hooks in the model.

## 3. What the command does

1. **Index.** Every AIFF or WAV under `--ref` whose name a description's `recordings` claims is cut into notes
   (`segmentNotes`: runs of level over the file's floor), and each note's pitch (YIN), attack, level, noise and
   centroid read. The key is the nearest to the pitch. A note is used when it is in the model's range, within 40 c of
   a key, at least 0.9 s long, and has a tone (noise under -10 dB of the harmonics: a breath or a mis-cut does not).
   Plain takes are preferred to vibrato takes of the same note.
2. **Measure first.** The recordings' repeatability: neighbouring recorded notes (the same model, dynamic and folder, a
   semitone or two apart) compared term by term. Each loss term's weight is the inverse of its spread (the steady
   harmonics' the unit), the cents the pitch term forgives are the recordings' own spread, and each check's tolerance
   widens to the spread of what it reads where that is over the fixed one. The notes the model must still play are
   made by rule and measured on the shipped model: every model's range ends (and two over its top) at its preset's
   breath, its low notes at the fitted soft breath and its lowest at the loud one, a third and half way up its range
   at the softest breath the shipped model speaks at there, and its brightening from BREATH 60 to 127 kept within 5 %.
   Each `linear` value is solved on its own (twice round when there are several, each with the others where the first
   pass left them): a grid over its rail, then a golden section, against
   only the loss terms it owns (the radiation corner and the beaming against the harmonics and bands of the soft
   notes, the air against the noise between the harmonics), and held there for the search.
   Then each remaining value is moved a quarter of its rail either way, the rest held: one that moves the fitted
   notes' loss by under half a percent is not searched (the recordings cannot see it) and is reported so.
3. **Search.** CMA-ES (Hansen, "The CMA Evolution Strategy: A Tutorial", 2016) with BIPOP restarts (Hansen,
   "Benchmarking a BI-population CMA-ES", GECCO 2009) on every core for `--budget` seconds, over the remaining values
   and the gesture. A candidate is scored by rendering every fitted and held-out note.
4. **Measure after.** The model with the new values played at its presets, every key of every model the values go to,
   the cents each plays off read, added to that key's tuning correction (`TUNE` in the table), and measured again.
5. **Judge.** The values are accepted only when all of these hold. The fitted notes improve. The held-out notes
   improve. No check that passed before fails now (by more than a tenth of its tolerance). Every value is inside its
   rail. No check failing already gets much worse (its miss over 1.5 times, plus half). Every recorded note that sounded a note still does. Every `must` note sounds at its own pitch. Every key plays its own note at the preset. The CPU cost is under the description's bound (or within `slack` of before). No release clicks past the recordings'
   own: every model and carried model at its middle key, pp, mf and ff, a short note (0.3 s), a long one (1.2 s) and one
   released in its attack (30 ms), measured by `releaseClick` (section 4) and held under the recordings' 90th
   percentile (at least 3 dB) plus 3 dB. The
   "before" is the shipped values played by a gesture fitted to them alone, so a better gesture is not counted as the
   model's gain.
6. **Report.** `report.md` and `report.json` under `--out`, and `before/` and `after/` WAVs of a dozen of the notes.
7. **Apply** (with `--apply`, and only when accepted). The values go into `tools/fit/fitted/<TABLE>.json`, carried to
   the `carry` rows, `FitTables.h` is written, `s88fit` rebuilt and checked to score as the fit did, the wasm rebuilt
   (`wasm/build.sh`), and the description's `tests` run. A failure puts every file back and rebuilds.

## 4. The loss, and the checks

A note's loss is the sum of the measured differences between the model's note and the recording's, weighted by
`weights`:

| term | what | unit |
|---|---|---|
| H | the steady harmonics, H1 up to 10 kHz, each against the total | mean dB |
| T | the harmonics at 20, 50, 90, 150 and 220 ms (the attack's colour) | mean dB |
| A | the level envelope over the first 300 ms against the steady level | mean dB |
| N | the noise between the harmonics (NHR) | dB |
| B | 24 third-octave bands from 50 Hz | mean dB |
| C | the pitch against the recording's own, past the recordings' own spread (15 c when weights are given) | a fifth of the cents |
| L | the level against the recording's, after each model's median offset (the recordings' gain is unknown) | dB |

The checks, per group (fitted, held out) and dynamic, on the medians:

| check | passes when |
|---|---|
| centroid | the model's within 25 % of the recording's |
| harmonic envelope | the harmonics within 6 dB rms |
| attack | the rise from -20 dB to -6 dB under the steady level within half the recording's (at least 10 ms) |
| noise between harmonics | within 6 dB (the recording's floored at -45 dB) |
| pitch as recorded | the worst note within 15 c of the recording's own pitch |

The tolerances are these, or the recordings' own spread where it is wider (section 3). The release, a check of its own
(`releaseClick` in `tools/wind_measure.mjs`, docs/WIND.md 10.0): the sharpest corner (the second difference, against
the level about it, never under the steady part's) in the 80 ms after the note off against the steady note's, and the
share of the signal over 5 kHz against the steady note's, both in dB; a note released in its attack is read against
its own attack. A click reads 10 dB and more; a recorded release -5 to +2.

A check's "miss" is its error over its tolerance: under 1 passes. The report sorts the checks by miss, lists the
harmonics still short or long by band and dynamic ("what the fit could not fix"), and names every value the search
left against its rail: those are where the model wants more than the physics allows, a part the model lacks.

## 5. The saxophones and the brass

Five fits, each `node tools/fit/fit.mjs <instrument> --budget 300 --apply` on the recordings in
`$STELLATE_REF/winds-iowa`, on a machine shared with other fits (a load of about 250, so 300 s bought
6000 to 11000 candidates). Two were accepted and shipped (the trumpet, the horn). Three were rejected by the fitter's
own rules and kept their shipped values (the trombone, the tuba, the saxophones). The flugelhorn has no recordings and
was not fitted. The bass trombone's recordings are another instrument, with no model.

### 5.0 The second pass (docs/WIND.md 10)

The same five, `node tools/fit/fit.mjs all trumpet horn trombone tuba sax -- --apply --budget 600`, with the new
parts (CLOSE, LEAK, LIPHOLD, RADS, the radiation corner by key, REEDF), the attack's two gestures by dynamic, the
release check, and section 6.1's rules in place of the hand steps. The horn shipped. The trumpet was accepted and
undone by its own test (a half valve's choke 5.8 dB, the test asks 6). The trombone, the tuba and the saxophones were
rejected, each twice, and keep their values; docs/WIND.md 10.2 gives the numbers and what each points at. The sections
below are the first pass's.

### 5.1 The recordings checked

The source's notes say `notes/` (one ff note a file) is processed: normalised, trimmed, denoised, high-passed. The same
take cut from `dynamics/` (the original, its gain fixed) was compared with its `notes/` file:

| note | level (notes/ against dynamics/) | stereo side | under 150 Hz against the whole | noise between harmonics | attack (10 to 90 %) |
|---|---|---|---|---|---|
| trombone C3 ff | -1.7 dB | none (both channels equal) | -12.9 and -12.9 dB | -24.5 and -24.5 dB | 29 ms and 92 ms |
| alto saxophone C#4 ff | differs | none | -6.9 and -7.0 dB | -37.1 and -35.0 dB | |
| tuba C2 ff | +13 dB | 99 dB down | -10.4 and -10.4 dB | the same | |

So on these notes the steady spectrum is the same (no high-pass shows at 150 Hz), the level is not (normalised), and
the attack is not (the trombone's breath before the tone, 90 ms of it, trimmed off). The "stereo" files are one channel
twice. From then on the `notes/` files count only for the steady harmonics and bands (`masks` in the descriptions):
level, attack, noise and the early harmonics come from `dynamics/` only. The trombone's "6.7 dB short below 500 Hz"
was measured before this, with `notes/` levels in the level term. After it the trombone's ff low end is 5.2 dB short
(rejected run) and the trumpet's low end is 4.7 to 7.3 dB over, so the processing was not the cause.

### 5.2 By instrument: the last run of each, its checks by group and dynamic, before and after


#### sax: rejected, not shipped

Loss: fitted notes 18.91 to 15.32, held-out 22.77 to 21.59. CPU 72 to 73 ns a sample. 39 fitted, 9 held out. Why not: a check that passed fails: fit pp: attack (33 ms against 20 ms). a check that passed fails: fit pp: noise between harmonics (-37.2 dB against -29.8 dB). a check that passed fails: held ff: pitch as recorded (worst 29 c). a check that passed fails: held mf: attack (10 ms against 28 ms).

| group | centroid, before | after | harmonics rms, before | after | attack, before | after | noise, before | after |
|---|---|---|---|---|---|---|---|---|
| fit ff | 1487 Hz against 1549 Hz | 1537 Hz | 9.9 dB rms | 7.7 dB rms | 10 ms against 10 ms | 5 ms | -27.8 dB against -32.4 dB | -30.8 dB |
| fit mf | 1221 Hz against 1097 Hz | 1209 Hz | 11.6 dB rms | 9.2 dB rms | 25 ms against 20 ms | 15 ms | -28.7 dB against -34.3 dB | -34.2 dB |
| fit pp | 1148 Hz against 971 Hz | 964 Hz | 9.5 dB rms | 6.9 dB rms | 20 ms against 20 ms | 33 ms | -29.6 dB against -29.8 dB | -37.2 dB |
| held ff | 1610 Hz against 1615 Hz | 1537 Hz | 9.6 dB rms | 7.4 dB rms | 13 ms against 20 ms | 10 ms | -27.6 dB against -35.4 dB | -31.5 dB |
| held mf | 1179 Hz against 1258 Hz | 1160 Hz | 7.6 dB rms | 7.9 dB rms | 20 ms against 28 ms | 10 ms | -29.8 dB against -33.8 dB | -36.2 dB |
| held pp | 1155 Hz against 3167 Hz | 881 Hz | 19.5 dB rms | 25.2 dB rms | 40 ms against 5 ms | 55 ms | -28.2 dB against 38.6 dB | -35.7 dB |

Still short (model less recording, after): pp 2000-4000 Hz -6.6 dB, mf 4000-11000 Hz +6 dB, mf 2000-4000 Hz -5 dB, ff 500-1000 Hz +2.9 dB.
At a rail: play.breath.ff at 126.65, its rail 70..127, play.attackx at 0.2, its rail 0.2..3.

#### trumpet: accepted and shipped

Loss: fitted notes 15.91 to 14.89, held-out 18.37 to 16.23. CPU 83 to 88 ns a sample. 36 fitted, 8 held out.

| group | centroid, before | after | harmonics rms, before | after | attack, before | after | noise, before | after |
|---|---|---|---|---|---|---|---|---|
| fit ff | 2019 Hz against 1887 Hz | 2007 Hz | 4 dB rms | 3.3 dB rms | 35 ms against 10 ms | 35 ms | -30.8 dB against -35.9 dB | -30.6 dB |
| fit mf | 1801 Hz against 1795 Hz | 1856 Hz | 3.7 dB rms | 3.5 dB rms | 75 ms against 15 ms | 45 ms | -28.4 dB against -36.2 dB | -29.8 dB |
| fit pp | 1116 Hz against 1276 Hz | 1172 Hz | 3.3 dB rms | 3.6 dB rms | 45 ms against 10 ms | 40 ms | -31.9 dB against -36.5 dB | -38.1 dB |
| held ff | 1718 Hz against 1849 Hz | 1828 Hz | 5.7 dB rms | 4 dB rms | 25 ms against 13 ms | 23 ms | -25.9 dB against -34.3 dB | -30.7 dB |
| held mf | 1674 Hz against 1698 Hz | 1834 Hz | 4.4 dB rms | 3.3 dB rms | 60 ms against 5 ms | 48 ms | -25.2 dB against -38.1 dB | -26.6 dB |
| held pp | 1201 Hz against 1374 Hz | 1272 Hz | 6.3 dB rms | 4.7 dB rms | 70 ms against 5 ms | 63 ms | -35.7 dB against -33.4 dB | -36.9 dB |

Still short (model less recording, after): pp 0-500 Hz +7.3 dB, mf 0-500 Hz +5.1 dB, ff 0-500 Hz +4.7 dB, pp 500-1000 Hz +4.7 dB.
At a rail: none.

#### trombone: rejected, not shipped

Loss: fitted notes 19.09 to 12.89, held-out 18.52 to 11.32. CPU 88 to 94 ns a sample. 35 fitted, 9 held out. Why not: a check that passed fails: fit mf: attack (113 ms against 70 ms). a failing check got much worse: held ff: pitch as recorded (worst 18 c to worst 38 c).

| group | centroid, before | after | harmonics rms, before | after | attack, before | after | noise, before | after |
|---|---|---|---|---|---|---|---|---|
| fit ff | 1044 Hz against 1862 Hz | 1887 Hz | 21.1 dB rms | 7.2 dB rms | 83 ms against 60 ms | 68 ms | -30.3 dB against -26.3 dB | -23.8 dB |
| fit mf | 1196 Hz against 1036 Hz | 1263 Hz | 6.6 dB rms | 3.6 dB rms | 100 ms against 70 ms | 113 ms | -32.9 dB against -32.3 dB | -31.1 dB |
| fit pp | 627 Hz against 609 Hz | 719 Hz | 2.6 dB rms | 4.4 dB rms | 75 ms against 70 ms | 80 ms | -34.5 dB against -30.1 dB | -35.2 dB |
| held ff | 1292 Hz against 1817 Hz | 2042 Hz | 20.4 dB rms | 7.6 dB rms | 85 ms against 65 ms | 100 ms | -34.4 dB against -22.5 dB | -24.9 dB |
| held mf | 856 Hz against 1001 Hz | 1019 Hz | 5.4 dB rms | 2.8 dB rms | 80 ms against 120 ms | 105 ms | -35.8 dB against -30.6 dB | -32.4 dB |
| held pp | 393 Hz against 596 Hz | 521 Hz | 9.9 dB rms | 4.5 dB rms | 165 ms against 70 ms | 120 ms | -33 dB against -30.2 dB | -32.3 dB |

Still short (model less recording, after): ff 0-500 Hz -5.3 dB, pp 2000-4000 Hz +5.3 dB, ff 4000-11000 Hz -4.5 dB, pp 1000-2000 Hz +4.2 dB.
At a rail: steep (bottom) at 0.83, its rail 0.417..0.833, play.breath.ff at 127, its rail 60..127.

#### horn: accepted and shipped

Loss: fitted notes 19.72 to 15, held-out 20.24 to 15.03. CPU 94 to 96 ns a sample. 30 fitted, 8 held out.

| group | centroid, before | after | harmonics rms, before | after | attack, before | after | noise, before | after |
|---|---|---|---|---|---|---|---|---|
| fit ff | 455 Hz against 752 Hz | 680 Hz | 15.2 dB rms | 7.4 dB rms | 70 ms against 25 ms | 45 ms | -33.6 dB against -31.2 dB | -35.6 dB |
| fit mf | 469 Hz against 620 Hz | 582 Hz | 8.4 dB rms | 4.9 dB rms | 68 ms against 28 ms | 45 ms | -34.6 dB against -34.8 dB | -33.3 dB |
| fit pp | 661 Hz against 613 Hz | 735 Hz | 2.3 dB rms | 4.4 dB rms | 50 ms against 5 ms | 38 ms | -38.8 dB against -42.1 dB | -39.5 dB |
| held ff | 481 Hz against 716 Hz | 819 Hz | 15 dB rms | 5.4 dB rms | 70 ms against 15 ms | 55 ms | -35.4 dB against -28.9 dB | -35.7 dB |
| held mf | 497 Hz against 608 Hz | 612 Hz | 7 dB rms | 5.2 dB rms | 70 ms against 15 ms | 50 ms | -36.2 dB against -34.8 dB | -37.6 dB |
| held pp | 638 Hz against 582 Hz | 713 Hz | 2.5 dB rms | 4.2 dB rms | 55 ms against 0 ms | 45 ms | -34.1 dB against -42.3 dB | -32.7 dB |

Still short (model less recording, after): pp 1000-2000 Hz +11.7 dB, ff 2000-4000 Hz -7.5 dB, pp 2000-4000 Hz +6.8 dB, ff 4000-11000 Hz -4 dB.
At a rail: steep (bottom) at 1.33, its rail 0.4..1.333, areap at 1, its rail 1..2, play.tongue at 0, its rail 0..100.

#### tuba: rejected, not shipped

Loss: fitted notes 29.91 to 17.57, held-out 22.51 to 14.99. CPU 52 to 52 ns a sample. 37 fitted, 7 held out. Why not: a check that passed fails: held ff: noise between harmonics (-23.7 dB against -31.3 dB).

| group | centroid, before | after | harmonics rms, before | after | attack, before | after | noise, before | after |
|---|---|---|---|---|---|---|---|---|
| fit ff | 346 Hz against 808 Hz | 894 Hz | 23.1 dB rms | 6 dB rms | 60 ms against 38 ms | 80 ms | -34.5 dB against -28 dB | -27 dB |
| fit mf | 472 Hz against 525 Hz | 674 Hz | 8.2 dB rms | 8 dB rms | 60 ms against 20 ms | 75 ms | -35.5 dB against -27.5 dB | -26.5 dB |
| fit pp | 313 Hz against 500 Hz | 470 Hz | 14.4 dB rms | 8.7 dB rms | 70 ms against 35 ms | 75 ms | -32.9 dB against -15.7 dB | -27.1 dB |
| held ff | 511 Hz against 782 Hz | 966 Hz | 8.4 dB rms | 6.6 dB rms | 65 ms against 35 ms | 85 ms | -30.4 dB against -31.3 dB | -23.7 dB |
| held mf | 307 Hz against 448 Hz | 441 Hz | 9.5 dB rms | 6.4 dB rms | 65 ms against 33 ms | 85 ms | -34.4 dB against -25.4 dB | -23.7 dB |
| held pp | 425 Hz against 671 Hz | 687 Hz | 12.9 dB rms | 13.3 dB rms | 65 ms against 30 ms | 70 ms | -44.4 dB against -21 dB | -25.3 dB |

Still short (model less recording, after): pp 4000-11000 Hz -12.1 dB, pp 2000-4000 Hz -11.9 dB, mf 1000-2000 Hz +8.2 dB, mf 4000-11000 Hz -4.4 dB.
At a rail: pm (top) at 1.48, its rail 0.6..1.5, steep (bottom) at 2.13, its rail 0.533..2.133, steep (top) at 0.55, its rail 0.533..2.133, width at 2, its rail 0.5..2, areap at 1, its rail 1..2.


### 5.3 What the model lacks: the values against their rails, and the misses that stay

**Low brass at the low notes wants more brightness than the physics allows.** The horn's steepening at its lowest
notes went to its rail (STEEP 1.33, which is Pyle's B of 1.0, the most the measure allows: Pyle 2010 puts it between 0 and 1, and Campbell, Chick and Myers 2014
measure 0.37 to 0.82 on real brass). The tuba's went to its rail at the bottom (B 0.8) and to the floor at the top, and
its mouth pressure to its rail (PM 1.48 of 1.5). The rails are right: B over 1 would mean more cylinder than the
horn has, and the tuba's pressure is already at the top of what is measured for low brass (Bouhuys 1964). So the part missing is not more steepening. It is a source of high
harmonics at the low notes that the model does not have. The likeliest, from the literature, is the lips' closure:
at loud dynamics the lips shut for part of each cycle (Bromage, Campbell and Gilbert 2010 measured the open area going
to zero), which makes the flow a train of pulses rich in harmonics before any steepening. The model's lips are a
damped two-mode valve that seldom closes fully. The open area's growth with the opening (AREAP, added here) is a first
step toward that, and the fits used it only for the trumpet (1.22). In earlier trombone runs the search pushed AREAP,
the mouthpiece's popping frequency (POP) and the lips' Q (LIPQ) all to their rails. The popping frequency's rail (within
40 % of the table's 600 Hz) is the cup's own physics, so a search that wants it at 840 Hz wants the mouthpiece to
supply the brightness the lips should: the same missing part.

**The noise does not follow the dynamic as it should.** One air value (AIR, NOISE) is solved on all the notes, and it
cannot be right at both ends: the tuba's fit set it to its rail (5.8) to match the soft notes' noise, and its loud
held-out notes then came out 8 dB too noisy, and that check rejected the fit. The saxophones' pp notes came out 7 dB too
clean. In the recordings the noise is a larger share of a soft note than the model's turbulence (a share of the flow)
makes it. The missing part: a breath noise that does not scale with the tone, as the player's air past the lips or the
reed has, at the soft end.

**The attack is slower than the recordings' after a fit** (trombone ff 98 ms against 60, mf 113 against 70, run 11 and
12). The search trades the attack for the spectrum. The attack is the player's (the breath's rise, fitted as one factor
on each recorded attack, and the tongue) and the lips' (how long they take to start). Every rejected trombone fit
was rejected on the attack or on pitch. With one factor for every note the fitter cannot give the trombone's slow
soft attacks and its fast loud ones at once.

**The pitch under the breath.** The tuba's and the trombone's loud notes run further from the recordings' own pitch
after a fit (tuba ff worst 46 to 82 c, trombone held ff 18 to 38 c). The model's pitch rises with the breath more than
the players' does: real players lip the note down.

**The low end of the trumpet** is 5 to 7 dB too strong under 500 Hz at every dynamic after the fit, the trombone's ff
5 dB too weak. The radiation's corner (HP) is one value an instrument, solved on the soft notes.

### 5.4 The parts added to the engine, and their cost

| part | where | what | cost |
|---|---|---|---|
| fitted constants | `Fit.h`, `FitTables.h`, `Brass.cpp`, `Reed.cpp` | each constant a line over the keys, read once a note | none in the sample loop |
| the tuning table | `FitTables.h` BRASS_TUNE, WIND_TUNE | each key's cents, measured after a fit | none |
| the lips' open area (AREAP) | `Brass.cpp` core | area grows as the opening to a power, 1 the old slit (bit for bit) | one pow a sample when not 1 |
| the tubing in the steepening (LENV) | `Brass.cpp` control | the valves' or slide's tubing counts in the steepening's length | none in the sample loop |

The brass test's cost check: 10 s of one voice in 0.23 s before, 0.22 s after (a busy machine: the same within its
noise). The saxophone test's: 0.22 s before and after. The fitter's own timing (the thread's CPU time): trumpet 83 to 88
ns a sample, horn 94 to 96.

### 5.5 The tenor and the baritone

No anechoic tenor or baritone recordings exist in the set, so the saxophones' fit is shared: every WIND value is a scale
on each size's own, fitted on the soprano and the alto and carried to the tenor and the baritone. The saxophones' fit was
rejected, so nothing was carried. A check against a tenor recorded in a room (`tools/fit/instruments/tenor-check.mjs`,
`flutes-reeds/tenorsax-vcsl`, only the steady harmonics counted, three notes usable) found the rejected fit's values
would have made the tenor worse (8.2 to 8.9, its ff centroid 982 Hz against 1402). The carrying is not to be trusted
without the tenor's own recordings.

### 5.6 What a listener must decide

Nothing here was judged by ear. `/private/tmp/claude-501/s/661371705600/scratchpad/winds-fit/before.wav` and
`after.wav` play the same material (alto saxophone, soprano saxophone, trumpet, trombone, horn, tuba: a five-note
phrase soft then loud, then one long note swelling, each at the presets' settings). Only the trumpet and the horn
differ. A listener must decide whether the fitted trumpet and horn sound more like the instruments, whether the loud
notes sound brassy or harsh, and whether the soft notes still speak cleanly.

## 6. Every hand intervention (each a defect of the fitter)

Each of these is a place a person stepped in while the saxophones and the brass were brought onto the fitter. Each
is a defect: the next instrument should not need it. The second pass (section 6.1) turned each into a rule of the
fitter, a field of the description, or a measured quantity, or says why it could not.

1. **The guard rails were written by hand**, from the literature where there was a number (mouth pressure, Pyle's B,
   the beaming) and by judgement where there was none (the lips' Q, the slit's width, the tongue's hold). A rail with
   no source is marked so in the description.
2. **The held-out rule and the loss's weights were chosen by hand** (every key 2 over a multiple of 5, and H 1, T 0.3,
   A 1, N 0.3 to 0.5, B 0.5, C 1, L 0.2), not tuned. A was 0.3 until fits that traded the attack away for the
   spectrum were rejected by the attack check: the loss and the checks must agree on what matters.
3. **The "must" notes were added after the model's own tests failed.** The trumpet's first accepted fit was undone
   because `tests/brass-model.test.mjs` asks for a tone at BREATH 20 and the fitted trumpet gave -60.5 dBFS (the
   limit -60). The trombone's was undone because its top keys (76, 79: past the recordings) jumped to another slot.
   No recording shows either. The fix: `musts` in the description (a note that must sound, at its own pitch, at a
   given breath), scored in the search and checked at acceptance, and the last tuning pass heard by YIN over a wide
   range so a slot jump is caught before the tests. The defect: what the tests ask had to be copied into the
   description by hand.
4. **The pitch check was changed twice.** First it compared the model's pitch against the key, and failed because the
   players are up to 30 c off the keys and loud notes run sharp. Then against the recording's own pitch, and failed
   because the model's tuning is set after the fit at the preset's breath while the recordings are played at others.
   It now compares the pitch against the recording's with each model's median offset taken off: how the pitch moves
   with the dynamic and the key, which is the model's, not where the tuning sits, which the retune sets.
5. **A check broken by a hair** (a miss of 1.0 after 0.9) rejected a fit that halved the loss. A check now counts as
   broken only past 1.1.
6. **Bad notes in the recordings** (two soft alto segments that were breath, not tone: noise over the harmonics by
   2 and 39 dB) were found by reading a report. They are now dropped by rule (noise over -10 dB of the harmonics).
7. **The lips' open area (AREAP) was added by hand** after the first trombone fit pushed the mouthpiece's popping
   frequency and the lips' Q to their rails and still left the loud notes 800 Hz too dark. The fitter said where the
   model was short, but a person had to decide what part was missing (section 5.3).
8. **A tried part was removed by hand**: taking the steady flow's mean off the steepening's push (DCFREE). The fit left
   it at 0 and it was taken out of the model.
9. **Description typos** (a comment that swallowed the recordings' folder) stopped two runs. A description is now
   checked for its folder before anything runs.
10. **The attack check was changed.** It read the rise to within 1 dB of the steady level, which in these recordings
    is the player's swell over a few hundred ms, not the attack, and it failed fits that the loss's own attack term
    (A) passed. It now reads the rise from -20 dB to -6 dB.
11. **A check that got much worse while failing already** passed the first rule (no passing check may fail). A
    trombone fit was accepted with its held-out low soft note no longer sounding. Two rules were added: a failing check
    may not get much worse, and a recorded note that sounded must still sound. The defect: the rules grew from cases.
12. **The trumpet's tongue (HOLD, ACCENT) is not fitted.** Its recordings are barely tongued, the fit set TONGUE near
    0, the tongue's hold then drifted free, and the brass test's "tongued attack faster than breathed" failed. The
    values are left as shipped for the trumpet. A value the recordings cannot see should be found by rule (its
    gradient near zero), not by a failed test.
13. **The CPU bound measured the machine.** Other fits on the same machine (a load of 250) made the timing 270 ns a
    sample before and 638 after for no change of the model. The timing is now the thread's own CPU time.
14. **The shipped sound moved with the default values.** The steepening's strength was stored as a float (1.05, 1.2
    are not exact), so four brass presets rendered differently before any fit (a relative change of 5e-8 in the
    steepening, unintended). STEEP is now a scale on the shipped strength, default 1, and the defaults render the
    goldens to the bit.
15. **The tuning table overran.** The horn's retune ran to seven keys over its top, past its table's 48 keys, and the
    header did not compile. The retune now stops at the table's end, and a failed build during `--apply` puts the old
    values back.
16. **The recordings' two forms.** Told by the agent that audited the source that notes/ is processed (normalised,
    trimmed, denoised, high-passed), the claim was checked here on four notes (section 5.1) and the notes/ files
    were masked off the level, attack and noise terms (`masks` in the description). The fitter cannot yet tell a
    processed recording from an original.
17. **The batch of fits was run by a shell loop and watched.** One command fits one instrument. Fitting a family is a
    loop over its descriptions, and nothing yet runs the loop, reads the reports, and reruns what was undone.

### 6.1 The second pass: each, and what it became

| # | intervention | now |
|---|---|---|
| 1 | rails by hand | each rail carries `src`; the report lists those with none (set by judgement). Rails from the literature this pass: FC (Chen, Smith and Wolfe 2011), REEDF (a review's table, second hand), CLOSE, LIPHOLD (Boutin, Smith and Wolfe 2020; Bromage, Campbell and Gilbert 2010), RADS. Still by judgement: POP, LIPQ, HOLD, ACCENT, LEAK's level, the LIPHOLD gain |
| 2 | held-out rule, weights | a rule (every fifth note by model and dynamic in key order) and measured (the recordings' repeatability: weights, the pitch's dead band, the checks' tolerances). The brass and saxophone descriptions give neither |
| 3 | musts copied from the tests | a rule, measured on the shipped model (section 3, step 2). The descriptions give none |
| 4 | the pitch check | a rule since the first pass; its dead band now measured |
| 5 | broken by a hair | a rule since the first pass |
| 6 | bad notes | a rule since the first pass |
| 7 | a part added by hand (AREAP) | remains: the fitter says where the model is short, a person decides the part. This pass added CLOSE, LEAK, LIPHOLD, RADS (brass), REEDF, LEAK, LIPHOLD (saxophones) from the literature, each 0 or 1 the shipped sound |
| 8 | a part removed by hand | half: a value the recordings cannot see is pinned and reported by rule; taking it out of the model is a person's |
| 9 | description typos | a rule since the first pass |
| 10 | the attack check | a rule since the first pass; its tolerance now measured |
| 11 | the rules grew from cases | remains, and grew by one: the release (section 3, step 5) |
| 12 | the trumpet's tongue fixed by hand | a rule (the sensitivity test, section 3); the trumpet's `fixed` is gone, and the tongue and the breath's rise are fitted by dynamic |
| 13 | the CPU bound | a rule since the first pass |
| 14 | defaults move the sound | a rule since the first pass; every new part is skipped at its default |
| 15 | the tuning table | a rule since the first pass |
| 16 | the recordings' two forms | a rule: a folder whose files all peak within 4 dB though marked at more than one dynamic (or spread in level over twice as far) is levelled, and masked. The descriptions give no masks but a room's |
| 17 | the batch by a shell loop | `fit.mjs all`: the family in turn, a rejected or undone fit rerun once from another seed, a summary written |

## 7. The piano

The piano (`Piano.cpp`, `tools/piano_fit.cpp`, `tools/piano_measure.mjs`, `docs/PIANO.md`) has its own fitter, built
earlier, which this one learnt from: the same CMA-ES, an AIFF reader, a feature cache. It was not moved. To move it
onto this one:

1. **A `piano` kind in `fit.cpp`'s `renderModel`**: a struck note (velocity, no breath), held for its length and
   released. The gesture is the velocity per dynamic (`play.vel.pp` and so on), fitted as the breath is here.
2. **Its values through `FITP`** in `Piano.cpp`, each a line over the keys or a value a key, in a `PIANO` table.
   The piano's fit is per key (each string's inharmonicity, its decay), which the `TUNE` table's "a value a key" form
   already carries, and `fit.mjs` would need a `perKey` param kind fitted key by key, not as a line.
3. **Its loss terms**: the piano's loss (`piano_fit.cpp`) sees partial frequencies (inharmonicity), two-stage decay
   rates, the beat between strings, and the hammer's spectrum by velocity. The partial frequencies and decays are not
   in this measurer: `fit.cpp`'s features would gain a partial tracker (each partial's frequency and decay over the
   first seconds) and terms for them.
4. **Its linear parts measured first**: inharmonicity and decay rates are read straight from the recordings, as
   `piano_measure.mjs` does now, and only the hammer and soundboard searched.
5. **A description** `tools/fit/instruments/piano.mjs`: the recordings in `$STELLATE_REF/piano-iowa`,
   named by note and dynamic as the winds are.

## 8. The guitars

Use [the plucked lab](GUITAR.md) for the current guitar tables. The original December 2026 fit used `tools/guitar_measure.mjs` and `tools/guitar_fit.mjs` with `Guitar.cpp`. It solved the linear components of each partial by least squares, including inharmonicity, decay and level at the pluck. The wind loss above assumes a sustained note.

The original comparison rendered each recorded note twice, first with parameters from the literature and then with fitted values. Six models improved on held-out notes on 16 December 2026. They were NYLON, STEEL, ELECTRIC, BASS (fingered), PICKED BASS and UPRIGHT (plucked double bass). A second pass added measured pluck noise, rendered loudness and constraints shared by the two smaller datasets. Sections 4 and 4b of [the guitar study](GUITAR.md) report both comparisons.

## 9. The winds, the brass, the flutes, the free reeds and the organ stops, through the whole engine

`tools/model_lab/tonefit.py` fits an instrument as it is heard: every candidate is rendered by the engine
(`s88playfit`, which reads any `FITP` value from the job) at the recorded notes' keys and dynamics, and compared with
them. What the instrument sends on by frequency is linear, so for each candidate the best filter (one for all keys and
dynamics) is solved outright by least squares and only the player's and the source's constants are searched (CMA-ES).
Every third recorded key and the ends are fitted; the others are held out, and a fit is kept only when they come out
better and no more of them are silent. The filter is then reduced to at most six bands (`tools/fit/radiation.json`,
`Radiation.h`), and each key's tuning measured and taken off.

    build/work/py tools/model_lab/tonefit.py trombone --gens 80 --apply   # needs the recordings (tools/model_lab/windkit.py)
    cmake --build build/engine --target s88playfit
    build/work/py tools/model_lab/tonefit.py trombone --tune -26          # and again until the cents are gone

(`build/work/py` stands for a python with numpy and scipy.) The loss is the spectrum's error in dB by harmonic and third
octave, the noise between the harmonics, the change from soft to loud, evenness, tuning, onset and unsteadiness.
What it cannot judge, and was set by hand after looking: `HISS` on the harmonica and `AIR` and `LEAK` on the tuba (its
recordings' noise is the room's), `EVEN` (a keyboard's slope in level, which one filter for all keys cannot level),
`GROW` on the harmonium (its onset). The results are in `docs/WIND.md` 11 to 15.

## 10. The second score, and listening

The losses above measure mostly the harmonics. `tools/model_lab/hearing_score.py` scores the whole sound as an ear might: tone, attack,
each partial's course, noise, unsteadiness, release, level, pitch, joins between notes and modulation, each on its own,
beside the distance between two real takes. Run it before and after a fit, and read the terms:

    build/work/py tools/model_lab/hearing_score.py rank trombone

Its weights are guesses until enough people's choices move them. `node tools/listen.mjs` collects those choices.
Both are in [Listening tests](LISTENING-TESTS.md), with every instrument ranked.

## 11. In the browser

A person drops a recording on **Model a recording** (`#room:model/in`) and hears a model come closer. It is this fitter, built
for the browser, moving other numbers: not the constants in `FitTables.h`, which the shipped engine has fixed, but the
settings an instrument has on the page. So what it finds is an ordinary preset.

| File | What it does |
| --- | --- |
| `wasm/build_fit.sh` | builds `ui/s88fit.js` + `ui/s88fit.wasm` (melodic models) and the lazy `ui/s88fit-drums.js` + `ui/s88fit-drums.wasm` (loaded only when fitting a drum) from `fit_core.cpp` and `fit_wasm.cpp` |
| `ui/fit-notes.js` | cuts a recording into notes, finds each pitch, and says why a note cannot be used |
| `ui/fit-guess.js`, `ui/fit-references.js` | factory and study profiles, measured by `tools/fit/guess.mjs` |
| `ui/fit-job.js` | the job for one instrument: which settings move and how far, the weights, the preset at the end |
| `ui/fit-worker.js`, `ui/fit-search.js` | workers that score candidates, and the search shared out among them. No shared memory, so no special headers. One fewer than half the processors, at most eight |
| `ui/os/app/model-from.js` | what is known and the `model.*` commands |
| `ui/room-model*.js` | the page and its sound |

**A job of kind `op`** names an operator (`"type": "GUITAR"`) and moves `op.*` (its settings), `env.*`, and `tone.*`: the patch's
two filters after the voice, a tilt and one broad rise or dip, for the recording's room and microphone. `renderOp` in
`fit_core.cpp` plays it as the engine does, with a bowed string's body and its player's hand. `pull` is what it costs to move a
setting from where it began. `stale` is how many restarts may find nothing before it stops.

**The same answer everywhere.** The core uses the engine's own maths (`Maths.h`) instead of the system's, and `threads` is fixed in
the job. `tests/model-fit.test.mjs` runs six kinds natively and in WebAssembly from one seed: every setting agrees to the six
figures the native tool prints. It also plays the preset through the shipped engine: 0.3 to 1.1 dB from the fitter, and 1.7
for a violin, whose hand never makes the same stroke twice.

**The distance** on the page is a weighted mean of the parts of the loss, in dB, without pitch or level. Notes held back are
scored and never searched on, and the point of the search where they were nearest is what is kept: later on it only learns the
notes it hears. The library's own setting is judged as a candidate on those held-out notes (or the fitted notes
when fewer than three are usable) and wins if the search does not beat it, so the result is never worse than what one began with.

**Wind and brass fits.** Several lip or reed settings can agree on the steady sound of three notes and
diverge in another register. For Cornett and Shehnai the fitter compares the first 110 ms by normalized
cross-correlation, allowing 20 ms of timing error either way. For these two voices and Whistle the tilt
and peak gains can move while their frequencies and width stay fixed. On these three instruments, when
the recorded levels span less than 10 dB the fitter assumes an even velocity of 96 across registers.
For Shehnai it also checks whole pressure and tongue steps together in the final quarter of a full search.
Blown bottle starts with air. The search uses its early harmonics, but the browser leaves them out of the
displayed distance and held-out comparison so one noisy onset cannot decide the fit.

**Recovery on unseen notes.** Compare the energy in each of 24 third-octave bands as a fraction of that note's total.
Leave out a band when it is more than 45 dB below the loudest band in both renders, using each render's own peak.
Exactly 45 dB down still counts. A partial audible in only one render still counts too. This is a practical audibility
cutoff. In a quiet band, tiny changes in breath noise or spectral leakage can produce a large dB difference against
the measurement floor. The limits are 1.5 dB in every retained band and 5 cents in pitch. Player and fitter parity
is a separate check with its original −60 dB activity threshold and 0.5 dB limit.
The cutoff can miss two things that are heard: a high band far above a low note, and faint noise spread over many bands.
So a new model is also run once at −60 dB. For these five models 831 of 835 notes pass there too, and the four that
miss are under 1.9 dB, at least 50 dB below the loudest band.

**How it does.** A guitar with four settings changed, five notes: 5.3 dB from the library's guitar on the note held back, 0.8
after. On recordings (`../stellate-ref`), five notes each, one held back, beginning from the right instrument (measured before
the held-out guard kept the library's setting when the search could not beat it):

| Recording | Library, held back | After | On the notes it heard |
| --- | --- | --- | --- |
| Marimba, hard mallets | 15.0 | 6.7 | 15.0 to 7.8 |
| Nylon guitar, D string | 9.2 | 7.7 | 8.6 to 7.5 |
| Cello | 5.0 | 4.1 | 6.1 to 5.2 |
| Flute | 4.8 | 3.8 | 4.9 to 3.9 |
| Clarinet | 4.2 | 4.4 | 4.3 to 3.5 |
| Alto saxophone | 3.7 | 4.5 | 4.8 to 4.0 |

On the last two the library's models were fitted to these very recordings (section 5). What holds a sax back is the model, not the
search: one note alone comes to 2.2 to 4.2 dB, three together stop at 4.4, and neither more tries nor a freer search moves that. The
harmonics differ from key to key in a way that one setting for all keys cannot follow. Keeping the point nearest on the note held
back gains what was thrown away before (six notes, 2400 tries: 5.6 dB to 4.2 where nothing was kept). With another note held back it
still gains nothing. One note is a thin judge.

**The guess** compares a performance to each factory instrument and to individual study collections. Each source has three register averages. Between them the picker interpolates by pitch. Outside them it adds a distance penalty. It scores 83 measurements in groups, caps individual errors at 2.2 standard deviations and compares the shapes of the envelope, third-octave spectrum and harmonics. Pitch and vibrato measurements stay out of that sum. The lowest mean distance across sources gives the instrument's score. The room offers up to four models in playable range.

The page starts a fit for a clear match or an explicit choice. A clear match needs at least three distinct pitches. At least three quarters of those pitches must favor the same instrument by a majority of takes per pitch. Its mean distance must be at most 72 and at least 15% below the runner-up in the full catalog. The 80% label describes the precision sought for this group.

We used 684 Mac library trials to tune thresholds. The first suggestion was right 425 times and the first four included the instrument 603 times. Applying the room's range filter gave 410 and 567 hits. The former full-catalog rule picked 125 times and was right 121 times. On 106 previously unseen FluidR3 GM dry and EQ trials it got only 6/9 (66.7%), below four in five. It twice mistook tuba for contrabassoon.

The stricter pitch vote keeps the shortlist and gives 94/98 automatic choices on the Mac trials, 6/7 on FluidR3 and 7/7 on the other 80 dry and EQ sample trials. The remaining GM error was koto as electric guitar. All are now development results. The small number of automatic choices limits what we can infer about new recordings. Banjo appeared in the first four only once in twelve Mac trials.

[Study sources and licenses](../tools/fit/guess-sources.json) map the curves to local editions and [credits](../ui/CREDITS.txt). The generator checks the local licenses for jRhodes3d, MTG Solo Saxophones and D. Smolken against the audited copies.

Run `node tools/fit/guess.mjs` with the fitter built, ffmpeg available and `STELLATE_REF` pointing to the study collection (default `../stellate-ref`). It measures twelve pitches at three velocities per model and up to 24 notes per study source in [the study list](../tools/fit/guess-study.mjs). Only sources with at least eight usable study notes contribute a profile. The generated file stores one key and 83 four-bit values per register.

The picker includes Cornett, Melodic tom, Shehnai, Blown bottle and Whistle. Cornett has two additional factory curves for covered holes and a brighter attack. The settings in `guess-sources.json` sample the control range. The trial counts above predate these additions.

To refresh just these curves from the dry native player, leaving study curves intact, run the following command from the repository root. Omit `S88_PLAY` to use the browser fitters instead.

    S88_PLAY=build/engine/s88play node tools/fit/guess.mjs --factory-only Cornett 'Melodic tom' Shehnai 'Blown bottle' Whistle

The full vote also uses a played pipe organ profile to account for its octave stops and a Taiko profile to keep a taiko from automatically starting a tom fit. Taiko stays outside the offered catalog. Refresh those two with `node tools/fit/guess.mjs --factory-only 'Pipe organ' Taiko`. These performance profiles use the playback engine selected by `S88_ENGINE_DIR`.

The drum fitter loads separately on the first melodic tom job. Recording tools and the profiles require a connection on first use. Only the worker making the guess needs the profiles.

**What it cannot do.** Drum kits, voices and chords. A long room in the recording is copied by nothing here.

## Sources

- N. Hansen, "The CMA Evolution Strategy: A Tutorial", arXiv:1604.00772, 2016. The search.
- N. Hansen, "Benchmarking a BI-population CMA-ES on the BBOB-2009 function testbed", GECCO 2009. The restarts.
- N. H. Fletcher and A. Tarnopolsky, "Blowing pressure, power, and spectrum in trumpet playing", J. Acoust. Soc. Am.
  105(2), 874 to 881, 1999. Mouth pressure 4 to 13 kPa for high notes, to about 25 kPa for a professional. The rail on
  PM. The spectrum's slope above the cutoff, steeper soft than loud.
- A. Bouhuys, "Lung volumes and breathing patterns in wind-instrument players", J. Appl. Physiol. 19(5), 1964. Mouth
  pressures 0.3 to 21 kPa over the winds.
- R. W. Pyle, "Brassiness potential", Vienna Talk 2010. B between 0 and 1, trumpets and flugelhorns 0.5 to 0.8. The
  rail on STEEP.
- D. M. Campbell, J. Chick and A. Myers, "Brassiness potential and the timbre of brass instruments", Historic Brass
  Society Journal 2014 (trombones 0.60 to 0.82, euphoniums 0.37 to 0.47).
- A. Myers, R. W. Pyle, J. Gilbert, D. M. Campbell, J. P. Chick and S. Logie, "Effects of nonlinear sound propagation
  on the characteristic timbres of brass instruments", J. Acoust. Soc. Am. 131(1), 678 to 688, 2012.
- A. Hirschberg, J. Gilbert, R. Msallam and A. P. J. Wijnands, "Shock waves in trombones", J. Acoust. Soc. Am. 99(3),
  1754 to 1758, 1996. The steepening, and the slope of the mouthpiece pressure a shock needs.
- J. W. Beauchamp, "Analysis of trombone tones", Vienna Talk 2010, and Archives of Acoustics 37(4), 2012. The
  radiation's high-pass near 200 / d Hz, and ff over pp by 10 to 30 dB above the cutoff.
- J. Patynen and T. Lokki, "Directivities of symphony orchestra instruments", Acta Acustica united with Acustica 96(1),
  138 to 167, 2010. The slopes above each instrument's peak by dynamic, and the trombone's front over its side by 16
  to 18 dB at 1.25 to 1.6 kHz. The rail on BEAM.
- S. Bromage, D. M. Campbell and J. Gilbert, "Open areas of vibrating lips in trombone playing", Acta Acustica united
  with Acustica 96(4), 603 to 613, 2010. The lips' open area is not proportional to their opening height. AREAP.
- D. Luce and M. Clark, "Durations of attack transients of nonpercussive orchestral instruments", J. Audio Eng. Soc.
  13, 1965. Attacks of 14 to 85 ms.
- A. Fuks and J. Sundberg, "Blowing pressures in reed woodwind instruments", TMH-QPSR 1996. The alto saxophone at
  1.8 to 2.4 kPa soft, to about 6 kPa loud.
- D. H. Keefe, "Acoustical wave propagation in cylindrical ducts", J. Acoust. Soc. Am. 75(1), 1984. Wall losses: a few
  dB at 1 kHz over a trombone's length, not the 20 dB the loud notes lacked.
- The University of Iowa Electronic Music Studios' instrument samples: the recordings, read in place.
