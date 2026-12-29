# Bowed strings

Violin, viola, cello and double bass share the [bow and string model](../src/stellate88/Bowed.cpp). Each has its own [fitted constants](../tools/fit/fitted/BOWED.json) and [radiation data](../tools/fit/radiation.json). Choose **Violin, model**, **Viola, model**, **Cello, model** or **Double bass, model** to hear one player. Choose **String quartet, model** for the ensemble.

**Diagnose a sound.** For a flat or thin tone, start with the wooden body and high notes. For a click or a gap in a phrase, check the fingering and stroke sections. To compare against recordings, use the measurements and listening checks at the end.

**Interpret the evidence.** On 22 December 2026 a listener described the initial sound as flat and found the wooden-body sketch convincing. The first engine comparison matched that sketch by measurement. Later listening tests of the violin and viola are recorded separately. The older contact measurements predate the shared bridge.

## What is built

1. **String.** Two delay lines, one each side of the bow. Four-point interpolation keeps the brightness from following the fraction of the length.
2. **Friction.** The bow holds the string until the push passes the limit. The string then slides, and goes on sliding until no sliding speed balances the push. Hot rosin holds less.
3. **Force.** The fit sets the force as a share of the most that still lets the string go once a cycle. That limit grows with bow speed and falls with distance from the bridge. The player listens for a second slip in a cycle and leans in, or for a string held fast and lets up. If the string still slips twice at the heaviest the hand may lean, it leans up to 60% past that until the string comes back to its note. Without this a violin's note stayed thin and scratched for .4 s or more in 1 stroke of 4 played hard, and now does in none of 126. A cello does it less than it did, but still in 1 of 12 at a middling weight. A drawn force lane turns this off.
4. **Velocity.** Bow speed, force and place all move with velocity. A shelf also lifts the top of the tone. The recordings grow about 3 dB brighter above 1 kHz at each dynamic, and ideal bowed motion does not.
5. **Body.** Eight or nine fixed filter bands an instrument. They replace the cello's table of twelve corrections a key, and the hand-placed corrections at A3 and B3.
6. **Hands.** Bow speed and pitch drift. The vibrato is described below. The lowest open string has none.

## The wooden body

`src/stellate88/Wood.h`. The nine filter bands set the broad balance but left the harmonics too even. A real body has a mode every 14 to 42 Hz, so each harmonic is loud or soft by where it falls, and a vibrato carries it across them.

Each instrument has 181 to 514 modes and 100 more for its four open strings. A track has one body for each bowed operator and all its voices play into it. It goes on ringing after them. The two ears hear the modes slightly differently above 300 Hz.

- **BODY** is the amount: 0 is the bare bridge, 50 is the instrument, 100 is twice its unevenness.
- **OPEN** is the open strings. 50 puts them about 19 dB under the wood, as in the sketch. The presets use 40. A string with a finger or a bow on it does not ring openly.

A patch with one bowed string goes through its filter and drive before the wood. A patch with several gives each its own body, and the filter does not act on them.

| Four notes at mf | Violin | Viola | Cello | Double bass |
| --- | --- | --- | --- | --- |
| Unevenness of the harmonics, bare, dB | 2.2 | 2.7 | 3.9 | 4.1 |
| Engine | 5.3 | 5.1 | 5.4 | 6.6 |
| Approved sketch | 5.3 | 5.1 | 5.4 | 6.6 |
| Third octaves, engine against sketch, dB | 0.6 | 0.1 | 0.3 | 0.5 |

| Every key held out of the string fits | Violin | Viola | Cello | Double bass |
| --- | --- | --- | --- | --- |
| Unevenness, bare to wood (recorded), dB | 2.2 to 4.3 (4.4) | 2.3 to 5.8 (4.4) | 3.4 to 6.6 (4.7) | 3.9 to 7.1 (5.1) |
| How far a harmonic moves under vibrato, bare to wood, dB | 0.2 to 1.2 | 0.3 to 1.1 | 0.3 to 1.0 | 0.6 to 1.2 |
| Spectrum error, bare to wood, dB | 7.2 to 8.6 | 6.2 to 8.2 | 5.9 to 7.1 | 6.0 to 7.6 |
| One voice, bare to wood and open strings, ns a sample | 190 to 355 | 191 to 362 | 201 to 424 | 203 to 499 |

