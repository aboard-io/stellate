# GUITAR: plucked strings by physical model, fitted to recordings

The GUITAR operator models the pluck, strings and body or pickup. For current origins and evidence across all 35 models, see the [pluck audit](../tools/pluck/pluck_round3.md). Section 8 describes the historical fitting workflow. For performance controls and listening checks use sections 6 and 7. Sections 9 and 10 cover percussion, string contact and additional instruments.

**Use [tools/pluck/table.py](../tools/pluck/table.py) to generate the current tables.** The older JavaScript fitter predates several models. Its header writer would remove later fits.

The first two studies ran on 15 and 16 December 2026. The six starting models and their factory patches appear below.

| MODEL | Instrument | Factory patch |
| --- | --- | --- |
| NYLON | Classical guitar | Nylon guitar, model |
| STEEL | Flat-top acoustic | Steel guitar, model |
| ELECTRIC | Clean solid body without an amplifier | Electric guitar, model |
| BASS | Fingered electric bass | Finger bass, model |
| PICKED BASS | Electric bass played with a pick | Picked bass, model |
| UPRIGHT | Plucked double bass | Upright bass, model |

The [operator presets](../ui/spl/presets/ops/kinds.spl) include PICKED BASS and PLUCKED UPRIGHT. The engine uses [Guitar.cpp](../src/stellate88/Guitar.cpp), `Guitar.h` and `GuitarTables.h`. Run `node tests/guitar-model.test.mjs` for the playing checks in section 6.

The first study kept the recordings outside the repository. It stored note measurements in `tools/guitar/targets/*.json` and fit results in `tools/guitar/fitted/*.json`. An improvement on held-out notes was a condition for acceptance. Whether a listener hears a convincing guitar is a separate question.

## 1. The model

A note is a sum of decaying sinusoids, each a complex phasor turned a step a sample (a multiply), eight at a time.
That is the modal synthesis of Woodhouse (2004): each string mode's frequency and decay are fixed by the string and
by the body's admittance where the string crosses the bridge, its amplitude by the pluck. A note at a time:

1. **The place.** The key's string and fret are found as a player in first position finds them (NECK moves the hand
   up the neck: at its top the note is on the string whose fret is nearest the top fret). So E4 is the open top
   string, but with NECK up it is the B string at the fifth fret or the G at the ninth, thicker and darker, its comb
   elsewhere. Notes under the lowest string are its own let down; over the top fret, the top string further up.
2. **The string.** Partial n sits at `n f1 sqrt((1 + B n^2) / (1 + B))` (Fletcher 1964), B the string's open
   stiffness `B0` times `2^(fret / 6)` (B goes as the inverse square of the length). f1 itself is the key's pitch: the
   partials are stretched above it, the fundamental is in tune by construction.
3. **Two polarisations.** Each partial is two modes, one across the top and one along it, tuned `polCents` apart.
   The one across the top drives the bridge and loses `sigma_s(f) + w 2^(fret/12) G(f)` a second, the one along it
   `sigma_s(f) + hG w 2^(fret/12) G(f)`: the string's own losses `a + b f + c f^2` (air, internal friction,
   Valette and Cuesta 1993) and the bridge's share, `T Re(Y) / L` (Woodhouse 2004), with `G(f)` the body's
   conductance on a grid a sixth of an octave apart, `w` the string's tension against the lowest's, and the factor
   `2^(fret/12)` the shorter string's. The slow mode starts `R(f)` dB under the fast one, the two together the pluck's
   amplitude: the double decay of a plucked string (Weinreich 1977 for the piano's coupled strings; the guitar's
   polarisations in Woodhouse 2004 part II).
4. **The pluck.** Partial n starts at `sin(n pi beta) / n` (the bridge force of a string pulled aside at `beta` of its
   length and let go, Fletcher and Rossing 9.2), beta = the pluck's distance from the bridge (fixed in metres: the
   comb moves as the fret shortens the string) over the string's length; through the release's low-pass at the
   corner `fc` (flesh, nail, pick: a release takes time, Pavlidou 1997), which rises with the velocity; through the
   response `H(f)` from the bridge's force to the sound (the body's radiation, or the pickup's), on a grid of 24 points
   an octave from 25 Hz. The attack is a raised cosine over `riseK / (2 pi fc)`, 0.15 to 4 ms: no first-sample step.
   **The pluck's noise** (pass two): white noise through seven octave band-passes (125 Hz to 8 kHz), each band's level
   (`burstDb`, at most 20 dB under the note) and its level by dynamic (`burstDyn`) fitted, rising in 0.3 ms and falling
   over `burstMs` (at most 30 ms): the finger, nail or pick leaving the string. On the electrics it goes through the
   pickup's coil (the pick's click as the pickup hears it).
5. **The body.** Up to six low body modes (the air in the box near 100 Hz, the top's first modes near 200 and 400 Hz,
   Christensen and Vistisen 1980), each a decaying sinusoid from nothing (sine phase), struck by the pluck: the knock.
6. **The other open strings.** Every partial near one of another open string's (within 6 Hz + 1 %) drives it through
   the bridge. Each driven mode is the exact response of a mode driven by a decaying one,
   `a k (e^(s_n t) - e^(s_o t)) / (s_n - s_o)`, so it rises from nothing and rings on at its own rate; the struck mode
   takes the opposite share, so the sum starts as the pluck did. The 24 largest are kept. SYMPATHY sets k.
