# Brass, saxophones and double reeds

The [results](wind_results.csv) compare the factory patches at 38196519b0676c772ee977221bf42d42bd971f4c with the private rebuild. The [source register](../../docs/SOUND-SOURCES.md#source-register) gives the licenses and authors. No recording, impulse response or recorded envelope ships. The fitted output consists of broad filters and gains. Tuning residuals come from the engine itself.

## What changed

Searching history with `git log -S` for 1380, 1820, 4200, 1080,1720 and 0.0056 in Reed.cpp and Brass.cpp leads to 08a561187. Its patch and the [old ledger](acoustic_calibration.md) identify the four sax lattice, bell and reed frequencies, the four cane profiles and low passes, the contrabassoon correction, and the four brass bells, including changes to horn Q, wall loss and steepening. The old cane correction is gone. New residuals replace WIND_TUNE and BRASS_TUNE on these voices only. The underlying delay and lip tables predate that patch (e2543da9b and ab1ede2b6).

The fixed geometry sets the oscillator. The recorded notes determine its **radiation**, not an inverse reconstruction of dimensions from recordings. These parameters are correlated. The material and length references below are design inputs, not measurements of the players' particular instruments. Control defaults, gesture profiles, player cards and the previously fitted Iowa player mechanics stay separate. In particular, the earlier [Philharmonia control search](../../docs/MODEL_KIT.md#double-reeds-and-brass) affected some preset controls. No such recordings entered this run. The four saxes use the Iowa alto player, so old tenor and soprano driver fits cannot select a filter. The two large double reeds use their smaller relatives' player rows. The dedicated open body rows bypass older frequency multipliers and radiation fits.

## Physical inputs and estimates

[UNSW on bores](https://newt.phys.unsw.edu.au/jw/bore-angle.html) and [saxophones](https://newt.phys.unsw.edu.au/jw/saxacoustics.html) give the soprano/tenor half angles (1.74° and 1.52°), approximate lattice cutoffs (1,300 and 800 Hz) and the tenor bell transition. Other cutoffs and reed frequencies below are estimates. The equivalent apex sets a half-wave zero at approximately 345/(2x) Hz. The effective length changes with fingering in the simulation. The saxes are brass with cane reeds. Each size links to its workshop dimensions.

| Body | Span m | Lattice / bell / reed Hz | Apex mm | Output low pass Hz |
|---|---:|---:|---:|---:|
| [Soprano](../../instruments/soprano-sax/fit.json) | .71 | 1300 / 2650 / 3600 | 85 | — |
| [Alto](../../instruments/alto-sax/fit.json) | 1.054 | 1020 / 2180 / 3050 | 110 | — |
| [Tenor](../../instruments/tenor-sax/fit.json) | 1.49 | 800 / 1800 / 2550 | 135 | — |
| [Baritone](../../instruments/baritone-sax/fit.json) | 2.21 | 610 / 1390 / 2100 | 190 | — |
| [Oboe](../../instruments/oboe/fit.json) | ~.62 | 1800 / 3000 / 3900 | 72 | 3600 |
| [English horn](../../instruments/english-horn/fit.json) | .92 | 1200 / 2000 / 2600 | 108 | 2400 |
| [Bassoon](../../instruments/bassoon/fit.json) | 2.54 | 760 / 1450 / 2250 | 156 | 1520 |
| [Contrabassoon](../../instruments/contrabassoon/fit.json) | 5.5 | 380 / 725 / 1125 | 312 | 760 |

[Carral, Vergez and Nederveen](https://doi.org/10.2478/v10168-011-0021-0) give the oboe reed scale (7 mm wide, 72 mm overall). Equating the nominal apex length to that scale is a guess. [UNSW on double reeds](https://newt.phys.unsw.edu.au/jw/double-reed-acoustics.html) describes the long bassoon chimneys. [Ernoult and Grothe](https://pubmed.ncbi.nlm.nih.gov/36859156/) measured the effect of a closed chimney. The frequency-dependent effects of multiple side branches cannot be recovered from a single radiation corner. The output pole is placed at twice the estimated lattice cutoff. For the grenadilla pair, multiply acoustic lengths by 1.5 and divide frequencies by 1.5. For the maple pair use 2. Preserve the dimensionless gains and Q. This estimates a fifth and an octave respectively. The bulb bell, actual reed compliance, extra bends and the contrabassoon's upper register remain uncertain.

The [brass model](../../docs/WIND.md#91-the-model) uses the [bell reflection and mouthpiece](https://newt.phys.unsw.edu.au/jw/brassacoustics.html) together. The table gives design estimates for rigid brass tubes. Bell corner is roughly proportional to inverse rim radius with allowance for flare and hand. Wall loss is exp(−k√f), using the [viscothermal approximation](../../docs/WIND.md) of 0.00003√f per meter divided by radius. Effective path and radius vary along the flare. The k values are engineering estimates for the lossy part of the loop. [Myers et al., Tables I–II](https://www.pure.ed.ac.uk/ws/files/8123415/JAS000678.pdf) give the ordering of brassiness B, including .51 on the short horn side and .67–.81 for tenor trombones. The tuba estimate uses the wide conical family. The model's additional steepening multiplier is neutral. Cup Q is 2.5 across these horns, an assumption.

| Brass body | Air path m | Rim diameter mm | Bell Hz | k | B |
|---|---:|---:|---:|---:|---:|
| [Trumpet](../../docs/INSTRUMENTS.md#the-rule) | 1.48 | 124 | 1520 | .0034 | .71 |
| [Tenor trombone](../../instruments/tenor-trombone/fit.json) | 2.74 | 216 | 875 | .0051 | .76 |
| [Double horn](../../instruments/horn/MEASUREMENTS.md) | 3.70 / 2.75 | 310 | 780 | .0062 | .51 |
| [Tuba](../../instruments/tuba/tuba.spl) | 5.50 | 430 | 540 | .0046 | .36 |

The muted preset selects the sealed cavity at 85. It uses the same trumpet bore and an independent radiation fit on the corresponding muted takes. The other mute types have no new isolated targets. The section combines trumpet and trombone. On four aligned parts (two trumpets, baritone, tuba), the median within-attack population standard deviations were 32.74 ms and 10.75 cents for 286 common attacks in six pieces, then 37.02 ms and 10.99 cents for 108 in two other pieces. These are different pitches in harmony. No unison spectrum or independent section test is claimed. A 1.9× increase in slow delay modulation rate approximates the wider tuning spread. The engine's 19 ms delay span cannot reproduce the measured onset spread. Keep the existing stagger within that limit.

## Recording protocol

[Assignment](wind_sources.py) uses only inventory entries, before decoding. It pins the ordered groups, names and digests in [wind_split.sha256](wind_split.sha256). A changed license, missing review, changed path, hash or split stops the run. No arbitrary reference path, sample mapping, installed sampler library, prior feature cache or transposition is accepted. The source registry records `terms_read`. For Iowa and the community tenor library the local evidence is the family README. The other four folders have SOURCE.json and SHA256 inventories. See [file sizes and hashes](../sources/files.tsv).

* [TinySOL](https://zenodo.org/records/3685367) ordinary takes with both suffixes N only. Exclude retunings, shifted samples, alternate techniques and out-of-range notes. Use the C trumpet and bass tuba as close relatives of the B-flat and BB-flat models.
* Use the original mono Iowa nonvibrato soprano runs at three dynamics. Keep whole files together. Fit C4–B4 and C6–E-flat6, choose A-flat3–B3, test C-sharp5–B-flat5. Discard the two boundary keys from the C5 run.
* Elsewhere fit pitch classes C through F, choose G and A-flat, and test A and B-flat. Discard F-sharp and B. Group all dynamics and takes at one pitch. The mute inherits the trumpet split. Use the non-vibrato tenor, the two original baritone sustain layers and the two cavity mute layers. Their file labels use C3 for middle C. No duo, loop playback or shifted key zones. The mute choice set is one pitch at two levels.
* These are held out of this fit. The older baseline and shared players have historical exposure to some libraries. This measures generalization to pitches within the sessions, not to new performers. The section uses only published alignment data. Two remaining pieces are unused.

Fit levels are 48, 84 and 116. The same analysis runs on both engines at the same keys and velocities. Remove DC, gate the late field at −24 dB, use the central steady sound and subtract a local off-harmonic power floor in each band. Normalize each note's harmonic shape to remove microphone gain. The method suppresses stationary background and diffuse sound. Without calibration or a dry pair, microphone color and early reflections remain confounded with radiation. The tenor room and trimmed baritone endings are particular risks.

Fit three or five broad filters with robust least squares on normalized H1–H12, penalizing gain and frequency displacement. The two shelves and one to three peaks represent low radiation efficiency, high-frequency loss and broad body resonances. Q is .7 to 1.1, gain bounded by 10–14 dB per band, frequencies within half an octave of their starting points. The choice set selects complexity. No partial-by-partial or recorded key lookup enters the voice. The residual cents table is measured at velocity 90 against equal temperament on synthetic output. Recheck trumpet and horn using median pitch across five strokes. Reduce lip leak and brass air to one fifth, reed turbulence to .28 of driver scale. These are artistic limits. Interpartial energy also includes modulation, pitch motion and spectral leakage.

## Reproduction and checks

Use Python with NumPy and SciPy, ffmpeg and Node. Run from the project root with the sibling reference collection. `python3 tools/model_lab/wind_tables.py` regenerates the two headers from the checked-in body values. Use a disposable checkout for new research. The development sequence is `wind_tables.py --seed`, rebuild, `fit_winds.py fit`, rebuild, `fit_winds.py tune`, rebuild, then engine-only pitch and balance adjustments. The final register and soft-stroke compensation was set by hand on synthetic probes. Use the saved coefficients for exact reproduction.

Build each revision with `JOBS=4 S88_ENGINE_DIR=build/engine sh wasm/build.sh` and put the starting revision in build/before. Run `python3 tools/model_lab/fit_winds.py check` and `python3 tools/model_lab/wind_compare.py listen`. Velocity 100 uses RMS from 200 to 700 ms at the middle key and ±2 and ±4 semitones. Compare both the single center and the median of five. Register compensation covers the octave vent, family endpoints and soft pressure. No test note supplies gain. The 5.224 s phrases use identical gain and include two equal-velocity strokes. The test command is single use. Read the CSV instead of rerunning it.

For independence, render each preset in a fresh WASM instance with MIDI 49/62 and 67/106 (key/velocity), including releases. Hash both channels' float bytes in block order.

```sh
S88_ENGINE_DIR=build/before node tools/model_lab/wind_render.mjs audit >build/isolated-before.hash
S88_ENGINE_DIR=build/engine node tools/model_lab/wind_render.mjs audit >build/isolated-after.hash
python3 tools/model_lab/wind_audit.py
```

504 of 523 factory presets matched bit for bit. Changes were confined to the 14 instruments and five variations (two plungers, two tenor techniques, funk alto). Combined SHA-256 of unchanged rows was `ea587033ab840f1b8670d71c9e68b3bc386bf46d28543e3a170aefe7f4cde1b5`. This is a preset probe, not a claim about all possible user patches.

## Reading the results

Primary error is mean absolute H1–H12 level difference in dB relative to steady harmonic power, floored at −48 dB. The second error compares three time windows by seven bands. Columns 1–7 span 25, 150, 400, 900, 1800, 3600, 7200 and 12000 Hz in order. Attack and end are the first and last 120 ms above the gate. Sustain is a 271 ms window centered 39% through the note. Onset is the rise from −24 to −4 dB. Partial decay is the change from sustain to the last window for H1–H6, limited to −48 through +12 dB, with error scored for reference partials above −36 dB. It is not a fitted reverberation time. Stretch is the median offset of audible higher peaks from the fundamental's harmonic grid in cents. Missing fundamentals or weak upper partials leave it undefined. Noise is between-partial power relative to steady harmonic power. Absolute dBFS is descriptive. Relative level error removes each set's median. Errors are paired by note before averaging. Remaining columns are medians, so their differences need not equal the paired errors.

## Mix check

The output trim is a property of the model or mute. The old sound is used only as a level reference and for comparisons. Differences below are after minus before, dB at velocity 100.

| Instrument | Center key | Center | Median of five |
|---|---:|---:|---:|
| Trumpet | 68 | −.06 | +.27 |
| Muted trumpet | 68 | +.22 | −.05 |
| Trombone | 58 | +.17 | −.12 |
| French horn | 56 | −.58 | +.33 |
| Tuba | 45 | 0 | 0 |
| Section | 62 | −.46 | −.46 |
| Soprano sax | 72 | −.28 | +.57 |
| Alto sax | 65 | +.07 | +.07 |
| Tenor sax | 60 | +.71 | −.72 |
| Baritone sax | 53 | +.57 | −.33 |
| Oboe | 74 | +.54 | −.58 |
| English horn | 67 | −.21 | +.06 |
| Bassoon | 50 | +.15 | +.01 |
| Contrabassoon | 38 | −.09 | −.09 |

## Final comparison

The split contained 383 fit, 121 choice and 138 test notes. Each pitch and dynamic counts once. English horn, contrabassoon and unison brass section have no matching isolated recordings here and receive no numerical score.

Across the 138 notes, the note-weighted mean absolute harmonic error fell from 6.77 to 6.32 dB and the error across time windows and bands fell from 5.56 to 5.32 dB. Seven solo harmonic scores improved. Soprano, tenor, bassoon and tuba regressed. Tuba pitch error went from 7.01 to 14.66 cents. The weighted interpartial noise error increased from 6.90 to 7.26 dB despite lower excitation noise. The four saxophones in particular still show excess energy between partials. Weighted rise-time error went from 59.0 to 60.8 ms. These results use the test set once, with no subsequent selection. The [CSV](wind_results.csv) includes reference and model medians.

Frozen SHA-256 values in build/open-winds/test.lock, in order

* Baseline WASM `2a10c1da228ad8863c744af8ccbb8ebaa23dc4e0983e3077b1fbb5b2174635b9`
* Rebuilt WASM `6ac3d00daa18d20a631d1550376965d34ebb515a40ce486cc57f8153d01ee4c2`
* Wind parameters `89170797dec417b0678ae9749dc8b6f357e8559935429a911fb7895a7c2a9be7`
