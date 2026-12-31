# Open checks of the player and gesture onsets

[Every comparison](comparison.tsv) · [Outside proposals only](proposals.tsv) · [Individual sessions](sessions.tsv) · [Input SHA-256](inputs.tsv) · [Auditions](auditions.tsv)

The [previous profiles](previous.tsv) came from Philharmonia. Of 17 profiles with five or more matched observations across at least two sessions, 15 use the pooled open medians. These 120 points replace 96 inside, 16 outside and eight unused values. The 112 active replacements are inside by construction.

The other 40 points retain Philharmonia values under **own terms**. Both open cello profiles were measured and declined after blind listening. All 16 original points are inside the open ranges. Firm viola has only TinySOL (eight points) and guitar lacks matching dynamics (16 points). The comparison and verdict fixture separate the range status from the listening or fit decision.

[Bowed bass viol](../../../src/stellate88/BowedModels.h) reads the cello points, so it reverts too. Viola and double bass read their own profiles. [KindVoice.cpp](../../../src/stellate88/KindVoice.cpp) also uses the cello profile for material bow motion when the bow speed lane is unset.

The 110 acoustic measurements use the current engine with the pre-refit gesture curves. The latest render changed nine stroke measurements for upright piano, electric guitar and finger bass, and six held measurements for accordion, bandoneon and harmonica. All 15 still have too little evidence or no match. Only 15 of the 61 inside player results also fall in the median interval. The steel pan grant remains unresolved.

| Active quantity | Inside | Outside | Too little evidence | No match |
|---|---:|---:|---:|---:|
| Soft onset | 68 | 0 | 0 | 8 |
| Firm onset | 60 | 0 | 8 | 8 |
| Stroke level and attack/body spectra | 0 | 0 | 9 | 9 |
| Held drift and tremble | 39 | 7 | 4 | 4 |
| Phrase and repeated tongue | 0 | 0 | 4 | 9 |
| Bow attack and harmonic drift | 22 | 0 | 3 | 0 |
| **262 active** | **189** | **7** | **28** | **38** |

