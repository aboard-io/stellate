# Plucked strings after the two listening rounds

**All 35 GUITAR models keep the sound of merged trunk `9248ba3a5` including paired steel courses. Zero moves and zero new supports.** Neither refit won the blind listening in `build/LISTEN1.txt` and `build/LISTEN2.txt`. We retained the original nine sounds as a group. Their historical inputs remain an issue.

## Origins before and after

The [scalar inventory](pluck_constants.csv) follows the current factory bank. After release 1154 the two driven guitars lost twelve unused amplifier settings and their X cables changed from 25 to 0.25. See [the render comparison](../../docs/GUITAR.md#the-two-driven-guitars). The original comparison below predates those changes. The first numeric column records the superseded audit at `885dbf11d`. The rejected refits are outside both columns.

| Origin | Round three | Current inventory |
|---|---:|---:|
| Open recording, including transfers | 10,105 | 9,884 |
| Closed material, including mixed fits | 3,443 | 3,408 |
| Ear, design or untraced | 2,100 | 2,148 |
| Engine self-calibration | 258 | 268 |
| Physics and math | 167 | 268 |
| Open to measure only | 16 | 16 |
| Paper with a page | 0 | 0 |
| **In scope** | **16,089** | **15,992** |

[Extraction](pluck_constants.py) counts 14,705 profile settings across 35 models, 620 nonzero factory amounts in 38 patches and 667 shared or inline values. Each stored bin and anchor counts once per consumer. A shared expression counts once per source occurrence. The two electric drive graphs and doubled steel are included. An open transfer says which donor contributed. It gives no independent evidence for the receiving instrument.

The merged steel option in [startNote](../../src/stellate88/Guitar.cpp) adds six design values. Two strings form a pair. Their offsets are −1.25 and +1.25 cents, with 0.35 cents of random variation on the second. The lower four courses get a 12-semitone offset. The cutoff of four controls tuning, just as the wound-string cutoff controls scrape tone. The maximum of three for ordinary courses was already counted. Model IDs and array subscripts remain excluded.

The [reconciliation test](test_evidence.py) compares every old key and value, including multiplicity for each inline expression. Of 16,089 active rows, 13 repeated literals collapse, 129 go inactive and 57 active occurrences enter. Of the 15,947 retained occurrences, 194 change origin.

- Of the old closed rows, 29 move to design or untraced and six to render calibration. The 29 include 20 loss floors, six koto weights, one stiffness prior, one zero low-frequency adjustment and one noise value equal to the search seed at saved precision.
- Of the old open rows, 94 move to design or untraced, four to render calibration and 123 to unused padding. The 94 include 63 losses, 13 zero low-frequency adjustments, seven weights, five sympathy settings, three stiffness priors and three alternate-stroke offsets. Of the old design rows, 61 move to math and six to unused.
- The 13 repeats occur in decay, sympathy, velocity, palm damping, loss, body and noise calculations, slide timing and the onset fade. A ramp knee used again as a divisor or a squared operand contributes once. Independent margins, draws, conversions and string anchors keep their multiplicity. Additions include contact, loaded-string bisection, pickup and sympathy filters, slide timing, MIDI and operator normalization, and defaults. Physics includes numerical and unit conversions. A limit such as −20 dB alongside a dB divisor of 20 remains a choice.

The CSV keeps **5,755 inactive values** outside these totals, up from 5,611. The original exclusions remain. Modal bodies bypass 25 grids of 217 points each. Nylon and cello retain theirs for Table air changes at the [boxed(fs) call in Guitar.cpp](../../src/stellate88/Guitar.cpp). There are also 147 bypassed nylon corrections, 35 discarded rise factors, two unused hand fields, pop's unused fret reach and tumbi's sympathy with no second string.

[Derivation](derive.py) cuts modes at 15 kHz without reducing the inherited count. Padding inside that count accounts for 41 empty triples in mandolin, shamisen, pipa, biwa, qanun, bouzouki, tres, saz and tumbi. Six old inline values are also inactive, four in the bypassed nylon correction, one fallback with no zero-blur profile and one bowed lift control. Fifteen newly indexed occurrences are inactive, ten held-pressure controls in Stroke::own, three discarded rise limits and two conversions for an electric octave course absent from the bank. This leaves 21,747 CSV rows in all.

Scope excludes padding outside declared dimensions, seeds, model IDs, storage and indexing, pure interpolation, ordinary zero and unity syntax, duplicate bindings, other operators and general downstream DSP. The [reader](pluck_sound.py) finds named definitions, statements and spans on each run. Line numbers in the CSV are output only. Counts measure stored settings and occurrences. They cannot establish individual audibility or identifiability.

## How the writers were checked

[Shared writer checks](../model_lab/writer_evidence.py) extract the wind helpers from `43792aac1` for last value changes, selector identity, two-point parameter probes, block scanning, literal parsing, repeated bounds and conversions. The [read-only comparison](../model_lab/check_writer_sharing.py) runs the original wind callers with these helpers in memory and reproduced all 3,185 wind rows byte for byte. [Pluck writers](pluck_writers.py) supply GUITAR's schema and paths.

1. Follow each saved profile and evenness coordinate back through Git, ignoring formatting. Read the corresponding `fit.py` assignments and probe the actual parameter names, scales and apply function at two settings. Check against the response pass, priors, masks, floors, neutral cells and later writers. A free parameter alone is insufficient. A matching default can also result from rounding or a bound.
2. Cross-check the saved sets against the historical instrument definitions. Replay open selectors against the [file ledger](../sources/files.tsv). An indexed item can be a run, a choice among takes or a file subsequently rejected. An index count is not a count of fitted notes. Inspect the installed selectors and catalog as source text only. No installed audio, evaluation cache or optimizer is needed.
3. Replay the 17 derived profiles from their donors, including separate string losses, interpolation, caps and floors. Compare before and after the ROM pass and check changed fields against its writer. Mandolin uses two FluidR3 zones and shamisen three. Mandolin corners have a later dynamic adjustment at `123d876e3`. Gauge-derived stiffness is physics with assumed material inputs. Resonator's cone is a design. The nine open direct fits are nylon, steel, electric, finger bass, picked bass, upright, harp, ukulele and banjo. The VCSL dan tranh also supplies derived voices.
4. [Evenness correction](even.py) uses recorded middle-dynamic trends for nylon, steel, bass, upright and harp. Elsewhere a fitted intercept keeps its ancestry under a synthetic correction. Synthetic slopes, level matching, fixed dynamic offsets, minimum dynamic separations and factory render trims are self-calibration. Recheck these after any underlying change. The original pick, pickup and send settings have no individual source record.
5. [Repeated strokes](../listen/spread.py) supply comparisons from Emily, Shiny and plucked upright bass. The folk-harp selector produced no repeat groups. Four [PICKS](../../src/stellate88/KindVoice.cpp#L104) settings transfer that spread by hand. The three alternate-stroke offsets lack an individual measurement. The loudness compensation is self-calibration. Guqin bypasses PICKS.

Read `origin` and `source` for attribution. The separate `status` reports evidence. **3,441 open items** comprise 3,408 active values classified as closed, 16 onset points, 16 other inconclusive diagnostics and one hand-set noise cap. The −20 dB cap for derived instruments cites the mixed sitar alongside Martin and dan tranh. Its origin remains design and it needs independent verification. The positive 20 divisor is a dB conversion. The 81 sweeps overlap 65 closed values, nine open transfers or fits and seven design values. The other 12,551 active rows carry no new claim. Source names refer to the [register](../../docs/SOUND-SOURCES.md#source-register).

## Why the 16 onset values are separate

All 16 are the two eight-point guitar rows in [GestureFit.h](../../src/stellate88/GestureFit.h#L42), written by [fit_gestures.py](../model_lab/fit_gestures.py#L31) at `6e1fc5b62`. The ledger permits study of `phil`. “Open to measure only” records the project's use of derived measurements and exclusion of the recordings from redistribution. The [Philharmonia terms](https://philharmonia.co.uk/resources/sound-samples/) restrict redistribution of the samples as supplied and their use to make a sampler.

The registered guitar.zip SHA-256 matched `f9fd3a81fc5863225605f8c73bc166b9017f2d2625fd209daf6cbfcb1349d1a0`. The fitter selects normal MP3s of durations 1, 15, long or very-long, splits piano, pianissimo and mezzo-piano from forte, fortissimo and mezzo-forte, and detects onset above 8% of peak in 5 ms RMS frames. It averages four frames per knot relative to the peak of the first 75 onset frames. Sorted accepted notes 0, 5, 10 and so on stay out of each median. **27 soft and 29 firm training notes** reproduced every saved value at four decimals. The seven and eight held-out notes share the archive. Independent replication remains open.

The eight times in ms (0, 15, 35, 65, 110, 170, 250, 350) are design choices. [Performer.h](../../src/stellate88/Performer.h#L15) mixes by velocity and fades to unity at 450 ms. [KindVoice.cpp](../../src/stellate88/KindVoice.cpp#L352) applies the guitar curve at 0.045 to hardness, also used in [live contact](../../src/stellate88/StringContact.h#L21).


## Installed inputs

At `d58028439`, `tools/pluck/refs.py` lines 186–197 called the sampler index for notes, keys, takes and velocities and dispatched audio to the decoder at lines 34–37. The [shared catalog](../model_lab/heard.py#L88) covers GarageBand and Logic. The nine pluck mappings all resolve to GarageBand. Logic's music box and melodica entries supply no evidence of a Logic pluck fit. Both sampler calls were already absent on this branch. The [current reader](refs.py) checks resolved open paths before decoding or consulting the cache. The listening catalog remains available for evaluation.

| Model | Historical input | Old closed | Corrected closed | Recordings needed |
|---|---|---:|---:|---|
| Sitar | Indian Sitar as sitar2, mixed with Discord GM sitar | 399 | 395 | Independent jawari settings, bridge profile and long buzz bloom, with sympathetic strings both free and damped |
| Oud | Turkish Oud Lute | 392 | 391 | Risha strokes on open and stopped courses, measured scale and paired-string tuning, full bowl decay |
| Koto | Japanese Koto | 391 | 387 | All bridges, string gauges, pick positions, normal and pressed notes with long tails |
| Dulcimer | Celtic Hammered Dulcimer | 396 | 390 | Full western instrument, counted courses, different mallets and strengths, upper-register tails |
| Muted | Muted Electric Guitar | 373 | 367 | Dry DI, same notes open and muted, several palm locations and pressures |
| Harmonics | Acoustic Harmonics | 397 | 392 | Acoustic natural and touched harmonics, named string, node and sounding pitch |
| Fretless | Fretless Electric Bass | 365 | 363 | Fretless bass guitar DI with pickup location, open and stopped notes and connected slides |
| Slap | Slapped Electric Bass layers 3–5 | 365 | 361 | Isolated thumb strikes with measured action and muted controls |
| Pop | Slapped Electric Bass layers 6–8 | 365 | 362 | Isolated finger pulls on the same bass with pickup, fret impact and release captured |

Two sitar weights, `w[1]` and `w[4]`, last changed in the Discord-only fit at `03b951bee`. The mixed fit at `f9390e57c` optimized both again and could reach the same clipping limits of 0.6 and 1.6. **Six muted gains remain untraced**. That revision's `levels=False` would zero every raw intercept, yet all six saved values are nonzero before the evenness pass. All eight uncertain values count as closed and open work because installed input cannot be ruled out. Keep all nine models on the rebuild list.

The [original lab notes](../../docs/GUITAR.md#8-the-plucked-lab-december-2026) describe the later oud, koto and dulcimer fits. The fitted responses and noise still depend on those inputs. Their SPL and GM descendants inherit the ledger verdict. [Table generation](table.py) also restores trunk's post-fit setup from `c1975bef6`. Pop has a hand-authored fret obstacle, slap and pop multiply the fitted hard corner by 1.12, and dulcimer replaces that corner with 2,200 Hz. The multiplier preserves the closed dependency. The experimental refit and polish scripts that wrote directly to preserved fits are available only in Git history. The frozen split remains available here.

## What the recordings can resolve

**Start with paired slap and pop on the same fretted electric bass.** That covers 723 closed rows in two techniques, the largest opportunity on one instrument. Add fretless bass DI for 1,086 and muted electric guitar DI for 1,453 across the four. Capture dry calibrated channels, pickup position and settings, simultaneous string motion or a bridge reference, matched open and stopped controls, individual releases and repeated soft, middle and hard strokes. Keep thumb and finger attacks separate. That total includes the six uncertain muted gains.

Across the nine models, 2,950 of 3,408 closed rows sit in three groups. Five acoustic instruments have 80 mode triples each (1,200). Four electrics have 217 pickup-response bins each (868). Nine have 49 bridge-loss and 49 polarization bins each (882). For the acoustics, pair bridge impulse or swept response with close-miked isolated notes and long decays, strings damped and free. Sitar alone covers the most closed rows for one technique (395). Use independent instruments and sessions. A session can inform a whole grid, but a single spectrum cannot establish every bin independently.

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

**The code does cite papers without pages.** [OneSided.h line 11](../../src/stellate88/OneSided.h#L11) cites [Bilbao, Ducceschi and Zama (2023), p. 6, eqs. 27a–c](https://www.sciencedirect.com/science/article/pii/S0021999122007604/pdf#page=6) for the auxiliary variable and [van Walstijn and Bridges (2016), EUSIPCO p. 1024](https://www.eurasip.org/Proceedings/Eusipco/Eusipco2016/papers/1570254783.pdf#page=2) for modal contact. The latter is distinct from the DAFx tanpura paper. The factors of two and one half express equations. The three-sample minimum and instrument collision values have no traced page. [Fletcher (1964), p. 204, eq. 2](https://physics.byu.edu/docs/publication/1501#page=2) supports the stiffness relation cited in the first experiment at `fcba6904b`. The gauges and tensions still need evidence. The literature comparison table under GUITAR_FIT is outside the shipping path.

The [Coaldrake abstract, JASA 148, indexed at p. 3153](https://pubmed.ncbi.nlm.nih.gov/33261375/) gives the koto’s 100 and 85 Hz peaks. A separate results page is untraced. Pages for Bajwa (2026) on bass, Rostami Mosen et al. (2021) on the santur and the Pedroza et al. (2025) Guitar-TECHS data citation are untraced. These references concern experiments on this branch. **Zero retained scalars have a demonstrated paper-to-writer path with a page.**

The following page pointers come from the round-two audit at `1a4639898`. Agreement with a later citation does not establish origin.

- Biral et al. (2014), pp. 1483–1484, describe palm damping. Penttinen et al. (2006), p. 4052 and p. 4055 fig. 6, inform nodal suppression and fingertip damping. Exact losses, zero sympathy and the half-scale implementation remain model choices.
- Siddiq (2012), pp. 73–74, and Issanchou et al. (2016), p. 3, inform the unilateral bridge and stiff-string obstacle. Van Walstijn et al. (2016), p. 180 table 1, concerns a tanpura. Sitar gap, reach, loss and softness remain mixed-fit values.
- Değirmenli (2026b), p. 112, gives a 585 mm oud scale. Trunk already had that scale. The 129.69 Hz air peak (2026a, p. 457) and 211–292 Hz unstrung bridge region (2026b, p. 118 table 2) informed the rejected design.
- Andô (1989), pp. 279–280, and Kita and Seo (2026), p. 2, concern koto construction. Andô describes common gauge and nearly equal tension. Obata and Sugita (1931), p. 143, gives context for a band near 600 Hz. Coaldrake (2020) was cited at abstract level only. Neither the equal-tension reconstruction nor those resonance choices establish trunk's anchors or modes.
- Heydarian and Jones (2008), pp. 86–87, describe a Persian santur with four strings per course. Western dulcimer's three-string courses are design choices. No page establishes the slap or pop collision settings.

## Replay

From the repository root, the inventory and tests require Git history including the merge and earlier fits, Python 3.11, NumPy and SciPy. Recomputing the estimates also needs the registered files under `STELLATE_REF`, ffmpeg, a C++ compiler and the native engine libraries used by [lab.py](lab.py). No installed sampler or locked cache is needed.

```sh
python3.11 tools/pluck/pluck_constants.py
python3.11 tools/pluck/test_evidence.py
```

For optional checks, set `STELLATE_WINDS` to the read-only winds checkout and `STELLATE_PHIL` to the directory containing the registered guitar.zip archive. The onset check needs SoundFile. Set `STELLATE_REF` to the root of the local recording collections before running the separate sweep with `python3.11 tools/pluck/pluck_origin.py` or using the drum lab. A short drum fit without `--ship` writes only under `build/`.

```sh
python3.11 -B tools/model_lab/check_writer_sharing.py "$STELLATE_WINDS"
python3.11 tools/pluck/pluck_writers.py "$STELLATE_PHIL/guitar.zip"
(cd tools/pluck && python3.11 -c "import lab; lab.build('probe_d')")
python3.11 tools/pluck/drumfit.py shaker --budget 2
```

The historical writer reference remains `d58028439`. [check_trunk](pluck_origin.py) compares the shipping initializer with the generated table and merged trunk, then checks the selected inline numbers, player arrays, factory settings and fit coordinates against `9248ba3a5` with the exact factory changes listed above. Unrelated edits and line shifts do not change those comparisons.

The [invariance comparison](check_invariance.mjs) used existing builds. Both the shipped engine and the historical pinned build matched the local build byte for byte across 105 strikes of 35 models. Each comparison covers the left channel at 48 kHz for 320 ms including note-off, at three key and velocity pairs. These ordinary strikes do not engage the new paired-course switch. Its constants are covered by the source comparison.

```sh
node tools/pluck/check_invariance.mjs ui
node tools/pluck/check_invariance.mjs build/plucks4-pinned
```
