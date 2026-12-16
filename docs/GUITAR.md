# GUITAR: plucked strings by physical model, fitted to recordings

2026-12-15. The operator kind GUITAR (`src/stellate88/Guitar.cpp`, `Guitar.h`, its tables `GuitarTables.h`) plays a
guitar with no samples: strings, a pluck, a body or a pickup. Its MODEL is the instrument: NYLON (a classical
guitar), STEEL (a flat-top), ELECTRIC (a solid body, clean, no amplifier), BASS (an electric bass, fingered), PICKED
BASS (an electric bass played with a pick) and UPRIGHT (a double bass, plucked). Each has a factory patch, MODEL NYLON
GUITAR, MODEL STEEL GUITAR, MODEL ELECTRIC GUITAR, MODEL ELECTRIC BASS, MODEL PICKED BASS and MODEL UPRIGHT BASS, and
operator presets in `ui/spl/presets/ops/kinds.spl` (PICKED BASS and PLUCKED UPRIGHT among them). Each instrument's numbers were fitted to recordings of a real one
(section 4) and shipped only where the fit improved notes it was not fitted on (section 5).

    node tools/guitar_measure.mjs --set nylon|steel|electric|bass|picked|upright      measured (to the fit's cache)
    node tools/guitar_fit.mjs --model nylon --fit                      the fit, stage by stage (about a minute)
    node tools/guitar_fit.mjs --model nylon --judge                    every note rendered before and after, the loss
    node tools/guitar_fit.mjs --model nylon --write                    the header, if the judge accepted the fit
    node tools/guitar_fit.mjs --targets                                the measurements as numbers, tools/guitar/targets
    node tests/guitar-model.test.mjs                                   the playing checks (section 6), about 40 s

The recordings are measurement references only, outside the repository (the fit's cache and the references'
folder are on the machine that fits). What the repository keeps is numbers: `tools/guitar/targets/*.json`, each note's
measurements, and `tools/guitar/fitted/*.json`, each fit and its judgement. Nothing here can be judged by ear: the
numbers say where the model differs from a recording, and a listener still has to say whether it sounds like a guitar.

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
   an octave. The attack is a raised cosine over `1 / (2 pi fc)`, at least 0.15 ms: no first-sample step.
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
| DECAY | damp | every loss times 4 to 1/4: low is muted (a palm), high rings |
| BODY (NYLON, STEEL, UPRIGHT) | snap | the bridge's share of the losses (half to one and a half) and the knock's level |
| PICKUP (ELECTRIC, the two electric basses) | snap | where the pickup sits |
| SYMPATHY | cons | the other open strings ringing along |

What it is not. No string-to-string coupling beyond the struck string driving the open ones (two strings sounding
do not exchange energy); no nonlinear string (no pitch glide at a hard pluck, no phantom partials); no fret buzz,
slides, hammer-ons or string noise; no finger on the string while it sounds (a vibrato is the pitch bend: every mode
turned faster). The body's response is static (each partial's level), its modes are three to six, not the hundreds a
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
  `H` (193 points, smoothed) and each note's level by least squares inside a simplex over the pluck's place, the
  corners for pp, mf and ff (and the pickup's place). A dynamic not recorded keeps the literature's corner against
  the nearest recorded one; a corner is at least 500 Hz. The levels' medians by dynamic and string are `lev` and
  `gain`. The electric's coil is the engine's own: H is what is left. Last, the levels are moved together so mf is at
  -22 dB (a recording's absolute level is its microphone's and its gain's, or a normaliser's); the preset's trim in
  `tools/levels.json` sets the loudness.
- **E. The body's modes.** The three loudest peaks of the low spectrum between the partials, a third of an octave
  apart at least; then their levels set by rendering (four rounds: the knock's band at each mode against the
  recordings', at most -6 dB under the note: louder, a mode swamps the partials near it).

**The judge.** Every recorded note, fitted and held out, is rendered by `build/guitar_probe` (Guitar.cpp itself,
compiled with GUITAR_FIT so a table can be read from a file) at its string and fret and its dynamic's velocity, with
the literature's tables (before) and the fitted ones (after), measured by the same `analyseNote`, and scored:

    total = spectrum + decay + 0.5 partials + 0.3 knock + 0.5 level

- spectrum: the mean |difference| of the partials' peaks, after the note's median offset, weighed by level as in B;
- decay: each partial's level at 0.25, 1 and 3 s against its start (the two-decay fits), the mean |difference| (dB);
- partials: the partials' frequencies against f1 (cents, to the 16th): the inharmonicity;
- knock: the third-octave bands of the first 150 ms between the partials against the note's peak (dB);
- level: the note's level (rms over 0.5 s) against the recordings', after the set's median offset (dB; not for a set
  with one level or none).

**Held out**: every fifth note of each string and dynamic, in key order, from the second: never fitted, only scored.
A fit is accepted only when the total falls on the fitted notes and on the held-out ones; only an accepted fit is
written into `GuitarTables.h` (`--write`; a rejected one leaves the literature's values, and says so in the header).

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

## 5. What is wrong

Most serious first.

1. **The knock and the attack.** The largest term in every loss (17 to 28 dB). A real pluck has a noise burst (the
   finger or nail or pick leaving the string, the string slapping the frets on a bass) that the model does not make:
   its attack is the partials' raised cosine and three body modes. Every guitar's first 50 ms is where it is least
   like the recording.
2. **The levels within a dynamic** (above): one level a dynamic and a gain a string; NYLON and BASS's level loss is
   worse after the fit.
3. **The small sets.** STEEL is fitted on 10 notes of one level, PICKED BASS on 10 of one level, both normalised: their
   dynamics' corners and levels are the literature's spread around the one recorded; their held-out improvement rests
   on 5 and 3 notes.
4. **The upright's decays**: the decay loss is 11.6 dB held out, the worst of the six; the partials' cents worse after
   the fit on the held-out notes (8.7 to 9.4): its low strings' B (2e-4) is the median of noisy estimates (C1's
   measures range 7e-6 to 1e-3). Its tuning in fifths is as recorded; a bass player's E1 is the C string's fourth
   semitone, not an open string.
5. **One pickup.** BASS's pickup sits at the fit's bound (0.10 m); a bass with two pickups blended is two combs, the
   model has one.
6. The basses' brightness by velocity is small (BASS's centroid 156 to 161 Hz pp to ff): the recordings' corners
   (0.75 to 2.7 kHz) sit above where most of a bass's energy is. Measured, not judged: louder is 25 dB.