7. **An electric's pickup.** The pickup reads the string at `x_p` from the bridge: partial n through
   `sin(n pi x_p / L)` (the pickup's comb), then the coil's resonance, a two-pole low-pass at `pickHz` with its Q
   (the coil's inductance against the cable's capacitance, Paiva et al. 2012). No amplifier, no distortion. PICKUP
   moves `x_p` a third to three times its fitted distance (by the bridge, thin; to the neck, full).
8. **Note off.** The finger lands 4 ms after the note off and every mode's loss rises, as its square, over `relMs`, to
   `relLoss sqrt(f / 100 Hz)` a second: the high partials die first, and the decay bends, it does not break. A 10 Hz DC
   block. Modes 100 dB under the start are dropped every 256 samples; the note ends when none is left.

The velocity is the pluck's force: the level (`lev`, pp mf ff at velocities 33, 80, 112, straight between) and the
release's corner (`fc`, the same way). Each note's seed varies the hand a little: the level by 0.4 dB, the corner by
6 %, the pluck's place by 4 %, the polarisations' share by 2.5 dB and their tuning, the body modes by 15 %. A repeated
note is not the same twice (section 6).

| field | key | what it does |
|---|---|---|
| PICK | pos | the release's corner, a quarter to four times the fitted one: flesh, a nail, a hard pick |
| PLUCK | posY | the pluck's distance from the bridge, 0.44 to 2.3 times the fitted one |
| NECK | posZ | where the hand plays: first position to the top fret (the string and fret, section 1.1) |
| DECAY | damp | over its middle every loss to a quarter (rings on); under it a palm mute: every loss up to twice, and a loss of its own, `palm^2 (3 + 0.02 f)` a second (palm 0 at the middle, 1 at the bottom), the other strings' sympathy muted with it |
| BODY (NYLON, STEEL, UPRIGHT) | snap | the bridge's share of the losses (half to one and a half) and the knock's level |
| PICKUP (ELECTRIC, the two electric basses) | snap | where the pickup sits |
| SYMPATHY | cons | the other open strings ringing along |

**A string is one voice** (pass two, `Engine.cpp` noteOn, a POLY track whose patch is one GUITAR). A note on a
string still sounding stops that string's note: its note off, the finger landing (section 1.8). Notes on other strings
ring on over each other. A note on the same string within five frets of the one sounding, while that one is held and
the new one is not struck with it (30 ms apart: not a chord), is a slur: the voice is retargeted as a MONO legato is,
with no new pluck and no pluck noise, its modes retuned to the new length (a hammer-on's finger takes 1.5 dB, a
pull-off's none). A slide (the pattern's slide, or GLIDE) is a slur at any distance within five frets; on the fretted
models its pitch moves in semitone steps, each in tune (the frets it passes), on the UPRIGHT smoothly. On a MONO track
every overlapping note is a slur already.

What it is not. No string-to-string coupling beyond the struck string driving the open ones (two strings sounding
do not exchange energy); no nonlinear string (no pitch glide at a hard pluck, no phantom partials); no fret buzz unless
a model asks for it (section 10); no harmonics but on the model of them (HARMONICS); a vibrato is the pitch bend (every mode turned
faster). The body's response is static (each partial's level), its modes are three to six, not the hundreds a
top has.

It costs what the piano costs or less: a note is 2 x 128 partial modes at most (fewer as they pass 18 kHz or 0.44 of
the sample rate), up to 24 sympathetic and 6 body modes, pruned as they die. Natively, 10 to 27 ns a sample a voice
by key (`build/guitar_probe cost`); in the wasm, section 6.

## 2. The references

