# The singing voice, measured against real singers

The owner's verdict on the sung voice: it "still sounds quite silly". This page is a measurement of why. It compares
the engine's singers with 19 trained singers from VocalSet, on the same exercises, by the same measuring tool. It
ranks the ten gaps most likely to make the voice sound silly and says, for each, where in the code it comes from,
what fixes it and what the fix costs.

**Nothing here was judged by ear.** Every claim is a number from `tools/voice_measure.mjs`, a number from the
literature, or a reading of the code. Listening is the next step, not this one.

## 1. Method

**The references.** VocalSet 1.1 (Wilkins, Seetharaman, Wahl and Pardo, "VocalSet: A Singing Voice Dataset",
ISMIR 2018; Zenodo record 1442513, CC BY 4.0). It has 20 trained singers (11 male, 9 female) singing:

- long tones (straight, forte, pp, messa di voce);
- scales and arpeggios (straight, vibrato, breathy, belt, vocal fry);
- three short song excerpts.

All are on five vowels, mono, at 44.1 kHz. The audio lives outside the repo, in `~/dev/stellate-ref/voice/vocalset/`.
`~/dev/stellate-ref/voice/README.txt` holds the licence, citation, coverage and oddities, and lists the sources that
were considered and skipped. The singers' types come from the dataset's readme, grouped as follows:

| group | VocalSet types | singers |
|---|---|---|
| BASS | bass, bass-baritone, baritone | 6 |
| TENOR | tenor | 4 |
| ALTO | mezzo | 2 |
| SOPRANO | soprano | 7 |

The one countertenor is left out. The ALTO row rests on two singers, so read it as indicative.

**The engine's singers.** Each of KLATT (the spec's RESON), TUBE, FOF and CUBE sings as BASS, TENOR, ALTO and SOPRANO.
That is 16 singers, 54 renders each, 864 renders in all, from `tools/voice_survey.mjs`. The setup:

- **Patch:** the VOX LEAD patch, with `engine` and `voiceType` set, one singer (`choir 1`) and no harmony.
- **Track:** MONO, as the songs' singers are.
- **Pitches:** each type sings the notes the references sing. BASS and TENOR sing C3, C4 and F4; ALTO and SOPRANO
  sing C4, C5 and F5.
- **Material:** the same exercises as the references:
  - three held notes of 3 s on each vowel, straight (no vibrato) and at pp and forte (velocity 40 and 127, the
    preset's vibrato);
  - a 6 s messa di voce, with EFFORT swept by channel pressure;
  - scales and arpeggios, straight and with vibrato;
  - breathy, belt and fry settings;
  - a short sung phrase.
- **Rendering:** through `ui/s88engine.wasm` as built, at 48 kHz, a fresh engine per render.

**The measures.** `tools/voice_measure.mjs` takes a WAV, or the engine directly (`--sing`), and gives:

- **pitch:** a YIN track at 5 ms; wander, drift and jitter;
- **onsets and offsets:** scoop, settling, attack and decay;
- **vibrato:** rate, extent, their cycle-to-cycle spread and onset, and how much level, centroid and each harmonic
  move with it, with phase;
- **spectrum:** harmonics, H1-H2, tilt, alpha ratio, singer's formant, SPR, LPC formants with bandwidths, and the
  strongest harmonic;
- **noise:** HNR from period averaging, whether the aspiration is pulsed, excitation sharpness and shimmer;
- **dynamics:** slopes against level along a swell;
- **transitions:** 20..80 % time, shape, overshoot, preparation and level dip;
- **words:** gaps and F2 settling.

`tests/voice-measure.test.mjs` checks the measures on synthetic signals with known answers. Each table below gives:

- the real singers' median over singers (each singer's own median first), with the interquartile range and the
  count;
- each engine's value for that type (the median over its renders).

The complete tables are in the appendix. The reference survey is `~/dev/stellate-ref/voice/_tools/survey_vocalset.mjs`,
1518 recordings. Two vocal-fry recordings failed on a bug that was fixed later; they were not re-run.

Reproduce:

    node ~/dev/stellate-ref/voice/_tools/survey_vocalset.mjs .                  # (from the repo) the references -> _measured/vocalset.json
    node tools/voice_survey.mjs render REF.json ENG.json --jobs 8               # the engine, about 4 minutes
    node tools/voice_survey.mjs compare REF.json ENG.json --md                  # the tables
    node tools/voice_measure.mjs --sing --set engine=3,voiceType=1 --notes 57:3 # one note, measured

## 2. The headline gaps

These are the medians over all 19 singers against the four engines' spread over all types. "Listener's gap" puts the
difference in units a listener would recognise. The type-by-type tables in the appendix are the ones to fit against.

| measure | real singers | engines (range over types) | listener's gap |
|---|---|---|---|
| vibrato extent (half p-p) | 68 cents [59, 83]; sopranos 86 | 36..39 in every engine and type | about half as wide: a wobble of a third of a semitone each way, not two-thirds |
| vibrato rate | 5.1 Hz [4.9, 5.5] | 5.88 in every engine and type | 0.8 Hz too fast, 15 %: nervous rather than warm |
| vibrato extent, cycle to cycle | CV 15 % [13, 18] | 6..8 % | half as varied: each cycle the same |
| vibrato onset (half extent) | 0.21 s | 0.50 s in every engine | it arrives 0.3 s late on every note, all identically |
| harmonics moving with vibrato | 4.4 dB [3.9, 5.6] | KLATT 1.6..2.1, TUBE 1.5, FOF 2.7..4.2, CUBE 0.9..1.1 | CUBE's vibrato is a pitch bend, not a shimmer of tone colour |
| level moving with vibrato | 1.7 dB | CUBE 0.12..0.14, others 0.9..1.7 | CUBE: none |
| centroid moving with vibrato | 92 Hz | 14..41 | a third of the brightness swing |
| singer's formant (forte) | −15.7 dB [−18.6, −12.1] | KLATT −30..−44, TUBE −25..−36, FOF −26..−46, CUBE −22..−24 | 4 to 34 dB short: no ring; men 11..34 dB short |
| SPR (forte) | −14.4 dB | −21..−37 | the same, by another measure |
| spectral centroid, men (straight) | 727..756 Hz | 508..530 | duller, darker: about 0.5 octave lower |
| tilt to 5 kHz, KLATT men | −11 dB/oct | −22..−26 | KLATT's men are muffled |
| pitch transition 20..80 % | 62 ms [47, 111]; tenors 86, sopranos 107 | 47..50 in every engine and type | snapping between notes; upward moves 109 ms real against 48 |
| sameness of transitions in a scale | SD 35 ms | SD 4..9 ms | every step alike: mechanical |
| overshoot past the new note | 18 cents | 7..9 | half |
| preparation (dip before the move) | 15 cents | 5..7 | a third |
| onset scoop, size either way | 56 cents [49, 68] | 9..25 | a quarter; and engines always come from below, real singers from either side (median +25 cents, from above) |
| onset settling within 15 cents | 175 ms | 0..25 ms | the engine is on pitch at once |
| attack 10..90 % | 170 ms | KLATT 16..20, TUBE 20..96, CUBE 34..84, FOF 160..200 | KLATT, TUBE and CUBE start like a struck key |
| decay 90..10 % | 88 ms | 12..20 ms | notes end like a gate closing |
| forte against pp, level | 10 dB | 4.4..6.3 dB | pp and forte barely differ in loudness |
| swell, level range | 30 dB | 6..10 dB | a messa di voce that hardly swells |
| alpha ratio per 10 dB of level | 3.7 dB | 6..22 | the colour changes 2..6 times too fast for the loudness |
| wander of a held note (slow) | 3.2 cents | 0.9..1.9 | held notes too still |
| drift of a held note | 4.7 cents/s | 1..3 | too still |
| jitter (local) | 0.15 % (women 0.08) | 0.26..0.62 % | 2..8 times rougher period to period; women's voices most |
| shimmer (local) | 0.07 dB (women 0.04) | 0.13..0.42 | 3..10 times |
| aspiration pulse ratio | 1.6 | KLATT 1.8..2.3, TUBE 2.4..2.6, FOF 2.1..3.3, CUBE 3.0..3.7 | CUBE's breath comes in hard puffs, a "chuff" per period |
| excitation sharpness | 2.06 | KLATT 2.2..2.6, TUBE 2.5..3.0, FOF 2.1..2.2, CUBE 2.9..3.3 | CUBE and TUBE: a buzzier, clickier pulse |
| HNR, sopranos (straight) | 38.7 dB | 22..27 | a sandpaper haze on high voices |
| HNR above 2 kHz, women, CUBE | 18..19 dB | 7.3..7.4 | CUBE's women are hoarse up top |
| H1-H2 sopranos (straight) | 13.4 dB | KLATT 4.1, TUBE 4.2, FOF 6.9, CUBE 15.3 | KLATT and TUBE sopranos pressed, chesty |
| H1-H2 altos (straight) | 4.5 dB | 9.7..15.3 | altos too fluty or breathy |
| breathy, H1-H2 | 7 dB | KLATT, TUBE, FOF 7..27; CUBE 0..7 | breathy KLATT and FOF become a hoot |
| breathy, HNR | 21 dB | CUBE 10.5..13 | breathy CUBE becomes a whisper |
| fry, voiced share | 0.84 | 0.13..0.42 | fry falls apart into noise and gaps |
| words, consonant gaps | 50 ms | 33..91 (KLATT 75..91) | consonants hold the line up |
| words, F2 settling into the vowel | 155 ms | 85..170 | about right; too quick in BASS |
| transitions, level dip | 2.7 dB | 1.0..1.5 | notes don't breathe between steps |

**Voice types in CUBE are not distinct.** On every spectral and noise measure, CUBE's BASS and TENOR give the same
number, and so do its ALTO and SOPRANO: SF −23.6 against −23.6, HNR 28.0 against 27.9, and so on. CUBE's cube is
indexed by register, and each register is a single VocalSet singer. The voice type moves pitch range and vibrato, not
the voice.

**Ruled out or weak.**
- **Identical repeats.** Three renders of the same note differ by 4..7 cents RMS in pitch without vibrato, 9..20 with
  it, so repeats are not clones in pitch. They are near clones in level, at 0.23..0.50 dB RMS. There is no reference
  number for this.
- **Formant frequencies of the low vowels.** KLATT, TUBE and FOF put F1 and F2 for a, e and i within about 12 % of
  the men's references. The table is in the appendix. LPC is not reliable for o and u, nor above 350 Hz, so those are
  not evidence either way.
- **Tract length by type.** It is set per type in KLATT, TUBE and FOF, and their low-vowel formants land near the
  references' (above). Their dullness in men comes from the source and the missing ring (reasons 3 and 6), not from the
  tract's length.

## 3. Ten reasons it sounds silly, ranked

The ranking weighs three things:

- the size of the gap, against the real singers' spread;
- whether it holds in every engine and type, or only in one;
- how strongly the literature ties that cue to naturalness.

"Fit" means a fitter could close the gap unattended by moving existing parameters against these measures. "New part"
means the model lacks the mechanism. CPU costs are per singer.

### 1. The vibrato is too narrow, too fast, too even, and every note's starts the same way

**The numbers.**

| measure | real singers | every engine and type |
|---|---|---|
| extent | 68 cents (sopranos 86, basses 56) | 36..39 |
| rate | 5.1 Hz | 5.88 |
| extent CV, cycle to cycle | 15 % | 6..8 % |
| rate CV, cycle to cycle | 5.3 % | 4.0..4.4 % |
| onset, half extent | 0.21 s | 0.50 s |

The vibrato's statistics are the same across engines and types to two figures. In the engine it is one LFO with one
envelope, and nothing about the voice reaches it.

**The literature.** Prame (1994; 1997) measured ten professional singers: rate 5.5..6.7 Hz with a mean near 6, rising
at the note's end; extent ±34..±123 cents, mean ±71. The real singers here sit at Prame's extent. They sit below his
rate, as exercise singing at moderate tempo tends to. A narrow, fast, regular vibrato is the classic "electronic"
vibrato: one that is too regular reads as synthetic (Klatt and Klatt 1990 on constant parameters in general; Umbert et
al. 2015 survey this for singing synthesis).

**The code.** `Choir::period` and `Choir::control` in `src/stellate88/Speech.cpp`.
- Depth = `P.speech.vib/100 × 0.5` semitones (`Synth.cpp`, the choir setup), so VOX LEAD's vib 80 gives 0.4.
- That is scaled by `0.5 + shape/100` and by the type's `vibDepth`.
- Rate: `SingOp::vibRate` 5.5 (`Model.h`) × the type's `vibRate`, × (1 + `VIB_RISE` 0.1) over 2 s.
- The irregularity: the Ornstein-Uhlenbeck walks at 6 % (rate) and 25 % (depth) × (1 − `vibReg`/100), with
  `vibReg` 60.
- The onset: `vibDelay` 250 ms, then a 350 ms smoothstep.

**The fix.** A fit:
- the depth to about 0.6..0.85 semitones by type (sopranos widest);
- the base rate to about 5.0 Hz, keeping the rise at the note's end;
- `vibReg` toward 20..30, so the depth walks about twice as much;
- `vibDelay` to about 100 ms, with a 200 ms rise;
- a per-note random delay of ±60 ms, so the onsets are not all alike.

CPU: none.

### 2. The vibrato moves the pitch and not the tone (CUBE worst)

**The numbers.**

| measure | real singers | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| each harmonic's swing with the vibrato, dB p-p | 4.4 | 1.6..2.1 | 1.5 | 2.7..4.2 | 0.9..1.1 |
| per 10 cents of extent, dB | 0.67 | 0.51 | 0.39 | 1.04 | 0.27 |
| level swing, dB | 1.7 | 0.9..1.0 | 1.1..1.5 | 1.4..1.7 | 0.12..0.14 |
| centroid swing, Hz | 92 | 14..31 | 17..31 | 21..41 | 15..19 |
| harmonics' phase spread (0 lockstep, 1 random) | 0.72 | 0.63..0.69 | 0.66..0.74 | 0.51..0.65 | 0.39..0.44 |

So widening the vibrato (reason 1) would not be enough in CUBE: per cent of pitch, its harmonics move at 40 % of the
real rate, and the level does not move at all.

**The literature.** As f0 sweeps under fixed formants, each harmonic rides up and down a resonance's flank, so the
partials swing in amplitude, out of step with each other. This is the main cue that makes vibrato sound vocal and not
like a pitch bend (Horii 1989; Maher and Beauchamp 1990; Sundberg's reviews).

**The code.**
- **CUBE:** `Choir::cubeAim` and `Choir::cubeRun`. A frame of fixed harmonic amplitudes is read at the glottis's phase,
  so the spectral envelope is attached to the harmonics, not to frequency. When f0 rises 3 %, every formant rises
  3 %, and nothing swings. The fixed chirp phases give the small phase spread.
- **All engines:** the AGC in `Choir::control` (`agcPw` 60 ms, `agcK` 90 ms) partly evens out the level swing that
  remains. Its time constants are near a vibrato's half-cycle of 95 ms.

**The fix.**
- **CUBE: a new part.** Hold the envelope in frequency: per control block, look each harmonic's amplitude up in the
  register's envelope at h × f0 (interpolated along log-frequency), not at index h. The cube's data already allows it,
  as its harmonics at the cell's f0 are samples of the envelope. CPU: one table lookup and lerp per harmonic per control
  block, about 40 to 80 per 16 samples, negligible beside the synthesis.
- **The AGC: a fit.** A time constant of 250 ms or more, so it follows phrases and not cycles. CPU: none.

### 3. No singer's formant, and dull men

**The numbers.**

| measure | real singers | engines |
|---|---|---|
| singer's formant, forte (strongest 2.5..3.5 kHz re strongest) | −16 dB; men −11..−13 | KLATT −30..−44, TUBE −25..−36, FOF −26..−46, CUBE −22..−24 |
| SPR | −14 dB; men −10 | −21..−37 |
| centroid, men, straight | 727..756 Hz | 508..530 |
| alpha ratio, men | −8..−12 dB | −15..−22 |
| tilt to 5 kHz, KLATT | −11 dB/oct | −22..−26 (men) |

**The literature.** The singer's formant is a cluster of F3..F5 that classical singers raise well above what the
vowel's formants alone would give: at least 6 dB (Sundberg 1995, "The singer's formant revisited"). Without it,
a male voice sounds like a speaker holding a note; that is part of "silly". Omori et al. (1996) proposed SPR as its
measure.

**The code.**
- `Choir::shapeFrame` pulls F3..F5 toward 2650, 2950 and 3300 Hz by `singRing`, with a default of 15 out of 100. The
  pull is too weak to cluster them.
- In `Choir::eval`, KLATT's F4 and F5 are fixed at 3300 and 3850 (scaled).
- The KLATT output stage lifts by only `EMPH` 2.0.
- The source's tilt in the male types (the type's Rd and the effort law in `Choir::period`) takes away the rest.