The spectrum error rises because the modes stand in chance places, not where one recorded instrument has them. A smooth spectrum scores better on that measure and sounds worse. The wood was fitted to recordings of every key, so these keys are not unseen by it. The cost of the wood is paid once a track, not once a voice.

    python tools/model_lab/wood.py match build/s88play patches.json ~/dev/stellate-ref/listening/wooden-strings-2026-12-22
    python tools/model_lab/wood.py score build/s88play patches.json

## The high notes

`tools/model_lab/alive.py` measures how a held note lives. This is the violin from D5 to G6, one note at a time, at mf. Half the notes lie between the figures in brackets.

| | TinySOL | Before | Now |
| --- | --- | --- | --- |
| Vibrato, half its width, cents | 6.5 (5.5 to 8.1) | 24.6 (23.4 to 25.5) | 15.9 (12.2 to 19.6) |
| Turns a second | 5.1 | 5.4 | 5.3 |
| One turn's width against the next, % | 20.5 | 4.5 | 9.4 |
| Top of the tone over its share as the note begins, dB | 1.3 | 6.5 | 2.7 |
| Sound between the partials, 0.3 to 1 kHz, dB | -32 | -24 | -24 |

- **Vibrato.** It is there early, grows for most of a second, differs from note to note, and carries on through a slur. At TinySOL's own width the violin lost every hearing in a tune, so it is wider than the recordings.
- **Slurs.** See "Fingers, not a portamento".
- **The start of a stroke.** In a score the top of the tone comes with its body, not before it.
- **Not taken.** A brighter top and less bow noise from F4 up measured nearer the recordings and lost both hearings of a solo line ("a hard, nearly constant reed-like buzz").

A long high note still has too regular a shake and too little bow in it to a listener.

## The violin and viola by ear

On 22 December 2026 the owner heard the violin with its wood and called it very beepy, with none of the cello's richness: in the cello you can hear the bow. Three sets of recordings (Iowa, TinySOL, Philharmonia) agreed. The violin had 2 to 9 dB too much from 1.6 to 4 kHz and 2 to 5 too little from 300 to 1200 Hz, and its fit had left the bow almost no grit. Four sketches with that put right were called pretty solid. What the engine has now:

- **Tone.** The violin's fixed bands are fitted again, to within 2 dB of the sketch. It is now darker from 2.5 to 5 kHz than Iowa and TinySOL, and level with the Philharmonia. The viola had a milder form of the same fault and got a lighter correction, which nobody asked for by ear.
- **Bow.** GRIT .008 to .12, HISS to .13, and the start slowed from 20 ms to 70 at the low end, set by ear and not by a fit. The preset has PLAYER 100 and HANDLING 70.
- **Wood.** With the top down, a hole 20 dB deep from F#4 to A4 beside a peak at Bb4 stood out. `wood.py tame VIOLIN` holds the wood within 5 dB over and 9 under its own trend; half of it moved under 0.7 dB.

| Every key, or keys held out | Violin | Viola |
| --- | --- | --- |
| Spectrum error, dB | 8.5 to 8.3 | 8.2 to 7.8 |
| Time to speak, ms (recorded) | 35 to 65 (245) | 45 (415) |
| Loudness from key to key, dB (recorded 3.6 to 6.1) | 2.7 to 3.9 | 3.6 to 4.5 |

The tables above and below this section were measured before it.

## Even from note to note, and with each other

Each preset was levelled on one note. The violin's, G4, is 6 dB louder than its typical note, so the whole violin was 6 dB too quiet. The wood also made single notes boom where a low mode sits on them: F#4 on the viola was 13 dB over its typical note, and G2 on the double bass 13. Without the wood no note is more than 4 dB over.

- **Level.** `s88level presets` takes the median of every note in the range for a preset that is one bowed string.
- **Wood.** `wood.py tame VIOLA 700 2` and `wood.py tame DOUBLEBASS 250 2` hold peaks under 700 and 250 Hz to 2 dB over the trend, and the rest to 5. Half of the wood moved under 0.6 dB.