Six sets, each read by `tools/guitar_measure.mjs` (found by their kind and layout under the references' folder):

| | what | notes | levels |
|---|---|---|---|
| REF NYLON | a classical guitar, anechoic, every fret of every string, pp mf ff | 332 | real: the dynamics' levels kept |
| REF STEEL | a flat-top steel-string, one note a minor third, one level, cut short | 15 | one level |
| REF ELECTRIC | a solid body through its bridge pickup, direct, each string named, soft and normal | 114 | normalised: no level |
| REF BASS | an electric bass, fingered, direct, four dynamics, two takes a note | 592 | real |
| REF PICKED BASS | another electric bass, picked, one note a semitone E1 to E2 | 13 | normalised: no level |
| REF UPRIGHT | a double bass in fifths (C1 G1 D2 A2), plucked, p m f, up to four takes, notes to 12 s | 129 | real |

Which basses. The references hold a second fingered electric bass (one octave, one level, normalised: "of little use"
in the references' notes) beside REF BASS (four dynamics, every semitone, its levels real): REF BASS is the better
measurement and BASS is fitted to it. The picked recordings are of that second bass, not REF BASS's, so PICKED BASS is
fitted on its own notes (fitting only its pluck on BASS's strings was tried and the judge rejected it: held-out loss
17.11 to 20.72, section 4). Both electric basses are recorded direct: they are modelled as strings into a pickup, as
ELECTRIC is. REF UPRIGHT is microphoned: a body radiating, as NYLON. A second double bass set (14 notes a minor third
apart, four dynamics, 2 to 5 s) is shorter and its low pitches doubtful in the references' notes; it is not used. There
is no fretless bass and no slapped or thumbed bass in the references (the fingered bass has ghost and staccato notes,
no slap): none is modelled.

REF NYLON is the reference the README calls anechoic with its levels real. Its notes come in runs (a string's frets
one after the other); the runs are cut at their onsets, onsets more than 22 dB under the file's loudest are the
room's and the player's noises. REF NYLON is tuned flat: 20 to 45 cents under A440 (the measure looks for its notes
within 50 cents of 45 cents flat). The string of a REF STEEL note is a guess (first position); REF ELECTRIC and
REF NYLON name theirs.

What each note gives (`analyseNote`): f1 and its cents, B (fitted to the partials' frequencies), and for each of the
first 40 partials to 10 kHz: its frequency, its level at the pluck, a two-decay fit (fast and slow rates, the slow
one's level against the fast's), how long it stays above the floor, its peak in the first 80 ms; the knock (the first
150 ms between the partials, third-octave bands 50 Hz to 2 kHz); and the body's low spectrum between the partials,
24 points an octave from 60 to 700 Hz.

What REF NYLON says (the measurements, `tools/guitar/targets/nylon.json`):

- **B**, over `2^(fret/6)`: 3e-5 on the low E, 2 to 4e-5 on A and D, 1.2e-4 on the G (a thick plain nylon string),
  6.5e-5 on B and 4e-5 on the top E.
- **Level**: pp, mf and ff peak at about -31, -22 and -16 dB on the low strings, -41, -29 and -20 on the top E.
- **Decay**: the early rate is 2 to 6 a second (amplitude, 1/s) under 1 kHz, rising to about 30 at 5 kHz; the late
  rate 0.5 to 2 under 1 kHz. A low E's fundamental is weak, 20 dB under its third and fifth partials.
- **The knock**: peaks near 100 Hz (the air), 200 to 250 Hz and 400 Hz (the top), 25 to 40 dB under the note.

What the basses say (`tools/guitar/targets/bass.json`, `upright.json`):

- **The low E is there.** REF BASS's E1 (41 Hz): the fundamental 4 to 6 dB under the loudest partial, its first line
  4.4 s above the floor (the recordings are 5 s). B, measured, not assumed: over `2^(fret/6)`, 1.3e-4 on the E string,
  1.1e-4 on A, 4.5e-5 on D, 3.4e-5 on G (the median of every note's fitted B); a low B1 to D#2 on the E string reads
  1.9e-4 to 2.5e-4. REF PICKED BASS: 8.8e-5 and 7.9e-5 on E and A.
- **The double bass's fundamental is weak**: 20 to 33 dB under its loudest partial at C1 to G1 (the body radiates
  little under its air mode near 65 Hz). Its decay is two-stage: early rates 15 to 40 a second on the low notes'
  fundamentals, then a tail to 5 to 9 s. B 2e-4 and 1.5e-4 on C and G, 2e-5 on D and A.

## 3. The fit

`tools/guitar_fit.mjs`. A note's linear parts are read off the recordings and solved, not searched:

- **A. Stiffness.** `B0` a string: the median of every note's B over `2^(fret/6)`.
- **D. The polarisations' shares** (first, the decays need them): each partial's late line (from 1 s) drawn back to
  the pluck gives the slow mode's share; `R(f)` the medians a sixth of an octave apart, smoothed.
- **B. Losses.** Each partial's early rate (over its first 0.3 s, which is `phi_f sigma_v + phi_s sigma_h` with the
  shares from D) and its late rate (from 1 s to 3 s, `sigma_h`) against the model's form: per string `a, b, c`, one
  shared `G(f)` (49 points, second differences penalised, zero over 3 kHz where the string's own `c f^2` takes over),
  per string `w` (0.6 to 1.6) and `hG`, by bounded least squares, the partials weighed by their level (full within
  20 dB of the note's loudest, none at 40 dB under: a partial in a comb's notch is noise) and robustly (Huber).
- **C. The pluck.** Each partial's peak, less the comb and the release's low-pass, is the note's level plus `H(f)`:
  `H` (217 points from 25 Hz, smoothed) and each note's level by least squares inside a simplex over the pluck's
  place, the corners for pp, mf and ff (and the pickup's place). A dynamic not recorded keeps the literature's corner
  against the nearest recorded one; a corner is at least 60 Hz (pass one: 500, which held the basses' pp too bright).
  The levels' medians by dynamic and string are `lev` and `gain`. The electric's coil is the engine's own: H is what is
  left.
- **V. The levels by rendering** (pass two, sets with real levels): each dynamic's level, then each string's gain,
  moved by the render's rms over its first half second against the recording's, three rounds (C's levels come from the
  partials' first 80 ms, which a note's loudness follows only roughly).
- **L. Loudness** (pass two): the levels moved together so the median mf note's rms is -26 dB (a recording's absolute
  level is its microphone's and its gain's, or a normaliser's); the preset's trim in `tools/levels.json` sets the
  loudness.
- **F. The pluck's noise** (pass two). The first 80 ms measured in octave bands (125 Hz to 8 kHz) in three windows (0
  to 15, 15 to 40, 40 to 80 ms) from a finer onset (`burstOf`). The bands' levels, their dynamics and the fall are moved
  by rendering, twelve rounds, against the knock's measure under 3 kHz and the first window above; the rise multiplier
  `riseK` first, from the excess at 4 and 8 kHz.
- **E. The body's modes.** The three loudest peaks of the low spectrum between the partials, a third of an octave
  apart at least; then their levels set by rendering (four rounds: the knock's band at each mode against the
  recordings', at most -6 dB under the note: louder, a mode swamps the partials near it).

**The judge.** Every recorded note, fitted and held out, is rendered by `build/guitar_probe` (Guitar.cpp itself,
compiled with GUITAR_FIT so a table can be read from a file) at its string and fret and its dynamic's velocity, with
the literature's tables (before) and the fitted ones (after), measured by the same `analyseNote`, and scored:

    total = spectrum + decay + 0.5 partials + 0.3 knock + 0.3 attack + 0.5 level

- spectrum: the mean |difference| of the partials' peaks, after the note's median offset, weighed by level as in B;
- decay: each partial's level at 0.25, 1 and 3 s against its start (the two-decay fits), the mean |difference| (dB);
- partials: the partials' frequencies against f1 (cents, to the 16th): the inharmonicity;
- knock: the third-octave bands of the first 150 ms between the partials against the note's peak (dB);
- attack (pass two): the octave bands of the first two windows of the first 80 ms, against the note's peak (dB);
- level: the note's level (rms over 0.5 s) against the recordings', after the set's median offset (dB; not for a set
  with one level or none).

`--judge --base DIR` judges against another set of fits (pass two judged each step against the one before);
`--stage burst|pluck|levels|dyn|loud` runs one stage over the current fit (a stage's result must be judged again
before it ships, except loud's, a level move only).

**Held out**: every fifth note of each string and dynamic, in key order, from the second: never fitted, only scored.
The original fitter accepted a fit only when the total loss fell on both sets. The header kept the literature values for rejected fits. Use the current table generator described above to retain subsequent calibrations.

## 4. The results

Each instrument, every recorded note rendered and scored (section 3), 2026-12-16. Loss: total / spectrum (dB) / decay
(dB) / partials (cents) / knock (dB) / level (dB; 0 where the set has no level).

| | notes fitted / held | fitted, before | fitted, after | held out, before | held out, after |
|---|---|---|---|---|---|
| NYLON | 263 / 69 | 35.98 / 10.30 / 10.65 / 7.94 / 29.6 / 4.34 | 34.41 / 9.75 / 10.70 / 5.88 / 28.0 / 5.28 | 36.91 / 10.59 / 10.68 / 9.34 / 28.6 / 4.78 | **32.98** / 9.09 / 9.83 / 6.64 / 26.8 / 5.39 |
| STEEL | 10 / 5 | 35.08 / 8.05 / 15.64 / 4.38 / 30.7 | 22.60 / 6.80 / 6.50 / 3.08 / 25.9 | 33.91 / 8.89 / 15.11 / 3.05 / 28.0 | **25.91** / 8.78 / 8.72 / 2.27 / 24.2 |
| ELECTRIC | 87 / 27 | 31.14 / 9.03 / 10.66 / 5.38 / 29.2 | 19.97 / 6.33 / 5.30 / 0.55 / 26.9 | 30.36 / 8.74 / 10.77 / 5.33 / 27.3 | **20.48** / 6.42 / 6.28 / 0.63 / 24.9 |
| BASS | 472 / 120 | 29.99 / 11.30 / 8.69 / 5.55 / 19.4 / 2.81 | 23.37 / 6.91 / 6.87 / 2.78 / 18.1 / 5.56 | 29.13 / 11.01 / 8.29 / 5.51 / 19.0 / 2.76 | **25.04** / 6.87 / 8.64 / 2.90 / 17.8 / 5.50 |
| PICKED BASS | 10 / 3 | 16.20 / 4.98 / 7.85 / 2.94 / 6.4 | 14.75 / 4.62 / 7.21 / 2.61 / 5.4 | 17.11 / 5.52 / 8.09 / 3.28 / 6.2 | **15.20** / 5.11 / 6.99 / 3.18 / 5.0 |
| UPRIGHT | 100 / 29 | 36.77 / 8.13 / 14.91 / 10.43 / 23.3 / 3.05 | 33.13 / 7.54 / 12.18 / 10.20 / 21.7 / 3.59 | 36.14 / 9.61 / 13.65 / 8.66 / 21.5 / 4.21 | **33.72** / 9.54 / 11.58 / 9.42 / 20.3 / 3.61 |

All six accepted: every one ships its fit (`GuitarTables.h` says which and when). What they fitted, in short:

- NYLON: the pluck 0.17 m from the bridge (a thumb or finger over the sound hole's bridge side), corners 1.3, 2.2 and
  5.0 kHz for pp, mf, ff; body modes 104, 240 and 416 Hz; B0 as measured (the G string's 1.2e-4 is the stiff one).
- STEEL: 0.13 m, 2.6 to 6.3 kHz; modes 98, 175, 233 Hz. Two of the three modes at the -6 dB cap, `w` on its rails:
  15 notes cannot hold this many numbers up.
- ELECTRIC: 0.11 m, 1.0 to 4.0 kHz, its pickup 41 mm from the bridge (a bridge pickup). The partials' spread to 0.6
  cents: the inharmonicity fits best of all.
- BASS: 0.154 m, 0.75 to 2.7 kHz (fingers), its pickup 0.10 m from the bridge, at the range's end: the fit wants it
  further, a neck pickup's place, or a blend.
- PICKED BASS: 0.081 m, 1.5 to 5.1 kHz (a pick's harder, nearer pluck), its pickup 0.10 m.
- UPRIGHT: 0.26 m (a finger's pluck far along the string), 0.5 to 1.2 kHz (soft and wide); body modes 65, 107 and
  156 Hz; strong bridge losses (G up to 3.5): the fast first fall.

The level got worse where it is scored (NYLON 4.8 to 5.4 dB on the held-out notes, BASS 2.8 to 5.5): a note's level is
the fit's per-string gain and its dynamic's level, and the spread of the recordings' levels within a dynamic is wider
than the literature's single number caught by luck. The knock improved everywhere but is still 17 to 28 dB off: the
recordings' knock is mostly the finger and the room, which the model does not have (section 5).

## 4b. Pass two (2026-12-16)

Each step judged against the one before (`--judge --base`), with the attack term added to the loss, so the numbers
here are not pass one's table's. Held out, pass one's fit to now:

| | pass one | the attack | levels | brightness | UPRIGHT's low end | ties | now |
|---|---|---|---|---|---|---|---|
| NYLON | 35.20 | 29.20 | 28.44 | 28.37 | | | **28.37** |
| STEEL | 27.13 | 21.45 | (loudness only) | | | 20.61 | **20.61** |
| ELECTRIC | 22.49 | 17.76 | (loudness only) | | | | **17.76** |
| BASS | 26.83 | 21.94 | 19.77 | 18.20 | | | **18.20** |
| PICKED BASS | 16.50 | 15.61 | (loudness only) | | | 15.37 | **15.37** |
| UPRIGHT | 35.27 | 34.29 | rejected (34.50) | | 34.07 | | **34.07** |

- **The attack** (section 1.4's noise; stage F): the knock term fell on every model (NYLON 26.8 to 9.2 dB, STEEL 24.2
  to 6.3, ELECTRIC 25.3 to 11.9, BASS 18.2 to 8.4, UPRIGHT 20.3 to 16.6). The demodulated residual (the recording less
  its fitted partials) was tried first and abandoned: on renders it was dominated by the demodulation's own leakage.
  Uncapped, UPRIGHT's noise rose to 0 dB and 60 ms and its held-out notes got worse: capped at 20 dB under the note
  and 30 ms. No fret buzz: nothing in the measures asks for it. Body modes beyond three: not tried.
- **Levels** (stages V and L): NYLON's level term 5.40 to 3.81 dB, BASS's 5.52 to 1.20. The recordings' ff is 0.9 dB
  over their mf on the fingered bass (and 5.0 on NYLON, 5.9 on UPRIGHT), and BASS now does the same: its ff is brighter,
  hardly louder. NYLON's D string had come out 9.5 dB under by C's levels; the trim (+15.1) was the leveller's C3
  sitting near it. Rejected: the levels' rest put into H at each note's fundamental (NYLON 28.44 to 28.55).
- **Brightness by velocity**, measured (partials 1 to 12, the median slope against mf): BASS -3.1 dB an octave at pp,
  +3.2 at ff; NYLON -0.5, +0.9; UPRIGHT -2.2, +1.5. With the corner's floor at 60 Hz BASS's centroid goes 141, 183,
  184 Hz pp, mf, ff (was 156, 160, 161).
- **UPRIGHT's low end**: H began at 50 Hz and C1 to G1 took its first point; from 25 Hz the fundamentals of C1, D#1, B1
  are 24, 20, 14 dB under the loudest partial (the recordings 33, 29, 13; were 24, 15, 23).
- **The pickup** (BASS): with the place free from 1 to 25 cm, the pluck's fit is best at 2 cm (held out 7.0 dB), 10 to
  13 cm next (8.3), and worse beyond (16 cm 10.4, 20 cm 8.7): pass one's "at its bound, wants further" does not hold.
  Two pickups blended (4 or 6 cm with 15, 17 or 20 cm, equal or half) are worse still (9.4 to 10.7). The pickup stays
  at 10 cm; that 2 cm fits best says the recordings' comb is not seen in the partials measured, not that the pickup
  is there.
- **Ties** (the small sets): STEEL's polarisations (R, polCents) are NYLON's, PICKED's are BASS's (in each fitted
  JSON's `tied`). Tying the bridge's loss shape (G, hG, w) or, on PICKED, the strings' losses was rejected.
- **Articulations** (section 1, a string is one voice; DECAY's palm mute): engine behaviour, judged by the playing
  checks (section 6), not by the recordings (none has them).

## 5. What is wrong

Most serious first (after pass two).

1. **UPRIGHT** is still the worst (34.07): its decay term 11.1 dB held out, its partials 9.4 cents. Its low strings'
   B is the median of noisy estimates (C1's measures range 7e-6 to 1e-3); the two-stage decay string by string and the
   low strings' B from longer windows were not done. Its fundamentals at C1 and D#1 are still 9 dB too strong.
2. **The attack** is still the largest term after the spectrum and decay on NYLON and ELECTRIC (knock 9 to 12 dB,
   attack 6 to 7): the noise is one shape a model, its level by dynamic; a finger's flesh against a nail, a pick's
   angle, are not told apart. Only an ear can say whether it sounds plucked.
3. **NYLON's G chord reaches the engine's limiter** at ff (0.845): G2, G3 and G#3 sit on the body's resonances and
   the model has them 4 to 5 dB louder against their neighbours than the recordings do (C's H is the partials' first
   80 ms; a resonance rings on).
4. **The small sets.** STEEL rests on 10 notes of one level, PICKED BASS on 10: their dynamics, STEEL's bridge losses
   (w at its rails) and anything judged on 5 and 3 held-out notes are unconstrained; picking the ties on those notes
   is a little fitting to them.
5. **BASS's velocity**: its ff is as loud as its mf (as recorded); a player may want more. Its pp corner (64 Hz) is
   at the new floor's edge.
6. Not modelled: fret buzz, the upright's string against the fingerboard, slaps, harmonics, a hammer-on's own knock.

## 6. Playing it

`tests/guitar-model.test.mjs`, through the wasm engine, with the shipped tables (2026-12-16, all pass):

| | range | worst tuning | after the note off (0.8 s) | DC | cost (wasm, ns a sample a voice) |
|---|---|---|---|---|---|
| NYLON | E2 to E6 | 0.83 cents | -262 dB | none | 72 |
| STEEL | E2 to E6 | 0.17 | -253 | none | 65 |
| ELECTRIC | E2 to E6 | 0.13 | -261 | none | 71 |
| BASS | E1 to G4 | 0.14 | -204 | none | 68 |
| PICKED BASS | E1 to G4 | 0.15 | -226 | none | 71 |
| UPRIGHT | C1 to C4 | 0.40 | -178 | none | 85 |

MODEL GRAND costs 157 on the same machine, so a guitar voice is under half a piano's. No click at the note off: 108
releases (early, in the attack, late), the sharpest corner 1 dB, the most highs 3.2 dB. pp, mf and ff are louder in
turn on every model (NYLON -27.7, -17.7, -12.1 dB). A repeated note differs from the one before by -14 to -35 dB.
Six strings at once stay under full scale (NYLON's G chord reaches the engine's limiter, 0.845; its E chord 0.646).
Articulations (pass two, NYLON, ELECTRIC, BASS): a re-pluck on the string sounding leaves its old note 28 to 38 dB
down 0.2 s later, a note on another string leaves it within 1.2 dB; a hammer-on lands in tune with an attack 4 to 9 dB
under a pluck's; a palm mute (DECAY 0) is 25 to 45 dB under the open note 0.5 s in, darker; NYLON's slide passes the
frets (16 of 19 frames on one), UPRIGHT's is smooth.
NECK moves E4 from the open string to a fretted one, darker (524 to 377 Hz centroid).

E1 on the BASS, rendered: the fundamental is the loudest partial at 0.1 s, down 4.5 dB at 1.6 s (it rings). On the
UPRIGHT, C1's fundamental is 24 dB under its loudest partial (the recordings: 33; section 4b).

## 7. Listen for

- Does a nylon note sound plucked by a finger, or struck? The attack is the release's low-pass, the knock and a
  fitted noise burst.
- The strummed chords: six strings 30 to 75 ms apart, each its own note; a string struck again stops its old note.
- The pluck's noise (pass two): finger, nail, pick? Too loud, too long, or a hiss?
- The hammer-ons and pull-offs, the slide by frets, the palm mute (articulations.wav).
- The open strings ringing (passage d): the beating between them, and SYMPATHY's ring after.
- The electric: thin by the bridge, as recorded. Is it clean as a DI is, or dull? No amplifier is the brief; every
  electric sound people know has one.
- The bass: fingered, round? Its low E's fundamental against its second partial. The picked bass's attack.
- The upright: the quick fall then the long ring, the thump of the pluck (which has no noise here: does it sound
  plucked, or struck by a soft mallet?).

## 8. The plucked lab (December 2026)

This fitting workflow superseded the one in sections 3 and 4. It added HARP, UKULELE, BANJO, SITAR, MANDOLIN, OUD, KOTO and DULCIMER (hammered). The example uses the harp. Run each step separately with the reference data available.

```sh
cd tools/pluck
python3 fit.py harp       # Add --on to start from the saved fit.
python3 look.py harp      # Compare bands, time, pitch and velocity.
python3 listen.py harp    # Open build/listen/index.html after generation.
```

To update the stored fit, run `python3 ship.py harp` in that directory. The candidate must improve the held-out notes. `python3 even.py --fix harp` adjusts levels across keys. `python3 table.py` regenerates `GuitarTables.h` and `StruckTables.h` from the fitted data.

**Estimated from the recordings.** The solver measures partials, estimates stiffness and loss, fits the pluck and response
and constructs up to 80 modes. Priors, loss floors and fixed settings survive some fits. A derived instrument can inherit a donor's losses.
**Searched.** Depending on the writer revision, the search adjusts corners, noise, damping, tilt, loss scales, polarization,
contact, sympathy and pluck position. **Judged** by
`lab.compare`: the mean |dB| between two notes in ear-wide bands and moments (E), their levels taken out, and its parts:
the attack, the middle, the tail, the envelope, the balance. Two recorded notes a key apart differ by 5.3 to 5.5 dB (the
harp's 4.2), so a model near 5 is as far from its recording as the next key is. Every fifth note is held out.

**New in the model**, each a part any of them can use: courses (two or three strings a key, a few cents apart, or an octave), a
string a key (harp, koto, dulcimer: no frets, and the strings an octave, a twelfth and a fifth away answer), an earlier **wrapped bridge**
(`feed`: disabled in all retained profiles, superseded on sitar by the contact in section 10), a hammer instead of a pluck
(`struck`), tension glide, a string's own level up its neck (`gainUp`), a pluck's blur over a finger's width.

**No string rings for ever.** Where the recordings hold nothing (a wound string over 4 kHz) the measured loss could come out
as nothing. `fit.floor` applies design minima to the constant and linear terms in each string’s loss.

MANDOLIN, OUD, KOTO and DULCIMER started as estimates using relatives. Only mandolin retains that design here.
It uses calculated stiffness, a scaled steel guitar body and a six-parameter adjustment against two FluidR3 zones.
Set `STELLATE_REF` to the local directory containing the `guitars` and `drums` collections. The current reader excludes installed libraries. The following comparisons describe historical fits.

**OUD and KOTO.** On 22 December 2026 the owner said the oud had lost its depth and the koto had a little too much attack; both were then
fitted by `fit.py` to the sampler library that comes with GarageBand, where it is installed (`model_lab/heard.py`; read where it lies, never copied). On
notes held out: the oud 7.6 to 5.6, the koto 8.7 to 5.0. The oud has its low bowl back (under 200 Hz 1 dB under the whole, recorded 2, before 6) and rings
0.69 s to 20 dB down (recorded 0.65, before 0.52); 400 to 800 Hz is still 7 dB short. The koto's pluck stands 2.7 dB over its ring (recorded 4.3, before 6.8), and
it now rings longer than the recordings, 0.96 s against 0.59. `derive.py oud koto` would put the worked-out ones back. The later fit superseded the derived version.

**DULCIMER.** The same day the lab used 80 notes of a hammered dulcimer in that library, 14 pitches at three strengths, most twice, at their own levels and
rung out. `struck=1` in `instruments.py` has the solver take the partials as a hammer leaves them (no 1 / k, as `Guitar.cpp` plays them), and `tilts=True` lets
the losses lean from the low strings to the high in the search. On notes held out: 11.0 to 5.3. It rings 0.77 s to 20 dB down (recorded 1.21, before
0.44). Still wrong: above key 78 the strings that answer below the note are missing (150 to 400 Hz, some 40 dB under after half a second), and the top strings
stay bright too long (3.2 to 7 kHz, 8 to 12 dB over after 0.4 s).

For the two patches that drive a tape stage, see [the render comparison](#the-two-driven-guitars).

## 9. Struck skins, bars and bronze

`Struck.h` is one struck thing: up to 64 modes with a size for each of three strokes (the rim, the open skin, the middle),
bands of noise for what lies too close to tell apart (a cymbal's wash, wires, seeds, jingles), and a skin's tension, sharp at a
hard blow. PHYS plays the hand drums and small percussion, the acoustic kit the rest. `tools/pluck/drumfit.py NAME` fits one:
modes by ESPRIT in bands, sizes by least squares, the noise bands from what is left, the blow searched. A glide is believed only
where steady modes fit better with it taken out, the strokes measured are the ones most like the others, and the mains' hum is
taken out of the tabla's recordings. `settle.py` brings the strokes and dynamics to what a keyboard is worth.

What the numbers rest on: the kit's recordings are close and room microphones on whole drums, not dry pieces, so each has its
room in it; ride, crash, triangle, claves and tambourine have three to six strokes and none held out. The open hat has two, at one
dynamic: its first fit was to strokes that are 27 to 30 dB down after an eighth of a second, a hat that is shut, and it rang at
328 Hz. How it changes with velocity is therefore the blow's corners as fitted, not measured.  The brush snare has
no recording and keeps its older voice.

E on the held-out notes, dB, lower is nearer, before and now on the same recordings (the hand drums as they were, each at the DAMP
that suited it best). The held-out notes also chose between one fit and the next, so the last few tenths flatter a little:

| strings | fitted / held | before | now |
|---|---|---|---|
| NYLON | 88 / 22 | 8.31 | 6.61 |
| STEEL | 12 / 3 | 6.66 | 5.57 |
| ELECTRIC | 88 / 22 | 6.28 | 5.09 |
| BASS | 88 / 22 | 5.32 | 4.51 |
| PICKED | 10 / 3 | 5.65 | 4.61 |
| UPRIGHT | 88 / 22 | 7.53 | 5.77 |
| HARP | 36 / 9 | new | 6.01 |
| UKULELE | 10 / 3 | new | 4.93 |
| BANJO | 47 / 12 | new | 5.92 |
| SITAR (early open fit, before the mixed 57 / 14 fit) | 21 / 5 | new | 5.03 |

| struck | fitted / held | before | now |
|---|---|---|---|
| CONGA | 8 / 2 | 14.94 | 4.30 |
| BONGO | 10 / 2 | 15.97 | 5.04 |
| DAYAN | 78 / 24 | 16.70 | 6.04 |
| BAYAN | 52 / 16 | 19.30 | 5.08 |
| DJEMBE | 9 / 3 | 20.64 | 5.49 |
| DARBUKA | 9 / 3 | new | 5.53 |
| FRAME | 6 / 2 | 25.86 | 5.72 |
| CAJON | 10 / 2 | new | 4.69 |
| TIMPANI | 5 / 1 | new | 5.33 |
| TAMBOURINE | 3 / 0 (judged on the fitted ones) | 11.35 | 4.60 |
| SHAKER | 3 / 1 | 13.56 | 4.96 |
| CLAVES | 3 / 0 (judged on the fitted ones) | new | 6.69 |
| WOODBLOCK | 5 / 2 | new | 7.40 |
| COWBELL | 6 / 1 | new | 5.00 |
| TRIANGLE | 3 / 0 (judged on the fitted ones) | new | 5.01 |
| JAZZKICK | 12 / 4 | 10.12 | 2.88 |
| ROOMKICK | 6 / 2 | 14.21 | 4.33 |
| JAZZSNARE | 52 / 16 | 9.00 | 4.09 |
| ROOMSNARE | 8 / 2 | 10.22 | 4.14 |
| SIDESTICK | 12 / 4 | 18.56 | 3.85 |
| JAZZTOM | 24 / 8 | 19.47 | 4.26 |
| FLOORTOM | 21 / 7 | 19.56 | 4.84 |
| CLOSEDHAT | 6 / 2 | 18.31 | 3.86 |
| OPENHAT | 2 / 0 (judged on the fitted ones) | - | 3.47 |
| RIDE | 6 / 0 (judged on the fitted ones) | 8.83 | 4.04 |
| CRASH | 6 / 0 (judged on the fitted ones) | 12.41 | 4.79 |

The original study also compared the models against short ROM samples before the koto and dulcimer refits. MANDOLIN 5.3 (2 notes), KOTO 5.5 (1 note, its first 0.35 s), DULCIMER 8.9 (3 notes).

## 10. What a string touches, and seven more instruments (December 2026)

MUTED, HARMONICS, FRETLESS, SLAP, POP and SHAMISEN are models 14 to 19; SITAR was fitted again. The first five were measured from
GarageBand recordings. SITAR combined GarageBand and Discord GM. The direct fits held out every fifth note. SHAMISEN used donors and three ROM zones.

**The one-sided contact** (`src/stellate88/OneSided.h`, `tests/one-sided.cpp`) is one small part: a thing that swings, and something
near it that can push it but never hold it. It keeps the root of twice the energy it holds, so it cannot add any, at any stiffness,
and needs one division a sample and no search. Measured on a string of 40 modes: no energy added, what is given and what is lost
agree to 1 %, an octave's level the same at 48 and 192 kHz within 0.43 dB, nothing over the last partial (-85 dB). It cannot fold,
because all it does is set the string's own modes ringing.

It is meant for more than strings. To hang a **loose screw** on a model, read the place and speed of the part it sits on, call
`push(place, speed, take)`, and take the push off the speed there. `take` is one over the mass; for a set of modes, the sum of
shape squared over mass. A screw with a weight of its own is the same, given the distance between the two.

In the guitar a model asks for it with `buzz`: the string's swing in mm, the kind (1 frets, 2 a bare board, 3 a flat bridge, 4 one edge by
the nut), the gap in mm, how far along it reaches, its loss, its softness in ms. At most four points along the string.
A string that touches keeps its modes as true swing in mm; once nothing is in reach it becomes an ordinary note and costs the same as one.

**Where it earned its place, and where it did not:**

| instrument | with the contact | without | in use |
|---|---|---|---|
| SITAR | 6.1 | 5.7 (the bridge as it was before: 6.3) | with |
| FRETLESS | 4.2 | 4.3 | without |
| SLAP | 7.4 | 6.9 | without |
| POP | 6.1 | 5.8 | without in this trial, with a later hand-set fret obstacle in the shipped table |

(E in dB on the held-out notes, as section 8; nearer 0 is better.) The sitar keeps it for what the average does not show. In the recordings the share
of the sound over 1 kHz climbs by 4 to 6 dB for half a second after the pluck. With the contact it climbs by 3 to 4 dB; without, it falls.
Left to itself the search lifts the string clear of the bridge, so `touch='held'` keeps the five numbers near where they were set.
On the basses the recorded share only falls, softly played or hard, and the pluck's measured corners already hold the frets' clack.
In those trials contact cost two to three times as much and came no nearer. The later setup also raises the hard corner 12% on SLAP and POP and sets DULCIMER’s to 2,200 Hz.

**Past the last fret** there is nothing to measure. A note up there is now the last fret's on an instrument so much smaller,
its string, pluck, pickup and losses with it. Before, the hand and the pickup fell off the string's end: FINGER BASS was silent at key 108.

**Their numbers.**

- MUTED: 101 recorded notes, most a third to a half of a second long. 6.3 on the held-out ones. Its low strings fall faster than the
  recorded ones do (4 dB each 50 ms against 1.5) and then do not stop as short.
- HARMONICS: 17 notes only, keys 50 to 77, three held out: 6.7. The strings are half as long and an octave up.
- FRETLESS 4.4, SLAP 6.9, POP 6.0. The recordings of POP, FRETLESS and MUTED grow no brighter from soft to hard, POP's darker: the players
  or the makers levelled them. The models' corners were set to rise with the velocity all the same (costs 0.0 to 0.2 dB).
- SHAMISEN has nylon guitar losses and a smaller banjo body. Its silk strings are tuned C3 F3 C4. Its lowest string
  passes the edge at the nut (the sawari). Eight numbers were set against the machine's own three short samples: 8.2.

**Overdriven guitar and Distortion guitar.** Both feed the same clean electric model into one tape stage per track.
The strings of a chord drive it together. Distortion uses a harder pick, moves the pickup a little nearer the neck
and sends more signal to tape. The last note's velocity also controls the output level.
The old amplifier settings had no effect in release 1154. X now increases tape drive from its factory setting.
See [the measurements and source history](#the-two-driven-guitars) for the settings that changed the sound
and the ones whose origins are still uncertain.

## Sources

- Bilbao, S., Ducceschi, M., Zama, F. (2023). Explicit exactly energy-conserving methods for Hamiltonian systems. J. Comput. Phys. [Page 6, equations 27a–c](https://www.sciencedirect.com/science/article/pii/S0021999122007604/pdf#page=6).
- van Walstijn, M., Bridges, J. (2016). Simulation of distributed contact in string instruments: a modal expansion approach. EUSIPCO. [Page 1024](https://www.eurasip.org/Proceedings/Eusipco/Eusipco2016/papers/1570254783.pdf#page=2).
- J. Woodhouse, "On the synthesis of guitar plucks", Acta Acustica united with Acustica 90 (2004) 928-944; and
  "Plucked guitar transients: comparison of measurements and synthesis", the same, 945-965. The model: string modes
  through the body's admittance, two polarisations.
- G. Weinreich, "Coupled piano strings", J. Acoust. Soc. Am. 62 (1977) 1474-1484. The double decay.
- N. H. Fletcher and T. D. Rossing, The Physics of Musical Instruments, 2nd ed., Springer 1998, chapters 2 and 9.
  The plucked string's spectrum, the guitar's body.
- H. Fletcher, "Normal vibration frequencies of a stiff piano string", J. Acoust. Soc. Am. 36 (1964) 203-209. [Page 204, equation 2](https://physics.byu.edu/docs/publication/1501#page=2) gives the stiffness relation.
- C. Valette and C. Cuesta, Mécanique de la corde vibrante, Hermès 1993. The string's losses by frequency.
- O. Christensen and B. B. Vistisen, "Simple model for low-frequency guitar function", J. Acoust. Soc. Am. 68 (1980)
  758-766. The air and the top's first modes.
- M. Pavlidou, A Physical Model of the String-Finger Interaction on the Classical Guitar, PhD thesis, Cardiff 1997.
  The release.
- V. Välimäki, J. Huopaniemi, M. Karjalainen and Z. Jánosy, "Physical modeling of plucked string instruments with
  application to real-time sound synthesis", J. Audio Eng. Soc. 44 (1996) 331-353. The pluck and the body by filters.
- A. Askenfelt, "Eigenmodes and tone quality of the double bass", STL-QPSR 23 (1982) 4, 149-174. The double bass's
  body modes.
- R. C. Paiva, J. Pakarinen and V. Välimäki, "Acoustics and modeling of pickups", J. Audio Eng. Soc. 60 (2012)
  768-782. The pickup's comb and its coil.

## Nylon guitar performance fit · December 2026

The current modal nylon body bypasses this correction at [Guitar.cpp line 427](../src/stellate88/Guitar.cpp#L427). The additional nylon voicing in Guitar.cpp was estimated from nine Archive.org recordings. Mark Bodino's [Classical Guitar Works](https://archive.org/details/pandacd-5135-classical-guitar-works) carries [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Johannes Henkel's [Sor, Variations on a Theme by Mozart, Op. 9](https://archive.org/details/FernandoSorVariationsOnAThemeByMozartOp.9) carries [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The local files were decoded for analysis. Only aggregate parameters and measurements of the synthesized model are stored in the engine and fit tools.

Seven performances yielded 653 candidate plucks. Bodino's Canarios and Henkel's finale contributed 157 more for testing. A detector measures new spectral energy at each attack, rejects strong competing harmonics and estimates the fundamental. Each pitch neighborhood pools track medians with equal weight. The 64 ms measurement windows start 104 ms apart. The fit constrains pluck position, hardness, body coupling, free string loss and the relative amplitudes of three groups of string modes. It interpolates across notes and respects explicit contact and hardness lanes.

Held-out mean absolute differences in dB across the pitch neighborhoods were as follows.

| Measurement relative to the initial fundamental | Previous | Fitted |
|---|---:|---:|
| Second partial | 9.103 | 4.880 |
| Third partial | 10.670 | 9.595 |
| Partials four through eight | 5.822 | 4.132 |
| Fundamental after 104 ms | 2.165 | 1.932 |

These recordings include microphone response, room sound and overlapping notes. Some detected peaks may be overtones. The two test tracks share performers with the fitting set. The results measure agreement with those sessions and do not establish perceptual realism or identify a particular string or finger.

Set `STELLATE_GUITAR` to the folder containing the files named by `tools/model_lab/guitar_references.json`. Use NumPy, SciPy and SoundFile. The baseline file holds isolated WASM measurements for the previous model and eight control perturbations. To collect a new baseline, pass sweep as the second argument to the probe with the desired starting engine, then substitute its directory for baseline.

```sh
mkdir -p /tmp/nylon-check
node tools/model_lab/nylon_probe.mjs /tmp/nylon-check
python tools/model_lab/fit_nylon.py baseline /tmp/nylon-check
python tools/model_lab/fit_nylon.py baseline
```

## The two driven guitars

The original preset (`b0020ba65`) says the **tone stack** was matched to produced loops of unknown origin.
The old AMP code (`2737d37db`, `AmpFx.cpp`) passes only p2, p3 and p4 to that stack. No surviving fit
script identifies other settings chosen from those loops. A later inventory labelled every nonzero setting
in both graphs alike, even the panel cables added in `c85d50587`. A render can tell us what plays.
It cannot tell us why someone chose a value.

The old insert was removed in `fbf13f76d`. Release 1154 still carried its six settings in a slot named
`amp`. [Graph.cpp](../src/stellate88/Graph.cpp#L45) reads that slot as a lab effect.
[UnitFx.cpp](../src/stellate88/UnitFx.cpp#L174) uses the lab defaults and reads only the settings assigned
in `config.cv`. That list was empty. Mix and output level work independently.

Run `node tools/pluck/check_drive.mjs` with release history available. It expands each original preset,
checks it against the factory render, changes one value per render and compares SHA-256 of the left
channel at 48 kHz. Keys 40, 52, 59 and 67 overlap at velocities 43, 88, 115 and 71. The factory hash
prefixes are `9dd45e12e4b7` and `99ac429f031a` in column order. “Same” means identical samples in this test.

| Release 1154 setting | Overdriven | Distortion | Result when changed separately |
|---|---|---|---|
| Old bass, middle, treble (p2–p4) | 42, 40, 11 | 74, 21, 10 | Same for each. Removed. |
| Old gain, master, cabinet (p1, p5, p6) | 64, 36, 1 | 83, 38, 2 | Same for each. Removed. |
| X cable to p1 | 25 | 25 | Same even with X raised. Rewired. |
| Pick, pickup position | 30, 77 | 60, 79 | Both change the sound. |
| Signal sent to tape | 2.5 | 4 | Changes the sound. |
| Effect level, velocity added to level | 0.5, 0.5 | 0.25, 0.75 | Both change the sound. The original patch sets level to one minus the velocity amount. |
| Wet mix, operator level, patch level | 100, 100, 90 | 100, 100, 90 | Each changes the sound. |
| Factory trim, GM trim in dB | 10.17, 6.6 | 10.42, 3.2 | Each changes its own render. GM replaces the factory trim. |
| Width, accent, envelope decay, sustain, release | 30, 50, 200, 100, 300 | same | Same for each. Ordinary patch defaults. |
| Pick and pickup cables | 1, 1 | 1, 1 | Both change the sound. Both slot offsets start at zero. |
| Reach, palm, fret, boost cables | 0.46, −0.45, 1, 0.35 | same | Same at zero. Each changes the sound with its control raised. |

**For a future fit to an openly licensed recording**, start with pick, pickup and send. They shape the sound
and arrived with the original presets. Their individual sources are unknown. None of the settings specifically
attributed to the loops could be heard. The [electric string table](../tools/pluck/fitted/electric.json) comes
from the direct guitar recordings listed in [Sound sources](SOUND-SOURCES.md#plucked-strings).
The old probes in `tools/pluck` measured the separate AMP insert. The examples in `listen.py` use earlier
insert presets with different values. No other factory voice or insert uses either set of six.

**Tape.** Selecting [the default stage](../ui/spl/libraries/labs/fuzzlab.spl#L71) explicitly gives the same
samples. Drive 37.5, tone 50, bite 54, touch 56, kind 7 (Tape), amount 0, lean 50, weight 100,
blend 100 and stage level 50 each changed both renders when varied. The other three stages are off.
Selecting the separate [Amp circuit](../src/stellate88/LabDrive.h#L63) changed both renders.
X now controls drive through address 0. A cable amount of 0.25 adds up to 25 points (12 dB) across
the knob's travel. At X = 0 the lab supplies its own default. Boost still controls output level.

**Table.** GM 29 and 30 use separate patches. Their [Room assignments](../ui/table/gm-room.json#L6)
both use [one Table guitar](../src/stellate88/table/OverdrivenGuitarParts.h#L7) built from Overdriven.
Its own controls differ. With keys 45 and 57 at velocities 60 and 112, zeroing each old p1–p6 or the
old X cable in that graph left the 0.8 second stereo hash at `56f005839358`. Zeroing send, mix, level,
velocity or any of the first five panel cables changed it. The Table player supplies half travel to the
string controls when there is no rack. The boost cable made no difference there.
