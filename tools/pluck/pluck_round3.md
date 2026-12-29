# Plucked strings after the two listening rounds

**All 35 GUITAR models keep trunk `d58028439`. Zero moves and zero new supports.** Neither refit won the blind listening in `build/LISTEN1.txt` and `build/LISTEN2.txt`. We retained the original nine sounds as a group. The verdict concerns sound. It leaves their historical inputs unresolved.

## Origins before and after

The [scalar inventory](pluck_constants.csv) compares trunk with the final tree at the same scope and precision. The rejected refits are outside both columns.

| Origin | Trunk | Final |
|---|---:|---:|
| Open recording, including transfers | 10,105 | 10,105 |
| Closed material, including mixed fits | 3,443 | 3,443 |
| Ear, design or untraced | 2,100 | 2,100 |
| Engine self-calibration | 258 | 258 |
| Physics and math | 167 | 167 |
| Open to measure only | 16 | 16 |
| Paper with a page | 0 | 0 |
| **In scope** | **16,089** | **16,089** |

[Extraction](pluck_constants.py) counts each stored setting once per consumer profile, including distinct bins and string anchors, and shared code once per source occurrence. The 14,828 profile values include modal frequencies, losses and residues, pickup response, both polarizations, string loss and stiffness, courses, contact, dynamics, attack, release and the final level corrections. Another 632 are nonzero factory amounts from 38 patches, including the doubled steel and both electric drive graphs. The remaining 629 cover inline coefficients, limits, hand, gesture, slide and contact paths. Locations refer to this checkout. Model numbers, seeds, storage padding, pure indexing and interpolation, duplicate bindings, unrelated operator settings, inactive routes and general downstream DSP are outside scope. The pinned ranges and literal filters in the extractor are reviewable. These totals cannot establish that each number is independently audible or identifiable.