| Loudness of every key, velocity 100, dB | Violin | Viola | Cello | Double bass |
| --- | --- | --- | --- | --- |
| Preset level | -9.9 to -4.2 | -0.2 to -0.6 | 3.1 to 0.4 | 0.1 to 2.8 |
| Loudest note over the median | 7.9 | 13.3 to 7.2 | 4.9 | 13.2 to 8.8 |
| Spread (standard deviation) | 3.4 | 3.9 to 2.5 | 3.3 | 4.1 to 2.8 |

The violin above C#6 is still about 5 dB under its median. It has not been compared with the recordings.

## Fingers, not a portamento

Up high, a line played under one bow sounded like a synthesiser's portamento. Every change slid on the same smooth curve in 18 to 50 ms, at a level that did not move.

`python3 -I tools/listen/spread.py slurs` reads the legato phrases of a real violin, viola and cello:

| Under one bow | How long a step takes, ms (quarters) | Leaps of 3 to 10 semitones over in 16 ms | The tone falls at a step, dB |
| --- | --- | --- | --- |
| Violin | 7, 16, 21 | 10 of 10 | 5.3 |
| Viola | 8, 26, 32 | 42 of 44 | 4.7 |
| Cello | 14, 22, 40 | 20 of 21 | 4.6 |

So the left hand now stands somewhere on the string and reaches a fourth or so from there. A step is a finger that falls, sooner or later, never twice alike. A leap is over in a few milliseconds. Now and then, and more often after a long note than in a run, the hand is heard to go there: most of the way quickly, the rest slower. The tone gives way by 3 dB as a finger lands.

Two ways were tried and lost:

- **The dip taken from the wave on the string.** The bow lost its hold and caught again with a scrape at every change. It lost 18 hearings of 20. The dip is now in what leaves the string.
- **A leap cut to its new length in one sample.** It sounded like a new key. It lost 16 of 20.

**The violin's steady noise.** A violin alone had a low noise behind it. Between the partials of a tune it lay 7 dB over recorded legato at 200 Hz and 5 dB over at 400, and matched it from 1 kHz up. The slow part of the hairs' noise is gone there. The viola and the cello were level with their recordings and keep theirs. On all four what is left comes and goes, and where a note goes on from the last the hairs catch by a third less. A first stroke keeps all of its bite.

## One violin, not two

A line on the violin sounded like two instruments: some notes thin and scratched, the next a round hoot. A listener marked every key three times, and marked the same keys the same way each time. Bb4 was the worst hoot, and G3 to A3 and D6 the worst scrapes.

The mark follows two numbers: how much of a note is its first partial, and how much of it lies over 2 kHz. Two things moved those from key to key.

- **The balance.** The violin's fixed bands had 7 to 9 dB too little from 2 to 3 kHz against two sets of recordings, and too much from 800 to 1000 Hz. A note low in partials had nothing there to hold it together. The bands were fitted again.
- **The wood.** Its modes stand at chance places. One took 12 dB from the first partial of A4 and gave 2 dB to that of Bb4, the next key. `wood.py keys` moves the modes' heights by the least that brings every key's mark to a smooth line, and holds the third octaves of a long line where they were. The table in use was made this way from notes a player bowed, so a new run comes near it and not to it.
- **The hand.** `bow::even` was measured again on the new wood and has half as much to do.

It was not the bow's noise. With that taken out the violin was preferred less.

| Violin | Before | Now |
| --- | --- | --- |
| Loudness from one key to the next, to the ear, dB | 3.0 | 1.4 |
| The same with a score's even hand, dB | 1.5 | 0.3 |
| Heard blind, in both orders: 16 solo passages | 3 of 32 | 29 of 32 |
| The violin section, 8 passages | 2 of 16 | 14 of 16 |

What it costs: a note played hard is more nasal than it was, and soft answers stand out less. The slow strings, the ensemble and the quartet are about 1.5 dB softer as presets, the solo violin 1.8 dB louder.

## The open strings let go

The owner heard a slight ringing, like feedback, in the clips of the evened strings. It was the open strings on the bridge. They rang for 5 to 7 seconds, a guess, and a note that lands on one filled it: after a G the violin's open G string went on 1 dB under the next note. The ring is now a fifth of that on the violin and viola and a quarter on the cello and double bass, and 6 dB lower (`wood.py opens`).

