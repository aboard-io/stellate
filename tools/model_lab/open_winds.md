# Brass, saxophones and double reeds, round two

**Historical result.** Blind listening rejected the entire refit in both orders, including muted trumpet. [Round three](wind_round3.md) supersedes this selection. The measurements and reproduction instructions below describe commit `7e34afed1`.

**Round two numerical decision. Take muted trumpet. Keep trunk for the other 13.** The former WindChoice.h selector applied that decision to the player, oscillator, tuning and radiation together. Trunk here means 38196519b0676c772ee977221bf42d42bd971f4c, before round one. The [scores](wind_results.csv) and the 14 listening pairs compare trunk with **all candidates**, including the ones rejected. The [verdict and range checks](wind_verdict.csv) identify the sound that runs in the selected engine.

Require strict improvement in harmonic error, onset error and equal-temperament tuning together. Veto new range failures, clipping or middle-register drift above 1 dB. Missing solo evidence also means keep trunk. The only pass came from three notes at two dynamics on a different mute by the same player. The existing blind listening report covers round one only.

## One-time comparison

Each arrow goes from trunk to the frozen candidate. H is H1–12 error in dB, A is onset error in ms, B is absolute error in the slope of upper-partial share against level in dB/dB, and T is absolute tuning error in cents. Lower is better. Counts include accepted short notes and phrases. The number in parentheses is the subset used for H, A, B and T. A dash means no suitable comparison. Source codes link to recording pages below.

| Instrument | Fit and choice → test | Fit / choose / test (scored) | H | A | B | T | Verdict | Main limitation |
|---|---|---:|---:|---:|---:|---:|---|---|
| Soprano sax | I → I | 36 / 12 / 27 (27) | 5.52 → 7.51 | 75.06 → 76.81 | 0.24 → 0.73 | 1.72 → 1.62 | keep trunk | Same player, vibrato test |
| Alto sax | T, B → W | 32 / 9 / 28 (28) | 6.46 → 6.40 | 29.98 → 33.29 | 1.47 → 1.37 | 2.52 → 2.53 | keep trunk | Two takes per key and dynamic |
| Tenor sax | V, B → M | 12 / 6 / 18 (18) | 7.91 → 9.96 | 61.02 → 37.05 | 1.81 → 1.70 | 2.25 → 2.63 | keep trunk | Numbered zones, room |
| Baritone sax | B → M | 176 / 84 / 24 (24) | 5.13 → 9.35 | 36.79 → 39.58 | 0.09 → 0.28 | 1.56 → 4.97 | keep trunk | Trunk saw this library |
| Oboe | T, C → S | 85 / 19 / 24 (6) | 5.68 → 5.76 | 45.20 → 49.05 | 0.73 → 0.79 | 2.57 → 1.87 | keep trunk | Only six sustains |
| English horn | C → C | 129 / 12 / 5 (5) | 7.41 → 9.85 | 41.90 → 36.22 | — | 1.07 → 2.68 | keep trunk | Connected notes, one player |
| Bassoon | T, C → S | 28 / 5 / 20 (10) | 7.53 → 7.00 | 38.58 → 44.04 | 0.38 → 0.32 | 3.28 → 1.22 | keep trunk | Slower onset despite better harmonics |
| Contrabassoon | Bassoon × 2 | — | — | — | — | — | keep trunk | Scaled, no solo source |
| Trumpet | T, C → S | 68 / 14 / 24 (6) | 7.95 → 13.22 | 23.87 → 23.57 | 0.46 → 0.64 | 3.84 → 2.40 | keep trunk | One choice sustain, C to B-flat transfer |
| Trombone | T, C → S | 23 / 17 / 17 (9) | 11.61 → 11.83 | 84.85 → 79.62 | 0.87 → 0.88 | 2.45 → 1.42 | keep trunk | Large residual onset error |
| French horn | T, C → S | 28 / 16 / 34 (12) | 10.42 → 11.37 | 65.62 → 62.92 | 0.54 → 0.43 | 2.61 → 1.24 | keep trunk | Hand position unknown |
| Tuba | T, C → S, U | 113 / 12 / 38 (15) | 6.12 → 5.76 | 108.19 → 116.99 | 0.27 → 0.29 | 2.26 → 7.68 | keep trunk | Bass versus contrabass tuba, mixed rooms |
| Muted trumpet | S, C → S | 6 / 4 / 6 (6) | 9.03 → 6.56 | 23.50 → 21.26 | 0.60 → 0.61 | 3.63 → 1.57 | take | Straight mute transfer, same player |
| Brass section | C → C | 286 / 108 / 58 groups | — | — | — | — | keep trunk | Harmony, no unison test |