The CSV keeps **5,611 inactive values** outside the counts. Modal bodies bypass 25 response grids of 217 points each. Nylon and cello retain their grids for optional Table air changes at [Guitar.cpp line 579](../../src/stellate88/Guitar.cpp#L579). Other exclusions are the 147 bypassed nylon performance corrections, 35 discarded rise factors, two unused hand fields, pop's unused fret reach and tumbi's sympathy with no second string. No synthetic padding up to six strings or 96 body modes is counted.

Read `origin` and `source` for historical attribution. The separate `status` reports new evidence. The 3,474 open items include all 3,443 active closed entries, 16 Philharmonia gesture points without an independent onset comparison, and 15 other inconclusive diagnostics. Unchanged rows carry no new claim. Source names refer to the [ledger](../../docs/SOUND-SOURCES.md#source-register).

- The original open fits are nylon, steel, electric, finger bass, picked bass, upright, harp, ukulele and banjo. For the 17 [derived instruments](derive.py) the inventory distinguishes the donor for body and string loss, gauge-based stiffness, imposed geometry and hand settings. Transfers include the VCSL dan tranh and FluidR3 adjustments for mandolin and shamisen. A scaled steel-guitar response has open ancestry even when no pipa was measured to make it. Dobro cone resonances are designed. The drive graphs have untraced loop targets.
- Physics includes the stiff-string equation with assumed material inputs and the octave and length relation for harmonics. Scale choices, gauges and design limits do not become measured quantities by appearing in an equation. Fixed priors use the historical `instruments.py` at `d58028439`. Today's [experiment definitions](instruments.py) describe other fits.
- [Level correction](even.py) follows recorded trends for nylon, steel, bass, upright and harp. Elsewhere it uses synthetic targets. Gains retaining a fitted intercept keep its origin. Pure render trims, slopes against synthetic targets and level matching carry self-calibration, including fixed offsets from the matched middle level. Recheck these after any change to the underlying fit.
- The [shared hand](../../src/stellate88/KindVoice.cpp#L104) includes transfers from [stroke comparisons](../listen/spread.py). The owner permits measurement of [Philharmonia](https://philharmonia.co.uk/resources/sound-samples/) recordings without redistribution. Its eight soft and eight firm guitar points shape player hardness, including subsequent live contact. The eight knot times are design choices.

## Installed inputs

At `d58028439`, `tools/pluck/refs.py` lines 186–197 called the sampler index for notes, keys, takes and velocities and dispatched audio to the decoder at lines 34–37. The [shared catalog](../model_lab/heard.py#L88) covers GarageBand and Logic. The nine pluck mappings all resolve to GarageBand. Logic's music box and melodica entries supply no evidence of a Logic pluck fit. Both sampler calls were already absent on this branch. The [current reader](refs.py) checks resolved open paths before decoding or consulting the cache. The listening catalog remains available for evaluation.

| Model | Historical input | Active closed values | Recordings needed |
|---|---|---:|---|
| Sitar | Indian Sitar as sitar2, mixed with Discord GM sitar | 399 | Independent jawari settings, bridge profile and long buzz bloom, with sympathetic strings both free and damped |
| Oud | Turkish Oud Lute | 392 | Risha strokes on open and stopped courses, measured scale and paired-string tuning, full bowl decay |
| Koto | Japanese Koto | 391 | All bridges, string gauges, pick positions, normal and pressed notes with long tails |
| Dulcimer | Celtic Hammered Dulcimer | 396 | Full western instrument, counted courses, different mallets and strengths, upper-register tails |
| Muted | Muted Electric Guitar | 373 | Dry DI, same notes open and muted, several palm locations and pressures |
| Harmonics | Acoustic Harmonics | 397 | Acoustic natural and touched harmonics, named string, node and sounding pitch |
| Fretless | Fretless Electric Bass | 365 | Fretless bass guitar DI with pickup location, open and stopped notes and connected slides |
| Slap | Slapped Electric Bass layers 3–5 | 365 | Isolated thumb strikes with measured action and muted controls |
| Pop | Slapped Electric Bass layers 6–8 | 365 | Isolated finger pulls on the same bass with pickup, fret impact and release captured |

The [original lab notes](../../docs/GUITAR.md#8-the-plucked-lab-december-2026) describe the later oud, koto and dulcimer fits. The fitted responses and noise still depend on those inputs. Their SPL and GM descendants inherit the ledger verdict. [Table generation](table.py) also restores trunk's post-fit setup from `c1975bef6`. Pop has a hand-authored fret obstacle, slap and pop multiply the fitted hard corner by 1.12, and dulcimer replaces that corner with 2,200 Hz. The multiplier preserves the closed dependency. Historical fit and split scripts remain available. Running the refit or polish scripts can overwrite the preserved JSON.

## What the recordings can resolve

The [probe](pluck_origin.py) uses the [shared recording test](../model_lab/recording_evidence.py) copied from winds round four, revision `7385edbeb`. It exposes the same spectrum, per-file loss curves, session bootstrap, estimates and decision to either family. The [estimates](pluck_estimates.csv) include each session and the pool for 81 one-coordinate sweeps. No collection in these comparisons has an independent replicate for the same target.

| Target and source | Fit + choice | Eligible notes / files | Sweeps | Principal limit |
|---|---:|---:|---:|---|
| Sitar, Discord GM | 13 + 4 | 17 / 17 | 18 | Also contributed to trunk, one assigned dynamic |
| Muted, Guitar-TECHS P1 | 29 + 10 | 28 / 1 | 13 | One DI take |
| Harmonics, Guitar-TECHS P1 | 14 + 3 | 16 / 1 | 13 | One DI take for an acoustic target |
| Fretless, Ergo | 72 + 24 | 96 / 96 | 13 | Electric upright proxy |
| Pipa, PipaSet | 28 + 10 | 37 / 37 | 13 | One collection and assigned dynamic |
| Dulcimer, Freesound pack 19445 | 4 + 2 | 6 / 6 | 11 | Fewer than eight notes |

The [213 selected records](pluck_split.csv) are the fit and choice projection of the frozen [round-two split](resplit_strict.py), manifest SHA-256 `64eddfc2df635b16ea8ed23842b07ec9993d9dc538f2c4668dcc3a5b68ca87ad`, plus six separately split dulcimer notes. The latter use the same pitch and guard rule on metadata, with keys 61, 62, 71, 72 for fit and 66, 67 for choice. Files and MIDI are checked against [registered hashes](../sources/files.tsv). Only P1 segments from the selected list enter scoring. No held-out evaluation, guard measurements or new listening verdict.

Hold all other controls at trunk. Verify the loaded baseline renders identically to compiled GUITAR for each key and velocity. Use 48 kHz, seed 88, neutral controls. Exclude notes shorter than 20,200 samples from onset, clarity below 0.5 or pitch error of at least 75 cents. Compare relative H1–12 power in samples 7,200–20,199, floored at −48 dB. Keep only notes valid across the entire grid. Retain boundary files in the loss and all eligible files in the interior fraction.

Pool mean absolute dB loss by note within each session and average sessions equally. A collection counts as at most one session. Resample whole files within sessions and resample sessions with replacement, using 4,000 draws with seed 88. Report the central 95% of optimal grid indices in parameter units. Require every condition below.

- At least two independent collections, each with at least four usable files and eight notes. At least a quarter of all eligible files in each must have an interior optimum.
- In each session and overall, at least 1 dB score span and both endpoints at least 0.5 dB above the minimum. Optimum and interval must be interior, with interval width at most one third of the grid steps.
- Trunk must lie in every session interval and in the pooled interval. A proxy instrument or transducer cannot validate the target.

Only three sweeps cleared the single-session screens, and all three intervals missed trunk. Sitar bridge reach retained 15 of 17 files, 12 with interior minima, with 2.54 dB span and 29.45–78.31 mm against 19.60 mm. Ergo's slope exponent gave 0.875–1.8125 against 2.165. Pipa's middle corner gave 510–692 Hz against 6,985 Hz. These are conditional discrepancies. They do not identify the physical bridge, pick or pickup.

No comparable oud, koto, thumb slap or finger pop was in the split. Pipa, dan tranh, Hungarian zither and ordinary roundwound bass strokes cannot validate those targets. For the other models, collect independent sessions of each actual instrument, particularly the derived voices. For every target log player, instrument, tuning, string, fret, room, microphone or DI chain, level and contact point. Repeat across registers at pp, mf and ff with fixed gain, isolated attacks, sustained decay and timed release. Record repeated and connected strokes separately for the player. Relative steady spectra alone cannot resolve absolute gain, onset knots, release or a unique decomposition of body and string loss. Measure geometry, pickup positions and bridge response directly where confounded.

## What survives the paper audit

These are page pointers from the [round-two audit](fit_round2.py), retained for their stated scope. No retained numeric setting could be attributed directly to a page. Agreement with a later citation does not establish origin.

- Biral et al. (2014), pp. 1483–1484, describe palm damping. Penttinen et al. (2006), p. 4052 and p. 4055 fig. 6, inform nodal suppression and fingertip damping. Exact losses, zero sympathy and the half-scale implementation remain model choices.
- Siddiq (2012), pp. 73–74, and Issanchou et al. (2016), p. 3, inform the unilateral bridge and stiff-string obstacle. Van Walstijn et al. (2016), p. 180 table 1, concerns a tanpura. Sitar gap, reach, loss and softness remain mixed-fit values.
- Değirmenli (2026b), p. 112, gives a 585 mm oud scale. Trunk already had that scale. The 129.69 Hz air peak (2026a, p. 457) and 211–292 Hz unstrung bridge region (2026b, p. 118 table 2) informed the rejected design.
- Andô (1989), pp. 279–280, and Kita and Seo (2026), p. 2, concern koto construction. Andô describes common gauge and nearly equal tension. Obata and Sugita (1931), p. 143, gives context for a band near 600 Hz. Coaldrake (2020) was cited at abstract level only. Neither the equal-tension reconstruction nor those resonance choices establish trunk's anchors or modes.
- Heydarian and Jones (2008), pp. 86–87, describe a Persian santur with four strings per course. Western dulcimer's three-string courses are design choices. No page establishes the slap or pop collision settings.

## Replay

From the repository root, the inventory and tests require Python 3.11, NumPy and SciPy. Recomputing the estimates also needs the registered files under `STELLATE_REF`, ffmpeg, a C++ compiler and the native engine libraries used by [lab.py](lab.py). No installed sampler or locked cache is needed.

```sh
python3.11 tools/pluck/pluck_origin.py
python3.11 tools/pluck/pluck_constants.py
python3.11 tools/pluck/test_evidence.py
```

The [invariance comparison](check_invariance.mjs) matched all 105 strikes across 35 models byte for byte. Each comparison covers the left channel at 48 kHz for 320 ms including note-off, at three key and velocity pairs. This is a focused render check alongside exact file comparison.

```sh
mkdir -p build/pluck-trunk
git show d58028439:ui/s88engine.js > build/pluck-trunk/s88engine.js
git show d58028439:ui/s88engine.wasm > build/pluck-trunk/s88engine.wasm
S88_ENGINE_DIR=build/engine JOBS=4 EM_CACHE="$PWD/build/emcache" sh wasm/build.sh
node tools/pluck/check_invariance.mjs
```