| The played pitch after the bow leaves, notes that land on an open string, dB at .2, .4 and .8 s | TinySOL | Before | Now |
| --- | --- | --- | --- |
| Violin | -19, -33, -61 | -18, -17, -25 | -30, -38, -70 |
| Viola | -26, -40, -70 | -13, -18, -23 | -21, -32, -59 |
| Cello | -21, -31, -47 | -13, -14, -22 | -20, -29, -44 |

The double bass was moved with the cello and not measured.

## Connected strokes

These work on all four instruments.

- **Slur on one string.** The waves are stretched to the new length and the stick and slip go on.
- **String crossing.** The new string starts afresh. It keeps the heat of the rosin, and the old string rings.
- **Bow reversal.** The hairs let go as the speed nears zero and catch again the other way.

A string is one voice. A note on a string that still rings takes that voice up again, waves and all, on a poly track as on a mono one. The bow belongs to the track (`BowPlayer.h`): its speed, weight and heat go over to another string if it is there within 30 ms. The dip at a slur on a poly track is now under 1 dB at the median, from 5 to 7. A string is still chosen from the pitch. Run the command in `tests/cello-contact.cpp` to check all four at 44.1, 48 and 96 kHz.

## Strokes in a score

A score says which notes share a bow (docs/SCORE-PLAYER.md). Until then a line of separate notes that touch was one stroke, and a short note ended as if cut: 40 dB down 80 ms after its end. The bow slowed as it left, and a stopping bow brakes the string.

- **Lifted.** The bow leaves while it still moves, in 2.5 ms. The string is then free: it keeps more of its motion each round trip and rings on. A dotted B4 is 6 dB down after 80 ms.
- **Turned.** At a new stroke up to 45 % of the string's motion is kept, by how short the note is. A line of separate bows dips 8 dB at each, a slurred one not at all.
- **Quick.** A short marked note starts with the bow already moving.

## Sections

`src/stellate88/Section.cpp` holds eight more PHYS models: VIOLINS, VIOLAS, CELLOS, BASSES, and the same four plucked. A note is up to
eight players bowing, or four plucking. Each has their own start, tuning, vibrato, bow, seat and color.

- **Bowed.** A settled bow leaves one corner running round the string, so the bridge is pushed by a saw's wave with its corner rounded.
  A player is that wave and the noise of the bow, not a string: this is what makes eight cost about as much as one. The noise is strongest just
  after the string slips. The section uses the solo instrument's radiation and shares its wood. What differs between left and right goes past the wood.
- **TREMOLO** turns each bow by itself, about 11 strokes a second at the preset's setting. Eight recorded double bass tremolos have their
  fundamental split in two below about key 55 and whole above it, so the chance that a new stroke falls in with the ringing string grows with the key.
- **Plucked.** Twenty-four modes a string, let go by a soft finger, with a knock on the body. The decays come from 1418 plucked notes of the
  University of Iowa's recordings: a low violin note takes about 0.7 s to fall 60 dB, a high one 0.2 s.
- **SCORE** gives each section its own part of the keyboard, with crossfades. The four-section presets use it, so a key sounds one or two sections.
- **Repeats differ.** Eight equal notes differ by 2 to 4 dB from band to band.

What stays wrong: the upper partials of the plucked violin fall 10 to 20 dB more than recorded ones, and the plucked double bass's middle
partials die too soon. The bowed sections were set by the solo models, not by a recorded section.

## Before and after

The references are the Iowa notes and TinySOL at pp, mf and ff. About a third of the keys, and the ends of each range, were fitted. The figures are for the other keys. "Before" is the last version with four separate models.

| Measure | Violin | Viola | Cello | Double bass |
| --- | --- | --- | --- | --- |
| Spectrum error, dB | 9.7 to 7.2 | 7.7 to 6.2 | 7.2 to 5.9 | 9.6 to 6.0 |
| First twelve harmonics, dB | 8.5 to 6.3 | 6.9 to 5.4 | 6.6 to 5.4 | 9.7 to 5.8 |
| Noise between harmonics against the recording, dB | -24 to -2 | -23 to -2 | -9 to -3 | -13 to -1 |
| Time to speak, ms (recorded) | 95 to 35 (245) | 180 to 42 (415) | 90 to 95 (210) | 345 to 75 (138) |
| Dead, doubled or off-pitch notes, every key at eight velocities | 0 to 0 | 5 to 1 | 23 to 0 | 41 to 0 |
| Dip in a slur on one string, poly track, dB | 13.2 to 6.8 | 13.0 to 5.5 | 4.0 to 5.5 | 10.8 to 5.8 |
| Worst tuning, cents | 19 to 19 | 8 to 9 | 7 to 3 | 3 to 3 |
| Cost, ns a sample | 175 to 189 | 168 to 181 | 206 to 185 | 190 to 188 |