**The fix.** A fit:
- `singRing` 50..70 for BASS and TENOR, about 30 for the women;
- narrower F3..F5 bandwidths in the ring;
- KLATT's F4 and F5 moved into the cluster.

CPU: none. CUBE is nearer, but its cells hold what VocalSet's four cell singers did, so it needs the envelope fit of
reason 2 plus a ring gain.

### 4. Notes change pitch too quickly, too alike, and without preparation

**The numbers.**

| measure | real singers | engines |
|---|---|---|
| 20..80 % time in scales | 62 ms; tenors 86, sopranos 107 | 47..50 in every engine and type |
| upward moves | 109 ms | 48 |
| downward moves | 56 ms | 49 |
| the times' SD within one scale | 35 ms | 4..9 |
| overshoot past the new note | 18 cents | 7..9 |
| preparation (a dip against the move before it) | 15 cents | 5..7 |
| the transition's tails (1.5 a straight line, 2.1 an S) | 1.89 | 1.83..1.87 |

The tails match; the timing does not.

**The literature.** Saitou et al. (2005) fitted sung F0 with a second-order system with ζ ≈ 0.54. They found that
overshoot, preparation and fine fluctuation each matter to naturalness, and overshoot most. Real singers also move up
more slowly than down (this data: 109 against 56 ms).

**The code.** `Choir::control`.
- ζ = 1 − 0.7·overshoot/100: 0.72 at the default `overshoot` 40.
- ωn = 2π·14·2^(−2.5·legato/100): 5.9 Hz at `legato` 50.
- Both are the same for every note, up or down.
- There is no preparation term at all.

**The fix.**
- **A fit:** ωn toward 3.5..4 Hz up and 5..6 Hz down; ζ toward 0.5..0.55; a per-note random factor of ±30 % on ωn.
- **A new part:** the preparation, a short move of 10..20 cents against the step, 50..80 ms before it. Saitou's model
  has it as a second input.

CPU: none.

### 5. Notes start like a struck key and end like a gate

**The numbers.**

| measure | real singers | engines |
|---|---|---|
| attack, 10..90 % | 170 ms | KLATT 16..20, TUBE 20..96, CUBE 34..84 (FOF 160..200 is right) |
| decay, 90..10 % | 88 ms | 12..20 |
| scoop at the onset, size either way | 56 cents | 9..25 |
| scoop, signed | +25 cents median (from either side) | always from below |
| time to settle within 15 cents | 175 ms | 0..25 |

**The literature.** Saitou et al. (2005) again: the onset overshoot. The voice literature classes onsets as
breathy, balanced or hard, which differ by tens of milliseconds. A 16 ms attack is a hard glottal onset on every
note.

**The code.**
- `scoopNow` in `Choir::start`: the `scoop` of 15 gives 0.375 semitones, always below.
- The choir's own envelope (`atkMs` and `relMs`, 15..40 ms) and the VOX LEAD amplitude envelope (attack 20 ms,
  release 250 ms). The measured decay shows that the choir's short release governs, not the patch's.

**The fix.** A fit:
- attack about 120..180 ms by effort (softer slower);
- release about 80..120 ms;
- the scoop's size about 50 cents, with a sign drawn per note (about two-thirds from above in this data);
- a settling time of about 150 ms.

CPU: none.

### 6. Loudness hardly changes; the colour changes too much instead

**The numbers.**

| measure | real singers | engines |
|---|---|---|
| forte against pp, level | 10 dB | 4.4..6.3 dB |
| messa di voce (swell), level range | 30 dB | 6..10 dB |
| alpha ratio per 10 dB of level | 3.7 dB | 6..22 |
| SPR per 10 dB of level | 2.6 dB | 3..33 |
| sopranos' H1-H2, forte against pp | −2.3 dB | KLATT −12, TUBE −9.5 |

In the engine, a soft note is a dark note at nearly the same level. In a singer, a soft note is mainly a quieter note.

**The literature.** Sundberg and Nordenberg (2006): alpha changes about 19 dB (women) and 12 dB (men) over about 28 dB
of Leq, that is 4..7 dB per 10 dB. This data agrees at 3.7. Gauffin and Sundberg (1989): +10 dB of SPL brings about
+15 dB in the region of the singer's formant, so it grows only a little relative to the whole.

**The code.** `Choir::control`.
- `levelK` = 10^((effort − 50)/50 × 4/20): only ±4 dB over the whole EFFORT range.
- The tilt below 50 (up to 14 dB at 3 kHz) and the Rd law in `Choir::period` (×2^(−1.3) per 50) carry the rest.
- The PULSE tables are normalised to equal power over 300 Hz..4 kHz at every Rd (`sing::pulseTables`, `Glottis.cpp`),
  so a pressed pulse is not louder.
- The AGC then evens the rest out.

**The fix.** A fit: `levelK` to about ±12..15 dB over EFFORT; the tilt and Rd slopes halved; the AGC kept from undoing
the effort's level (its gain taken before `levelK` is applied, or frozen against effort). CPU: none.

### 7. The breath noise comes in hard puffs, and CUBE's pulse is too sharp

**The numbers.**

| measure | real singers | engines |
|---|---|---|
| aspiration pulse ratio (1 steady, 4 sharply pulsed) | 1.6 | KLATT 1.8..2.3, TUBE 2.4..2.6, FOF 2.1..3.3, CUBE 3.0..3.7 |
| excitation sharpness of the periodic part | 2.06 | KLATT 2.2..2.6, TUBE 2.5..3.0, FOF 2.1..2.2, CUBE 2.9..3.3 |
| HNR above 2 kHz, women, CUBE | 18..19 dB | 7.3..7.4 |
| HNR, sopranos, straight | 38.7 dB | 22..27 |
| breathy, HNR | 21 dB | CUBE 10.5..13 |

**The literature.** Aspiration is modulated by the glottal flow, but only partly (Klatt and Klatt 1990). The Pink
Trombone model uses 0.1 + 0.2·max(0, sin), mostly steady. Overly pulsed noise sounds like a "chuff" or a rattle in the
voice.

**The code.**
- `Choir::run`: aspN = asp × (leak + (1 − leak)·flow); the leak is too small.
- `Choir::cubeRun`: CUBE adds its noise through the same gate.
- CUBE's fixed chirp phases, PHASE = −π h²/HMAX (`tools/make_sung_cube.py`), concentrate the energy in each period
  more than a real source does.
- VOX LEAD's breath 26.

**The fix.**
- **A fit:** the leak to about 0.5..0.6; the breath of the women's types down for straight singing.
- **A new part:** CUBE's phases measured per register from the recordings (VocalSet's phase is there to take), or
  randomised a little per harmonic.

CPU: none.

### 8. Too rough period to period, too still over seconds

**The numbers.**

| measure | real singers | engines |
|---|---|---|
| jitter, local | 0.15 % (women 0.08) | 0.26..0.62 % |
| shimmer, local | 0.07 dB (women 0.04) | 0.13..0.42 |
| slow wander of a held note | 3.2 cents | 0.9..1.9 |
| drift of a held note | 4.7 cents/s | 1..3 |

The engine has the balance backwards: noise where trained voices are steady, steadiness where they wander.

**The literature.** Klatt and Klatt (1990) give 0.5..1 % jitter for speech. Trained singers are steadier, and these
singers measure 0.08..0.4 %. The slow drift and wander is Saitou's "fine fluctuation", which he found needed for
naturalness.

**The code.** `Choir::period` and the constants at the top of `Speech.cpp`.
- Jitter: the type's 0.008 × `JITTER_K` 0.7 (white, per period), plus `FLUTTER` 0.0014 × three sines.
- Shimmer: 0.06.
- Drift: `DRIFT_SD` 3.5 cents with `DRIFT_TAU` 1.5 s, which comes out smaller once measured on a held note.