7. Not modelled: fret buzz, string-against-fingerboard growl on the upright (its recordings show some; not measured),
   slides, slaps, hammer-ons, a finger stopping the previous note on the same string, a second string ringing on in
   the chord's place (a key played again restarts).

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
Six strings at once stay under full scale (NYLON's strum reaches the engine's limiter, 0.845, after its +15 dB trim).
NECK moves E4 from the open string to a fretted one, darker (524 to 377 Hz centroid).

E1 on the BASS, rendered: the fundamental is the loudest partial at 0.1 s, down 4.5 dB at 1.6 s (it rings). On the
UPRIGHT the fundamental is 11 dB under the second partial (the recordings: 20 to 33 dB under).

## 7. Listen for

- Does a nylon note sound plucked by a finger, or struck? The attack is the release's low-pass and the knock; there
  is no finger noise, no nail click.
- The strummed chords: six strings 30 to 75 ms apart, each its own note. A real strum's strings touch each other's
  ringing (a string struck again while it rings is stopped first); here a key played again starts afresh.
- The open strings ringing (passage d): the beating between them, and SYMPATHY's ring after.
- The electric: thin by the bridge, as recorded. Is it clean as a DI is, or dull? No amplifier is the brief; every
  electric sound people know has one.
- The bass: fingered, round? Its low E's fundamental against its second partial. The picked bass's attack.
- The upright: the quick fall then the long ring, the thump of the pluck (which has no noise here: does it sound
  plucked, or struck by a soft mallet?).

## Sources

- J. Woodhouse, "On the synthesis of guitar plucks", Acta Acustica united with Acustica 90 (2004) 928-944; and
  "Plucked guitar transients: comparison of measurements and synthesis", the same, 945-965. The model: string modes
  through the body's admittance, two polarisations.
- G. Weinreich, "Coupled piano strings", J. Acoust. Soc. Am. 62 (1977) 1474-1484. The double decay.
- N. H. Fletcher and T. D. Rossing, The Physics of Musical Instruments, 2nd ed., Springer 1998, chapters 2 and 9.
  The plucked string's spectrum, the guitar's body.
- H. Fletcher, "Normal vibration frequencies of a stiff piano string", J. Acoust. Soc. Am. 36 (1964) 203-209. B.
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