Two recordings of the same instrument and key differ by 6.4 to 9.8 dB on the spectrum measure. The cost was timed on a busy machine.

The brightness shelf was added after comparing the dynamics of all the recordings, including the held-out keys. Its amounts were fitted on the training keys only. The ninth cello band, a 3 dB cut at 219 Hz, was added by a separate search, because G3 to B3 had too much fundamental for `tests/string-contact.test.mjs`. It moves the held-out error by 0.01 dB.

## What stays wrong

- **Speaking time.** Violin and viola notes start sooner than the recordings. The recorded players swell into soft notes.
- **Cello A3 to D4.** The second harmonic is 4 to 8 dB under the first on every key. Recordings swing from 18 dB under to 7 dB over, key by key. Nine bands cannot follow a real body that closely.
- **Cello brightness.** The cello is still duller than the recordings at mf and ff.
- **Violin at the top.** Tuning drifts by up to 19 cents.
- **Viola F5.** One soft velocity shows a weak double period.
- **Low bass at 96 kHz.** Notes under about 47 Hz do not fit the delay line and sound sharp.

## Measuring and fitting

    node tools/fit/patches.mjs patches.json violin viola cello arcoBass
    python tools/model_lab/bow_score.py build/s88play patches.json cello
    python tools/model_lab/tonefit.py cello --bin build/s88playfit --gens 40 --apply
    python tools/model_lab/strings_listen.py BEFORE AFTER patches.json build/listen

`stringkit.py` reads the recordings. `bow_score.py` prints every figure in the table.

## Earlier measurements, before the shared bridge

The two delay lines in `src/stellate88/Bowed.cpp` already support the travelling kink of Helmholtz motion. The contact divides a string of constant total length. Pressure, signed speed and contact lanes reach the model. The broad brushstroke of the physics is worth keeping.