The other eight rows are **unused at runtime**. For paired reeds, [the depth ramp](../../../src/stellate88/KindVoice.cpp#L460) starts after 120 ms. The oboe points through 65 ms have finished contributing by 110 ms. They take the open medians and are excluded from the active counts.

## Reading the numbers

* **Single-take 90% range** (`take_p05` to `take_p95`) uses the 5th and 95th percentiles with linear interpolation. The sampling unit is one take for profiles, holds, tremble, bows and partials, one same-condition pair for strokes and one pooled player estimate for repeats. Each observation has equal weight. **Inside** includes both endpoints. **Outside** proposes the open median in the `open` column, with no change to the instrument.
* **90% interval for the median** (`median_ci90_low` to `median_ci90_high`) uses the 5th and 95th percentiles of 5,000 bootstrap medians, sampling n observations with replacement and NumPy seed 88 per column. This estimates uncertainty for the observed mix. Pairs can share a take, players recur and larger sessions carry more weight. The interval can understate uncertainty across players. With one observation it collapses to that observation.
* **Too little evidence** means fewer than five observations or fewer than two players or sessions. The collection stands for one session unless performer IDs are available. **No match** means no comparable observation. Neither category can count as inside or outside.
* **GestureFit.h** supplies all 160 normalized amplitudes. The eight times are design choices. Use the original [profile](../../model_lab/fit_gestures.py) at native sample rate, with 5 ms RMS blocks and the first block above 8% of peak. Each ordinate averages four blocks relative to the first 375 ms peak. Soft is pp, firm mf or ff. VSCO outer velocity layers stand for soft and strong. Saxophone uses alto.
* **Smoothness** uses the absolute difference between successive slopes, each taken over its own time interval in milliseconds. At each interior point of each of the 17 open candidates, including both declined cello profiles, this must stay within the [maximum observed](slope-limits.tsv) at that point in the same takes. Linear interpolation stays between the measured endpoints. There is no smoothing of individual medians or splicing of old and new points within a curve.
* [Engine renders](engine.tsv) supply all 110 player outputs. [PLAYER.md](../../../docs/PLAYER.md) rounds them to three decimals for display. Each model uses five keys at velocities 48, 88 and 108 in fresh engine instances with seed 1. CONGA uses the model kit voice on a track with Player 50. For holds, tremble and partials use three-second notes. The tremble gate accepts seven of the 15 tuba notes. Otherwise strike ten times, 300 ms on and 300 ms off. Skip the first, compare strokes within each run, sample bow starts separately and pool repeat residuals from the first 330 ms of each retained stroke. The engine table gives the number of accepted notes, pairs or residuals. The [12 Ways rows](ways.tsv) list the hand settings (open-only PANS first, then the default) including implicit zeroes. The spectra cannot uniquely identify control spreads, alternating offsets, wet partials, chord delays, bellows or slur coefficients. The separate [wind inventory](../../model_lab/wind_constants.csv) retains the hand transfers. An inside acoustic result supports only that result.
* Use [spread.py](../spread.py) at 44.1 kHz, mono channel mean with polyphase resampling when needed. Stroke observations are all pairs within the same pitch, articulation and dynamic. Retain the drum velocity and stroke prefixes. Compare absolute loudness and level-centred third-octave distances over 0–40 and 40–300 ms. The plucked upright reference is separate from electric bass. Growlybass is a sustained electric bass comparison, with picking technique unconfirmed.
* For profiles, bow and holds, keep only keys with at least two accepted takes at the same nominal dynamic, including across sessions, strings or vibrato variants. Those differences enter the spread. For Iowa chromatic runs require the named count, 10 ms energy above −30 dB relative to the 99th percentile, gaps over 50 ms for winds or 200 ms for strings, over 55 active frames and centre pitch within 50 cents with clarity ≥0.5. Keep half a gap or less at either end. Exclude processed single-note cuts and TinySOL files marked retuned or transposed.
* Held level and colour are slow excursions from `held_one` and `moves` over at least 125 sounding frames. Cap the sounding span at 150 frames of 20 ms from onset. Tremble is brightness and pitch RMS by modulation band on the held second. Bow deficits use `coming`, harmonic ranges use the last three outputs of `own_way` on the first three seconds with FFT convolution for the long moving average.
* Use original ChoraleBricks stems and aligned note boundaries. Require at least five consecutive equal score pitches and measured steps below 60 cents. Fit four neighbours within each run, dropping two notes per end. Pool the corrected residuals (factor 0.894) across runs and tracks per performer before taking 1.4826 times the median absolute residual. [Session results](sessions.tsv) give residual counts. Trumpet and clarinet each have four from one player, saxophone four across two players. The French horn and trombone phrase IDs refer to changing-pitch lines. All engine runs repeat a single pitch, so those four rows have no match.

## Recordings and limits

The [register](../../../docs/SOUND-SOURCES.md#source-register) gives full credits. The separate input list covers every file examined in extraction including rejected takes and alignment metadata. Paths are relative to `STELLATE_REF`. The old wind test hashes and Vulpius pieces are excluded. The fit shares some sessions with earlier work.

| ID | Set and local terms | Role |
|---|---|---|
| iowa | [University of Iowa MIS](https://theremin.music.uiowa.edu/MIS.html), unrestricted projects, strings/README.txt and winds-iowa/README.txt | Unprocessed dynamics runs. String players Leonid Iogansen, Manuel Tabora, Yoo-Jung Chang and Mike White |
| tiny | [TinySOL](https://zenodo.org/records/3685367), CC BY 4.0, SOURCE.json | Ordinario strings, winds, brass and accordion |
| vsco | [Versilian VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE), CC0, LICENSE and keys/strings notes | Upright piano and bass round robins, sustained winds and brass |
| growlybass | [Karoryfer Growlybass](https://github.com/sfzinstruments/karoryfer.growlybass), CC0, LICENSE and readme.txt | Electric bass round robins |
| world | [FreePats World percussion](https://github.com/freepats/world-percussion), CC0, LICENSE.txt and README.txt | Versilian congas edited by FreePats |
| bricks | [ChoraleBricks](https://zenodo.org/records/20849469), CC BY 4.0, SOURCE.json | Solo tracks, performance metadata and timing |

No usable open steel pan, ordinary guitar repeats with dynamics, matched grand piano, bandoneon, harmonica or labelled bowed slurs here. The Discord steel drum mapping is a dummy. The mallet library's tubular bell RR suffixes change with dynamics. Those are not repeat pairs. No borrowing from another family to clear a gap.

## Reproduce

For the factory comparison and final pairs, keep a build of the branch parent (`112c6ab5c`) in `build/before/` using the same compiler and flags. The player table uses a current build with the study curves restored in memory. The earlier trial uses the UI engine. Use Python 3.11 with NumPy, SciPy and SoundFile, Node and FFmpeg with loudnorm. From the project root, with `STELLATE_REF` set, run

```sh
python3.11 -B tools/listen/open/measure.py
JOBS=2 S88_ENGINE_DIR=build/engine sh wasm/build.sh
S88_ENGINE_DIR=build/engine python3.11 -B tools/listen/open/engine.py
python3.11 -B tools/listen/open/report.py --fit
JOBS=3 S88_ENGINE_DIR=build/engine sh wasm/build.sh
python3.11 -B tools/listen/open/factory.py
python3.11 -B tools/listen/open/hear.py
node tests/sources.test.mjs
```

Measurement leaves per-observation numbers and relative file references in `build/open-takes.json`. The report reads these and the player table. With `--fit` it regenerates the header from the matched takes and uses the previous table for cello and for missing or insufficient evidence. Without that flag it reads the existing header. The offline test checks the [independent verdict fixture](../../../tests/touch-verdicts.tsv) by family, measure and point. It also checks snapshots of the touch sources and engine table. Changes to those files require review even when unrelated to the measured output.

## Factory comparison

[45 of 547 presets](factory.tsv) differ from the branch parent. Cello and bass viol now match it byte for byte. String quartet still differs, with a smaller set of changed curves. Results come from the [stereo factory audit](../../model_lab/wind_render.mjs) at 48 kHz. Each patch gets a fresh engine and two notes, MIDI 49 at velocity 62 and 67 at 106. Each note has 111 blocks held and 49 released, 128 frames per block. Both channels enter the byte comparison and the measurements before loudness matching. Hashes go to `build/before.sha256` and `build/engine.sha256`.

Level is the change in RMS dB across the entire two-note render. The last two columns also give the change per key, including its release. Attack columns give the change in ms to the first 5 ms frame reaching 90% of peak held RMS for each key. Positive means louder or later. Spectrum is the level-centred RMS distance in dB between third-octave spectra, summing power over both channels and notes and keeping bands within 40 dB of the loudest in either render. These probes describe the tested notes and settings.

## Listening

The [earlier trial](auditions.tsv) changed only outside points in memory for alto sax, built reed pipe at Player 58 (clarinet curve), and soft French horn. Both orders yielded 12 “same” responses in total. Replay with `hear.py --trial`. That trial did not test the full replacement.

The [final pairs](final.tsv) document the full open trial. [Blind results](listening.tsv) in both orders twice gave flute, oboe and trumpet 12 of 12 same, violin three new and one same, and cello two old, two same and zero new. The cello replacement was declined. To reproduce that pair, the script checks that the private cello render matches the parent byte for byte and restores the open medians in memory for the trial only. Native non-paired winds including flute use the saxophone profile. Paired reeds use oboe, brass uses French horn. Each WAV contains three short phrases with identical notes, timing and seed on both sides. A repeat of the original must null and every trial phrase must differ before level matching.

Use constant gain per phrase and then per file, measuring integrated LUFS with FFmpeg. Check the saved 24-bit stereo files at −18 LUFS, within 0.05 LU per pair and 0.1 LU per phrase. Files go to `build/hear/` with `-before.wav` and `-after.wav` suffixes. Hide filenames and randomize sides for listening.