**The fix.** A fit: jitter about ÷3 (÷5 for the women's types); shimmer about ÷3; `DRIFT_SD` to about 8 cents.
CPU: none.

### 9. The types sound like one voice, or the wrong one

**The numbers.**

| measure | real singers | engines |
|---|---|---|
| CUBE's types | 4 distinct | 2 distinct: BASS = TENOR and ALTO = SOPRANO on every spectral and noise measure |
| sopranos' H1-H2 | 13.4 dB | KLATT 4.1, TUBE 4.2 |
| altos' H1-H2 | 4.5 dB | 9.7..15.3 |
| H1 over the strongest other harmonic, women's o at F5 | 4 dB | 18..26 dB |
| the same, women's u at F5 | 13 dB | 19..35 dB |

At a soprano's top, the engines' fundamental stands far above the rest, a flute-like hoot. The references keep more
of H2 and H3 there.

**The literature.**
- Henrich et al. (2005): the open quotient runs about 0.3..0.8 in M1 and 0.5..0.95 in M2.
- Joliveau, Smith and Wolfe (2004) and Henrich, Smith and Wolfe (2011): sopranos tune R1 to f0. Tuning to f0 also
  lifts H2 when R1 sits near it.

**The code.**
- `Choir::period`: the head-voice factor (Rd × up to 1.8 above 300 Hz) applies to all types alike, and the types'
  Rd come from `VOICE_TYPES` (`Model.cpp`).
- `Choir::shapeFrame`: F1 tuning, a soft max of F1 and 1.1·f0.
- CUBE: `Choir::cubeAim` picks the register by pitch alone; each register is one VocalSet singer, whatever the type.

**The fix.**
- **A fit:** Rd and the head factor per type, against H1-H2 by pitch.
- **A new part:** CUBE needs a type axis, either cells per type or a per-type envelope correction from these
  references.

CPU: none for the fit; a cube a few times larger for CUBE.

### 10. Words: consonants hold the line up, and transitions don't breathe

**The numbers.**

| measure | real singers | engines |
|---|---|---|
| median consonant gap in the phrase | 50 ms | KLATT 75..91, CUBE 54..90, TUBE 65..86 |
| F2 settling into a vowel | 155 ms | 85..170; BASS 85..118 against 136 |
| level dip at a note change | 2.7 dB | 1.0..1.5 dB |

**The literature.** Sung consonants are shortened to keep the legato line (a commonplace of diction teaching). Vurma et
al. (2024) measured sung plosive closures at about 75 ms, while the vowel carries the time.

**The code.**
- `transMs` and `Choir::eval`: linear `lerpf` over 20..70 ms, the same in speech and song.
- Under the consonants, the vowel's level falls to the consonant's at once.
- At a legato note change only `tLeg` (45 ms × 2^((legato − 50)/50)) moves the tract, and the level does not dip.

**The fix.**
- **A fit:** consonant durations scaled by about 0.6 in song.
- **A small new part:** a smoothstep in place of `lerpf`, and a dip of 2..3 dB, about 80 ms long, at each note change.

CPU: none.

### Also measured, not ranked

- **Fry is broken.** The voiced share is 0.13..0.42 against 0.84 real, and the women's types' jitter 10..13 % against
  under 3 %. The FRY branch of `Choir::period` draws each period at random from f0/(1 + fr·(1.2..3)), so pitch trackers
  and ears hear noise, not a slow, steady creak. Real fry is a stable low rate of 20..70 Hz with some jitter. This
  needs a new part: a fry rate set per note, then jittered.
- **Breathy KLATT and FOF hoot.** Their breathy H1-H2 is 13..27 against 3..12 real: KLATT and FOF breathe by laxing
  Rd, while real breathiness keeps H2. It is a fit: more aspiration and less Rd for breath.
- **CUBE's belt is too bright in women.** Its SPR is −6.7 against −14.6 for sopranos. It is a fit.

## 4. Fits against new parts

| # | gap | kind | CPU |
|---|---|---|---|
| 1 | vibrato width, rate, regularity, onset | fit | none |
| 2 | vibrato moves the tone | new part (CUBE: envelope held in frequency); fit (AGC time) | negligible |
| 3 | singer's formant, dull men | fit (`singRing`, F4/F5, bandwidths) | none |
| 4 | pitch transitions | fit (ωn and ζ up and down, random spread); new part (preparation) | none |
| 5 | attack, release, scoop | fit | none |
| 6 | loudness against colour | fit (`levelK` range, tilt and Rd slopes, AGC order) | none |
| 7 | aspiration puffs, sharp pulse | fit (leak); new part (CUBE phases) | none |
| 8 | jitter and shimmer against drift | fit | none |
| 9 | types and H1-H2 | fit (Rd by type); new part (CUBE type axis) | a larger table |
| 10 | consonant timing, transition shape | fit; small new part (smoothstep, the level dip) | none |
| - | fry | new part | none |

Everything ranked can be fitted unattended against `tools/voice_survey.mjs compare`, since every number above comes
from it, except the new parts named in the table. Reasons 1, 4, 5, 6 and 8 together are parameter changes only, and
they cover the gaps that hold in every engine.

## 5. What was not measured or verified

- **Nothing was judged by ear.** The ranking is an inference from the size of the gaps and from the literature, not a
  listening test.
- **The straight long tones differ.** The engine's are sung with no vibrato. The references' "straight" often still
  has a little, so measures over straight notes compare a strict engine against singers who allow some.
- **The swell is driven differently.** The engine's messa di voce is driven by EFFORT alone, through channel pressure.
  A singer's swell is level and effort together, so the level-range gap (30 against 6..10 dB) partly reflects the
  route chosen. The forte-against-pp level, which used velocity, is the cleaner number.
- **The AGC is inside the measure.** The "level moving with the vibrato" is measured after it, which is the point,
  but it cannot separate the source's swing from the AGC's.
- **LPC formants are unreliable above f0 of about 350 Hz and for back vowels** (o and u merge F1 and F2). The formant
  table in the appendix is shown for a, e and i in men only as evidence.
- **The aspiration pulse ratio has a bias.** It reads about 1.3 for steady noise in the synthetic test, so the scale
  starts there, not at 1.
- **Some groups are small.** ALTO rests on two singers; TENOR on four.
- **The sources are limited.** VocalSet is classically trained voices singing exercises. Pop, musical-theatre and
  untrained singers are not represented, nor is any language but English. No other dataset was measured. The
  alternatives' licences (NC) or access (accounts) excluded them; see the README.
- **Some engine checks were not run.** The wasm was not rebuilt; the engine measured is the one in `ui/` at commit
  39a173da. The UI's other presets (and the character types) were not measured, only VOX LEAD's settings with
  `engine` and `voiceType` changed.
- **Two results lack a reference number:** the cycle-to-cycle vibrato CV norms and the repeat-to-repeat similarity of
  real singers.

## 6. The first pass of fits, 2026-12-15

What changed, all in `src/stellate88/Speech.cpp` unless named:

- **Vibrato.** The classic types' depth and rate (Model.cpp `VOICE_TYPES`: BASS 1.5 and 0.84, TENOR 1.62 and 0.885,
  ALTO 1.82 and 0.865, SOPRANO 2.3 and 0.895, times the operator's). It grows in from a third of VIB DELAY to full 60 ms
  after it, each note a little sooner or later. Its depth is drawn anew each half cycle (about 15 %) and its rate a
  little. It lets go with the note. On CUBE its level moves with it (1.7 dB measured), and the AGC is slower (0.12 s
  power, 0.2 s gain) so it no longer flattens that.
- **The singer's formant.** A band near 2.9 kHz (lower in a longer tract) over the engines' own, the classic types'
  own share under RING (BASS and TENOR 0.6, ALTO 0.2, SOPRANO 0.55), less up high and, on CUBE, less on back vowels.
- **Pitch moves.** Up and down each at its own speed by type (the tenors and sopranos slow, the altos quick), each
  move a little different, with a preparation (45 ms against the move) and a level dip (0.3 deep, 110 ms, longer when
  slower). Damping 1 - 1.15 OVERSHOOT / 100 for the classic types (0.54 at 40, Saitou's), floored at 0.45. A fresh
  note's first 250 ms settle at most 1.8 Hz.
- **Onset, scoop, release.** The scoop is from above 60 % of the time and 3.4 / 100 SCOOP semitones (56 cents either way
  measured). The swell into a fresh vowel takes about 400 ms (fast at first, then slower: 10 to 90 % in about 200 ms),
  the alto's shorter. The release is 150 ms times the type's (1.4, 1.7, 2.1, 0.95), falling as a level does. Each
  engine's output is trimmed back to a saw's loudness (the fits took 2 to 5 dB off).
- **Loudness and colour.** EFFORT moves the level 9 dB each way (forte against pp 10 dB measured); the tilt at soft
  is 8 dB at 3 kHz, not 10; Rd by type (BASS 0.85, TENOR 1.05, ALTO 0.8, SOPRANO 2.1 times) and less Rd movement with
  EFFORT for the women.
- **Breath and noise.** The aspiration leaks through the closed phase at 0.5 (a modal voice's puffs measured 1.6 to
  2.0 pulsed, not 3); a breathy voice's leaks less. Jitter and shimmer by type: the women's periods much steadier.
- **Drift.** Each note has its own slope (4 cents a second SD), its own two swings of a few cents (0.4 to 0.9 Hz)
  and the old 3.5 cent walk. The slope and the swings are the choir's, so a choir drifts together, and EVEN (VIB
  REGULARITY) takes them to a third. Every random draw is the note's own: seeded by the song's seed, the key, the
  vowel and the count of notes sung, so a render repeats and two notes differ.
- **Fry.** A steady low rate a note keeps (1.25 to 1.6 times down), a little irregular, the men rougher.
- **Phonemes.** Smoothstep between targets, not lines, and consonants 1.25 times quicker.
- **CUBE.** Its notes are read as pitch-synchronous grains (TD-PSOLA, Hann windows two periods long), so its
  envelope is held in frequency while the pitch moves. Its frames' excitation phases are spread above the 3rd
  harmonic (Tables.cpp, seeded). A type axis: the tract scaled by type against the register's own length. The register
  is chosen by the note, not the period, so the vibrato no longer flips it.

The characters (GHOST CHOIR, GOBLINS, LUTEFISK and the rest) keep the old damping, scoop from below, the walk alone
and no type fit. They do get the smoother phoneme moves, the release, the level dip, the onset swell and the trims.
Their tests (s88voicetypes) pass, with FINE +50 now allowed 12 cents, not 6.

**The headline count.** Cells (engine by type by measure) inside the real singers' IQR: **148 of 918 before, 313
after**. 541 cells moved closer to the real range, 131 moved away, 246 stayed. Per engine and type, of 59 rows:

| | BASS | TENOR | ALTO | SOPRANO |
|---|---|---|---|---|
| KLATT | 9 > 23 | 7 > 20 | 5 > 10 | 13 > 25 |
| TUBE | 14 > 19 | 10 > 20 | 10 > 10 | 11 > 28 |
| FOF | 10 > 25 | 10 > 19 | 5 > 9 | 10 > 24 |
| CUBE | 12 > 26 | 9 > 25 | 4 > 10 | 9 > 23 |

That is not most rows. The ALTO's IQRs rest on two singers and are a few percent wide.

**Selected rows, before > after** (`*` inside the IQR; the real median and IQR first):

```
pitch: wander of a held straight note (SD of the slow contour) (cents) all: 3.20 [2.70, 4.60]
 BASS 3.15 [2.38, 3.77] | KLATT 1.50 > 2.50* | TUBE 1.50 > 2.20 | FOF 1.50 > 2.70* | CUBE 1.50 > 2.60*
 TENOR 5.10 [4.67, 5.53] | KLATT 1.50 > 4.20 | TUBE 1.50 > 3.50 | FOF 1.50 > 3.90 | CUBE 1.50 > 3.90
 ALTO 3.05 [2.98, 3.13] | KLATT 1.10 > 2.90 | TUBE 1.80 > 2.50 | FOF 1.20 > 2.80 | CUBE 1.10 > 3.00*
 SOPRANO 2.70 [2.40, 3.25] | KLATT 0.90 > 2.10 | TUBE 1.90 > 1.70 | FOF 0.90 > 2.20 | CUBE 0.90 > 2.20
pitch: drift of a held straight note (cents/s (abs)) all: 4.70 [4.35, 7.85]
 BASS 7.15 [5.90, 8.02] | KLATT 1.20 > 2.85 | TUBE 3.20 > 1.50 | FOF 1.00 > 2.80 | CUBE 1.20 > 2.50
 TENOR 7.83 [4.74, 11.3] | KLATT 1.10 > 2.10 | TUBE 3.20 > 4.00 | FOF 1.20 > 2.80 | CUBE 1.20 > 2.80
 ALTO 3.85 [3.53, 4.17] | KLATT 1.30 > 1.90 | TUBE 3.00 > 2.40 | FOF 1.30 > 2.70 | CUBE 1.20 > 1.90
 SOPRANO 4.40 [4.00, 4.60] | KLATT 2.10 > 1.60 | TUBE 2.50 > 1.60 | FOF 2.10 > 1.90 | CUBE 2.00 > 1.80
pitch: jitter, local (%) all: 0.15 [0.08, 0.32]
 BASS 0.29 [0.20, 0.36] | KLATT 0.37 > 0.20 | TUBE 0.27* > 0.17 | FOF 0.59 > 0.31* | CUBE 0.44 > 0.30*
 TENOR 0.43 [0.28, 0.83] | KLATT 0.36* > 0.28 | TUBE 0.35* > 0.28 | FOF 0.61* > 0.46* | CUBE 0.44* > 0.36*
 ALTO 0.08 [0.08, 0.08] | KLATT 0.37 > 0.14 | TUBE 0.28 > 0.12 | FOF 0.62 > 0.26 | CUBE 0.33 > 0.36
 SOPRANO 0.08 [0.05, 0.09] | KLATT 0.36 > 0.09* | TUBE 0.26 > 0.09* | FOF 0.47 > 0.18 | CUBE 0.31 > 0.37
onset: scoop, its size either way (cents) all: 56.3 [48.9, 67.5]
 BASS 61.8 [55.1, 73.0] | KLATT 13.9 > 46.6 | TUBE 24.5 > 32.8 | FOF 13.4 > 47.9 | CUBE 13.8 > 49.9
 TENOR 62.3 [53.8, 94.1] | KLATT 8.82 > 43.3 | TUBE 19.0 > 53.0 | FOF 9.65 > 48.2 | CUBE 14.2 > 51.2
 ALTO 79.0 [72.9, 85.2] | KLATT 11.9 > 66.4 | TUBE 14.4 > 49.0 | FOF 15.1 > 54.6 | CUBE 17.4 > 61.8
 SOPRANO 48.1 [42.7, 49.8] | KLATT 13.7 > 65.0 | TUBE 17.3 > 58.4 | FOF 18.0 > 61.2 | CUBE 16.6 > 64.7
onset: settles within 15 cents after (ms) all: 175 [148, 237]
 BASS 188 [138, 266] | KLATT 0.00 > 135 | TUBE 25.0 > 130 | FOF 0.00 > 130 | CUBE 0.00 > 135
 TENOR 273 [239, 339] | KLATT 0.00 > 130 | TUBE 10.00 > 125 | FOF 0.00 > 135 | CUBE 0.00 > 130
 ALTO 193 [183, 203] | KLATT 0.00 > 147 | TUBE 0.00 > 145 | FOF 5.00 > 150 | CUBE 10.00 > 155
 SOPRANO 155 [130, 178] | KLATT 0.00 > 150* | TUBE 10.00 > 170* | FOF 15.0 > 157* | CUBE 5.00 > 165*
onset: attack 10..90 % (ms) all: 170 [156, 221]
 BASS 199 [170, 224] | KLATT 18.0 > 138 | TUBE 32.0 > 188* | FOF 162 > 214* | CUBE 84.0 > 172*
 TENOR 213 [166, 267] | KLATT 20.0 > 146 | TUBE 32.0 > 174* | FOF 160 > 212* | CUBE 84.0 > 174*
 ALTO 103 [76.3, 129] | KLATT 16.0 > 180 | TUBE 20.0 > 198 | FOF 200 > 210 | CUBE 34.0 > 180
 SOPRANO 162 [147, 194] | KLATT 18.0 > 86.0 | TUBE 96.0 > 162* | FOF 202 > 212 | CUBE 34.0 > 180*
offset: decay 90..10 % (ms) all: 87.8 [56.9, 104]
 BASS 90.8 [61.9, 102] | KLATT 18.0 > 98.0* | TUBE 18.0 > 96.0* | FOF 18.0 > 96.0* | CUBE 14.0 > 96.0*
 TENOR 112 [98.3, 130] | KLATT 18.0 > 114* | TUBE 20.0 > 118* | FOF 16.0 > 114* | CUBE 14.0 > 116*
 ALTO 140 [119, 161] | KLATT 16.0 > 138* | TUBE 16.0 > 138* | FOF 18.0 > 136* | CUBE 16.0 > 138*
 SOPRANO 59.9 [39.9, 81.8] | KLATT 18.0 > 66.0* | TUBE 16.0 > 66.0* | FOF 18.0 > 68.0* | CUBE 12.0 > 66.0*
vibrato: rate (held, forte and pp) (Hz) all: 5.12 [4.86, 5.49]
 BASS 4.94 [4.83, 5.16] | KLATT 5.88 > 5.13* | TUBE 5.88 > 5.16 | FOF 5.88 > 5.13* | CUBE 5.88 > 5.13*
 TENOR 5.20 [5.04, 5.38] | KLATT 5.88 > 5.41 | TUBE 5.88 > 5.41 | FOF 5.88 > 5.41 | CUBE 5.88 > 5.41
 ALTO 5.08 [5.07, 5.10] | KLATT 5.88 > 5.26 | TUBE 5.88 > 5.30 | FOF 5.88 > 5.26 | CUBE 5.88 > 5.26
 SOPRANO 5.25 [4.84, 5.70] | KLATT 5.88 > 5.41* | TUBE 5.88 > 5.56* | FOF 5.88 > 5.41* | CUBE 5.88 > 5.41*
vibrato: extent (half peak to peak) (cents) all: 67.7 [59.4, 82.9]
 BASS 55.9 [43.8, 65.4] | KLATT 36.5 > 52.6* | TUBE 38.8 > 51.2* | FOF 36.6 > 52.6* | CUBE 36.5 > 52.7*
 TENOR 60.3 [55.7, 62.7] | KLATT 36.6 > 55.8* | TUBE 38.6 > 59.5* | FOF 36.8 > 56.9* | CUBE 36.4 > 56.0*
 ALTO 67.9 [63.4, 72.5] | KLATT 37.5 > 64.6* | TUBE 36.1 > 69.6* | FOF 38.1 > 63.8* | CUBE 37.6 > 63.9*
 SOPRANO 86.4 [74.1, 94.8] | KLATT 38.2 > 79.5* | TUBE 36.3 > 87.4* | FOF 38.3 > 80.7* | CUBE 38.3 > 79.4*
vibrato: onset, extent at half (from the note start) (s) all: 0.21 [0.19, 0.23]
 BASS 0.23 [0.20, 0.25] | KLATT 0.50 > 0.27 | TUBE 0.50 > 0.27 | FOF 0.50 > 0.32 | CUBE 0.50 > 0.32
 TENOR 0.20 [0.18, 0.22] | KLATT 0.50 > 0.26 | TUBE 0.50 > 0.26 | FOF 0.50 > 0.26 | CUBE 0.50 > 0.26
 ALTO 0.36 [0.28, 0.44] | KLATT 0.50 > 0.26 | TUBE 0.50 > 0.26 | FOF 0.50 > 0.26 | CUBE 0.50 > 0.27
 SOPRANO 0.20 [0.19, 0.22] | KLATT 0.50 > 0.25 | TUBE 0.50 > 0.25 | FOF 0.50 > 0.25 | CUBE 0.50 > 0.25
vibrato: level moving with it (dB p-p) all: 1.71 [1.38, 1.85]
 BASS 1.70 [1.43, 1.87] | KLATT 0.86 > 1.22 | TUBE 1.09 > 2.00 | FOF 1.70* > 1.90 | CUBE 0.12 > 0.92
 TENOR 1.55 [1.39, 1.72] | KLATT 0.92 > 1.58* | TUBE 1.07 > 1.76 | FOF 1.40* > 2.26 | CUBE 0.12 > 1.03
 ALTO 1.45 [1.28, 1.61] | KLATT 0.90 > 1.59* | TUBE 1.52* > 2.57 | FOF 1.41* > 2.39 | CUBE 0.12 > 1.53*
 SOPRANO 1.71 [1.52, 2.18] | KLATT 1.01 > 1.81* | TUBE 1.20 > 2.39 | FOF 1.56* > 2.61 | CUBE 0.14 > 1.87*
vibrato: each harmonic moving with it (median of H1..H12) (dB p-p) all: 4.44 [3.86, 5.56]
 BASS 4.00 [3.54, 4.39] | KLATT 1.56 > 2.44 | TUBE 1.52 > 2.27 | FOF 2.65 > 3.65* | CUBE 1.06 > 1.47
 TENOR 3.93 [3.65, 4.18] | KLATT 1.90 > 2.71 | TUBE 1.54 > 2.68 | FOF 4.01* > 4.39 | CUBE 1.06 > 1.62
 ALTO 4.52 [4.32, 4.71] | KLATT 1.75 > 3.36 | TUBE 1.55 > 3.04 | FOF 3.83 > 6.74 | CUBE 0.90 > 2.22
 SOPRANO 5.60 [5.18, 5.81] | KLATT 2.10 > 4.53 | TUBE 1.48 > 2.86 | FOF 4.21 > 3.65 | CUBE 0.98 > 2.45
spectrum: H1-H2 (straight) (dB) all: 4.00 [-0.18, 12.3]
 BASS -1.95 [-4.30, -0.57] | KLATT 3.40 > -2.40* | TUBE -1.70* > -3.00* | FOF 6.30 > 4.20 | CUBE 0.70 > 2.40
 TENOR 2.65 [1.01, 4.69] | KLATT 0.00 > -0.10 | TUBE 2.30* > 2.10* | FOF 5.60 > 5.90 | CUBE 0.70 > 0.40
 ALTO 4.45 [3.23, 5.68] | KLATT 11.3 > 8.40 | TUBE 12.9 > 10.1 | FOF 9.70 > 7.60 | CUBE 15.3 > 14.2
 SOPRANO 13.4 [12.3, 15.2] | KLATT 4.10 > 14.6* | TUBE 4.20 > 12.9* | FOF 6.90 > 13.3* | CUBE 15.3 > 11.8
spectrum: tilt through the harmonics to 5 kHz (straight) (dB/oct) all: -11.3 [-12.4, -10.4]
 BASS -11.1 [-11.7, -9.99] | KLATT -25.5 > -18.9 | TUBE -10.5* > -8.30 | FOF -15.7 > -13.9 | CUBE -10.6* > -11.8
 TENOR -10.7 [-11.2, -9.25] | KLATT -22.3 > -18.4 | TUBE -11.0* > -9.40* | FOF -15.0 > -12.0 | CUBE -10.6* > -11.0*
 ALTO -14.0 [-15.3, -12.6] | KLATT -18.5 > -16.8 | TUBE -10.8 > -11.1 | FOF -14.7* > -11.1 | CUBE -10.5 > -12.0
 SOPRANO -12.3 [-14.6, -10.4] | KLATT -16.4 > -17.2 | TUBE -11.3* > -13.3* | FOF -14.6* > -12.7* | CUBE -10.5* > -10.2
spectrum: singer's formant, strongest 2.5-3.5 kHz re strongest (forte) (dB) all: -15.7 [-18.6, -12.1]
 BASS -12.5 [-15.4, -8.20] | KLATT -43.5 > -16.1 | TUBE -33.9 > -27.0 | FOF -46.4 > -18.8 | CUBE -23.6 > -21.0
 TENOR -10.8 [-19.6, -4.80] | KLATT -35.6 > -18.9* | TUBE -36.1 > -24.0 | FOF -36.2 > -19.9 | CUBE -23.6 > -19.7
 ALTO -18.0 [-19.2, -16.9] | KLATT -31.0 > -25.0 | TUBE -24.5 > -23.6 | FOF -25.6 > -22.4 | CUBE -21.9 > -21.9
 SOPRANO -18.4 [-19.0, -16.3] | KLATT -29.7 > -19.8 | TUBE -28.0 > -27.8 | FOF -33.6 > -22.7 | CUBE -23.0 > -17.4*
noise: HNR (straight) (dB) all: 30.2 [25.9, 38.2]
 BASS 28.4 [25.6, 30.1] | KLATT 26.3* > 29.7* | TUBE 27.4* > 31.6 | FOF 26.0* > 27.2* | CUBE 28.0* > 29.2*
 TENOR 22.2 [21.0, 24.2] | KLATT 26.2 > 28.1 | TUBE 26.0 > 27.1 | FOF 25.2 > 26.5 | CUBE 27.9 > 27.0
 ALTO 35.0 [33.5, 36.6] | KLATT 28.6 > 34.9* | TUBE 30.6 > 39.4 | FOF 24.4 > 25.4 | CUBE 27.6 > 31.2
 SOPRANO 38.7 [35.3, 39.7] | KLATT 26.1 > 36.1* | TUBE 26.3 > 39.6* | FOF 21.6 > 29.5 | CUBE 27.4 > 29.3
dynamics: forte against pp, level (dB) all: 10.1 [6.40, 12.6]
 BASS 10.4 [8.86, 11.0] | KLATT 5.65 > 10.8* | TUBE 6.30 > 10.7* | FOF 5.75 > 11.3 | CUBE 5.90 > 10.3*
 TENOR 11.3 [8.48, 14.7] | KLATT 6.30 > 10.8* | TUBE 5.50 > 10.4* | FOF 5.60 > 10.8* | CUBE 5.90 > 10.4*
 ALTO 11.9 [11.6, 12.1] | KLATT 4.40 > 10.6 | TUBE 4.80 > 10.2 | FOF 4.95 > 10.8 | CUBE 6.00 > 10.3
 SOPRANO 6.40 [4.08, 10.9] | KLATT 4.90* > 9.70* | TUBE 4.70* > 9.60* | FOF 5.00* > 9.95* | CUBE 6.00* > 10.4*
transitions: up (ms) all: 109 [49.4, 122]
 BASS 64.7 [45.8, 107] | KLATT 48.8* > 81.9* | TUBE 49.4* > 73.7* | FOF 48.4* > 74.3* | CUBE 50.9* > 84.2*
 TENOR 117 [101, 121] | KLATT 50.2 > 117* | TUBE 50.1 > 98.5 | FOF 49.7 > 113* | CUBE 50.8 > 119*
 ALTO 48.3 [47.7, 48.9] | KLATT 49.7 > 50.7 | TUBE 49.1 > 47.5 | FOF 49.4 > 47.9* | CUBE 50.2 > 50.8
 SOPRANO 111 [86.6, 135] | KLATT 49.3 > 111* | TUBE 50.0 > 111* | FOF 48.2 > 114* | CUBE 49.9 > 114*
transitions: down (ms) all: 56.4 [48.6, 105]
 BASS 47.3 [40.7, 52.9] | KLATT 48.2* > 46.1* | TUBE 48.9* > 44.1* | FOF 48.0* > 45.9* | CUBE 47.9* > 46.7*
 TENOR 78.8 [60.1, 99.1] | KLATT 48.5 > 72.1* | TUBE 49.2 > 66.1* | FOF 46.5 > 69.5* | CUBE 47.9 > 73.8*
 ALTO 48.5 [46.4, 50.5] | KLATT 48.8* > 47.4* | TUBE 47.2* > 47.2* | FOF 48.7* > 47.6* | CUBE 49.4* > 49.2*
 SOPRANO 102 [61.2, 139] | KLATT 48.1 > 96.4* | TUBE 48.2 > 96.9* | FOF 48.6 > 95.8* | CUBE 48.4 > 96.1*
transitions: overshoot past the new note (cents) all: 17.8 [16.4, 32.6]
 BASS 20.6 [17.9, 29.4] | KLATT 8.00 > 24.7* | TUBE 7.00 > 25.4* | FOF 8.00 > 25.3* | CUBE 8.40 > 25.4*
 TENOR 25.6 [12.6, 38.5] | KLATT 8.10 > 20.9* | TUBE 7.20 > 22.8* | FOF 8.90 > 21.5* | CUBE 8.40 > 20.7*
 ALTO 15.9 [15.6, 16.1] | KLATT 6.40 > 26.1 | TUBE 6.40 > 24.8 | FOF 6.60 > 26.1 | CUBE 6.30 > 25.8
 SOPRANO 17.3 [16.5, 30.9] | KLATT 5.90 > 20.4* | TUBE 6.50 > 18.9* | FOF 6.60 > 18.6* | CUBE 5.90 > 20.0*
transitions: preparation against the move (cents) all: 14.8 [10.7, 21.3]
 BASS 17.1 [15.9, 20.3] | KLATT 6.80 > 12.5 | TUBE 7.30 > 13.4 | FOF 7.60 > 13.3 | CUBE 6.70 > 13.2
 TENOR 9.90 [6.92, 15.7] | KLATT 6.80 > 12.5* | TUBE 7.00* > 13.1* | FOF 8.10* > 12.9* | CUBE 6.80 > 11.2*
 ALTO 10.1 [9.67, 10.6] | KLATT 4.90 > 10.2* | TUBE 7.00 > 10.9 | FOF 5.10 > 11.6 | CUBE 5.10 > 10.8
 SOPRANO 14.8 [11.5, 24.6] | KLATT 5.50 > 11.3 | TUBE 6.40 > 11.7* | FOF 5.70 > 11.7* | CUBE 5.00 > 11.1
transitions: level dip (dB) all: 2.70 [2.00, 3.15]
 BASS 2.75 [2.10, 2.88] | KLATT 1.10 > 3.00 | TUBE 1.50 > 3.20 | FOF 1.60 > 3.00 | CUBE 0.70 > 2.80*
 TENOR 1.85 [1.55, 2.52] | KLATT 1.10 > 2.90 | TUBE 1.50 > 3.20 | FOF 1.40 > 3.30 | CUBE 0.80 > 3.00
 ALTO 2.30 [2.20, 2.40] | KLATT 1.10 > 3.50 | TUBE 1.10 > 3.10 | FOF 1.90 > 3.50 | CUBE 0.40 > 2.40*
 SOPRANO 3.30 [2.55, 3.40] | KLATT 1.40 > 3.20* | TUBE 1.00 > 3.00* | FOF 2.10 > 4.00 | CUBE 0.40 > 2.70*
breathy: HNR (dB) all: 20.8 [18.8, 24.1]
 BASS 17.5 [17.1, 19.4] | KLATT 24.1 > 19.8 | TUBE 24.4 > 27.0 | FOF 26.9 > 26.6 | CUBE 12.3 > 9.85
 TENOR 21.0 [19.1, 23.2] | KLATT 22.2* > 17.6 | TUBE 25.1 > 27.0 | FOF 26.6 > 25.0 | CUBE 13.1 > 9.50
 ALTO 22.0 [21.3, 22.7] | KLATT 26.5 > 24.8 | TUBE 28.4 > 30.9 | FOF 27.3 > 27.4 | CUBE 12.4 > 14.5
 SOPRANO 24.5 [22.9, 27.5] | KLATT 25.3* > 20.9 | TUBE 26.8* > 31.1 | FOF 25.9* > 26.6* | CUBE 10.5 > 11.2
fry: jitter, local (%) all: 1.31 [0.51, 2.84]
 BASS 2.71 [1.83, 6.46] | KLATT 0.71 > 1.58 | TUBE - > 1.54 | FOF - > 1.67 | CUBE - > 2.62*
 TENOR 2.85 [2.05, 3.31] | KLATT - > 2.00 | TUBE - > 1.54 | FOF - > 1.85 | CUBE - > 2.49*
 ALTO 0.67 [0.64, 0.69] | KLATT 9.71 > 0.70 | TUBE 11.0 > 0.70 | FOF 13.0 > 0.75 | CUBE - > 1.03
 SOPRANO 0.41 [0.37, 1.31] | KLATT 9.58 > 0.73* | TUBE 11.0 > 0.63* | FOF 12.2 > 0.75* | CUBE - > 0.91*
words: share of the phrase in gaps () all: 0.06 [0.05, 0.07]
 BASS 0.08 [0.06, 0.09] | KLATT 0.05 > 0.04 | TUBE 0.04 > 0.04 | FOF 0.05 > 0.04 | CUBE 0.05 > 0.04
 TENOR 0.06 [0.05, 0.07] | KLATT 0.05 > 0.04 | TUBE 0.05 > 0.04 | FOF 0.05 > 0.04 | CUBE 0.05 > 0.04
 ALTO 0.05 [0.04, 0.05] | KLATT 0.04* > 0.04 | TUBE 0.05* > 0.04 | FOF 0.04 > 0.03 | CUBE 0.04* > 0.03
 SOPRANO 0.05 [0.04, 0.06] | KLATT 0.05* > 0.02 | TUBE 0.05* > 0.02 | FOF 0.03 > 0.02 | CUBE 0.05* > 0.03
words: transitions 20..80 % in the phrase (ms) all: 88.7 [77.8, 103]
 BASS 91.8 [76.5, 99.1] | KLATT 80.2* > 49.3 | TUBE 68.0 > 73.2 | FOF 64.3 > 66.7 | CUBE 106 > 89.4*
 TENOR 106 [99.6, 108] | KLATT 65.8 > 98.7 | TUBE 67.7 > 77.7 | FOF 64.5 > 71.6 | CUBE 106* > 119
 ALTO 69.6 [60.1, 79.2] | KLATT 85.6 > 84.0 | TUBE 62.1* > 72.5* | FOF 84.3 > 77.0* | CUBE 89.7 > 83.7
 SOPRANO 86.3 [77.5, 91.5] | KLATT 83.0* > 104 | TUBE 71.0 > 117 | FOF 77.3 > 102 | CUBE 95.6 > 109
```

**What moved away, and why.** The words' share in gaps (0.05 > 0.03 to 0.04): the consonants are quicker, so their
median gap fits but fewer gaps read. The belt H1-H2 of the men (-11 against -3.5) and the belt SPR of the sopranos: the
ring and Rd fits are for the straight and forte notes, and belt goes past them. The breathy HNR on CUBE (10 against 17
to 24). The straight HNR over 2 kHz of the women on KLATT and TUBE (the leak's noise is lower now). TUBE's tilt and
excitation sharpness, which the ring brightens. The vibrato's level and harmonics on FOF, which now move too much.

**What is still wrong.** Drift is half the singers' (2 to 3 against 4 to 8 cents a second): the full slope put held
notes 10 to 15 cents off and spoiled the triads' just tuning, so the tests that guard those held it back. Wander is
low on the tenors (3.5 to 4 against 5). The singer's formant is still short on KLATT and FOF for the tenors and on
TUBE for all. CUBE's breathy voice is too noisy and its H1-H2 too low for the women. The phrase transitions of the
sopranos are slow (110 to 120 against 86 ms) while their scale transitions fit. The level dip is a little deep for
the tenors. The alto's arpeggios are slow.

**Tests changed by the fits** (each says why in place): s88tune's held-note tolerances (20 cents held, 20 drift, a
seed's mean SD under 10, settle within 600 ms, 650 legato) and its vibrato extent and rate (the TENOR's, by its
10th and 90th percentiles, with VIB DELAY 600 for the still window); s88voice's SCOOP (either side), SCATTER (the
onset changes) and its loudness (trims); s88voicetypes' FINE (12 cents). The VIB DELAY tip now reads "How long a note
takes to grow its full vibrato".