I compared contact velocity with eight of [Robert Mores' 2018 G-string measurements](https://doi.org/10.5281/zenodo.1257872) (CC BY 4.0). A player bowed a 68 cm steel G2 string on a monochord. Both transverse displacement and twist were measured. [Mores describes the sensor and integration](https://pub.dega-akustik.de/DAGA_2018/data/articles/000415.pdf). The comparison uses the derivative of transverse displacement only. It measures motion before microphone pickup.

| Distance from bridge | Measured | Model at pressure 114 | Model at pressure 65 |
|---|---:|---:|---:|
| 4 cm | 6.28% | 6.33% | 11.94% |
| 6 cm | 8.96% | 9.20% | 9.23% |
| 8 cm | 11.90% | 12.02% | 12.19% |
| 10 cm | 14.38% | 7.43% | 14.03% |

Percentages describe the fraction of time the dominant velocity excursion exceeds half its typical peak, averaged over the two stroke directions. This is a proxy for slip duration. Multiple slips and rounded edges can change it. The median pitch was within 0.21 Hz of the reference at all four positions. This test cannot identify the cause of perceived brassiness. The player varied speed and pressure. The engine used the preset force and speed magnitudes and a fixed velocity. Engine control units have no calibration to newtons or metres per second. The reference has rigid terminations and no cello body.

Reproduce with Python, NumPy, SciPy and C++17. Download the eight files matching `session_20171120_torsion_zum_steg_{4,6,8,10}_{d,u}.mat` from the linked record. Run `python tools/model_lab/bow_motion.py DIRECTORY`. The probe builds in a temporary directory and observes velocity at the bow. It discards 500 ms of startup, smooths both signals at 48 kHz with a three-sample Gaussian sigma, rejects quiet frames and compares medians over 100 ms windows. The two simulated bow signs are arbitrary relative to the sensor wiring.

## Shared bridge implementation

Each track has one six-mode body. Bowed strings, piano, guitar and the string component of Material Fuse send motion before the microphone stage. The summed force and torque drive alternating modes. Each string receives the translation and its share of the rocking motion after 16 samples. The first enabled string operator selects the family. The bridge estimates playing position from pitch. The frequencies and coupling strengths are approximate. Unison copies still use their separate rendering path.

The bow now receives the moving bridge reflection. Sliding work reduces grip and grip recovers as the contact cools. With the preset and both stroke directions, the probe then measured 6.33%, 9.21%, 12.12% and 14.55% at the four distances above. This checked steady motion on one string only. It has not been measured again on the present model.

Run the command at the top of `tests/string-body.cpp` to check reciprocity, delay, decay and block boundaries. The articulation and string-contact tests exercise lane changes during sustained notes.

## Original research priorities

These questions came from the earlier contact study. Compare the shared bridge results above before repeating an experiment.

1. **Find the stable region for each string.** The 10 cm mismatch is sensitive to pressure. A fixed pressure reduction also spoils the 4 cm result. [Schoonderwaldt's bowing-machine work](https://dael.euracoustics.org/landing_pages/aaua/64871.html) found bow force was the strongest influence on spectral brightness in those experiments. Distance and speed change which forces work. Fit stable single-slip, double-slip and irregular regions across all three controls using [robotic G2 measurements](https://zenodo.org/records/17782538). Start with the default bow point, approximately 4.16 cm on a 68 cm string. Let Player coordinate the controls while manual lanes retain authority.
2. **Test attacks from rest.** The first catch currently writes a partial travelling wave into both delay lines. This can mask the difference between a clean attack, a slow catch and a scrape. Compare it with starting from rest under a force and acceleration trajectory. Measure cycles until regular motion and inspect extra releases. [Galluzzo's cello D-string apparatus](https://euphonics.org/9-3-2-the-galluzzo-bowing-machine/) and [Guettler analysis](https://euphonics.org/9-5-4-automated-analysis-of-bowed-string-transients/) give a practical benchmark. The G2 measurements above do not validate starts.
3. **Separate bridge loading from sound radiation.** The current bridge reflection is filtered by a pole and a gain. The fitted body modes operate on output and cannot alter the next slip. [Zhang, Woodhouse and Stoppani](https://euphonics.org/wp-content/uploads/2022/03/Ailin_IC_cellobridge.pdf) measured different bridge motion at the four notches. Follow [Maestre and colleagues](https://caml.music.mcgill.ca/lib/exe/fetch.php?media=publications%3Amaestre_jointmodeling_ieeeaslp_2017.pdf) to fit one shared passive modal body. Each physical string drives it from its notch and receives a reflected wave. Each microphone reads a projection of that same body without changing string energy. Validate stability with the bow lifted. This design also applies to plucked strings.
4. **Keep string identity through a phrase.** The current course follows pitch in seven-semitone steps. The open-string test also assumes every pitch matching an open string is open. Allow the same pitch on different strings. Retain string energy through finger changes, let an open string ring when the bow crosses, and transfer contact between neighbors. [Motion capture of violin crossings](https://biblio.ugent.be/publication/3128569) supports independent timing of crossings and reversals. Check the timing on cello before adopting a default.
5. **Evaluate friction and twist separately.** The original instantaneous friction curve has no memory of past sliding. [Woodhouse and Galluzzo](https://link.springer.com/article/10.1007/s11249-025-02062-4) improved transient predictions using contact temperature and sliding speed. [Mansour and colleagues](https://caml.music.mcgill.ca/lib/exe/fetch.php?media=publications%3Amansour_stringmodellingpt2_aauwa_2016.pdf) connect the rounding of the travelling corner with damping, stiffness and torsion. Test each independently. Use the second sensor channel to validate twist. Keep only improvements that survive other strings and gestures.

## Listening checks

Compare the same pitch open and stopped, near the bridge and over the fingerboard, under slow and quick starts. Compare one connected stroke with repeated reversals. Use matched loudness, dry output and blind ordering. Check each change against isolated notes, a reserved performance by a different cellist and the original Bach excerpt. The current reserved Casals movement tests new material by the same performer.

For Capture, [BYU's cello directivity data](https://scholarsarchive.byu.edu/directivity/8/) cover 2,522 directions. Use the angular response for distant listening. Close microphones need separate measurements near the bridge, plates and air openings. The existing frequency split is an approximation. Avoid compensating for faulty bow motion by changing the microphone.