Muted trumpet improved on the three required scores. Its B error grew by .010 and the pre-tone error grew from 12.21 to 44.12 dB. The release partial error fell from 16.26 to 13.41 dB. The candidate has much less pre-tone energy. There is no direct mute repetition set. The section candidate missed the balance and pitch limits. The contrabassoon had two low-clarity starts. Neither is enabled.

## Repetition and loudness

The four errors below compare the median within-group population standard deviation against the recording, in onset ms, level dB, brightness dB and cents. Each group has the same pitch, velocity, articulation and collection. Short attacks enter here only. The English horn group includes phrase context. Without repeat groups the last four CSV columns give a separate, weaker comparison across different keys at the same dynamic. Register changes also affect that quantity.

| Instrument | Repeat groups | Onset | Level | Brightness | Pitch |
|---|---:|---:|---:|---:|---:|
| Alto sax | 14 | 1.25 → 0.00 | 0.27 → 0.04 | 0.04 → 0.23 | 0.88 → 0.14 |
| Oboe | 9 | 5.00 → 5.00 | 1.03 → 0.64 | 0.39 → 0.22 | 0.81 → 0.61 |
| English horn | 1 | 1.12 → 1.12 | 0.99 → 1.04 | 2.22 → 1.52 | 5.31 → 6.24 |
| Bassoon | 5 | 2.50 → 0.00 | 0.47 → 0.59 | 0.05 → 0.62 | 1.04 → 0.43 |
| Trumpet | 9 | 2.50 → 0.00 | 0.82 → 0.50 | 0.56 → 0.88 | 0.34 → 1.62 |
| Trombone | 4 | 5.00 → 3.75 | 0.43 → 0.18 | 0.96 → 0.40 | 1.85 → 0.81 |
| French horn | 11 | 7.50 → 5.00 | 0.22 → 0.34 | 1.41 → 1.28 | 0.83 → 0.41 |
| Tuba | 6 | 15.18 → 14.79 | 0.02 → 0.61 | 0.81 → 0.48 | 3.13 → 4.12 |

Fit data gave the following spreads. The onset proxy here is the median time of H1–6 to rise, while the repeat score above uses total rise time.

| Fit source | Groups | Onset ms | Level dB | Brightness dB | Cents |
|---|---:|---:|---:|---:|---:|
| Baritone sax | 44 | 1.90 | .72 | .58 | 2.75 |
| Oboe | 6 | 2.75 | 4.17 | 2.39 | 4.47 |
| English horn | 4 | 9.45 | 1.97 | 2.80 | 7.81 |
| Trumpet | 6 | 10.49 | 3.37 | 2.12 | 7.76 |
| Tuba | 3 | 9.52 | 2.17 | 1.09 | 18.49 |

[Fit code](fit_winds.py) uses baritone scatter for the sax family, oboe for bassoon, and trumpet for the other brass except tuba. The contrabassoon borrows from bassoon. A bounded fraction modulates tongue release, accent, pressure rise, output level, reed opening or steepening and tuning. Gesture dice supply independent draws on each strike. The scaling and limits are estimates. Player cards and GestureFit.h stay unchanged.

## Recordings and split