**Cost.** wasm, 8 voices by 4 singers, ms per second of audio: KLATT 99 > 114, TUBE 143 > 152, FOF 133 > 148, CUBE
164 > 196. The machine was loaded (load average 17 to 40) for the after numbers, so they overstate it. Native TUBE: 11.0
> 11.5 % of a core.

**For a listener to decide.** Whether the scoop from above is right for this music (the singers measured do it,
classical exercises). Whether the 400 ms swell is too slow for pop lines. Whether the trimmed level and the 9 dB
EFFORT range leave headroom (the soprano phrase peaks at -1.5 dBFS). Whether CUBE's grains sound smooth on fast
vibrato. Whether the drift should go the whole way to the measured, held notes off by 10 to 15 cents.

## 7. The second pass: a review, new measures, fixes, 2026-12-15

A sceptical review of the first pass (section 6), seven new measures (`tools/voice_more.mjs`, on the recordings and
on the engines), and the fixes they called for. The numbers below are medians over the 16 cells (4 engines by 4
types) against the 19 singers. "In the IQR" counts the cells inside the singers' middle half, type by type.

### The review

- **The ring was a lift on the output, not a resonance.** The first pass put the singer's formant in as a band-pass on
  the tract's output (500 Hz wide, at 2.9 kHz). That multiplies what each vowel already has near 3 kHz: EE came out
  5 dB over the singers, OH and OO 14 to 31 dB under them (the singers' spread over the vowels is 8 to 12 dB), and
  every SH and S went up by about 17 dB with it. It is now its own resonance: three narrow bands on the singer's F3, F4
  and F5 (60 Hz, alternating in sign as a parallel synthesiser's are), excited by the voiced source beside the tract,
  less behind a back vowel and less past forte. The singer's formant's error over vowels and types fell from 12 to 16
  dB RMS to 6 to 7 dB. A single wide band from the source rang out in half a millisecond and read as a click a period
  (excitation sharpness 3.9 against the singers' 2.1), so the narrow bands are what make it ring through the period.
- **Every note of a chord started its vibrato at the same phase** (each singer's phase was fixed by its place in the
  choir). Each note now draws its own.
- **The choir shares one wander and one slow drift.** That is on purpose (one breath, one room) and stays. Each
  singer's jitter, shimmer, vibrato cycle and drift are their own.
- **Sample rates.** 44.1, 48 and 96 kHz give the same pitch (within 1 cent), vibrato rate and extent, F1 to F3 and
  centroid. DC is about -1e-5 of full scale. Denormals are flushed on every filter state, the new ones included.
- **Clicks.** A detector over 10 kHz (a sample 8 times its neighbourhood's level) on a phrase, a note on and off, and
  fricatives finds KLATT and CUBE clean at note on and off and phoneme changes. TUBE and FOF trip it many times a
  phrase both before and after this pass, at their glottal pulses (the detector reads a sharp pulse in a quiet
  stretch as a click). Their worst peaks fell (TUBE's sh-s from 199 to 70 times the neighbourhood, FOF's phrase from
  327 to 74). Whether any of it is audible is for a listener.

### The new measures

| measure | the singers | START | now |
|---|---|---|---|
| repeats: two takes of one note, pitch contours RMS apart (cents) | 75 to 112 | 27 to 65 | 22 to 64 (too alike) |
| repeats: level contours RMS apart (dB) | 2.6 to 4.5 | 1.3 to 8 | 1.2 to 6.4 |
| vibrato shape: near its peaks (0.67 a sine) | 0.66 to 0.67 | 0.67 to 0.68 | 0.67 to 0.68 |
| vibrato shape: rise's share of a cycle | 0.50 to 0.52 | 0.50 | 0.50 |
| vibrato shape: extent drift in a note (CV %) | 9 to 13.5 | 12 to 15.5 | 11 to 16 |
| vibrato shape: the slower component (cents) | 4.9 to 7.4 | 3.7 to 6.3 | 4.0 to 6.5 |
| vibrato: H1's level against the pitch (dB p-p, men) | 2.5 to 2.9 | 0.4 to 1.3 | 0.4 to 1.5 |
| vibrato: H4's level against the pitch (dB p-p) | 4.5 to 8 | 1.4 to 4.3 | 1.3 to 5.4 |
| joins: same-pitch joins re-articulated | 0.38 to 0.75 | 1.0 | 0.75 to 1.0 |
| joins: level dip at a legato join (dB) | 2.8 to 3.9 | 2.1 to 6.6 | 2.1 to 6.3 |
| breath before a phrase from silence | half of them, 250 ms | never | never |
| words: pitch 30 ms into a vowel after a consonant (cents) | -20 to +18 | -160 to +23 | -83 to +14 |
| words: pitch at a voiced consonant's floor (cents) | -35 to -147 | -5 to -160 | 0 to -94 |
| words: F2 into the vowel (ms) | 114 to 183 | 40 to 210 | 78 to 210 |
| tuning, women: H1 over H2 and H3 on EH at 450..600 Hz (dB) | 8.5 | 13 to 19 | 13 to 19 |

The per-harmonic phase against the vibrato is in the tool, but the recordings' room puts its own phase on each
harmonic, so it is not used for fitting. The vibrato's shape (a sine, even, its rate and extent drifting) matched the
singers already.

### What was fixed

1. **The ring** (above): a resonance of its own, by vowel, the engine's source and the effort. Belt's singing power
   ratio is now the singers' (-14.7 against -13.6 dB, it was -10.7), and forte's is nearer (-18.6 against -14.4).
2. **The straight tone has a little vibrato.** The singers' straight long tones hold an uneven wobble at the
   vibrato's rate, 6 cents half peak to peak (13 % of them even read as vibrato). The classic types now keep that
   much under a straight note, uneven cycle to cycle, less as JUST pulls the singers onto the chord.
3. **Breathy voices keep their second harmonic.** BREATH over 30 lowers the ceiling on Rd (a gap left open, not a
   lax fold) and each engine's breath noise is set to the singers' breathy HNR. Breathy H1-H2 went from 13.6 to 7.1
   dB (the singers 7.0), its HNR from 24.9 to 23.3 dB (the singers 20.8). This was the hoot.
4. **Words: a word's pitch move lands by its vowel.** A word that opens on consonants makes its move in them, with no
   preparation, at a speed set by their length. The pitch 30 ms into the vowel was 56 to 160 cents under the note
   for the men and 38 to 63 under for the sopranos. Now the basses are within 20 cents, the tenors 43 to 83 under, the
   sopranos 21 to 36 under and the altos within 7.
5. **Words: a voiced consonant pulls the pitch down,** up to 0.4 semitone in 30 ms, the more it closes (M, N, Z, V
   more than L). The singers measure 35 to 50 cents at the floor.
6. **SOPRANO's vibrato** is 85, not 100: its held notes measured 100 to 107 cents half peak to peak, the sopranos 86.
   SCHOLA's level trim moved 1.3 dB with the ring.

Across the 918 cells of the survey (every measure, type and engine): 148 inside the singers' IQR at d7149199, 313 at
START, 330 now. The first try at a fix for the high women's hoot (F1 widened as it is tuned) changed nothing measurable
and was taken out.

### Headline numbers

| measure | real, all 19 | d7149199 | START | now | cells in the IQR |
|---|---|---|---|---|---|
| pitch: wander of a held straight note (SD of the slow contour) (cents) | 3.20 [2.70, 4.60] | 1.50 | 2.65 | 2.15 | 0 > 4 > 2 of 16 |
| pitch: drift of a held straight note (cents/s (abs)) | 4.70 [4.35, 7.85] | 1.30 | 2.25 | 2.50 | 0 > 0 > 0 of 16 |
| onset: scoop, its size either way (cents) | 56.3 [48.9, 67.5] | 14.3 | 52.1 | 52.5 | 0 > 0 > 0 of 16 |
| onset: attack 10..90 % (ms) | 170 [156, 221] | 34.0 | 180 | 162 | 0 > 8 > 4 of 16 |
| offset: decay 90..10 % (ms) | 87.8 [56.9, 104] | 17.0 | 106 | 106 | 0 > 16 > 16 of 16 |
| vibrato: rate (held, forte and pp) (Hz) | 5.12 [4.86, 5.49] | 5.88 | 5.35 | 5.36 | 0 > 7 > 7 of 16 |
| vibrato: extent (half peak to peak) (cents) | 67.7 [59.4, 82.9] | 37.1 | 61.6 | 62.6 | 0 > 16 > 16 of 16 |
| vibrato: level moving with it (dB p-p) | 1.71 [1.38, 1.85] | 1.04 | 1.84 | 1.54 | 5 > 5 > 8 of 16 |
| vibrato: each harmonic moving with it (median of H1..H12) (dB p-p) | 4.44 [3.86, 5.56] | 1.56 | 2.78 | 3.13 | 1 > 1 > 3 of 16 |
| spectrum: H1-H2 (straight) (dB) | 4.00 [-0.18, 12.3] | 4.90 | 6.75 | 5.25 | 2 > 6 > 5 of 16 |
| spectrum: tilt through the harmonics to 5 kHz (straight) (dB/oct) | -11.3 [-12.4, -10.4] | -12.9 | -12.0 | -11.1 | 8 > 4 > 4 of 16 |
| spectrum: singer's formant, strongest 2.5-3.5 kHz re strongest (forte) (dB) | -15.7 [-18.6, -12.1] | -30.4 | -21.4 | -19.9 | 0 > 2 > 7 of 16 |
| spectrum: singing power ratio (forte) (dB) | -14.4 [-18.4, -9.85] | -29.2 | -20.0 | -18.6 | 0 > 1 > 3 of 16 |
| noise: HNR (straight) (dB) | 30.2 [25.9, 38.2] | 26.3 | 29.4 | 28.5 | 4 > 6 > 7 of 16 |
| noise: aspiration pulse ratio (1 steady .. 4 pulsed) | 1.57 [1.50, 1.81] | 2.46 | 1.81 | 1.92 | 0 > 7 > 3 of 16 |
| source: excitation sharpness (high band, periodic part) | 2.06 [2.00, 2.15] | 2.58 | 2.50 | 2.30 | 2 > 1 > 3 of 16 |
| dynamics: SPR per 10 dB of level (swell) (dB/10 dB) | 2.63 [-0.39, 5.38] | 22.4 | 9.25 | 7.59 | 0 > 1 > 0 of 16 |
| breathy: HNR (dB) | 20.8 [18.8, 24.1] | 25.2 | 24.9 | 23.3 | 4 > 1 > 6 of 16 |
| breathy: H1-H2 (dB) | 7.00 [3.38, 9.60] | 17.3 | 13.6 | 7.08 | 1 > 0 > 3 of 16 |
| belt: H1-H2 (dB) | -0.20 [-2.98, 1.73] | -1.50 | -5.45 | -5.45 | 3 > 3 > 4 of 16 |
| belt: SPR (dB) | -13.6 [-15.6, -10.1] | -18.2 | -10.7 | -14.7 | 5 > 5 > 4 of 16 |
| words: gaps (consonants, breaths), median (ms) | 50.1 [44.5, 58.3] | 81.3 | 63.1 | 64.4 | 0 > 4 > 3 of 16 |
| words: F2 into the vowel, time to within 5 % (ms) | 155 [126, 170] | 120 | 123 | 153 | 1 > 3 > 4 of 16 |
| words: transitions 20..80 % in the phrase (ms) | 88.7 [77.8, 103] | 78.8 | 83.8 | 89.8 | 4 > 3 > 3 of 16 |

### What is still wrong, ranked

1. **The tone does not move with the vibrato enough.** Each harmonic moves 3.1 dB against the singers' 4.4, H1 in
   the men 0.4 to 1.5 against 2.5 to 2.9. In a singer the formants stay and the harmonics sweep through them. The
   engines' level sweep is smaller than the ear expects.
2. **Repeats are too alike.** Two takes of one note are 22 to 64 cents apart against the singers' 75 to 112. The
   note-to-note draws (scoop, vibrato onset, drift) are too small or too correlated.
3. **Drift and wander are low** (2.5 against 4.7 cents a second, 2.2 against 3.2 cents of wander). Held back by the tests that
   guard held tuning and just triads.
4. **The high women's F1 hoot on EH, EE and OH** (H1 13 to 19 dB over H2 and H3 against 8.5). Widening F1 did not
   move it. It needs the source's H1 to fall as F1 is tuned, or a tuning that stops short of H1.
5. **SPR still climbs 6 to 14 dB per 10 dB of level** against the singers' 0 to 6: the source brightens too much
   with EFFORT.
6. **Same-pitch joins are always re-articulated** (0.75 to 1.0 against 0.4 to 0.75).
7. **No breath before phrases from silence** unless BREATH SYNC is on (half the singers' phrases have one).
8. **FOF's breathy voice is too clean** (26 to 27 dB HNR against 17.5 to 24.5). Its breath noise goes through its own
   band-passes and its level control follows it.
9. **TUBE's voiced consonants dip too deep** (11 to 26 dB against 9), and the sopranos' phrase transitions are slow
   (100 to 146 against 86 ms).
10. **The singer's formant is short on the women at forte** (-22 to -26 against -18 dB).

### Fit or new part

An unattended fitter can fit, as parameters: drift and wander (if the tests' tolerances move with them), the
note-to-note draws behind the repeats, FOF's breath gain, TUBE's consonant depths, the women's ring, the legato join
rule for same-pitch notes, BREATH SYNC's default, and the per-engine breath and ring constants above. New parts are
needed for: the harmonics sweeping through fixed formants with the vibrato (a source whose spectrum is set per
harmonic, or the formants held while the pitch moves under them), the high women's source changing with F1 tuning,
and a source whose brightness does not run away with effort (a pressed source that stays dark).

### For a listener to decide

Whether the 6-cent wobble under a straight tone reads as alive or as out of tune in a choir. Whether the voiced
consonants' pitch dip sounds like singing or like a scoop. Whether breathy is now breathy enough. Whether the belt,
darker now at 3 kHz, still sounds like belt. Whether TUBE's and FOF's sharp pulses are heard as clicks. Whether
phrases should start with a breath by default. Compare `before.wav`, `after.wav` and `after-review.wav` (same
material, `tools/voice_play.mjs`).

### Cost

wasm, VOX LEAD, 8 notes by 4 singers, ms per second of audio, best of 3, START against now, back to back on a loaded
machine (load average 31): KLATT 129 > 141, TUBE 184 > 186, FOF 175 > 176, CUBE 235 > 240. The ring's three narrow
bands cost about a tenth more on KLATT than the one band did.

## 8. Pass two: the choir's distortion, the words, STYLE, 2026-12-15

Paul, on pass one: *"The voices are making progress but choir sounds quite saturated and distorted. The phonemes are
not distinguishable and sound very synthesized."* Those two came first; then STYLE (docs/VOICE-POP.md, section 7
there says what was built). Nobody has judged any of this by ear: every number here is a measure.

### 8.1 The choir's saturation: the voice's drive

- **The cause.** Every patch with a filter runs its voices through the drive's tanh (`Synth.cpp`, an ADAA shaper,
  the gain 1.4 / sqrt(DRIVE) after it), even at DRIVE 0. A singer's sum went in near full scale: the choir presets'
  held chord came out with a crest factor of 7.8 dB where the same notes without the filter had 14.5, and halving the
  operator's level left the track -8 to -9 dB off linear (`build/s88voicegain ui`, the "op 50%" column: CHOIR 3
  -8.9, CHOIR 4 -8.0, SOPRANO -7.4; a linear path is -330). Pass one made it worse by making the singers louder at
  forte (EFFORT's level, the per-engine trims), which pushed the sum further into the bend.
- **The fix.** A singer's level into the drive is divided by VOICE_HEADROOM (16, 24 dB) over DRIVE and given back
  after it, without the 1.4 lift: the tanh is in its straight part unless DRIVE asks for its bend. Now the "op 50%"
  residual is -44 to -49 dB for every choir preset (CHOIR 4 -21.6 and SCHOLA -1.5 are their routes, not the drive:
  the same at any headroom), the held chord's crest 14.2 dB (CHOIR 3, 13.9 CHOIR 4), and the level at forte as
  before (-22.7 dB against -22.2). The levels of the singer presets were retrimmed to -20 LUFS (`build/s88level`).
- **Not the causes** (measured, `build/s88voicegain ui ensemble [engine]`): the singers of a choir are not one
  waveform (four in unison, the median correlation of a pair over 100 ms windows 0.00 to 0.05, 0.23 on a tenor's
  IY; the choir's level over one singer's +0 dB, normalised as built), and the ring's narrow bands are each singer's
  own, at each singer's own pitch. Aliasing: a steady RESON or TUBE source is -48 to -59 dB THD+N at 44.1 and 96
  kHz alike (`thd [engine] [rate]`); FOF is -16 to -40 at 44.1 and 6 to 8 dB cleaner at 96 (its grains, rising with
  the note: C6 IY -16): FOF's own, not the choir's. CUBE's high notes carry -13 dB of inharmonic energy (C6) at
  every rate: its grains, not aliasing.
- **The master.** The 16-singer chord at forte is over full scale before the master (the four notes add); the master's
  limiter holds it (peak 0.84 at the master). In `choir.json` the SOPRANO track at its loudest note was -8 dBFS when
  the tanh squashed it and is +0.7 now: the master limiter (ceiling -1.5) takes it, as it takes any loud track.
- **The test** (`tests/s88voice.cpp`, THE ENSEMBLE AT FORTE): sixteen singers (a POLY chord, four a note) through a
  filter at velocity 127: no sample at full scale at the master, the level halved within -35 dB of linear (-43 now,
  -8 before), the median correlation of any pair of one note's singers under 0.3 (0.05).
- **choir.wav against choir-before.wav** (the same material): the soft four-part phrase's crest 12.8 against 12.0 dB,
  the loud one 12.3 against 11.2, the sixteen in unison 10.9 against 9.3.

### 8.2 The words: what is measured, and what changed

`tools/voice_words.mjs` measures, with nothing trained and nothing downloaded: the vowel space (F1 and F2 by LPC over
five held vowels, a man at G3 and a woman at D4, in Bark; VocalSet's straight long tones, the low note, the same
way), the consonants' separability (twenty consonants, each sung twenty ways, 20 mel bands over three slices of the
210 ms into the vowel's beat, in dB against the vowel; each token put to the nearest centroid of the others; chance
is 0.05), and a sung phrase's S and SH (their 4-8 kHz level at their loudest against the phrase's vowels). The
recordings have no phoneme labels, so the consonants are the engine's own separability; the vowels and the
sibilants are against real singers.

| | before (aebc5590) | after |
|---|---|---|
| S and SH, 4-8 kHz against the vowels (dB) | KLATT -20.6, CUBE -19.2, FOF -19.4, TUBE none found | KLATT -12.7, CUBE -12.7, FOF -10.4, TUBE none found |
| (VocalSet's excerpts -13.7, the pop a cappellas -6.0; their length 60 and 90 ms, the engine's 60 to 70) | | |
| vowels, 4-8 kHz against 0-12 kHz, AH, a man (dB) | KLATT -55, FOF -50, TUBE -36, CUBE -38 | KLATT -36, FOF -33, TUBE -36, CUBE -38 (POP: -36 -33 -38 -33) |
| (VocalSet straight AH, four singers: -16 to -38; the pop a cappellas' loud vowels -29.5) | | |
| consonants right, nearest centroid | KLATT 0.47, CUBE 0.41 | KLATT 0.44, CUBE 0.39, FOF 0.34, TUBE 0.34 (before the AIR: 0.45 / 0.43 / 0.39 / 0.32) |
| most confused pairs | F-TH, K-P, M-N, L-Y (KLATT); F-TH, K-P, L-W, B-DH (CUBE) | K-P, M-N, L-Y, L-W (KLATT); K-P, B-M, M-N, L-W (CUBE) |

- **The consonants were too quiet.** The frication and the bursts (the parallel branch) were 7 to 14 dB under the
  real singers' against the vowels, and did not follow EFFORT at all, so a louder singer's consonants sank further
  under the vowels. Up 7 dB (FRIC_LIFT), and with half of EFFORT's level. TUBE's frication up the same, but TUBE's S
  still does not show over its vowels at 4-8 kHz (-35 dB at the S against the vowel, KLATT -22 then): its noise
  sources are weak against its own voicing, not fixed here.
- **The vowels had nothing over 4 kHz** on RESON and FOF: the cascade's five formants and the grains stop there
  (RESON's AH -70 dB at 4-8 kHz under POP, -55 under CLASSICAL, against the singers' -16 to -38). That is much of
  "very synthesized" and a part of "not distinguishable" (place shows above F3). The AIR (`Choir::air`): the voiced
  source and its breath over 3.5 kHz (two high-passes), added beside the tract, AIR_K 5 (FOF 0.6 of it), as the
  higher formants a cascade leaves out would. 4-8 kHz now -33 to -36 dB.
- **Place by the transitions**: M's F2 locus 1270 Hz and N's 1340 were nearly one; now 1000 and 1650 (labial low,
  alveolar higher). F's 1100 and TH's 1290 now 950 and 1450. P's and B's burst lower and weaker (labial bursts are
  the weakest and most diffuse). F-TH left the KLATT's top confusions; M-N did not move (its murmur is one shape for
  both: the transitions alone carry it), K-P stays the most confused (the velar burst's peak follows the vowel's F2
  already; the classifier's window or the burst's level is next to look at).
- **The vowels.** The LPC vowel spaces (Bark squared, the pentagon i e a o u; VocalSet: men 9.5, women 13.0, closest
  pair 1.15 and 1.46 Bark): KLATT, TUBE and FOF are as wide as the singers' or wider for the woman (15 to 17), CUBE
  is not: its woman's vowels collapse (area 4.0, F1 near 600 Hz on i, e, a and o; closest pair a-o 0.37 Bark),
  before and after. The cube's frames are each register singer's spectrum sampled at the register's own pitch
  (F4: a countertenor's; B4 up: one soprano's), so at D4 a woman sings a man's F4 frames and F1 under f0 is lost.
  The men's are near the singers' (10.2 against 9.5; o-u 0.5 Bark against 1.15). The LPC is fragile on these:
  RESON's man's u reads F2 2100 (its F2 too weak for the LPC to find) and the AIR moves some readings; treat the
  areas as within a few Bark squared.
- **Which engine is most intelligible**: RESON (KLATT) by the consonants (0.44 to 0.48 against CUBE's 0.39 to 0.43,
  FOF's and TUBE's 0.32 to 0.39), and its woman's vowels are distinct where CUBE's are not. CUBE stays the default
  (Paul chose it for its sound, "the cube voice is excellent"); the margin on the consonants is a few points, and
  CUBE's consonants are RESON's. A listener should compare words.wav's first four pieces (RESON) with the next four
  (CUBE) and decide.
- **Not done** (part D of the brief): consonant timing against the beat, vowel shortening, diphthong timing (the
  diphthong's glide now starts inside a long note, STYLE's diph, but its timing was not measured against singers),
  final-consonant release and coarticulation speed were not measured against the recordings. Intelligibility by a
  recogniser: not measured (none on this machine without a download).

### 8.3 Pass one's faults, where they stand

| fault | what was done | measured |
|---|---|---|
| 1 harmonics move too little with vibrato | the source's level (VIB_AM 0.11) and Rd (VIB_RD 0.14) swing with the vibrato, classical types | not re-measured with voice_more |
| 2 repeats too alike | each note its own intonation (NOTE_SD 3 cents, a choir's by 1 - BLEND), its own vibrato phase and onset | not re-measured |
| 3 drift and wander low | a choir singer's slope its own share (SLOPE_OWN 0.35) over the shared one; SLOPE_SD and WANDER_C not raised | s88tune passes as it was |
| 4 the hoot on high women's notes | F1 pulled to the nearest harmonic over 300 Hz (f1Tune), Rd pressed a little with it | not re-measured |
| 5 ring rising too fast with level | ring down with EFFORT (RING_EFF 0.3 octaves over 50), EFFORT's pull on Rd 0.8 of the type's | 2-5 kHz +4.9 dB for +15.2 dB of level (3.2 a 10 dB; singers 0 to 6, the engine was 6 to 14) |
| 6 same-pitch notes re-articulated | not done | |
| 7 breath before a phrase by default | BREATH SYNC 0 is the STYLE's breath (CLASSICAL 22, POP 18, INTIMATE 30 ...) at three quarters, where the note can start early enough | |
| 8 FOF breathy too clean | FOF's breath twice as strong (BREATH_E 1.8 to 3.4) | not re-measured |
| 9 TUBE consonants, slow soprano transitions | TUBE's frication up 7 dB; nothing else | TUBE's S still not found |
| 10 women's ring at forte | the ring's fall begins at 450 Hz, not 350 | |
| clicks at glottal pulses (TUBE, FOF) | not investigated further: the 2nd-difference detector's 70x is the pulse's own sharp edge; the joins test passes (worst 2.5x the 99th percentile) | |

### 8.4 CPU

`tools/sing_cpu.mjs` (wasm, an 8-note chord, block 128), the median of three runs each, before and after
alternating, on a machine at load 25 to 32 (not quiet: read as roughly unchanged): KLATT 4 singers 13.8 to 14.7 %,
TUBE 4 singers 19.0 to 18.7 %, FOF 1 singer 6.6 to 7.0 %, FOF 4 singers 18.8 to 17.3 %. The AIR is two one-pole
filters a singer on RESON and FOF; STYLE's parts are per period or per block.

## References

- Gauffin, J. and Sundberg, J. (1989). Spectral correlates of glottal voice source waveform characteristics. JSHR 32.
- Henrich, N., d'Alessandro, C., Doval, B. and Castellengo, M. (2005). Glottal open quotient in singing: measurements
  and correlation with laryngeal mechanisms, vocal intensity, and fundamental frequency. JASA 117.
- Henrich, N., Smith, J. and Wolfe, J. (2011). Vocal tract resonances in singing: strategies used by sopranos, altos,
  tenors, and baritones. JASA 129.
- Horii, Y. (1989). Acoustic analysis of vocal vibrato: a theoretical interpretation of data. J. Voice 3.
- Joliveau, E., Smith, J. and Wolfe, J. (2004). Tuning of vocal tract resonance by sopranos. Nature 427.
- Klatt, D. H. and Klatt, L. C. (1990). Analysis, synthesis, and perception of voice quality variations among female
  and male talkers. JASA 87.
- Maher, R. C. and Beauchamp, J. (1990). An investigation of vocal vibrato for synthesis. Applied Acoustics 30.
- Omori, K. et al. (1996). Singing power ratio: quantitative evaluation of singing voice quality. J. Voice 10.
- Prame, E. (1994). Measurements of the vibrato rate of ten singers. JASA 96. Prame, E. (1997). Vibrato extent and
  intonation in professional Western lyric singing. JASA 102.
- Saitou, T., Unoki, M. and Akagi, M. (2005). Development of an F0 control model based on F0 dynamic characteristics
  for singing-voice synthesis. Speech Communication 46.
- Sundberg, J. (1995). The singer's formant revisited. STL-QPSR 36.
- Sundberg, J. and Nordenberg, M. (2006). Effects of vocal loudness variation on spectrum balance as reflected by the
  alpha measure of long-term-average spectra of speech. JASA 120.
- Umbert, M., Bonada, J., Goto, M., Nakano, T. and Sundberg, J. (2015). Expression control in singing voice synthesis.
  IEEE Signal Processing Magazine 32.
- Vurma, A. et al. (2024), on consonant durations in singing (as summarised in the literature survey; not re-read
  here).
- Wilkins, J., Seetharaman, P., Wahl, A. and Pardo, B. (2018). VocalSet: a singing voice dataset. ISMIR.

## Appendix A. Formants and formant tuning (low and high notes)

From `~/dev/stellate-ref/voice/_tools/extra.mjs`. Formants are F/bandwidth in Hz, by LPC on the lowest held note
(C3 for men, C4 for women), straight. Read them with section 5's caveats: o and u, and CUBE's fixed-phase frames, are
not tracked reliably.

    ## formants (Hz) and bandwidths, the lowest held note (C3 men, C4 women), straight: real | KLATT TUBE FOF CUBE
    MEN a: 656/158 1050/269 2693/110 | 661/81 1033/113 2510/364 | 650/57 1024/105 2374/271 | 695/97 1110/82 2560/285 | 582/110 1187/454 2786/454
    MEN e: 502/214 1663/130 2406/153 | 521/41 1692/186 2417/281 | 498/38 1587/174 2554/373 | 528/30 1724/82 2469/171 | 431/65 1809/180 2313/301
    MEN i: 299/128 1946/99 2652/91 | 266/15 2177/170 2860/197 | 268/19 2029/121 2826/322 | 292/53 2167/54 2798/121 | 358/152 2002/126 2418/442
    MEN o: 617/122 2408/181 2787/109 | 506/44 893/99 2376/441 | 510/30 906/74 2309/353 | 516/48 961/93 2486/409 | 506/228 2799/348 3372/84
    MEN u: 484/230 2388/142 2913/325 | 280/42 826/130 2267/451 | 278/37 828/91 3610/406 | 292/37 856/124 2396/350 | 422/221 2692/209 3106/341
    WOMEN a: 779/243 1289/154 3178/233 | 791/48 1291/58 2963/268 | 786/29 1269/98 2817/259 | 786/37 1316/20 3022/154 | 643/216 2615/401 3654/336
    WOMEN e: 530/182 1882/124 2926/223 | 599/113 2067/155 2915/194 | 562/66 1887/155 2989/415 | 650/67 2063/49 2930/141 | 495/77 1573/99 2117/121
    WOMEN i: 292/65 2422/142 3160/308 | 341/149 2602/144 3298/173 | 329/139 2463/131 3142/301 | 481/137 2591/77 3311/176 | 426/147 1830/192 2106/219
    WOMEN o: 507/109 969/147 2922/280 | 588/108 1073/89 2757/262 | 577/93 1063/68 2712/334 | 632/128 1151/71 2834/277 | 536/101 945/278 2634/217
    WOMEN u: 302/122 885/179 2627/180 | 437/178 1035/79 2631/266 | 427/185 1029/80 2932/312 | 500/93 1062/43 2710/474 | 641/377 2662/231 3079/296

    ## the strongest harmonic, and H1 against the strongest other (dB), the highest note (F4 men, F5 women), straight
    MEN a: H3 -13dB | H2 -17dB | H2 -18dB | H2 -20dB | H3 -11dB
    MEN e: H2 -2dB | H1 24dB | H1 14dB | H1 26dB | H1 5dB
    MEN i: H3 2dB | H1 18dB | H1 22dB | H1 20dB | H1 11dB
    MEN o: H2 -2dB | H1 18dB | H1 19dB | H1 19dB | H2 -2dB
    MEN u: H1 7dB | H1 12dB | H1 12dB | H1 16dB | H1 6dB
    WOMEN a: H1 2dB | H1 7dB | H1 9dB | H1 18dB | H1 6dB
    WOMEN e: H1 14dB | H1 9dB | H1 23dB | H1 10dB | H1 10dB
    WOMEN i: H1 14dB | H1 12dB | H1 3dB | H1 20dB | H1 10dB
    WOMEN o: H1 4dB | H1 23dB | H1 26dB | H1 21dB | H1 18dB
    WOMEN u: H1 13dB | H1 30dB | H1 35dB | H1 29dB | H1 19dB

    ## vibrato coupling per 10 cents of extent (forte and pp held notes): harmonics AM dB, centroid Hz, level dB
    real 0.67 dB, 12.5 Hz, 0.26 dB
    KLATT 0.51 dB, 7.2 Hz, 0.24 dB
    TUBE 0.39 dB, 6.3 Hz, 0.31 dB
    FOF 1.04 dB, 9.6 Hz, 0.39 dB
    CUBE 0.27 dB, 4.5 Hz, 0.03 dB

## Appendix B. The full tables

Generated by `node tools/voice_survey.mjs compare REF ENG --md`. Each row is a type: the real singers' median, the IQR
and the count, then each engine's value.

**pitch: wander of a held straight note (SD of the slow contour)** (cents). All 19 singers: 3.20 [2.70, 4.60] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 3.15 [2.38, 3.77] (6) | 1.50 | 1.50 | 1.50 | 1.50 |
| TENOR | 5.10 [4.67, 5.53] (4) | 1.50 | 1.50 | 1.50 | 1.50 |
| ALTO | 3.05 [2.98, 3.13] (2) | 1.10 | 1.80 | 1.20 | 1.10 |
| SOPRANO | 2.70 [2.40, 3.25] (7) | 0.90 | 1.90 | 0.90 | 0.90 |

**pitch: drift of a held straight note** (cents/s (abs)). All 19 singers: 4.70 [4.35, 7.85] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 7.15 [5.90, 8.02] (6) | 1.20 | 3.20 | 1.00 | 1.20 |
| TENOR | 7.83 [4.74, 11.3] (4) | 1.10 | 3.20 | 1.20 | 1.20 |
| ALTO | 3.85 [3.53, 4.17] (2) | 1.30 | 3.00 | 1.30 | 1.20 |
| SOPRANO | 4.40 [4.00, 4.60] (7) | 2.10 | 2.50 | 2.10 | 2.00 |

**pitch: jitter, local** (%). All 19 singers: 0.15 [0.08, 0.32] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 0.29 [0.20, 0.36] (6) | 0.37 | 0.27 | 0.59 | 0.44 |
| TENOR | 0.43 [0.28, 0.83] (4) | 0.36 | 0.35 | 0.61 | 0.44 |
| ALTO | 0.08 [0.08, 0.08] (2) | 0.37 | 0.28 | 0.62 | 0.33 |
| SOPRANO | 0.08 [0.05, 0.09] (7) | 0.36 | 0.26 | 0.47 | 0.31 |

**pitch: jitter against a 5-period mean** (%). All 19 singers: 0.09 [0.04, 0.17] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 0.15 [0.10, 0.20] (6) | 0.24 | 0.18 | 0.34 | 0.28 |
| TENOR | 0.22 [0.13, 0.50] (4) | 0.24 | 0.22 | 0.34 | 0.28 |
| ALTO | 0.05 [0.04, 0.06] (2) | 0.23 | 0.18 | 0.35 | 0.21 |
| SOPRANO | 0.03 [0.03, 0.05] (7) | 0.23 | 0.16 | 0.26 | 0.20 |

**onset: scoop (first 15 ms against the note)** (cents). All 19 singers: 25.5 [1.13, 44.5] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 13.1 [-1.72, 24.0] (6) | -13.9 | -24.5 | -13.4 | -13.8 |
| TENOR | 20.9 [4.78, 66.4] (4) | -8.82 | -19.0 | -9.65 | -14.2 |
| ALTO | 73.0 [63.8, 82.2] (2) | -11.9 | -13.7 | -15.1 | -17.4 |
| SOPRANO | 34.5 [-5.66, 41.8] (7) | -13.7 | -17.3 | -18.0 | -16.6 |

**onset: scoop, its size either way** (cents). All 19 singers: 56.3 [48.9, 67.5] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 61.8 [55.1, 73.0] (6) | 13.9 | 24.5 | 13.4 | 13.8 |
| TENOR | 62.3 [53.8, 94.1] (4) | 8.82 | 19.0 | 9.65 | 14.2 |
| ALTO | 79.0 [72.9, 85.2] (2) | 11.9 | 14.4 | 15.1 | 17.4 |
| SOPRANO | 48.1 [42.7, 49.8] (7) | 13.7 | 17.3 | 18.0 | 16.6 |

**onset: settles within 15 cents after** (ms). All 19 singers: 175 [148, 237] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 188 [138, 266] (6) | 0.00 | 25.0 | 0.00 | 0.00 |
| TENOR | 273 [239, 339] (4) | 0.00 | 10.00 | 0.00 | 0.00 |
| ALTO | 193 [183, 203] (2) | 0.00 | 0.00 | 5.00 | 10.00 |
| SOPRANO | 155 [130, 178] (7) | 0.00 | 10.00 | 15.0 | 5.00 |

**onset: attack 10..90 %** (ms). All 19 singers: 170 [156, 221] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 199 [170, 224] (6) | 18.0 | 32.0 | 162 | 84.0 |
| TENOR | 213 [166, 267] (4) | 20.0 | 32.0 | 160 | 84.0 |
| ALTO | 103 [76.3, 129] (2) | 16.0 | 20.0 | 200 | 34.0 |
| SOPRANO | 162 [147, 194] (7) | 18.0 | 96.0 | 202 | 34.0 |

**offset: decay 90..10 %** (ms). All 19 singers: 87.8 [56.9, 104] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 90.8 [61.9, 102] (6) | 18.0 | 18.0 | 18.0 | 14.0 |
| TENOR | 112 [98.3, 130] (4) | 18.0 | 20.0 | 16.0 | 14.0 |
| ALTO | 140 [119, 161] (2) | 16.0 | 16.0 | 18.0 | 16.0 |
| SOPRANO | 59.9 [39.9, 81.8] (7) | 18.0 | 16.0 | 18.0 | 12.0 |

**offset: pitch in the last 100 ms against the note** (cents). All 19 singers: 1.42 [-8.84, 11.7] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 0.56 [-9.85, 13.6] (6) | -14.7 | -2.67 | -16.0 | -14.1 |
| TENOR | 1.96 [-4.95, 13.4] (4) | -15.0 | -1.54 | -16.0 | -13.9 |
| ALTO | -5.39 [-8.80, -1.98] (2) | 6.45 | 2.68 | 3.56 | 5.58 |
| SOPRANO | 7.16 [-0.93, 12.3] (7) | 10.8 | 5.39 | 6.06 | 15.3 |

**vibrato: rate (held, forte and pp)** (Hz). All 19 singers: 5.12 [4.86, 5.49] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 4.94 [4.83, 5.16] (6) | 5.88 | 5.88 | 5.88 | 5.88 |
| TENOR | 5.20 [5.04, 5.38] (4) | 5.88 | 5.88 | 5.88 | 5.88 |
| ALTO | 5.08 [5.07, 5.10] (2) | 5.88 | 5.88 | 5.88 | 5.88 |
| SOPRANO | 5.25 [4.84, 5.70] (7) | 5.88 | 5.88 | 5.88 | 5.88 |

**vibrato: extent (half peak to peak)** (cents). All 19 singers: 67.7 [59.4, 82.9] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 55.9 [43.8, 65.4] (6) | 36.5 | 38.8 | 36.6 | 36.5 |
| TENOR | 60.3 [55.7, 62.7] (4) | 36.6 | 38.6 | 36.8 | 36.4 |
| ALTO | 67.9 [63.4, 72.5] (2) | 37.5 | 36.1 | 38.1 | 37.6 |
| SOPRANO | 86.4 [74.1, 94.8] (7) | 38.2 | 36.3 | 38.3 | 38.3 |

**vibrato: share of held forte/pp notes with one** (%). All 19 singers: 100 [100, 100] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 100 [100, 100] (6) | 100 | 100 | 100 | 100 |
| TENOR | 100 [100, 100] (4) | 100 | 100 | 100 | 100 |
| ALTO | 100 [100, 100] (2) | 100 | 100 | 100 | 100 |
| SOPRANO | 100 [100, 100] (7) | 100 | 100 | 100 | 100 |

**vibrato: rate, cycle-to-cycle CV** (%). All 19 singers: 5.33 [4.55, 6.48] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 5.14 [4.80, 5.97] (6) | 4.11 | 3.93 | 3.99 | 4.24 |
| TENOR | 7.13 [6.73, 8.29] (4) | 4.04 | 3.98 | 4.02 | 4.24 |
| ALTO | 5.81 [5.56, 6.06] (2) | 3.98 | 3.93 | 4.19 | 3.90 |
| SOPRANO | 4.33 [3.62, 5.25] (7) | 4.28 | 4.07 | 4.44 | 4.29 |

**vibrato: extent, cycle-to-cycle CV** (%). All 19 singers: 14.6 [12.9, 17.9] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 17.7 [16.9, 18.6] (6) | 6.07 | 6.28 | 6.01 | 6.08 |
| TENOR | 18.9 [13.7, 25.5] (4) | 6.07 | 6.37 | 5.93 | 6.01 |
| ALTO | 16.4 [15.9, 16.9] (2) | 8.11 | 7.12 | 8.09 | 8.05 |
| SOPRANO | 12.6 [9.67, 14.4] (7) | 7.63 | 7.88 | 7.51 | 7.24 |

**vibrato: onset, extent at half (from the note start)** (s). All 19 singers: 0.21 [0.19, 0.23] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 0.23 [0.20, 0.25] (6) | 0.50 | 0.50 | 0.50 | 0.50 |
| TENOR | 0.20 [0.18, 0.22] (4) | 0.50 | 0.50 | 0.50 | 0.50 |
| ALTO | 0.36 [0.28, 0.44] (2) | 0.50 | 0.50 | 0.50 | 0.50 |
| SOPRANO | 0.20 [0.19, 0.22] (7) | 0.50 | 0.50 | 0.50 | 0.50 |

**vibrato: level moving with it** (dB p-p). All 19 singers: 1.71 [1.38, 1.85] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 1.70 [1.43, 1.87] (6) | 0.86 | 1.09 | 1.70 | 0.12 |
| TENOR | 1.55 [1.39, 1.72] (4) | 0.92 | 1.07 | 1.40 | 0.12 |
| ALTO | 1.45 [1.28, 1.61] (2) | 0.90 | 1.52 | 1.41 | 0.12 |
| SOPRANO | 1.71 [1.52, 2.18] (7) | 1.01 | 1.20 | 1.56 | 0.14 |

**vibrato: each harmonic moving with it (median of H1..H12)** (dB p-p). All 19 singers: 4.44 [3.86, 5.56] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 4.00 [3.54, 4.39] (6) | 1.56 | 1.52 | 2.65 | 1.06 |
| TENOR | 3.93 [3.65, 4.18] (4) | 1.90 | 1.54 | 4.01 | 1.06 |
| ALTO | 4.52 [4.32, 4.71] (2) | 1.75 | 1.55 | 3.83 | 0.90 |
| SOPRANO | 5.60 [5.18, 5.81] (7) | 2.10 | 1.48 | 4.21 | 0.98 |

**vibrato: harmonics' phase spread (0 together, 1 every way)**. All 19 singers: 0.72 [0.66, 0.75] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 0.70 [0.67, 0.72] (6) | 0.63 | 0.66 | 0.64 | 0.40 |
| TENOR | 0.76 [0.75, 0.78] (4) | 0.68 | 0.74 | 0.65 | 0.41 |
| ALTO | 0.68 [0.65, 0.70] (2) | 0.66 | 0.69 | 0.51 | 0.39 |
| SOPRANO | 0.69 [0.65, 0.73] (7) | 0.69 | 0.74 | 0.59 | 0.44 |

**vibrato: centroid moving with it** (Hz p-p). All 19 singers: 92.2 [63.0, 111] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 104 [72.1, 118] (6) | 13.8 | 17.3 | 21.0 | 14.5 |
| TENOR | 84.5 [56.2, 124] (4) | 27.3 | 19.4 | 36.8 | 14.5 |
| ALTO | 61.5 [60.4, 62.5] (2) | 30.7 | 27.1 | 40.7 | 19.3 |
| SOPRANO | 92.3 [73.1, 101] (7) | 25.8 | 30.8 | 34.2 | 18.8 |

**spectrum: H1-H2 (straight)** (dB). All 19 singers: 4.00 [-0.18, 12.3] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | -1.95 [-4.30, -0.57] (6) | 3.40 | -1.70 | 6.30 | 0.70 |
| TENOR | 2.65 [1.01, 4.69] (4) | 0.00 | 2.30 | 5.60 | 0.70 |
| ALTO | 4.45 [3.23, 5.68] (2) | 11.3 | 12.9 | 9.70 | 15.3 |
| SOPRANO | 13.4 [12.3, 15.2] (7) | 4.10 | 4.20 | 6.90 | 15.3 |

**spectrum: tilt through the harmonics to 5 kHz (straight)** (dB/oct). All 19 singers: -11.3 [-12.4, -10.4] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | -11.1 [-11.7, -9.99] (6) | -25.5 | -10.5 | -15.7 | -10.6 |
| TENOR | -10.7 [-11.2, -9.25] (4) | -22.3 | -11.0 | -15.0 | -10.6 |
| ALTO | -14.0 [-15.3, -12.6] (2) | -18.5 | -10.8 | -14.7 | -10.5 |
| SOPRANO | -12.3 [-14.6, -10.4] (7) | -16.4 | -11.3 | -14.6 | -10.5 |

**spectrum: alpha ratio 1-5 kHz / 0-1 kHz (straight)** (dB). All 19 singers: -9.30 [-14.2, -6.10] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | -8.40 [-10.9, -2.18] (6) | -18.8 | -17.6 | -20.3 | -14.8 |
| TENOR | -12.2 [-13.8, -8.35] (4) | -19.3 | -22.2 | -19.9 | -14.7 |
| ALTO | -7.05 [-8.13, -5.97] (2) | -10.6 | -11.9 | -10.8 | -9.20 |
| SOPRANO | -10.0 [-15.1, -7.40] (7) | -8.90 | -8.40 | -6.10 | -9.20 |

**spectrum: singer's formant, strongest 2.5-3.5 kHz re strongest (forte)** (dB). All 19 singers: -15.7 [-18.6, -12.1] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | -12.5 [-15.4, -8.20] (6) | -43.5 | -33.9 | -46.4 | -23.6 |
| TENOR | -10.8 [-19.6, -4.80] (4) | -35.6 | -36.1 | -36.2 | -23.6 |
| ALTO | -18.0 [-19.2, -16.9] (2) | -31.0 | -24.5 | -25.6 | -21.9 |
| SOPRANO | -18.4 [-19.0, -16.3] (7) | -29.7 | -28.0 | -33.6 | -23.0 |

**spectrum: singing power ratio (forte)** (dB). All 19 singers: -14.4 [-18.4, -9.85] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | -9.90 [-10.1, -8.20] (6) | -36.0 | -31.2 | -36.6 | -23.0 |
| TENOR | -9.53 [-16.2, -3.90] (4) | -34.8 | -30.1 | -36.2 | -23.0 |
| ALTO | -15.0 [-17.5, -12.5] (2) | -31.0 | -24.5 | -25.6 | -20.7 |
| SOPRANO | -18.0 [-19.0, -15.9] (7) | -28.3 | -28.0 | -33.4 | -20.7 |

**spectrum: centroid (straight)** (Hz). All 19 singers: 728 [680, 805] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 727 [638, 1061] (6) | 525 | 526 | 525 | 508 |
| TENOR | 756 [664, 917] (4) | 527 | 529 | 530 | 508 |
| ALTO | 773 [760, 786] (2) | 692 | 703 | 706 | 653 |
| SOPRANO | 693 [680, 796] (7) | 705 | 694 | 710 | 653 |

**noise: HNR (straight)** (dB). All 19 singers: 30.2 [25.9, 38.2] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 28.4 [25.6, 30.1] (6) | 26.3 | 27.4 | 26.0 | 28.0 |
| TENOR | 22.2 [21.0, 24.2] (4) | 26.2 | 26.0 | 25.2 | 27.9 |
| ALTO | 35.0 [33.5, 36.6] (2) | 28.6 | 30.6 | 24.4 | 27.6 |
| SOPRANO | 38.7 [35.3, 39.7] (7) | 26.1 | 26.3 | 21.6 | 27.4 |

**noise: HNR over max(2 kHz, 4 f0) (straight)** (dB). All 19 singers: 16.7 [14.2, 20.0] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 17.2 [13.3, 20.5] (6) | 20.5 | 18.3 | 13.8 | 13.9 |
| TENOR | 13.4 [10.2, 15.6] (4) | 19.7 | 14.3 | 11.4 | 13.5 |
| ALTO | 17.8 [16.7, 18.8] (2) | 21.1 | 21.0 | 11.2 | 7.40 |
| SOPRANO | 19.4 [16.0, 20.2] (7) | 22.2 | 20.3 | 13.8 | 7.30 |

**noise: aspiration pulse ratio (1 steady .. 4 pulsed)**. All 19 singers: 1.57 [1.50, 1.81] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 1.77 [1.58, 1.89] (6) | 2.28 | 2.45 | 2.42 | 3.67 |
| TENOR | 1.83 [1.73, 1.91] (4) | 2.13 | 2.61 | 2.07 | 3.58 |
| ALTO | 1.52 [1.50, 1.55] (2) | 1.95 | 2.36 | 3.25 | 3.17 |
| SOPRANO | 1.50 [1.36, 1.58] (7) | 1.76 | 2.47 | 2.57 | 3.04 |

**source: excitation sharpness (high band, periodic part)**. All 19 singers: 2.06 [2.00, 2.15] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 2.02 [1.94, 2.08] (6) | 2.56 | 2.81 | 2.19 | 3.26 |
| TENOR | 2.08 [2.05, 2.19] (4) | 2.61 | 2.95 | 2.18 | 3.26 |
| ALTO | 2.24 [2.21, 2.27] (2) | 2.34 | 2.71 | 2.16 | 2.94 |
| SOPRANO | 2.03 [1.98, 2.08] (7) | 2.23 | 2.51 | 2.07 | 2.94 |

**source: shimmer, local** (dB). All 19 singers: 0.07 [0.04, 0.11] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 0.10 [0.08, 0.11] (6) | 0.21 | 0.19 | 0.28 | 0.20 |
| TENOR | 0.15 [0.13, 0.16] (4) | 0.23 | 0.22 | 0.42 | 0.20 |
| ALTO | 0.04 [0.03, 0.04] (2) | 0.18 | 0.13 | 0.25 | 0.20 |
| SOPRANO | 0.04 [0.03, 0.05] (7) | 0.21 | 0.21 | 0.38 | 0.19 |

**dynamics: level range of the swell** (dB). All 19 singers: 30.0 [29.8, 30.0] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 29.9 [26.3, 30.0] (6) | 9.00 | 9.10 | 8.20 | 8.50 |
| TENOR | 29.9 [29.8, 30.0] (4) | 8.50 | 8.20 | 9.50 | 8.50 |
| ALTO | 29.9 [29.9, 30.0] (2) | 6.80 | 6.80 | 9.50 | 7.20 |
| SOPRANO | 30.0 [30.0, 30.0] (7) | 7.30 | 6.20 | 8.30 | 7.30 |

**dynamics: alpha ratio per 10 dB of level (swell)** (dB/10 dB). All 19 singers: 3.74 [2.10, 5.49] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 4.83 [2.90, 5.64] (6) | 15.1 | 17.2 | 10.7 | 16.4 |
| TENOR | 6.53 [5.19, 7.66] (4) | 9.61 | 14.7 | 5.87 | 16.4 |
| ALTO | 2.58 [2.20, 2.95] (2) | - | 22.2 | 13.3 | - |
| SOPRANO | 3.53 [-0.13, 3.83] (7) | - | - | 21.6 | - |

**dynamics: H1-H2 per 10 dB of level (swell)** (dB/10 dB). All 19 singers: -1.14 [-3.98, 3.18] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | -3.98 [-6.14, -3.55] (6) | -20.4 | -18.2 | -3.19 | -24.4 |
| TENOR | -0.24 [-4.36, 3.86] (4) | 3.07 | 28.4 | 19.1 | -24.5 |
| ALTO | 0.79 [-0.24, 1.81] (2) | - | -26.4 | -12.3 | - |
| SOPRANO | 1.79 [-0.74, 3.47] (7) | - | - | -21.6 | - |

**dynamics: SPR per 10 dB of level (swell)** (dB/10 dB). All 19 singers: 2.63 [-0.39, 5.38] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 3.83 [1.96, 5.57] (6) | 23.4 | 24.9 | 15.1 | 28.9 |
| TENOR | 6.28 [5.72, 7.38] (4) | 21.5 | 22.4 | 13.6 | 29.2 |
| ALTO | 0.27 [-0.08, 0.61] (2) | - | 33.0 | 3.32 | - |
| SOPRANO | -0.35 [-1.99, 1.72] (7) | - | - | 6.46 | - |

**dynamics: forte against pp, level** (dB). All 19 singers: 10.1 [6.40, 12.6] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 10.4 [8.86, 11.0] (6) | 5.65 | 6.30 | 5.75 | 5.90 |
| TENOR | 11.3 [8.48, 14.7] (4) | 6.30 | 5.50 | 5.60 | 5.90 |
| ALTO | 11.9 [11.6, 12.1] (2) | 4.40 | 4.80 | 4.95 | 6.00 |
| SOPRANO | 6.40 [4.08, 10.9] (7) | 4.90 | 4.70 | 5.00 | 6.00 |

**dynamics: forte against pp, alpha ratio** (dB). All 19 singers: 8.60 [3.85, 13.5] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 11.8 [9.13, 14.5] (6) | 9.90 | 6.40 | 6.85 | 6.10 |
| TENOR | 15.3 [11.2, 17.9] (4) | 7.35 | 8.70 | 4.90 | 6.10 |
| ALTO | 5.05 [3.28, 6.82] (2) | 11.9 | 11.0 | 7.80 | 2.20 |
| SOPRANO | 3.80 [3.15, 5.08] (7) | 11.5 | 8.70 | 8.20 | 2.20 |

**dynamics: forte against pp, H1-H2** (dB). All 19 singers: -4.35 [-9.90, -1.70] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | -10.2 [-10.4, -9.80] (6) | -2.50 | 3.20 | -2.65 | -4.60 |
| TENOR | -4.90 [-5.92, -4.69] (4) | -2.80 | -8.10 | -10.4 | -4.60 |
| ALTO | -0.80 [-0.95, -0.65] (2) | -12.0 | -8.90 | -6.90 | -0.40 |
| SOPRANO | -2.30 [-3.45, -1.00] (7) | -12.0 | -9.50 | -4.45 | -0.40 |

**transitions: 20..80 % time (straight scales)** (ms). All 19 singers: 61.6 [47.3, 111] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 51.6 [40.9, 101] (6) | 48.5 | 49.3 | 48.0 | 49.2 |
| TENOR | 86.1 [65.1, 106] (4) | 49.1 | 48.7 | 47.3 | 49.2 |
| ALTO | 46.9 [46.3, 47.4] (2) | 49.6 | 48.7 | 49.2 | 49.6 |
| SOPRANO | 107 [59.0, 132] (7) | 48.8 | 49.0 | 47.6 | 49.2 |

**transitions: up** (ms). All 19 singers: 109 [49.4, 122] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 64.7 [45.8, 107] (6) | 48.8 | 49.4 | 48.4 | 50.9 |
| TENOR | 117 [101, 121] (4) | 50.2 | 50.1 | 49.7 | 50.8 |
| ALTO | 48.3 [47.7, 48.9] (2) | 49.7 | 49.1 | 49.4 | 50.2 |
| SOPRANO | 111 [86.6, 135] (7) | 49.3 | 50.0 | 48.2 | 49.9 |

**transitions: down** (ms). All 19 singers: 56.4 [48.6, 105] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 47.3 [40.7, 52.9] (6) | 48.2 | 48.9 | 48.0 | 47.9 |
| TENOR | 78.8 [60.1, 99.1] (4) | 48.5 | 49.2 | 46.5 | 47.9 |
| ALTO | 48.5 [46.4, 50.5] (2) | 48.8 | 47.2 | 48.7 | 49.4 |
| SOPRANO | 102 [61.2, 139] (7) | 48.1 | 48.2 | 48.6 | 48.4 |

**transitions: tails, 5..95 % over 20..80 % (1.5 straight line, 2.1 S)**. All 19 singers: 1.89 [1.71, 2.42] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 2.08 [1.75, 2.45] (6) | 1.82 | 1.86 | 1.81 | 1.84 |
| TENOR | 1.90 [1.73, 2.29] (4) | 1.84 | 1.86 | 1.83 | 1.84 |
| ALTO | 2.41 [2.15, 2.67] (2) | 1.85 | 1.86 | 1.84 | 1.85 |
| SOPRANO | 1.81 [1.65, 2.07] (7) | 1.87 | 1.84 | 1.85 | 1.87 |

**transitions: overshoot past the new note** (cents). All 19 singers: 17.8 [16.4, 32.6] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 20.6 [17.9, 29.4] (6) | 8.00 | 7.00 | 8.00 | 8.40 |
| TENOR | 25.6 [12.6, 38.5] (4) | 8.10 | 7.20 | 8.90 | 8.40 |
| ALTO | 15.9 [15.6, 16.1] (2) | 6.40 | 6.40 | 6.60 | 6.30 |
| SOPRANO | 17.3 [16.5, 30.9] (7) | 5.90 | 6.50 | 6.60 | 5.90 |

**transitions: preparation against the move** (cents). All 19 singers: 14.8 [10.7, 21.3] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 17.1 [15.9, 20.3] (6) | 6.80 | 7.30 | 7.60 | 6.70 |
| TENOR | 9.90 [6.92, 15.7] (4) | 6.80 | 7.00 | 8.10 | 6.80 |
| ALTO | 10.1 [9.67, 10.6] (2) | 4.90 | 7.00 | 5.10 | 5.10 |
| SOPRANO | 14.8 [11.5, 24.6] (7) | 5.50 | 6.40 | 5.70 | 5.00 |

**transitions: level dip** (dB). All 19 singers: 2.70 [2.00, 3.15] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 2.75 [2.10, 2.88] (6) | 1.10 | 1.50 | 1.60 | 0.70 |
| TENOR | 1.85 [1.55, 2.52] (4) | 1.10 | 1.50 | 1.40 | 0.80 |
| ALTO | 2.30 [2.20, 2.40] (2) | 1.10 | 1.10 | 1.90 | 0.40 |
| SOPRANO | 3.30 [2.55, 3.40] (7) | 1.40 | 1.00 | 2.10 | 0.40 |

**transitions: SD of the times within a scale (sameness)** (ms). All 19 singers: 35.4 [19.9, 68.1] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 40.0 [19.7, 64.2] (6) | 9.70 | 7.60 | 9.60 | 4.50 |
| TENOR | 53.5 [46.5, 61.6] (4) | 7.10 | 8.30 | 7.60 | 4.40 |
| ALTO | 19.0 [16.0, 22.0] (2) | 4.20 | 4.30 | 11.0 | 3.70 |
| SOPRANO | 35.4 [20.9, 87.7] (7) | 4.20 | 3.10 | 8.20 | 3.90 |

**transitions: 20..80 % time (straight arpeggios)** (ms). All 19 singers: 58.1 [50.6, 117] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 54.5 [45.8, 70.8] (6) | 48.3 | 46.5 | 47.1 | 48.1 |
| TENOR | 125 [107, 133] (4) | 48.2 | 46.7 | 42.6 | 48.1 |
| ALTO | 47.0 [45.2, 48.7] (2) | 48.5 | 47.7 | 46.9 | 48.7 |
| SOPRANO | 63.7 [56.4, 117] (7) | 47.8 | 48.2 | 47.9 | 48.8 |

**breathy: HNR** (dB). All 19 singers: 20.8 [18.8, 24.1] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 17.5 [17.1, 19.4] (6) | 24.1 | 24.4 | 26.9 | 12.3 |
| TENOR | 21.0 [19.1, 23.2] (4) | 22.2 | 25.1 | 26.6 | 13.1 |
| ALTO | 22.0 [21.3, 22.7] (2) | 26.5 | 28.4 | 27.3 | 12.4 |
| SOPRANO | 24.5 [22.9, 27.5] (7) | 25.3 | 26.8 | 25.9 | 10.5 |

**breathy: H1-H2** (dB). All 19 singers: 7.00 [3.38, 9.60] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 4.00 [0.59, 4.79] (6) | 16.3 | 11.8 | 15.0 | 1.35 |
| TENOR | 3.17 [2.58, 4.38] (4) | 18.3 | 6.80 | 20.7 | 0.10 |
| ALTO | 11.8 [9.91, 13.6] (2) | 23.9 | 21.0 | 27.0 | 6.65 |
| SOPRANO | 9.60 [9.50, 14.2] (7) | 22.9 | 20.0 | 24.9 | 3.65 |

**breathy: aspiration pulse ratio**. All 19 singers: 1.75 [1.58, 1.88] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 1.83 [1.73, 2.06] (6) | 1.72 | 1.71 | 1.77 | 1.61 |
| TENOR | 1.98 [1.83, 2.10] (4) | 1.71 | 1.71 | 1.73 | 1.64 |
| ALTO | 1.44 [1.41, 1.48] (2) | 1.50 | 1.65 | 1.52 | 1.60 |
| SOPRANO | 1.65 [1.55, 1.81] (7) | 1.48 | 1.63 | 1.52 | 1.70 |

**belt: alpha ratio** (dB). All 19 singers: -3.30 [-4.55, -0.82] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | -2.85 [-3.94, -1.88] (6) | -12.4 | -9.65 | -12.4 | -4.50 |
| TENOR | -4.50 [-8.19, -0.86] (4) | -6.55 | -7.55 | -8.80 | -4.50 |
| ALTO | 0.45 [0.10, 0.80] (2) | -4.75 | 0.15 | -6.15 | -4.15 |
| SOPRANO | -3.45 [-4.55, -3.10] (7) | 0.95 | -0.45 | -0.40 | -4.15 |

**belt: H1-H2** (dB). All 19 singers: -0.20 [-2.98, 1.73] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | -3.50 [-6.86, 0.46] (6) | 1.50 | -5.80 | 4.40 | -6.45 |
| TENOR | -2.90 [-3.99, -2.09] (4) | -8.30 | 3.55 | -5.55 | -6.45 |
| ALTO | 11.3 [9.31, 13.2] (2) | -0.85 | 10.6 | 4.15 | -8.05 |
| SOPRANO | 0.40 [0.00, 1.50] (7) | -1.85 | -1.15 | 3.10 | -8.05 |

**belt: SPR** (dB). All 19 singers: -13.6 [-15.6, -10.1] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | -10.5 [-12.9, -8.97] (6) | -25.6 | -21.3 | -27.1 | -12.4 |
| TENOR | -14.0 [-17.3, -9.63] (4) | -24.0 | -20.4 | -25.0 | -12.4 |
| ALTO | -9.47 [-12.6, -6.36] (2) | -17.4 | -9.20 | -20.6 | -6.70 |
| SOPRANO | -14.6 [-15.8, -13.3] (7) | -14.6 | -13.1 | -19.0 | -6.70 |

**fry: jitter, local** (%). All 19 singers: 1.31 [0.51, 2.84] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 2.71 [1.83, 6.46] (6) | 0.71 | - | - | - |
| TENOR | 2.85 [2.05, 3.31] (4) | - | - | - | - |
| ALTO | 0.67 [0.64, 0.69] (2) | 9.71 | 11.0 | 13.0 | - |
| SOPRANO | 0.41 [0.37, 1.31] (7) | 9.58 | 11.0 | 12.2 | - |

**fry: share of the sound voiced**. All 19 singers: 0.84 [0.78, 0.92] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 0.81 [0.77, 0.89] (6) | 0.37 | 0.41 | 0.42 | 0.26 |
| TENOR | 0.92 [0.85, 0.94] (4) | 0.36 | 0.39 | 0.42 | 0.26 |
| ALTO | 0.89 [0.86, 0.92] (2) | 0.30 | 0.41 | 0.32 | 0.13 |
| SOPRANO | 0.80 [0.78, 0.93] (7) | 0.29 | 0.40 | 0.33 | 0.13 |

**words: gaps (consonants, breaths), median** (ms). All 19 singers: 50.1 [44.5, 58.3] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 52.0 [48.2, 59.5] (6) | 90.0 | 35.0 | 93.8 | 87.5 |
| TENOR | 52.6 [49.5, 60.1] (4) | 90.0 | 40.0 | 93.8 | 87.5 |
| ALTO | 63.3 [52.3, 74.2] (2) | 80.0 | 37.5 | 35.0 | 81.3 |
| SOPRANO | 42.6 [40.7, 50.1] (7) | 82.5 | 51.3 | 30.0 | 81.3 |

**words: share of the phrase in gaps**. All 19 singers: 0.06 [0.05, 0.07] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 0.08 [0.06, 0.09] (6) | 0.05 | 0.04 | 0.05 | 0.05 |
| TENOR | 0.06 [0.05, 0.07] (4) | 0.05 | 0.05 | 0.05 | 0.05 |
| ALTO | 0.05 [0.04, 0.05] (2) | 0.04 | 0.05 | 0.04 | 0.04 |
| SOPRANO | 0.05 [0.04, 0.06] (7) | 0.05 | 0.05 | 0.03 | 0.05 |

**words: F2 into the vowel, time to within 5 %** (ms). All 19 singers: 155 [126, 170] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 136 [131, 157] (6) | 100 | 105 | 125 | 90.0 |
| TENOR | 160 [144, 164] (4) | 170 | 92.5 | 130 | 115 |
| ALTO | 121 [121, 122] (2) | - | 70.0 | 128 | 135 |
| SOPRANO | 155 [148, 186] (7) | 185 | 65.0 | 140 | - |

**words: transitions 20..80 % in the phrase** (ms). All 19 singers: 88.7 [77.8, 103] (19 singers)

| type | real singers: median [IQR] (n) | KLATT | TUBE | FOF | CUBE |
|---|---|---|---|---|---|
| BASS | 91.8 [76.5, 99.1] (6) | 80.2 | 68.0 | 64.3 | 106 |
| TENOR | 106 [99.6, 108] (4) | 65.8 | 67.7 | 64.5 | 106 |
| ALTO | 69.6 [60.1, 79.2] (2) | 85.6 | 62.1 | 84.3 | 89.7 |
| SOPRANO | 86.3 [77.5, 91.5] (7) | 83.0 | 71.0 | 77.3 | 95.6 |