See the [register](../../docs/SOUND-SOURCES.md#source-register) for creators, terms and local evidence. Input files are [inventoried](../sources/files.tsv) and the [split](wind_sources.py) was pinned by digest before decoding.

* T [TinySOL](https://zenodo.org/records/3685367), C [ChoraleBricks](https://zenodo.org/records/20849469) and M [MTG Solo Sax](https://github.com/sfzinstruments/MTG.SoloSax) are CC BY 4.0. Use ordinary original TinySOL notes at three dynamics. Numbered tenor and baritone FLAC keys use offsets 43 and 35. Exclude duplicate WAV transcodes.
* S [VSCO](https://github.com/sgossner/VSCO-2-CE), V [VCSL](https://github.com/sgossner/VCSL), B [Bear Sax](https://github.com/sfzinstruments/karoryfer.bear-sax), W [Weresax](https://github.com/sfzinstruments/karoryfer.weresax) and U [War Tuba](https://github.com/sfzinstruments/karoryfer.war-tuba) are CC0 1.0. Use the nonvibrato tenor, solo baritone, original condenser takes and the indicated brass and woodwind articulations. File pitches using C3 for middle C move up 12 MIDI numbers. No transposed copies.
* I [University of Iowa](https://theremin.music.uiowa.edu/MIS.html) allows unrestricted use in projects. Soprano fit and choice use separated notes in nonvibrato runs at three dynamics. Choice contains MIDI 65, 66, 77 and 78. Test uses separate vibrato recordings of the same player.
* Previous controls include measurements of the [Philharmonia Orchestra](https://philharmonia.co.uk/resources/sound-samples/) under its own terms, authorized separately by the owner. No Philharmonia recording entered this comparison.

Fit C through E-flat, choose F and F-sharp, test A-flat through B-flat. Leave E, G and B unused. Rotate up four semitones for horn and trombone. The sparse mute uses MIDI 60, 63, 74 for fit, 68 and 77 for choice, and 58, 70, 81 for test. Group all dynamics and takes. Check pitch separation between every pair of sets. For aligned solos require both the assigned piece and pitch partition. For section timing assign whole pieces and use only alignment data. The two Vulpius pieces were reserved for test.

Independent recording sets stand in for independent players when credits are incomplete. There is no second player for soprano, muted trumpet, English horn or the section. No open contrabassoon solo was available. English horn stems in ChoraleBricks permit a small direct phrase test. Historical exposure matters for trunk and the shared player tables. The old baritone fit saw MTG. The new baritone pressure ramp and lay use separate estimates.

There were 736 fit, 216 choice and 266 test observations before screening. The score excludes clarity below .5 or offsets of 75 cents or more, removing six short baritone choice observations and one short tuba test observation. The [comparison](wind_compare.py) saves measurements and locks the test before decoding. The test has been spent. Check remaining recordings for overlaps before any new study.

## Whole-note model

At 48 kHz, remove DC and gate the late field 24 dB below the note. Estimate the local diffuse floor from off-harmonic bins, normalize harmonic power per note, and floor individual partials at −48 dB. Constant gain cancels. Microphone color, room reflections, edits to leading silence and different articulations remain confounds. Factory LFO 1 is zero during comparisons on both engines. Listening pairs and range checks retain it.

[Analysis](wind_notes.py) uses 5 ms hops. Average the error in total rise from −24 to −4 dB with error in the individual H1–12 rise times to −4 dB of each partial's steady level. Use reference partials above −36 dB. Measure the pre-tone residual after one-period prediction, early pitch relative to sustain, brightness change in the first 65 ms, three frames of band energy, noise, stretch and H1–6 decay. Brightness is H5–12 power relative to H1–12. For slope, center level and brightness at each pitch before regression. The CSV reports pitch difference from the player separately from equal temperament.

Start from the existing tongue, scoop and pressure behavior. Use measured partial and overall rises, scoop, brightness motion and scatter to set stroke factors. Use the choice notes and synthetic probes to adjust attack and register behavior by hand. Keep slit turbulence proportional to instantaneous flow, with an extra short tongue transient that dies within 70 ms on reeds and 80 ms on brass. The leak is off. The low noise cap is an artistic decision even when it increases the error against noisy recordings. A compliant lay lets the reed beat. The lip model and pressure-dependent propagation set the brass edge. The player settles after the start while retaining bends.

The bell and hole radiation slopes carry the broad tilt. Fit one broad peak and optionally one higher shelf with increasing penalties on gain. The sealed mute has three separated bands. Choice selects complexity. The final [coefficients](wind_body.json) include manual adjustments. No recording, impulse response or measured waveform enters the engine.

## Physical inputs and estimates

[UNSW on bores](https://newt.phys.unsw.edu.au/jw/bore-angle.html) and [saxophones](https://newt.phys.unsw.edu.au/jw/saxacoustics.html) give the soprano/tenor half angles (1.74° and 1.52°), approximate lattice cutoffs (1,300 and 800 Hz) and the tenor bell transition. Other cutoffs and reed frequencies below are estimates. The equivalent apex sets a half-wave zero at approximately 345/(2x) Hz. The candidate keeps the nominal apex fixed while lip compliance changes its effective volume. The saxes are brass with cane reeds. Each size links to its workshop dimensions.

| Body | Span m | Lattice / bell / reed Hz | Apex mm | Output low pass Hz |
|---|---:|---:|---:|---:|
| [Soprano](../../instruments/soprano-sax/fit.json) | .71 | 1300 / 2650 / 3600 | 85 | — |
| [Alto](../../instruments/alto-sax/fit.json) | 1.054 | 1020 / 2180 / 3050 | 110 | — |
| [Tenor](../../instruments/tenor-sax/fit.json) | 1.49 | 800 / 1800 / 3350 | 111 | — |
| [Baritone](../../instruments/baritone-sax/fit.json) | 2.21 | 610 / 1390 / 2100 | 190 | — |
| [Oboe](../../instruments/oboe/fit.json) | ~.62 | 1800 / 3000 / 4100 | 58 | 3600 |
| [English horn](../../instruments/english-horn/fit.json) | .92 | 1200 / 2000 / 2600 | 108 | 2400 |
| [Bassoon](../../instruments/bassoon/fit.json) | 2.54 | 760 / 1450 / 2250 | 156 | 1520 |
| [Contrabassoon](../../instruments/contrabassoon/fit.json) | 5.5 | 380 / 725 / 1125 | 312 | 760 |

[Carral, Vergez and Nederveen](https://doi.org/10.2478/v10168-011-0021-0) give the oboe reed scale (7 mm wide, 72 mm overall). The 58 mm equivalent length is an estimate. [UNSW on double reeds](https://newt.phys.unsw.edu.au/jw/double-reed-acoustics.html) describes the long bassoon chimneys. [Ernoult and Grothe](https://pubmed.ncbi.nlm.nih.gov/36859156/) measured the effect of a closed chimney. The frequency-dependent effects of multiple side branches cannot be recovered from a single radiation corner. The output pole is placed at twice the estimated lattice cutoff. For the grenadilla pair, the lattice and bell frequencies scale by 1/1.5. The bocal and reed have separate estimates. For the maple pair use 2. Preserve the dimensionless gains and Q. This estimates a fifth and an octave respectively. The bulb bell, actual reed compliance, extra bends and the contrabassoon's upper register remain uncertain.

The [brass model](../../docs/WIND.md#91-the-model) uses the [bell reflection and mouthpiece](https://newt.phys.unsw.edu.au/jw/brassacoustics.html) together. The table gives design estimates for rigid brass tubes. Bell corner is roughly proportional to inverse rim radius with allowance for flare and hand. Wall loss is exp(−k√f), using the [viscothermal approximation](../../docs/WIND.md) of 0.00003√f per meter divided by radius. Effective path and radius vary along the flare. The k values are engineering estimates for the lossy part of the loop. [Myers et al., Tables I–II](https://www.pure.ed.ac.uk/ws/files/8123415/JAS000678.pdf) give the ordering of brassiness B, including .51 on the short horn side and .67–.81 for tenor trombones. The tuba estimate uses the wide conical family. The stroke and dynamic fits modulate the steepening multiplier. Cup Q is 2.5 across these horns, an assumption.

| Brass body | Air path m | Rim diameter mm | Bell Hz | k | B |
|---|---:|---:|---:|---:|---:|
| [Trumpet](../../docs/INSTRUMENTS.md#the-rule) | 1.48 | 124 | 1520 | .0034 | .71 |
| [Tenor trombone](../../instruments/tenor-trombone/fit.json) | 2.74 | 216 | 875 | .0051 | .76 |
| [Double horn](../../instruments/horn/MEASUREMENTS.md) | 3.70 / 2.75 | 310 | 780 | .0062 | .51 |
| [Tuba](../../instruments/tuba/tuba.spl) | 5.50 | 430 | 540 | .0046 | .36 |

## Review findings

Numbers refer to the first wind review. Measurements in this section are synthetic factory probes unless a recording is named. Rejected candidates remain available for study. Their changes are disabled in the selected engine.

| Finding | Action and verification |
|---|---|
| MUST 1 | [Table generation](wind_tables.py) requires a complete low-to-top row for every model at each of three velocities. Hold the final value through cell 48. Include soprano 88, alto 82, tenor 78, baritone 70, oboe 93, English horn 81, bassoon 72 and contrabassoon 60. |
| MUST 2 | [Tune](wind_pitch.py) with medians of three strokes, rejecting weak or off-register estimates and interpolating unsupported cells. Replace the old brass STEADY adjustment in the candidate. Index by the actual key even on the lowest tuba notes. Cross-check with a ±14-semitone detector. No new errors over 8 cents in the selected build. The rejected section missed at MIDI 50, velocity 48, by 8.1 cents. |
| MUST 3 | Give soprano its own player and a fixed nominal 85 mm apex. At velocity 116 on MIDI 73–80, median H2 relative to the strongest component was −8.5 → −6.2 dB. The strongest half-frequency component on MIDI 88 was −84.1 dB in the candidate. |
| MUST 4 | Remove fingering-dependent apex scaling. Bassoon uses 156 mm plus lip compliance. Over MIDI 34–58 at velocity 116 the median H4 was −12.0 → −8.0 dB. A throat pressure resonance helps the low note start. |
| MUST 5 | The sealed trumpet runs the cavity radiation once. Bypass all three old mute stages, their gain, the open beam and the fixed body peak. The new bands are −2.62 dB at 480 Hz, +2.33 at 1700 and −1.44 at 4900. |
| MUST 6 | Guard every split, pin files and group takes. Use independent sessions with the exceptions above. The one-time test used the additional recordings named in the review. |
| SHOULD 1 | Disable LFO 1 for measurement. Soften lay contact. Across baritone MIDI 37–70 at velocity 116 the strongest half-frequency component was −81.3 dB in the candidate. |
| SHOULD 2 | Penalize gain smoothly, fix center spacing and adjust radiation slopes at the source. The largest absolute candidate filter gain is 3.28 dB. No inverted low shelves. |
| SHOULD 3 | Record Philharmonia as own terms. The repository records the terms read. The sibling VSCO, Bear, Weresax and War Tuba manifests still need their external flags updated. The checked patch is in build/winds2/terms-read.patch. |
| SHOULD 4 | Label the old rows in [radiation.json](../fit/radiation.json) as trunk fallbacks. Keep their values for the voices that failed. |
| SHOULD 5 | Baritone max peak was .573 in the candidate and .488 in trunk. No candidate exceeded full scale. |
| COULD 1 | Mid-note changes between mute types still switch discretely. No crossfade was added. |
| COULD 2 | Bypass the extra BODY_HZ stage in the candidates. Trunk keeps its old filters. |
| COULD 3 | Common attacks in the two held-out Vulpius works gave 26.36 ms and 12.29 cents median within-group SD over 58 groups. These four voices play harmony. No section unison comparison is possible. |

The four-part section fit measured 32.74 ms and 10.75 cents across 286 common attacks in six pieces, then 37.02 ms and 10.99 cents across 108 in two choice pieces. The modeled players have a maximum delay span of 19 ms. The candidate increases their two slow drift rates by 25%, leaving the span unchanged. It cannot account for the observed onset spread.

## Closed-source settings that remain

History searches for 1380, 1820, 4200, 1080, 1720 and .0056 trace these profiles to 08a561187 and the [CD calibration record](acoustic_calibration.md). The following values locate the legacy profiles for individual replacement. Some fields predate the CD edits. The underlying delay and lip tables predate the patch (e2543da9b and ab1ede2b6). See [Reed.cpp](../../src/stellate88/Reed.cpp) and [Brass.cpp](../../src/stellate88/Brass.cpp).

| Kept voice | Legacy settings to revisit |
|---|---|
| Soprano, alto, tenor, baritone sax | Lattice / bell / reed frequencies in Hz are 1450/2900/3400, 1380/2950/3100, 1160/2550/2700 and 680/1550/2050. Recheck upper-register tuning with each change. |
| Oboe, English horn | Cone / bell / reed profiles 1480/2550/3500 and 1080/1720/2850. Output poles 4200 and 2600 Hz. |
| Bassoon, contrabassoon | Profiles 560/920/1850 and 440/860/1480. Output poles 1100 and 1250 Hz. Recheck caneCorrection, particularly the last three contra entries 2, 24 and 108 cents. |
| Open trumpet | Bell 1820 Hz, brassiness .80, loss .0036. Muted trumpet now uses a separate body choice. |
| Trombone | Bell 1080 Hz, brassiness .94, loss .0042. |
| French horn | Bell 1180 Hz, cup Q 2.4, loss .0056 and brassiness .54. |
| Tuba | Bell 720 Hz, brassiness .45 and loss .0036. |
| Brass section | Inherits the legacy trumpet and trombone profiles. |

No separate installed-library body calibration was identified for these 14. The ledger tracks historical shared player and gesture inputs separately. No closed disc or installed sampler recording entered the new fit.

## Reproduction and verification

Run from the repository root with NumPy, SciPy, ffmpeg and Node. Regenerate the two headers with `python3 tools/model_lab/wind_tables.py`. The selected build uses `JOBS=4 S88_ENGINE_DIR=build/engine sh wasm/build.sh`. For an all-candidate build use a separate working copy with all 14 choices true. Preserve the trunk build in build/before. For new research use fresh recordings. The stored coefficients reproduce the hand adjustments following the physics seed, fit, choice, synthetic tuning and level checks. Do not repeat the test.

The engine SHA-256 values are 2a10c1da228ad8863c744af8ccbb8ebaa23dc4e0983e3077b1fbb5b2174635b9 for trunk, 6e7b2d23185ecfd12626c86d61bd10693bbb3e6d49241d8e4cb1f33a7a997fb6 for all candidates and 2a4903fb485487dc9773a40d0755510ed2d44cefb7d720710f975ad4b3b9c12b for the selection. The [split digest](wind_split.sha256) predates the measurements.

* The range check covers 1,491 key and velocity pairs, with velocity 48, 84 and 116 at each key. Use the factory patch, hold 188 blocks and analyze 200–467 ms. Count weak starts and jumps separately. All 13 kept voices exactly matched the corresponding trunk sweep records. Muted trumpet matched the frozen candidate, with max absolute error 4.1 cents. Three more strokes at every muted key at 48, 64, 84, 100 and 116 gave 7.71 cents worst case across 495 attacks.
* `python3 tools/model_lab/fit_winds.py check` measures velocity 100 RMS between 200 and 700 ms at the middle key and ±2 and ±4 semitones. Check the center and median of five separately. The mute changed +.74 dB at center and −.72 dB at median.
* `python3 tools/model_lab/wind_compare.py listen` in the all-candidate build renders 5.224 s per phrase at identical gain. Two consecutive strokes at velocity 84 differ on every candidate. Only synthesized audio is written to ignored build/listen.
* Run `node tools/model_lab/wind_render.mjs audit` with S88_ENGINE_DIR set to each build. Save output as build/isolated-before.hash and build/isolated-after.hash. Each factory patch gets a fresh instance and MIDI 49/62 then 67/106 (key/velocity), including releases. Hash both channels in block order. [Verification](wind_audit.py) found 522 of 523 byte-identical with combined digest 98516764ca8e3e9631733c0810c108b4ca54630000a3e8ed3c77fc529ef69abd. Only the modeled muted trumpet changed.
