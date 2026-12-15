# The grand piano: theory, measurements and targets

2026-12-15. The ground for a modelled grand (a hammer, stiff strings, coupled unisons, a soundboard, dampers),
the way Modartt's Pianoteq is built: no samples for the tone. This page has the physics with its sources, what the
recordings in the repo measure, what the present CONCERT GRAND measures, a table of targets for the model, and
(section 8) the model itself, the operator kind PIANO and its factory patch MODEL GRAND, measured the same way.

The numbers come from `tools/piano_measure.mjs` (tested on synthetic signals in `tests/piano-measure.test.mjs`).
The whole survey is in `docs/piano-survey.json`, and it is rebuilt by:

    node tools/piano_measure.mjs --survey docs/piano-survey.json        # about 80 s
    node tools/piano_measure.mjs --sample "WARM GRAND" --zone 58 --layer 4
    node tools/piano_measure.mjs --preset "CONCERT GRAND" --key 60 --vel 96 --seconds 10 [--release 3] [--wav out.wav]
    node tools/piano_measure.mjs any.wav --key 60
    node tests/piano-model.test.mjs                                      # the model's own checks, about 20 s
    node tools/piano_targets.mjs                                         # MODEL GRAND against section 5, 7 s
    node tools/piano_compare.mjs                                         # MODEL GRAND against WARM GRAND, partials
    node tools/piano_measure.mjs --ref DIR                               # the recorded concert grand (section 9)
    node tools/piano_fit.mjs --ref DIR --eval --tag after; --report      # MODEL GRAND's loss against it

Nothing here can be judged by ear. These numbers say where the sound differs from a recording. A listener still has
to decide whether the result sounds like a piano.

## 1. The physics

### 1.1 The hammer

A hammer is a mass `M_h` with a felt that stiffens as it is squeezed. The usual law is a power of the compression
`c` (hammer position less string position at the strike point, when positive):

    F = K c^p                                                    (Hall; Chaigne and Askenfelt 1994, part I)
    M_h d2xh/dt2 = -F,     the string feels +F spread over a few centimetres at the strike point

`p` runs from about 2 in the bass to 3 or more in the treble, and `K` rises steeply up the keyboard (a treble
hammer is small and hard). The felt is not elastic: it pushes harder going in than coming out. Two ways to model
that:

- Hunt and Crossley (1975): `F = K c^p (1 + mu dc/dt)`. One extra number, easy to run sample by sample.
- Stulov (1995), a hereditary model fitted to measured hammers:

      F(t) = Q0 [ c(t)^p - (eps / tau0) * integral_0^t c(s)^p exp((s - t) / tau0) ds ]

  `eps` (between 0 and 1) is how much the felt remembers, `tau0` how long. The integral is one first order filter
  on `c^p`, so it costs one multiply and add a sample. Stulov fits `p` between about 2 and 4 across hammers.
  Check his paper for the per-hammer values before using any.

Why it matters: a harder blow squeezes the felt further, where it is stiffer, so contact is shorter, and a shorter
force pulse has more energy at high frequencies. That is where a piano's brightness with loudness comes from, and why
it should not be a velocity filter. Askenfelt and Jansson measured contact from about 4 ms in the bass to under
1 ms at the top, about +/-20 percent around mezzo forte from p to ff, and in the bass only about a tenth of the
fundamental period (KTH lecture pages, after Askenfelt and Jansson 1990 to 1993). In the bass the hammer can be
thrown back by the reflected pulse and strike again; Hall's papers on piano string excitation treat this.

The strike point `x0` (a fraction of the string's length) is about 1/8 in most of the compass, nearer 1/12 to 1/16
at the top. The modes with a node near `x0` (the 8th at 1/8) are barely excited: the mode shape at the strike is
`sin(n pi x0)`, and the hammer's width smooths it further.

### 1.2 The stiff string

A string with bending stiffness has partials stretched above the harmonics (Fletcher 1964):

    f_n = n f0 sqrt(1 + B n^2),       B = pi^3 E d^4 / (64 T L^2)

`E` Young's modulus, `d` the core diameter, `T` the tension, `L` the speaking length. Wound bass strings follow the
same law with the core's `d`. Short, thick treble strings give a large `B`. Scale design trades `L`, `d` and `T`
(Conklin 1996, part III), so `B` is lowest around the bass break and rises by about two orders of magnitude to the
top; Rigaud, David and Daudet (2013) give a parametric model of `B` across the keyboard.

Chaigne and Askenfelt (1994, part I) write the string with stiffness and two loss terms:

    d2y/dt2 = c^2 d2y/dx2 - c^2 eps L^2 d4y/dx4 - 2 b1 dy/dt + 2 b3 d3y/dt3 + f(x, t)

`eps` is their stiffness parameter (`B = pi^2 eps`). In modes, each partial decays at

    sigma_n = b1 + b3 w_n^2        (amplitude ~ exp(-sigma_n t), in dB/s: -8.686 sigma_n)

so high partials die sooner. As a bank of modes the string is, per mode, a damped rotating phasor driven by the
hammer force times `sin(n pi x0)`. While the hammer touches, the modes and the hammer are solved together sample by
sample (the felt law is stiff: oversample the contact if it needs it). After it leaves, a mode costs one complex
multiply a sample. Bank, Zambon and Fontana (2010) built a real-time modal piano this way.

### 1.3 Unisons, polarisations and the double decay

Most keys have two or three strings tuned within a fraction of a cent to a few cents. They share the bridge, which
moves. Weinreich (1977) showed that the strings' symmetric motion pushes the bridge and gives its energy to the
soundboard quickly (the prompt sound), while the antisymmetric motion barely moves the bridge and rings on (the
aftersound). Mistuning and uneven hammer contact mix the two, and the vertical and horizontal polarisations (the
horizontal one coupled weakly) add a second pair. What comes out is a decay with two slopes and beating whose rate
and depth differ from partial to partial, because the coupling depends on the bridge admittance at each partial's
frequency. Una corda (the hammer shifted to miss one string) starts the strings unevenly: more aftersound, softer
attack.

A minimal model: per partial, two or three modes, close in frequency, coupled through a common term (the bridge's
admittance `Y(w)`, a complex number: its real part takes energy, its imaginary part shifts pitch). Diagonalising the
2x2 or 3x3 coupling per partial gives the eigenfrequencies and decay rates once, at note on.

### 1.4 The nonlinear string: phantom partials

A large transverse motion stretches the string, and the change in tension drives longitudinal waves. The square of
the transverse motion gives components at `f_m + f_n` and `2 f_n`, growing with the square of the amplitude, so they
are audible in loud bass notes (Conklin 1999; Bank and Sujbert 2005; Bensa et al. 2003 on finite difference and
waveguide forms). A cheap form: a few sum frequencies driven by products of the strongest transverse modes. It is the
last refinement, after the rest is right.

### 1.5 Soundboard and body

The bridge's driving point admittance has well separated modes from about 50 Hz to a few hundred hertz and becomes
dense and smooth above roughly 1 kHz (Giordano 1998, measured; Giordano and Jiang 2004, a model of the whole
instrument). Chabassier, Chaigne and Joly (2013) model the full grand: hammer, strings, soundboard and the radiation
into the room. For a frugal model: tens of resonators for the low modes, and a short noisy filter above. The
admittance also sets the unisons' coupling in 1.3. The key bed and the case add a short knock with each blow
(Askenfelt and Jansson describe the key hitting the key bed, the thump, ahead of the tone in a staccato touch).

### 1.6 Dampers and pedals

On key up the damper falls on the strings (in Askenfelt's staccato C4 example, about 80 ms after the hammer hit,
because the key went up that soon). It takes the high partials first. Bass strings, long and heavy, take longer and
leave a residue. The top octave and a half has no dampers at all, so those notes ring after the key is released. The
sustain pedal lifts every damper: the struck strings drive the others through the bridge, which then ring at their
own partials (sympathetic resonance). A key struck again meets a string still moving.

### 1.7 Tuning

Because the partials are sharp, a tuner sets octaves to the partials, so the treble is tuned sharp and the bass flat
of equal temperament. Railsback (1938) measured the curve. A model with the right `B` can compute its own stretch.

### 1.8 What Modartt has said about Pianoteq

In public, Modartt says Pianoteq computes the sound from a detailed physical model of the hammers, the strings and the
soundboard, and credits Philippe Guillaume, an applied mathematician and former piano tuner, with the model
([modartt.com/about](https://www.modartt.com/about)). The features page says every note is generated as it is played, not
triggered from looping samples, and lists what a user can set: hammer hardness, spectrum profile, hammer noise,
strike point, soft pedal level, soundboard impedance, cutoff and Q, string length, resonances, blooming, octave
stretching, unison width, direct sound duration, and per note tuning and overtones in its PRO edition
([modartt.com/pianoteq_features](https://www.modartt.com/pianoteq_features)). That list is a fair map of the
parameters this model needs. A
user on Modartt's forum says it uses modal synthesis and samples only for noises such as the action; that is a user's
claim, not Modartt's. Juliette Chabassier, who modelled the grand with Chaigne and Joly, is named on the same forum
as involved with Pianoteq. Nothing public gives Pianoteq's equations.

## 2. The recordings the repo has, and what they can show

| source | what it is | length | dynamics | keys |
|---|---|---|---|---|
| GRAND PIANO | an unnamed sampled grand (32 kHz) | 1 s, analysed to 0.88 s (the loop) | one | 34, 46, 62, 74, 90 |
| WARM GRAND (was KAWAI GRAND) | VCSL's WARM GRAND grand, CC0, 32 kHz | 2 s, analysed to 1.75 s (the loop) | four layers | 24, 36, 48, 58, 70, 84, 93, 105 |
| GRAND STRIKE | the first 110 ms of the same WARM GRAND | 110 ms | four | same |

One to two seconds tell the attack, the partials' tuning and `B`, the brightness at each dynamic, the knock, and the
first stage of the decay (0 to 0.3 s) and part of the second (0.3 to 1 s, and 1 to 1.75 s on WARM GRAND). They cannot
tell the aftersound's slope with any confidence, the T60 of a bass note (tens of seconds), beating slower than about
1 Hz (the analysis needs one and a half periods: below 1 Hz on a 1.75 s recording the rate is not measured), the
damper, the pedal, or a re-strike. WARM GRAND's softest layer (v1) sits near the recording's noise: its brightness and
knock read high. The four layers are four separate strikes, not one key at a controlled velocity, so the pitch
also moves between layers (key 24 reads +6, +13 and +13 cents at v2, v3, v4); that may be pitch rise at forte or
just different takes.

## 3. What the recordings measure

Decay in dB/s, early from the partial's peak to 0.3 s, mid 0.3 to 1 s. Beat: rate in Hz / depth in dB.
`p1` the fundamental, `p2` the second partial. B from the least squares fit (rms residual 0.8 to 2 cents where 6 or
more partials are found). "Partial 1" cents: the measured first partial against equal temperament at A440.

### 3.1 Inharmonicity and tuning

| key | WARM GRAND B (v3, v4) | GRAND PIANO zone, B | WARM GRAND partial 1, cents | note |
|---|---|---|---|---|
| 24 (C1) | 1.8e-4 | | fit f0 +13 | 64 partials; partial 1 weak |
| 34 (A#1) | | 4.0e-5 | | |
| 36 (C2) | 1.4e-4 | | -23 | |
| 46 (A#2) | | 7.9e-5 | | |
| 48 (C3) | 1.9e-4 | | -10 | |
| 58 (A#3) | 2.4e-4 | | -10 | |
| 62 (D4) | | 3.2e-4 | | |
| 70 (A#4) | 6.9e-4 | | -7 | |
| 74 (D5) | | 8.9e-4 | | |
| 84 (C6) | 2.6e-3 | | -1 | |
| 90 (F#6) | | 1.9e-3 | | |
| 93 (A6) | 6.3e-3 to 1.1e-2 | | +1 | 5 to 6 partials, loose |
| 105 (A7) | about 2e-2 | | -8 | 3 partials, loose |

The two pianos differ by a factor of two to four in the bass (the GRAND PIANO's is lower: longer strings), and agree
within a third through the middle. WARM GRAND's stretch from A#4 is mild: about +6 cents at C6, +8 at A6, -2 at A7,
less than the Railsback curve. These recordings were not made to measure tuning.

### 3.2 Loudness and brightness with dynamics (WARM GRAND, v2 to v4)

| key | peak dBFS v1..v4 | centroid Hz v1..v4 | 1-4 kHz band, dB re total, v2 to v4 | 4-16 kHz, v2 to v4 |
|---|---|---|---|---|
| 24 | -40 -26 -14 -6 | 527 371 603 907 | -30 to -12 | -64 to -36 |
| 36 | -43 -30 -13 -9 | 696 475 828 1011 | -31 to -12 | -60 to -32 |
| 48 | -36 -24 -11 -8 | 442 403 915 1013 | -27 to -13 | -64 to -37 |
| 58 | -41 -31 -14 -11 | 707 571 1073 1358 | -23 to -16 | -60 to -31 |
| 70 | -44 -33 -13 -7 | 993 703 1375 1744 | -25 to -8 | -57 to -23 |
| 84 | -40 -26 -12 -5 | 1193 1076 1539 1937 | (holds p1) | -54 to -22 |
| 93 | -47 -24 -9 -1 | 1603 1506 1728 2036 | (holds p1) | -49 to -31 |
| 105 | -41 -23 -13 -7 | 1503 2283 2846 3088 | (holds p1) | -25 to -15 |

From v2 to v4 the peak rises 16 to 25 dB and the 4-16 kHz share rises 10 to 33 dB: 1.3 to 1.7 dB of treble share
for each dB of level up to C6, 0.6 to 0.8 at A6 and A7. The centroid rises by a factor of 1.35 (top) to 2.5 (bass
and middle).

### 3.3 Attack, knock and decay (WARM GRAND v4 unless said)

| key | attack 10-90% ms | knock dB (v2, v3, v4) | p1 early | p1 mid | p1 beat | p2 beat |
|---|---|---|---|---|---|---|
| 24 | 106 | -58 -31 -18 | (p1 weak) | | | |
| 36 | 22 | -12 -13 -14 | (p1 weak) | | | |
| 48 | 11 | -13 -14 -11 | -16.7 | -14.8 | | |
| 58 | 5 | -12 -11 -11 | -32.4 | +0.8 | 1.3/9 (all four layers 1.3 to 1.4) | |
| 70 | 7 | -6 -6 -7 | -26.5 | -10.0 | 1.0/11 | 1.3 to 1.6/7 to 9 |
| 84 | 3.5 | -8 -7 -6 | -54.0 | -14.3 | 0.9 to 1.2/7 | 2.0/9 |
| 93 | 5.3 | -9 -10 -9 | -118 | -39 | 2.4 to 4.1/9 | 4 to 13/5 to 6 |
| 105 | 3.6 | +2 0 +1 | -127 | -29 | 1 to 3/5 to 10 | |

GRAND PIANO, the other grand, one layer: early p1 -3.5 (34), -14 (46), -7.5 (62), -32 (74), -75 (90) dB/s; p1 beats
2.0 Hz at 74 and 3.6 Hz at 90.

What this shows:

- The double decay is plain from C6 up: early -54 to -127 dB/s, then -14 to -39 dB/s. Below that the first 0.3 s
  is dominated by beating, and a slope there means little.
- Unison beats are deep (7 to 14 dB) and their rates differ between partials of one note (70: 1.0 and 1.3 to 1.6 Hz;
  93: about 4 and 13 Hz). Rates near 1 Hz are at the limit of a 1.75 s recording.
- The knock (the first 50 ms not explained by the partials) is -11 to -18 dB through the bass and middle, -6 dB
  around C5 to C6, and as loud as the partials at A7. It grows with the blow in the bass (-31 to -18 dB from v3 to
  v4 at 24). In the deep bass this measure counts unfound high partials as knock.
- The losses do not follow `sigma = b1 + b3 w^2` closely in the first 0.3 s (fits explain 5 to 50 percent of the
  variance, because of beating), but the trend is clear: b1 about 1.3 /s at C1, 2.7 at C3, 5.5 at A#4, 7.5 at C6;
  b3 about 1.5e-8 to 2e-8 s in the bass (`tools/piano_measure.mjs` per note; GRAND PIANO gives b1 0.4 at A#1 rising to
  7.5 at F#6, b3 2.4e-8 at A#1 falling to about 2e-9 above).

## 4. The present CONCERT GRAND, measured the same way

Four sample layers (GRAND PIANO twice, WARM GRAND twice, detuned -2 and +2 cents) through `Soundboard.h`, rendered
through the shipped wasm at 48 kHz, held 10 s, mono (left plus right over two).

| key | B | peak dBFS v32..v127 | centroid v32..v127 | attack ms (127) | knock (127) | p1 late dB/s | beats seen |
|---|---|---|---|---|---|---|---|
| 21 | 3.9e-5 | -26 -20 -16 -15 | 386 567 700 731 | 56 | -17 | -0.8 | |
| 33 | 4.0e-5 | -27 -19 -17 -16 | 637 956 1185 1241 | 10 | -20 | -0.9 | p2 1.0 |
| 45 | 7.9e-5 | -24 -19 -16 -15 | 748 1127 1359 1423 | 17 | -13 | -1.5 | 7.9 Hz in partials 10 to 22 |
| 57 | 3.2e-4 | -26 -18 -17 -15 | 1087 1473 1687 1708 | 71 | -8 | -2.4 | |
| 60 | 3.2e-4 | -27 -18 -17 -16 | 1300 1776 1979 2010 | 30 | -8 | -2.8 | p1 0.27 |
| 69 | 9.0e-4 | -27 -19 -15 -14 | 1568 1910 1949 2014 | 8 | -6 | -4.3 | p1 0.5, p2 1.5 |
| 81 | 9.0e-4 | -27 -19 -16 -15 | 2496 3041 2884 3050 | 8 | -9 | -7.7 | p1 1.02, p2 2.04 |
| 93 | 2.0e-3 | -26 -22 -21 -18 | 2444 2799 2791 2875 | 7 | -7 | -8.3 | 9.9 Hz in p1 and p2 |
| 105 | 2.0e-3 | -26 -20 -18 -17 | 3700 3615 3697 3877 | 3 | -6 | -8.3 | p1 1.2 |

Key up at 3 s (velocity 96): -87 to -110 dB/s at every key, 40 dB down in 0.25 to 0.46 s, the top octave included.

Where it misses, and why:

- **B is the sample's, not the key's.** Transposing a recording keeps its partials' ratios, so key 21 has the `B`
  of A#1 (4e-5 against WARM GRAND's 1.8e-4 at C1) and keys 93 and 105 that of F#6 (2e-3 against 6e-3 to 2e-2).
  The top is ten times too harmonic.
- **The aftersound is an envelope on a loop.** Every partial decays at the same late rate (-0.8 dB/s at 21 to
  -8.3 at 105): the sample's loop held under the amplitude envelope. A real string's high partials keep dying
  faster.
- **The loop flutters.** The loops are about 0.12 s long: at 45 it shows as 7.9 Hz in partials 10 to 22, at 93 as
  9.9 Hz in the first two partials (the loop's rate, transposed).
- **Beats are a fixed detune.** At 81 the beats are 1.02 Hz in p1 and 2.04 Hz in p2, in proportion: the layers'
  -2 and +2 cents, the same in every partial. Real unisons beat at rates that differ partial to partial.
- **Dynamics are narrow.** Velocity 32 to 127 spans 8 to 13 dB of peak level; WARM GRAND's v2 to v4 spans 16 to
  25 dB. The soft notes are too bright: at key 60, velocity 32 already has a 1300 Hz centroid, WARM GRAND's A#3 at v2
  has 571 Hz. The rise in centroid from soft to loud is a factor of 1.05 to 1.95 against WARM GRAND's 1.35 to 2.5.
- **The middle attacks late.** 30 to 71 ms at keys 57 and 60 against 5 ms on WARM GRAND's A#3: the layers' own
  attack times (9 and 12 ms) and their sum, whose fundamental dips 7 dB at about 120 ms and swells back.
- **The top octave is damped.** A grand's top one and a half octaves have no dampers.

## 5. TARGETS

What the model must hit. "Measured" means measured here from the repo's recordings (WARM GRAND unless said, section 3),
with the tolerance the measurement can support. "Literature" means a published figure, cited. "Open" means neither
the repo nor a number I can cite settles it: the recordings in section 6 would. The last column is that recording
(section 9): where it disagrees with the target, the recording wins, and section 9.1 says how. The MODEL GRAND
column is the model before it was fitted to the recording; section 9.5 has it after.

| quantity | where | target | tolerance | source | present CONCERT GRAND | MODEL GRAND (section 8) | REF GRAND, recorded (section 9) |
|---|---|---|---|---|---|---|---|
| B | C1 (24) | 1.8e-4 | factor 1.5 | measured | 3.9e-5 at 21 (miss) | 1.8e-4 (ok) | 2.48e-4 (the target 27% low) |
| B | C2 (36) | 1.4e-4 | factor 1.5 | measured (GRAND PIANO A#1: 4e-5) | 4.0e-5 at 33 (low) | 1.55e-4 (ok) | 1.34e-4 (ok) |
| B | C3 (48) | 1.9e-4 | 30% | measured | 7.9e-5 at 45 (low) | 1.7e-4 (ok) | 1.16e-4 (the target 64% high) |
| B | A#3 to D4 (58 to 62) | 2.4e-4 to 3.2e-4 | 30% | measured, both pianos | 3.2e-4 (ok) | 2.6e-4 at 58 (ok) | 2.27e-4 at 57, 3.14e-4 at 60 (ok) |
| B | A#4 to D5 (70 to 74) | 6.9e-4 to 8.9e-4 | 30% | measured, both pianos | 9.0e-4 at 69 (ok) | 6.7e-4 at 70 (ok) | 7.39e-4 at 69, 1.10e-3 at 72 (ok) |
| B | C6 (84) | 2.6e-3 | 30% | measured | 9.0e-4 at 81 (low) | 2.6e-3 (ok) | 2.7e-3 from the curve; 84's own fit is poor (ok) |
| B | A6 (93) | 6e-3 to 1.1e-2 | factor 2 | measured, 5 to 6 partials | 2.0e-3 (low) | 6.5e-3 (ok) | 8.6e-3 (ok) |
| B | A7 (105) | about 2e-2 | factor 2 | measured, 3 partials | 2.0e-3 (miss) | 2.3e-2 (ok) | 1.9e-2 from the curve (ok) |
| B, shape | whole compass | lowest near the bass break, rising about 100 times to the top; wound strings their own curve | | Conklin 1996 III; Rigaud et al. 2013 | flat by zone | two exponentials in the key, lowest near 40 (1.6e-4), about 140 times higher at 105 | exp(-7.281 + 0.0916 (k - 69)) + exp(-12.103 - 0.0829 (k - 69)), rms 8% (the form holds) |
| stretch | A7 against A4 | sharp; size from B | | Railsback 1938; model from B | none (equal) | from B: partial 1 -31 cents at 21, +24 at 105 (octaves matched by partials) | partial 1 re A4: -31 at Bb0, -21 at C1, -14 at C2, -1 at C3, +2 at C5, +3 at C6, +7 at A6, +10 at C7, about +40 at A7 and C8 |
| contact time | bass to top | about 4 ms to under 1 ms | 25% | literature: Askenfelt and Jansson (KTH lecture) | no hammer | 2.5 to 2.9 ms at 21, 3.1 to 3.7 at 36, 1.9 to 2.3 at 60, 0.8 to 1.1 at 84, 0.32 to 0.43 at 108 (velocity 32 to 96) (ok) | not measurable from audio |
| contact time | with dynamics | +/-20% around mf from p to ff, shorter when louder | | literature: same | no hammer | 60: 2.3 ms at velocity 32 to 1.9 at 96, about 10% each way (ok) | not measurable |
| contact, bass | | about a tenth of the fundamental period; more than one contact allowed | | literature: same; Hall | 21: 2.5 to 2.9 ms against a 36 ms period, two contacts at 127; 24: two from velocity 32, three at 127 (ok) | not measurable |
| strike point | | about 1/8, nearer 1/12 to 1/16 at the top | | literature: Chaigne and Askenfelt 1994; Conklin 1996 | | 0.122 to 72, then nearer, 1/16 at 108 (as built) | not measurable |
| level span | soft to loud | 16 to 25 dB from a quiet to a loud blow, peak | 4 dB | measured (v2 to v4) | 8 to 13 dB (narrow) | 16 to 23 dB at every key from 21 to 105 (ok) | 15 to 33 dB from pp to ff (wider than the target) |
| brightness | C1 to C6 | 4-16 kHz share rises 1.3 to 1.7 dB a dB of level; 0.6 to 0.8 at A6, A7 | 0.3 dB/dB | measured | 1.7 to 1.9 at 21 to 45 (over a narrow span), 0.8 to 1.1 at 57, 60, under 0.3 at 69 and 105, negative at 81 | 2.2 at 21 and 24, 2.0 at 36 and 58, 1.8 at 48 and 70 (steep, the bass outside the tolerance), 0.7 at 84 (shallow), 0 at 93, -0.2 at 105 (miss: section 8.5) | 1.6 to 2.0 dB a dB in the middle, mf to ff; 0.6 to 0.9 at A5 to C6, 0.15 to 0.4 at A6 to C7 (the target low in the middle, high at the top) |
| centroid rise | v2 to v4 | x2.1 to x2.5 from C1 to A#4, x1.8 at C6, x1.35 at A6, A7 | 25% | measured | x1.9 in the bass falling to x1.05 at 105 | x2.04 at 24 and 36, 2.03 at 48, 2.01 at 58, 1.85 at 70, 1.56 at 84, 1.35 at 93, 1.27 at 105 (all within 25%) | x1.25 to x1.6 from mf to ff, x1.8 at C1, x1.1 to x1.3 at the top (a different pair of dynamics: no conflict) |
| centroid, soft | middle (58) | about 570 Hz at v2 | 25% | measured | 1300 Hz at 60, v32 | 545 Hz at 58, velocity 32 (ok) | mf 960 Hz at 57, 680 at 60 |
| attack 10-90% | middle and treble | 3.5 to 11 ms (5 at A#3) | 50% | measured | 30 to 71 ms at 57 to 60 | 4 to 10 ms at 58 to 105 (ok) | 9.5 to 28 ms at 57 to 72, 4 to 13 above (the target short in the middle) |
| attack 10-90% | C2 | about 22 ms | 50% | measured | 10 ms at 33 | 10.7 ms at 36 (just short; this reading jumps between the knock's peak near 10 ms and the strings' near 40) | 54 ms at C2, 67 at C1 (the target short) |
| early decay p1 | C6, A6, A7 | -54, -118, -127 dB/s | 30% | measured | -58 (81), -120 (93), -91 (105) | -42, -105, -91 (ok) | -64, -66, -72 dB/s (A6 and A7 half the target) |
| second stage p1 | C6, A6, A7 (0.3 to 1 s) | -14, -39, -29 dB/s | 40% | measured | +3, -30, -4 | -14, -31, -32 (ok) | -12, -20, -56 dB/s (A6 half, A7 twice the target) |
| decay vs frequency | per note | high partials faster: b1 about 1.3 /s (C1) to 7.5 /s (C6); b3 1e-8 to 2e-8 s in the bass, a few 1e-9 above | factor 2 | measured, loose fits | late rate identical in every partial (miss) | each partial its own loss, sigma + b3 w^2 from the tables, plus what the bridge takes | each partial's own rate, faster up the series (ring tables, docs/piano-survey.json) |
| aftersound slope | by register | two slopes, the second set by the unison coupling | | open (needs long notes); Weinreich 1977 for the form | envelope on a loop | two slopes where a key has three strings (the eigenmodes of the unison) | two slopes then a long tail: partial 1 falls 25 to 45 dB in the first second, then 1 to 4 dB/s |
| T60 of p1 | by register | | | open (needs long notes) | 73 s at 21 to 7 s at 105, from the envelope | late slope -2.5 dB/s at 21 (24 s), -6 at 60 (10 s), -17 at 81 (3.5 s) | partial 1's late T60: 50 to 130 s in the bass, 41 to 55 s at C4, 21 to 25 s at A4 to C5, 12 s at F#5, 9 s at A5 to Eb6, 5 s at A6 |
| unison beats | A#3 to C6 | 1 to 1.6 Hz on p1, 7 to 14 dB deep, a different rate on p2 | rate 30%, depth 4 dB | measured | fixed detune, beats in proportion to n | p1 1.0 Hz 10 dB at 58, 1.0 Hz 7 dB at 70, 0.9 Hz 3 dB at 84, read over 2 s as WARM GRAND's (ok, 84 shallow) | 0.1 to 0.4 Hz on p1 at A1 to C5, 6 to 19 dB deep (the target was the short samples' 1 Hz floor: wrong) |
| unison beats | A6 to A7 | 2 to 4 Hz on p1, partials apart | 40% | measured | loop flutter at 9.9 Hz | p1 1.4 Hz at 93, 1.3 at 105 (inside the tolerance, slow) | 1.8 Hz at A6, 5.4 at A7 (ok) |
| knock, first 50 ms | bass and middle | -11 to -18 dB re partials at a loud blow | 4 dB | measured | -8 to -20 (ok) | -22 at 24 (the edge), -17 to -10 at 36 to 70 (ok) | -14 to -19 in the bass, -5 to -12 in the middle (ok) |
| knock | C5 to C6 | about -6 dB | 4 dB | measured | -6 to -9 (ok) | -8 at 84 (ok) | -6.4 at C6, -9.3 at Eb6 (ok) |
| knock | A7 | about 0 dB | 4 dB | measured | -6 | 0 at 105 (ok) | +7 at A7, +7 at C8 (the target 7 dB low) |
| knock with dynamics | bass | rises with the blow | | measured (24: -31 to -18) | rises at 21 (-28 to -17), flat at 105 | rises 15 dB at 24 from velocity 32 to 127 (ok) | mf to ff: -33 to -15 at C1, -22 to -19 at A1, -20 to -13 at C2 (ok; the pp takes' knock reads the room's noise) | |
| phantom partials | bass forte | sums `f_m + f_n` growing with amplitude squared | | literature: Conklin 1999; Bank and Sujbert 2005 | none | none (not modelled) | |
| damper fall | bass to treble | slower in the bass, a residue; none in the top 1.5 octaves | | open (no key-up recordings); dampers' extent is standard | -87 to -110 dB/s everywhere, top damped (miss) | key up: -49 dB/s at 21, -45 at 45, -54 at 60, -90 at 81, faster above; none from 90 up (ok) | not recorded |
| sympathetic | pedal down | the other strings ring at their own partials | | open (no pedal recordings) | fundamentals only (Soundboard.h) | all strings open: Soundboard.h's courses ring, the unstruck ones at three partials tuned to the model's stretch; -16 dB re the held note at 48 | not recorded |

Use these as a check list, not a fit: the model's parameters should be physical (mass, stiffness, length) and these
numbers should fall out of them.

## 6. What real audio would settle it

The user can supply recordings that the repo lacks. In order of value:

1. **Long notes.** The same grand, single notes held with the pedal up until they die (30 s in the bass, 10 s at the
   top), at least one a third of an octave. These give the aftersound slope, the T60, slow beats (below 1 Hz) and the
   unisons' two stages, none of which a two second sample can.
2. **One key at many dynamics.** C2, C4 and C6 each at eight to ten dynamics from ppp to fff, as even as a player
   can make them, ideally with the MIDI velocity from a recording piano. These give level and brightness against the
   blow, and the knock's growth.
3. **Key up.** The same keys released after 1 s and after 4 s, to measure the dampers by register, and a few
   notes above F6 to confirm they ring on.
4. **Pedal down.** A note struck with the sustain pedal held, and the same note with it up, for the sympathetic
   resonance; and a silent pedal press with a staccato chord, for the body's own ring.
5. **Una corda** on a few notes, and a repeated note (the same key struck again while it sounds).

Close microphones, a quiet room, 48 kHz or more, 24 bit, mono or each channel kept. `tools/piano_measure.mjs` reads
WAV files directly: `node tools/piano_measure.mjs note.wav --key 48 [--release 1]`.

## 7. How the measurements are made, and their limits

From the top of `tools/piano_measure.mjs`:

- Partials: a Hann window from 5 ms after the onset, up to 1 s long, zero padded eight times, peaks searched near
  `n f0 sqrt(1 + B n^2)` with `f0` and `B` refitted as each is found, refined by a parabola on the dB spectrum. The
  fit drops the worst partials, up to a third, while it is off by more than 2 cents rms. Its test finds `f0` within
  0.02 percent and `B` within 5 percent on synthetic stiff strings at 65, 262 and 1047 Hz.
- Decay and beats: one DFT bin a frame along each partial, a Hann frame of four periods (12 to 150 ms) every 10 ms,
  read only where the track is 15 dB above the level half way to a neighbour. The frame limits the beat rates seen:
  about 5 Hz in the deep bass, 15 Hz above. The slowest rate is 1.5 over the span read.
- The knock is a least squares fit of the found partials, each with a quadratic envelope, over the first 50 ms; the
  remainder (corrected for the fit's degrees of freedom) against the fit. Its test reads -20 dB for a -20 dB burst.
- The centroid is amplitude weighted over the first 0.3 s, 20 Hz to 16 kHz (the recordings are 32 kHz, so the top
  of the band is the same for them and the engine's 48 kHz).

## 8. MODEL GRAND: the modelled grand

`src/stellate88/Piano.cpp` (with `Piano.h`) is the operator kind PIANO, models GRAND and UNA CORDA. The factory patch
MODEL GRAND (KEYS) is that operator alone, no samples, no filter, the track's `Soundboard.h` for the other strings
(`sympathy` 30, `board` 0). CONCERT GRAND is unchanged.

### 8.1 What it computes

One note, in four parts (the top of `Piano.cpp` has them in full):

1. **The blow.** The hammer is a mass `Mh` on felt with `F = K c^p (1 + mu dc/dt)` (Hunt and Crossley's damping
   standing in for Stulov's hysteresis), `c` the felt's compression against the string under it. The string is its
   modes (up to 128 partials, 96 where a key has three strings; each an exact two-pole step under a force held over
   the step), excited at the strike point through a hammer `width` (a smooth window, not a point). The modes above
   the last one kept are not dropped: they act as a spring in series with the felt (their static compliance, `chi`,
   summed to 2048 partials), so the felt is solved against the string's true stiffness, by two Newton steps a
   sub-step from the last force; and their share of the bridge's force (`rB`, quasi-static) goes to the output while
   the hammer is on. The two are solved together, four steps a sample while there are 32 partials or fewer, two
   above, until the hammer has gone for good. In the bass it may strike more than once: the pulse back from the
   agraffe throws it off and on (24 from velocity 32 on).
2. **The strings.** When the hammer has gone, each partial `n` (at `n f0 sqrt(1 + B n^2)`, losing
   `sigma + b3 w^2`) becomes the eigenmodes of its unison: one to three vertical strings, mistuned by a few cents,
   coupled through the bridge. The bridge's admittance at that partial's frequency (1 plus the board's resonances,
   complex) makes the coupling `eps`. The eigenvalues are the roots of `1 + eps sum 1 / (s - d_s)` (Sherman and
   Morrison on the rank-one coupling; Durand and Kerner for the roots); each residue carries the string's state into
   its mode. The in-phase mode gives its energy to the board fast (the prompt sound), the others ring on (the
   aftersound); they beat, at rates that differ partial to partial because the admittance does (Weinreich 1977). One
   horizontal mode a partial takes what the hammer's unevenness puts in it and loses slowly. The hammer's share on
   each string is normalised so the strings' sum is exactly the blow's, so the hand-off from the blow is seamless.
   Every mode then is a complex phasor: one complex multiply a sample, eight held in registers through a 16-sample
   chunk. The pitch wheel turns every phasor's rate (all partials, a quarter to four times) and the losses follow
   the new frequencies; a mode pushed above 0.9 of Nyquist is dropped.
3. **The board and case.** The bridge's sum through a second-order 100 Hz high-pass (radiation: a board small
   against the bass's wavelengths radiates little of its fundamentals), twelve soundboard modes 52 to 815 Hz, and
   the lid (a low-pass, shut at LID 100). The case's knock is five short modes (82 Hz to 3.4 kHz) driven by the
   hammer's force grown faster than the force (`F (F / F_loud)^0.5`), so that it rises with the blow, and the key
   bed's thump; it drives the board too. Everything, strings, board and knock, passes through three all-pass
   diffusers (1.1, 1.9 and 3.1 ms) with no dry path: an all-pass beside its own input combs the partials (notches
   to minus infinity where the delay's phase turns half a cycle), the all-passes alone change no partial's level.
4. **The damper.** On key up (or pedal up) the felt lands after 8 to 30 ms (slower in the bass) and every mode's
   loss rises, the high ones most; the bass keeps a residue. Keys 90 (F#6) and up have no damper. Modes under
   -100 dB are dropped every 256 samples; the note ends when the last one has.

The pedal: the track's `Soundboard.h` rings the other strings. For a PIANO patch (and only for one) the unstruck
strings ring at their second and third partials as well as the fundamental, tuned to the model's stretch
(`piano::stretchOf`), so a held chord with the pedal down blooms in the partials the struck notes share with them.

Per-key design (`piano::design`, every table a smooth function of the key with its units, at the top of
`Piano.cpp`): speaking length (2.0 m at A0 to 0.05 m at C8), tension, hammer strike weight (10.5 g to 4.6 g: the
head with the shank and action it carries at contact, about twice the bare head), the felt's `p` (2.15 to 2.5) and
its force at 1 mm, its hysteresis, the strike point (0.122 of the length to key 72, 1/16 at the top), the hammer's
width, `sigma` and `b3`, the coupling, the horizontal share, the unison's mistuning (0.8 to 6 cents, widest near
58), the dampers, the knock, and strings a key (one below 31, two to 43, three above). The hammer's speed is
0.4 m/s at velocity 1 to 5.4 m/s at 127, even in the logarithm (0.77 m/s at 32, 1.5 at 64, 2.9 at 96).
`B` is a fitted curve, `B(k) = e^(-7.54 + 0.104 (k - 69)) + e^(-9.56 - 0.020 (k - 69))`, within 20% of every
measured key. The tuning is stretched from `B` as a tuner would: each key's partial matched to the partial an
octave down that a tuner listens to (Railsback), A0 -33 cents to C8 +33.

The player's fields: HAMMER (the felt, softer to harder: its stiffness by up to 4 times either way and its
exponent), STRIKE (the strike point), STIFF (`B` from a quarter to four times), DETUNE (the unisons' mistuning, 12 as
the table has it), DECAY (the losses), BODY (the board's ring and the case's knock), LID (0 open). The stretch is
the operator's `dens` (50 as a tuner sets it, 0 none, 100 twice), kept off the card. UNA CORDA shifts the hammer: it
strikes one string fewer, with felt the strings have not packed (70% of the stiffness), and the string it misses
sounds only through the bridge.

### 8.2 Measured against the TARGETS

Sections 8.2 to 8.5 describe the model before it was fitted to the recorded grand (section 9).

At that time, `node tools/piano_targets.mjs` checked every row of section 5 that a number can check, and read 62 of
69 in. The last column but one of section 5 has the numbers, and section 8.5 the seven misses. The tool now checks
the recording's own numbers instead: 186 rows, about 45 s (`--only knock`, `--json out.json`, section 9.5).

Contact time (native, `build/piano_probe contact`), velocity 32, 64, 96: 21 2.9, 2.6, 2.5 ms; 36 3.7, 3.4, 3.1; 48
2.9, 2.7, 2.6; 60 2.3, 2.1, 1.9; 72 1.9, 1.6, 1.4; 84 1.1, 1.0, 0.8; 96 0.68, 0.60, 0.55; 108 0.43, 0.36, 0.32.

`tests/piano-model.test.mjs` checks, through the wasm: every key at nine velocities sounds and does not clip, the
tails, determinism, the level span from velocity 32 to 127 (12 to 29 dB at every key measured), `B` and the
centroid's rise, the double decay and its two rates at 84, 93 and 105 (30% and 40%), the knock (4 dB) and the
attack there, the knock at 36 to 70, the pedal, the pitch wheel (two semitones up and back, partial 1 within 3
cents), 44.1 and 96 kHz, and what sixteen voices cost, and the worst case.

The native probe (`tools/piano_probe.cpp`, built against `build/libs88_engine.a`; its top says how) runs the model
alone: `contact`, `rates` (every key at 22.05 to 192 kHz, velocities 1 to 127: no non-finite sample, no peak over
1.3), `decay`, `cost`, `tone`, `wav`, and, built with `-DPIANO_FIT`, a felt fit per key against WARM GRAND.

### 8.3 Against the recordings, partial by partial

`node tools/piano_compare.mjs` sets MODEL GRAND beside WARM GRAND (WARM GRAND, layers v2, v3, v4) at 24, 36, 48, 58,
70, 84, 93 and 105. It matches the velocity by the level: v4 is velocity 127, and v2 and v3 are the velocities whose
peak sits as far under the model's 127 as the layer sits under v4. Then partials 1 to 12 in the first second, in dB
from the strongest, and octave bands 63 Hz to 8 kHz.

What it shows (the rms of the partial differences, partials over -40 dB in the recording, v2 / v3 / v4):

| key | partials rms dB | where the model differs most |
|---|---|---|
| 24 | 9 / 9 / 11 | partials 1 and 2 (33 and 65 Hz) 9 to 23 dB strong; the 4-8 kHz octaves 17 to 34 dB weak |
| 36 | 10 / 13 / 14 | the 63 Hz octave 17 to 20 dB strong; 4-8 kHz weak |
| 48 | 3 / 5 / 5 | close; 2 kHz 5 to 10 dB weak |
| 58 | 6 / 7 / 7 | 500 Hz 6 to 8 dB strong |
| 70 | 8 / 14 / 14 | the fundamental's octave (500 Hz) even; 2-4 kHz 5 to 10 dB weak at v3, v4 |
| 84 | 14 / 8 / 3 | soft: 2 kHz 19 dB strong (the second partial); loud: close |
| 93 | 7 / 12 / 10 | 4-8 kHz 2 to 22 dB strong |
| 105 | 13 / 2 / 2 | soft: 8 kHz 18 dB strong; v3, v4 close |

How far this goes: WARM GRAND's partial levels are irregular, and the repo's two grands differ from each other by
about 10 dB a partial at the same key (GRAND PIANO against WARM GRAND), so 5 to 10 dB rms is within what two real
pianos differ by. A single microphone in a room makes the low partials depend on where it stood: WARM GRAND's bass
fundamentals are weak (A#1's partial 1 is -7 dB in GRAND PIANO, -30 in WARM GRAND). The samples are a second or two
long, looped, and compressed in level, so nothing past about 1.5 s, no beat under 1 Hz, and no absolute level can
be compared. What it can say: the middle (48 to 58) is close; the model's bass is stronger in its lowest partials
and weaker above 4 kHz than this WARM GRAND (it was 21 to 28 dB strong in the 63 Hz octave before the 100 Hz radiation
high-pass, 14 to 20 now); its soft top is brighter. A per-key felt fit to these partials was tried (`piano_probe
fit`) and dropped: partial 2 at a soft blow moves by 20 dB for a small change in the felt, the fit chased the
recording's irregularities, and it broke the smooth tables.

### 8.4 What it costs

Six pool slots a voice (`OP_COST`, as VOICE and ADD). The cost goes with the modes sounding: up to 128 partials of
up to two modes on the bass's one and two strings (about 250 modes at A0), 96 partials of four modes above, about
60 modes at C6, 16 at C8. One voice alone, natively (`build/piano_probe cost`, 2 s at velocity 127, Apple laptop):
57 ns a sample at 21, 54 at 36, 41 at 60, 33 at 84, 27 at 108.

Through the wasm, the engine whole, on the same machine (`tests/piano-model.test.mjs` prints both and fails either
over half real time): sixteen voices held across two tracks from C2 to E7 take 76 ms a second of audio, 7.6% of one
core; the worst case, sixteen bass notes 21 to 36 at 127 with the pedal down (every string open, the board's other
strings at three partials), takes 118 ms, 12%. Before this work the same two read about 77 and 95 ms: the bass's
128 partials and the board's partials cost about a quarter more in the worst case, and nothing in the middle.
`build/s88kinds --time` reads 182 ns a sample for its two-note phrase, whole engine, against 140 to 220 for the
other kinds.

### 8.5 Where it misses, and why

- **The treble's brightness barely rises with the blow** (the 4-16 kHz share 0.7 dB a dB at 84, about 0 at 93 and
  105, against 0.6 to 0.8 at A6, A7 and 1.3 to 1.7 at C6). The centroid's rise is right there (x1.56, 1.35, 1.27),
  and the level span too; at the top the 4-16 kHz band holds only two or three partials (at 105 the second and
  third), so the share measures their balance, not a brightening. Steeper felt (higher `p`) there raises it and widens the
  level span past 25 dB: the two targets pull against each other with this felt law.
- **The bass brightens too steeply** (2.2 dB a dB at 21 and 24, 2.0 at 36 and 58, against up to 1.7 and a
  tolerance to 2.0). Its soft blow is dark: the felt law gives a long contact at low speed. A hysteretic felt
  (Stulov's, with a memory) rather than Hunt and Crossley's may be what is missing.
- **C2's attack** reads 10.7 ms against about 22. The reading is the 10-90% rise of the envelope, and C2's
  envelope has two peaks of near equal height, the knock's near 10 ms and the strings' near 40, so it jumps between
  them for a small change (a louder case mode gave 40 ms). The ear will judge it better than this number.
- **The beats at A6 and A7 are slow** (1.3 to 1.4 Hz against 2 to 4), and the beat at C6 shallow (3 dB). More
  mistuning there pushed the second stage of the decay out of its tolerance; the coupling and the mistuning share
  one knob for both.
- **The knock at C1 is on the edge** (-22 dB, the tolerance's end).
- **No phantom partials** (the longitudinal motion and the tension's modulation are not modelled), **no repeated
  strike of a ringing string** (a key struck again is a new voice; the strings are linear once the hammer has gone,
  so the sum is close to one string struck twice, except that the second hammer does not meet the moving string),
  and **no hammer noise** beyond the knock.

### 8.6 LISTEN FOR

The numbers say the model is a piano in the ways a second of recording can measure. A listener must decide:

- **The attack.** Felt on steel, or too smooth? Play single notes at 84 to 105 loud: the knock should be a short
  wooden tick under the note, not a click. BODY sets it.
- **The bass.** Woolly or clear? Play A0 to C2 loud and soft. The lowest partials are stronger than WARM GRAND's and
  the top of the bass's spectrum weaker; a real concert grand may be either.
- **The soft bass.** Is velocity 30 in the bass too dull to play (the brightness rises steeply, above)?
- **The aftersound.** Does a held note at 58 to 84 sing, beating once a second, or sound like a synthesiser held on?
  DETUNE sets it.
- **The top octave's beat.** A6 and A7 beat slower than WARM GRAND; is that a cleaner tuning or a dead top?
- **The stretch.** Do octaves and chords sound in tune across the compass (the operator's `dens`)?
- **The pedal.** Hold a C major chord with the pedal down and listen for the bloom of the other strings' partials
  (the track's `sympathy`); is it enough, or too much?
- **The pitch wheel.** Bend a held chord: the whole tone moves, partials and all; does the body's ring follow
  naturally?
- **Repeated notes.** Strike one key again while it rings: two voices sum; does it sound like one string?

## 9. Fitted to a recorded concert grand

2026-12-15. Section 6 asked for long notes at several dynamics. They exist now: 62 single notes of a concert grand,
pp, mf and ff, each held until it dies (5 to 60 s), 44.1 kHz, 16 bit, in a quiet room. In the tools and the survey
the set is called REF GRAND. The files live outside the repository and are never committed or shipped. The repository
keeps only what is measured from them (`docs/piano-survey.json`, section `REF GRAND (recorded concert grand, pp mf
ff)`) and the tables fitted to them (`Piano.cpp`). `tools/piano_measure.mjs` reads them with its own AIFF reader
and runs nothing from their folder.

    node tools/piano_measure.mjs --ref DIR [--out docs/piano-survey.json]      # the takes into the survey, about 40 s
    node tools/piano_measure.mjs DIR/Piano.ff.C4.aiff --key 60 --long          # one take, the ring to 25 s
    node tools/piano_fit.mjs --ref DIR --fit ...                               # the fit: the top of the tool has the steps

### 9.1 The takes, and where the earlier targets were wrong

24 keys: A0 to C8 in minor thirds (A, C, Eb, Gb), all three dynamics on most. Five takes are named for one note and
sound another, so `refSurvey` assigns each take by its measured pitch:
- ff.A0 sounds Bb0;
- pp.C1 sounds B0;
- ff.Bb0 sounds C1, and the take named C1 is kept;
- mf.A7 sounds Ab7;
- mf.C8 sounds B7.

The noise floor is -80 to -90 dBFS, with room hum at about 108, 157, 176 and 295 Hz. The pp takes' top octave
(4-16 kHz) is the room, not the piano. `f0` and `B` are fitted on the loudest take of each key (up to 30 partials
below 2 kHz plus 20 `f0`), and the other takes are read on that curve.

Section 5's last column has the recording beside each target. The targets from the short samples were wrong in four
ways, and right in most other rows:

- **The ring.** The targets had no T60: their rows were open. The recording's partial 1 rings for a late T60 of:
  - 50 to 130 s in the bass;
  - 41 to 55 s at C4;
  - 21 to 25 s at A4 to C5;
  - 12 s at F#5;
  - 9 s at A5 to Eb6;
  - 5 s at A6.

  The model before the fit fell about four times too fast (a T60 of 24 s at A0, 10 s at C4, 3.5 s at A5). Measured
  over the whole ring, that was its largest error: 17 to 27 dB in the 3 to 25 s windows at ff.
- **The beats.** In the middle they are 0.1 to 0.4 Hz, 6 to 19 dB deep. The 1 to 1.6 Hz target came from 1.75 s
  samples, which cannot show anything slower than about 1 Hz. At A6 and A7 (1.8 and 5.4 Hz) the target held.
- **The dynamic range.** pp to ff spans 15 to 33 dB by peak, against the target's 16 to 25 (WARM GRAND's v2 to v4
  are not pp and ff). In the middle, brightness rises 1.6 to 2.0 dB a dB from mf to ff, not 1.3 to 1.7. At A6 to C7
  it rises only 0.15 to 0.4 dB a dB.
- **The attack is slower.**
  - 9.5 to 28 ms at 57 to 72, against 3.5 to 11 ms;
  - 54 ms at C2, against 22 ms.

  The decay in the first second at A6 and A7 is half the targets' rate (-66 and -72 dB/s, against -118 and -127).
  The knock at A7 is +7 dB over the strings, against 0.

Smaller corrections:
- `B` at C3 is 1.16e-4, against 1.9e-4.
- `B` at C1 is 2.48e-4, against 1.8e-4.
- The B curve refits to `exp(-7.281 + 0.0916 (k - 69)) + exp(-12.103 - 0.0829 (k - 69))`, rms 8%. Before, it was
  `-7.54, 0.104, -9.56, -0.020`.
- Tuned to its own A4 (about +4 cents), the recorded grand is stretched more than the model was:
  - -31 cents at Bb0, -21 at C1 and -14 at C2;
  - +7 at A6 and +10 at C7;
  - about +40 at A7 and C8.

### 9.2 The method

`tools/piano_fit.cpp` (native, built with `-DPIANO_FIT` against `Piano.cpp`) renders one key at 44.1 kHz and scores
it against that key's takes. `tools/piano_fit.mjs` drives it: a job per key, the CMA-ES, the smoothing and the
report.

- **The loss** is computed the same way for the recording and the model. Both are aligned at the point where the
  1 ms envelope first reaches 10% of its peak. Every level is floored at the take's own noise (its last second) plus
  3 dB, so the model is never asked to match the room. Per take, the loss is `S + L/2 + D/2 + A/4`:
  - S: a multi-resolution log-magnitude STFT (256, 1024 and 4096 points), in third-octave bands, over the first
    1.5 s, mean absolute dB;
  - L: each of the first 16 partials' level in the windows 0.05-0.3, 0.3-1, 1-3, 3-10 and 10-25 s (the long ring);
  - D: those partials' decay slopes in the same windows, weighted by min(T, 4)/2;
  - A: the attack envelope from -5 to 100 ms.

  One gain per key, found by golden section, takes out the absolute level. pp, mf and ff are scored together.
- **The fit.** The CMA-ES (Hansen's tutorial form) searches 14 physical numbers a key, plus one hammer speed for each
  take:
  - the hammer: mass, felt force at 1 mm, felt exponent and hysteresis;
  - the strike point and the hammer's width;
  - the losses: sigma, b3 and the bridge coupling eps;
  - the unison: its detune, the horizontal share of the blow and how unevenly it meets the strings;
  - the board's drive and the knock's level and tilt.

  The tuning and `B` are fixed from the survey. The first fit started from the old tables and ran 90 generations
  (about 1260 renders a key, 6 minutes for every key on 16 cores; 23 s now, section 9.7).
- **The smoothing.** Each parameter goes through a least-squares linear spline on knots every 9 keys from 21 to 108,
  with a second-difference penalty, in the logarithm for the parameters that scale. The 88 keys stay one instrument,
  and a parameter the loss cannot pin down follows its neighbours.

  The smoothed tables lose some of what the free fit gained, so the fit was run again. The second fit started from
  the smoothed tables and was pulled toward them by a prior (weight 30, the knock tilt left free), then smoothed again.
- **The balance.** GAIN, the key-to-key trim, comes from the takes' peaks against the model's under the smoothed
  tables. The output constant is set so C3 at velocity 100 keeps its RMS level: -26.88 dB, -26.93 before.
- **Held out.** The fit never sees Eb2, Gb3, Eb4, Gb5 or Eb6 (39, 54, 63, 78, 87). Their loss under the smoothed
  tables says whether the tables generalise.

### 9.3 The loss, before and after

"Fitted" is each key's own best fit (the second fit). "After" is the shipped tables. The S, L, D and A terms are
given for each take after the fit.

| key | held out | before | fitted | after | after, S/L/D/A by take |
|---|---|---|---|---|---|
| 22 Bb0 | | 15.98 | 11.21 | 12.02 | pp 3.4/5.6/2.1/9.6, ff 7.8/8.4/2.1/5.0 |
| 23 B0 | | 9.55 | 7.93 | 8.42 | pp 3.6/5.1/1.4/6.6 |
| 24 C1 | | 14.84 | 7.73 | 8.97 | mf 4.9/4.2/1.8/4.9, ff 4.5/4.1/1.5/6.2 |
| 33 A1 | | 20.90 | 9.48 | 11.00 | pp 6.7/5.2/1.8/7.2, mf 4.8/6.6/2.1/5.1, ff 5.6/5.7/1.8/4.6 |
| 36 C2 | | 20.81 | 8.84 | 10.91 | pp 4.7/6.6/2.2/3.4, mf 5.4/7.1/2.6/4.1, ff 5.7/6.9/2.5/4.1 |
| 39 Eb2 | yes | 19.00 | | 11.59 | pp 5.1/7.2/2.9/3.1, mf 5.0/8.4/2.9/3.2, ff 6.2/8.3/2.7/2.5 |
| 45 A2 | | 22.79 | 8.76 | 10.11 | pp 4.3/7.2/2.4/6.1, mf 3.7/6.7/2.8/4.1, ff 4.7/6.5/2.9/3.4 |
| 48 C3 | | 24.95 | 10.83 | 11.53 | pp 4.8/6.1/2.2/3.2, mf 6.1/7.9/3.5/2.8, ff 5.6/8.2/3.8/2.8 |
| 54 Gb3 | yes | 20.86 | | 10.28 | pp 5.0/7.0/2.5/3.8, mf 4.1/5.3/3.2/3.5, ff 5.6/6.1/3.4/2.4 |
| 57 A3 | | 23.14 | 9.42 | 11.44 | pp 7.8/9.9/2.2/3.8, mf 6.0/6.3/2.0/2.8, ff 4.7/4.3/2.8/1.6 |
| 60 C4 | | 21.96 | 10.18 | 11.98 | pp 5.1/8.8/3.6/5.4, mf 5.2/4.7/3.0/5.2, ff 5.6/6.7/4.3/7.6 |
| 63 Eb4 | yes | 19.77 | | 12.21 | pp 5.8/6.2/2.8/2.7, mf 6.2/7.2/4.2/1.9, ff 7.5/7.4/3.2/2.1 |
| 69 A4 | | 21.08 | 10.60 | 11.43 | pp 6.4/5.0/3.2/16.4, mf 5.2/4.4/3.6/3.1, ff 5.1/4.7/3.8/1.8 |
| 72 C5 | | 20.67 | 9.46 | 11.15 | pp 4.5/4.5/3.2/4.9, mf 4.8/4.9/2.4/6.8, ff 5.7/6.6/5.4/8.1 |
| 78 Gb5 | yes | 19.04 | | 12.05 | pp 4.8/5.2/3.7/4.0, mf 5.5/2.7/3.5/9.7, ff 6.7/6.2/6.4/7.4 |
| 81 A5 | | 17.91 | 8.80 | 11.18 | pp 4.2/3.4/5.7/3.5, mf 4.8/4.4/4.2/3.2, ff 7.7/6.4/4.8/3.1 |
| 84 C6 | | 18.56 | 9.20 | 10.99 | pp 5.1/5.0/3.0/6.2, mf 5.3/3.8/3.4/2.1, ff 7.6/4.4/4.4/3.6 |
| 87 Eb6 | yes | 21.73 | | 13.04 | pp 6.9/4.1/3.7/7.3, mf 6.1/4.0/3.8/7.7, ff 7.7/4.5/4.2/10.5 |
| 93 A6 | | 30.15 | 10.98 | 15.18 | pp 8.3/12.2/2.8/8.3, mf 7.4/4.2/3.8/2.4, ff 9.3/7.8/3.1/3.7 |
| 96 C7 | | 30.37 | 12.26 | 16.82 | pp 10.1/9.4/4.9/6.2, mf 8.1/6.9/3.5/4.2, ff 10.9/6.7/3.8/4.4 |
| 104 Ab7 | | 35.22 | 12.55 | 21.14 | mf 9.7/11.7/8.0/6.4 |
| 105 A7 | | 40.78 | 16.70 | 26.79 | pp 10.7/6.6/4.6/13.4, ff 15.3/23.0/7.1/14.5 |
| 107 B7 | | 23.13 | 10.78 | 12.21 | mf 8.9/2.0/2.0/5.3 |
| 108 C8 | | 20.91 | 11.89 | 14.00 | pp 10.5/0/0/7.5, ff 10.4/5.2/2.4/5.4 |

The mean loss, by group of keys:

| keys | before | fitted, each key alone | after (shipped tables) |
|---|---|---|---|
| fitted keys | 22.83 | 10.40 | 13.01 |
| held-out keys | 20.08 | | 11.83 |

The held-out keys come out no worse than the fitted ones (11.8 against 13.0; without the top octave, the fitted keys
average 10.9). Smoothing gives back about a fifth of what the free fit gained, and most of that is above C6. Up
there:
- a key has two or three partials;
- the speed, the gain and the knock trade against one another;
- one or two takes decide the fit.

A7's ff take decides worst of all (L 23): its partial 1 rings 20 dB longer than the tables give it.

`node tools/piano_targets.mjs` now checks MODEL GRAND against the recording itself (section 9.5): 119 of 186 checks
are in, against 97 before the fit.

### 9.4 The mechanism added

After the first fit, the band residuals showed the knock's spectrum was the wrong shape. The bass's knock was too
bright and the treble's too dull, and a single knock level could not fix both. The cheapest fix is a tilt, KNOCK_TILT:
each case mode's level is multiplied by (its frequency / 640 Hz) to that key's power. That adds one number a key and
costs nothing per sample. The fit set it at -0.57 at A0, about +0.6 in the middle and +0.8 at the top.

It moved the loss less than hoped: 1% after smoothing, inside the fit's scatter from run to run. A tilt on the
board's low modes, tried the same way, moved nothing and was taken out. Two things the loss does point at are not
built:
- a knock that rises with the blow faster in the treble than in the bass;
- the strike comb (below).

Each needs more than one number a key.

The other change in the engine is to the hammer's speed. It was a single law of velocity, the same at every key. Now
it is fitted at each key, a table at each of pp, mf and ff (SPEED_PP, SPEED_MF, SPEED_FF). `hammerSpeed()` runs
through the three tables, log-linear in velocity. The fitted speeds:
- pp: 0.2 to 0.55 m/s;
- mf: 0.9 to 3 m/s;
- ff: 2.6 to 4.7 m/s.

Askenfelt and Jansson give about 0.5 to 5 m/s for the whole range, which agrees.

### 9.5 Against the reference, and what still differs

`tools/piano_targets.mjs` checks 186 rows in all, taken from the recording's own numbers. It plays pp, mf and ff at
velocities 33, 80 and 112.

| check | before | after |
|---|---|---|
| B (30%) | 10/16 | 16/16 |
| stretch re A4 (6 cents) | 18/20 | 15/20 |
| level span pp-ff (5 dB) | 1/20 | 16/20 |
| 4-16 kHz dB/dB, mf-ff (0.5) | 12/18 | 10/18 |
| centroid rise, mf-ff (20%) | 14/18 | 15/18 |
| attack, ff (x2) | 12/21 | 14/21 |
| knock, ff (5 dB) | 14/21 | 12/21 |
| p1 slope, ff, 1-3 s | 2/19 | 8/19 |
| p1 slope, ff, 3-10 s | 2/12 | 5/12 |
| p1 beat rate, ff (x2.5) | 6/15 | 2/15 |
| key up, undamped | 6/6 | 6/6 |

The table below compares the spectra, in third-octave bands, by `piano_fit diag`. Each figure is the model's level
minus the recording's, in dB, in the first 0.5 s, averaged over the keys of each register. Bass is 22 to 36, middle
39 to 72 and treble 78 to 108. Before the fit, then after:

| band, Hz | 60 | 85 | 133 | 205 | 326 | 520 | 810 | 1281 | 2042 | 3227 | 5124 | 8133 | 12907 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| bass pp/mf, before | 14 | 6 | 11 | 9 | 7 | 5 | 7 | 9 | 7 | 12 | | | |
| bass pp/mf, after | 3 | -4 | 2 | 1 | 1 | 0 | -1 | 1 | -1 | 1 | | | |
| bass ff, before | 12 | 4 | 9 | 4 | 2 | -2 | -3 | -5 | -7 | 0 | 4 | -10 | -21 |
| bass ff, after | 6 | -1 | 5 | 2 | 1 | 0 | -2 | -1 | -3 | 2 | 3 | -11 | -18 |
| middle pp/mf, before | 10 | 2 | 6 | 9 | 5 | 5 | 5 | 5 | 10 | 16 | | | |
| middle pp/mf, after | 2 | -6 | 0 | 2 | -1 | 1 | -2 | -3 | 0 | 6 | | | |
| middle ff, before | 6 | 1 | 0 | 3 | -1 | -3 | -5 | -8 | -6 | -2 | 1 | 1 | |
| middle ff, after | 5 | -1 | -1 | 1 | -3 | -2 | -1 | -5 | -5 | 2 | 5 | 2 | |
| treble pp/mf, before | 12 | 15 | 3 | 13 | -3 | -4 | 3 | 3 | 13 | 19 | 23 | | |
| treble pp/mf, after | 6 | 7 | 4 | 9 | -6 | -2 | -2 | -4 | -1 | 3 | 3 | | |
| treble ff, before | 19 | 16 | -4 | 13 | -1 | -1 | 1 | -4 | 1 | 12 | 17 | 25 | 26 |
| treble ff, after | 14 | 9 | 0 | 11 | -4 | 5 | -1 | 0 | -2 | 9 | 10 | 17 | 15 |

(A blank is under the noise floor in the recording.)

What still differs:

- **The ring at A2 to C4.** Between 1 and 3 s, the recording's partial 1 falls 8 to 14 dB/s at 39 to 54, and at
  C4 and A4 it rises. That is the unison's two modes trading energy, slowly. The model falls a steady 3 to 4 dB/s.
  Its beats there are too slow to read in 15 s: 2 of the 15 beat checks pass, against the recording's 0.1 to 0.4
  Hz. The detune the fit chose (0.25 to 3 cents) stays small, because a larger one cost more in S and L than it
  gained in D. A second mistuning, between the polarisations, may be what is missing.
- **The top octave.** It has the largest loss after the fit (14 to 27).
  - The treble ff is 9 to 17 dB too loud above 3 kHz.
  - The 60 to 205 Hz bands are 6 to 14 dB too loud, as the board and knock modes sound under notes that have none
    there.
  - A7's span is 27 dB, against the recording's 15.
  - A7's and C8's stretch is 8 to 16 cents short of the recording's +40.

  The fit's own knock for 90 up put the knock 23 to 33 dB over the strings at A7 and C8, against the recording's
  +7. That knock was held by hand at 2.5 to 2 (the KNOCK comment). The change moved the loss by under 1%. It
  brings A6 and C7 into the knock check, but A7 and C8 still read +16 and +22. A knock low enough for them (0.4)
  cost 7% in loss up there and made the top 6 dB quieter, so it was not kept.
- **The bass's top.** The bass ff is 11 to 18 dB short at 8 to 13 kHz. That is the hammer's contact, which this felt
  law cannot shorten without also brightening the soft blows.
- **The strike comb.** The partials' levels within a note are off by 10 to 20 dB here and there. The recording's
  nulls fall where the model's do not. The strike point (1/8 at A0 to 1/14 from C3) is smoothed, and one position
  cannot place every null.
- **The attack** in the middle reads 6 to 7 ms against the recording's 20 to 29 ms at 48, 57 and 60. The knock at A0
  to C2 is 8 to 10 dB under the recording's, at A2 and A3 7 to 8 dB under, and at Gb5 6 dB over.

**The level.** By peak, MODEL GRAND now follows the recording's balance from key to key: louder at C4 to A5, and
much quieter above C7. That is the recording's own balance.

RMS level in dB at velocity 100, native:

| key | before | after |
|---|---|---|
| 24 | -28.0 | -28.3 |
| 48 | -26.9 | -26.9 |
| 72 | -25.4 | -24.3 |
| 84 | -24.7 | -29.1 |
| 96 | -32.9 | -39.4 |
| 105 | -32.5 | -45.7 |

If the top sounds too quiet in a mix, raise GAIN at 99 and 108. The loss does not depend on GAIN.

**The cost.** Notes ring four times longer, so more modes stay above the threshold that culls them.

One voice alone, native, 2 s at velocity 127, in ns a sample:

| key | before | after |
|---|---|---|
| 21 | 57 | 66 |
| 36 | 54 | 70 |
| 60 | 41 | 48 |
| 84 | 33 | 33 |
| 108 | 27 | 29 |

Through the wasm, sixteen voices take 77 ms a second of audio, against 76. The worst case (sixteen bass notes at 127
with the pedal down) takes 128 ms, against 118. Both were measured on a machine under load.

### 9.6 LISTEN FOR

The loss measures what the fit was given and nothing else. A listener must decide:

- **The long ring.** Hold C2, C4 and C6 at mf with the pedal up. They ring two to four times longer than before.
  Is that a concert grand, or too much like a bell?
- **The middle's aftersound.** In the recording, notes at A2 to C4 swell and fade slowly as the unison's strings
  trade energy (section 9.5). The model falls smoothly. Does a held chord there sound dead, or just clean?
- **pp.** Velocity 33 is now about 25 dB under ff in most of the compass, not 16. Is soft playing too soft for the
  keyboard's touch? The pp tables (SPEED_PP) set it.
- **The top octave.** It is quieter and brighter than before. Does the treble still carry a melody? Is its knock a
  tick or a click?
- **The bass's brilliance at ff.** The 8 kHz and up content is short (section 9.5). Is the low end of a loud chord
  dull?
- **Octaves at the top and the bottom.** They are stretched less than the recording's. Do they sound flat at the top
  or sharp at the bottom against the middle?

What the loss cannot hear:
- the stereo image;
- the room;
- the hammer's noise apart from the knock;
- the dampers, the pedal and the release: the takes have none of them;
- a re-strike;
- chords, where the board and the sympathetic strings add up;
- the phase of a partial and the timing of beats, which a magnitude STFT ignores;
- anything under the take's noise floor, which every level is floored at, so the model is free to do anything below
  it.

It weighs every band and every partial equally. The ear does not: it hears the attack's first 20 ms, and the top
two octaves' dullness or brightness, out of all proportion to their share of the loss.

### 9.7 THE FIT, FASTER

2026-12-15. The fit is now about 14 times faster for the whole keyboard and about 45 times faster for a few keys, at
the same or a lower loss. The sound did not change. Piano.cpp changed only inside `#ifdef PIANO_FIT`, which the
engine never builds, so `build/s88golden` passes unchanged. No tables were refitted.

    node tools/piano_fit.mjs --ref DIR --fit                          # every key, 90 generations, every core
    node tools/piano_fit.mjs --ref DIR --fit --keys 24,60,96          # a few keys: each on 14 to 16 threads
    node tools/piano_fit.mjs --ref DIR --fit --budget 60              # 60 s a key: BIPOP restarts after the 90
    node tools/piano_fit.mjs --ref DIR --fit --start fit3 --gens 30   # a warm start from an earlier fit
    node tools/piano_fit.mjs --ref DIR --eval --exact                 # every sample rendered, as before
    --jobs N   the cores to use (default: all of them)
    --cache D  where the takes' features are kept (default DIR/../piano-fit-cache; --cache none: not kept)

**Where the time went.** One key, one evaluation (all its takes rendered and scored), one core, before:

| key | render | features | gain search | in all |
|---|---|---|---|---|
| 24 C1 (2 takes) | 60 ms | 204 ms | 3 ms | about 270 ms |
| 60 C4 (3 takes) | 57 ms | 48 ms | 4 ms | about 110 ms |
| 96 C7 (3 takes) | 25 ms | 54 ms | 6 ms | about 85 ms |

Most of the feature time went on the partial levels. Each frame's DFT computed its Hann window with a cosine a
sample. In the bass a frame is 150 ms, and there are 245 frames a partial. Next came the STFT. Rendering 25 s of ring
at 44.1 kHz cost the rest. Starting a process and reading the AIFFs took 0.1 to 0.7 s a key, once. Before, a fit ran
one process a key on one core. Three keys used three cores, and the whole keyboard waited about 5 minutes on its
slowest bass key.

**What changed, in `tools/piano_fit.cpp`:**

- **The ring in closed form.** Once the hammer has gone, the voice is a sum of decaying phasors (section 8.1) through
  linear filters: the radiation's high-pass, the board's modes, three all-passes and the lid. So the tool renders only
  the first 1.6 s sample by sample. That covers the STFT's 1.5 s, the attack and the peak. Then it takes the voice's
  modes as they stand (`fit::freeModes` in Piano.cpp, under `PIANO_FIT`). Each mode's z is multiplied by the filters'
  response at its pole. A frame's DFT after that is three geometric series a mode, the Hann window being three
  exponentials. The voice's drop of quiet modes (a look every 256 samples, -100 dB under the start) is copied. The
  25 s of ff ring now costs about what 1.6 s did.

  Checked against the voice sample by sample (`piano_fit tailcheck JOB`): every window's level agrees to 0.001 dB
  where a partial is over -90 dB. Partials near the -100 dB drop point disagree by up to 1 dB, which is below every
  take's noise floor. The 19 keys' loss with the tables agrees to 0.002 or better (C4: 11.9760 against 11.9777).
- **The partial bins** keep their window times the phasor as a table, and sum in float lanes into double.
- **The STFT** transforms two real frames at a time, with Accelerate's FFT on macOS and a planned radix-2 elsewhere.
  The gain search's loss loop has no branches.
- **Threads.** A generation's candidates are scored at once, one thread each, every thread with its own voice and
  its own `fit::over` (thread_local). The search is the same, and the result is bit for bit the same on any number
  of threads. `piano_fit.mjs` starts every key at once, each with 16 threads, so as the quick treble keys finish the
  bass keys take up their cores.
- **The takes' features are cached** outside the repository, a file a take, keyed by the file, its size and date, and
  the key's tuning and B.
- **`--budget S`.** After its generations, or as soon as a run stalls (the step shrunk a thousandfold, or nothing
  better in 30 generations), a key restarts until S seconds have passed. It uses BIPOP (Hansen 2009): one regime
  doubles the population each restart (IPOP, Auger and Hansen 2005), the other uses a small population and a random
  smaller step, whichever has spent fewer evaluations going next. Unlike the textbook version, each restart begins
  from the best point so far, not anywhere in the box. The tables are a strong prior, and the box's corners are not
  pianos.
- **`--start TAG`** starts each key from an earlier fit's physics, the nearest fitted key's where that key has none.

**The proof.** On this machine (20 cores), with the same 90 generations, the same seeds and the same three keys
before and after:

| fit | before | after | speed | mean loss before | mean loss after |
|---|---|---|---|---|---|
| keys 24, 60, 96 | 320.9 s | 4.1 s (7.1 s with the compile) | 78 times (45) | 9.733 | 9.575 |
| all 19 fitted keys | 331.1 s | 23.3 s | 14 times | 9.794 | 9.764 |

The keys' losses before and after: C1 7.30 and 7.27, C4 9.67 and 9.36, C7 12.23 and 12.10. The search is the same,
but the loss differs in the fourth or fifth digit, so a run can take another path. C4 and A5 found better points,
A3 (57) a worse one (8.67 against 8.90). Over the 19 keys the two runs are equal within the scatter of a run.

What the time buys, with `--budget`:

| fit | time | mean loss |
|---|---|---|
| keys 24, 60, 96, `--budget 30` | 30.2 s | 9.004 (C1 7.15, C4 8.90, C7 10.96) |
| all 19 keys, `--budget 60` | 60.2 s | 9.398 |

So in a fifth of the time the old fit took, the whole keyboard reaches a 4% lower loss, with 3.5 times as many
evaluations (83,079 against 23,959). That is the room the next passes have: more model structures, more restarts,
joint fits.

**What was not done, and why:**

- **A surrogate model.** An evaluation costs 13 to 20 ms now, and a generation's 14 run side by side. A regression or
  Gaussian process screening candidates saves little at that price, and it could steer the search wrong.
- **Gradients.** The model is differentiable in most of its numbers once the hammer has gone (the modes' decay and
  frequency), and recent work fits modal and piano models that way: Renault, Mignot and Roebel (2022) with a
  differentiable piano synthesiser, and Diaz and Sandler (2025) with GPU modal strings in JAX. But the blow is a
  contact problem, with the hammer leaving and returning in the bass, and the loss is floored, clipped and masked. A
  finite-difference polish would cost about 2 x 17 evaluations a step, which a restart spends better. It is the next
  thing to try if the CMA-ES stalls on a key.
- **Multi-fidelity** (short renders early): the closed-form tail made long renders cheap, so there was little left
  to save.
- **Separable CMA** (Ros and Hansen 2008): with 17 to 18 dimensions the covariance's cost is microseconds against an
  evaluation's milliseconds.

Earlier work fitted piano models the slow way: Bensa, Gipouloux and Kronland-Martinet (2005) minimised a perceptual
criterion with gradient steps and simulated annealing, a key at a time. The approach here is the same idea, with a
modern search and the model's own structure used to make each evaluation cheap.

What is still slow: the first 1.6 s, rendered sample by sample, and its STFT. They are now most of an evaluation, 13
to 20 ms. Starting the tail earlier (it holds from about 0.3 s, once the board's and the case's ringing is gone) would
leave mainly the STFT.

## Sources

- Askenfelt, A. and Jansson, E. V. "From touch to string vibrations", I: timing in the grand piano action, JASA 88
  (1990); II: the motion of the key and hammer, JASA 90 (1991); III: string motion and spectra, JASA 93 (1993). The
  KTH lecture pages summarise them: [contact](https://www.speech.kth.se/music/5_lectures/askenflt/stricont.html),
  [the pianist](https://www.speech.kth.se/music/5_lectures/askenflt/pianist.html).
- Auger, A. and Hansen, N. "A restart CMA evolution strategy with increasing population size", IEEE Congress on
  Evolutionary Computation (2005).
- Bensa, J., Gipouloux, O. and Kronland-Martinet, R. "Parameter fitting for piano sound synthesis by physical
  modeling", JASA 118 (2005).
- Bank, B. and Sujbert, L. "Generation of longitudinal vibrations in piano strings: from physics to sound
  synthesis", JASA 117 (2005).
- Bank, B., Zambon, S. and Fontana, F. "A modal-based real-time piano synthesizer", IEEE Transactions on Audio,
  Speech and Language Processing 18 (2010).
- Bensa, J., Bilbao, S., Kronland-Martinet, R. and Smith, J. O. "The simulation of piano string vibration: from
  physical models to finite difference schemes and digital waveguides", JASA 114 (2003).
- Chabassier, J., Chaigne, A. and Joly, P. "Modeling and simulation of a grand piano", JASA 134 (2013).
- Chaigne, A. and Askenfelt, A. "Numerical simulations of piano strings. I. A physical model for a struck string
  using finite difference methods", JASA 95 (1994) 1112; "II. Comparisons with measurements and systematic
  exploration of some hammer-string parameters", JASA 95 (1994) 1631. Their tables give hammer and string values for
  C2, C4 and C7: take the numbers from the paper, not from secondary copies.
- Conklin, H. A. "Design and tone in the mechanoacoustic piano", parts I to III, JASA 99 and 100 (1996);
  "Generation of partials due to nonlinear mixing in a stringed instrument", JASA 105 (1999).
- Diaz, R. and Sandler, M. "Fast differentiable modal simulation of non-linear strings, membranes, and plates",
  arXiv:2505.05940 (2025).
- Fletcher, H. "Normal vibration frequencies of a stiff piano string", JASA 36 (1964).
- Giordano, N. "Mechanical impedance of a piano soundboard", JASA 103 (1998). Giordano, N. and Jiang, M.
  "Physical modeling of the piano", EURASIP Journal on Applied Signal Processing (2004).
- Hall, D. E. "Piano string excitation", a series in JASA from 1986.
- Hansen, N. "The CMA evolution strategy: a tutorial", arXiv:1604.00772 (2016).
- Hansen, N. "Benchmarking a BI-population CMA-ES on the BBOB-2009 function testbed", GECCO workshop (2009).
- Hunt, K. H. and Crossley, F. R. E. "Coefficient of restitution interpreted as damping in vibroimpact", Journal of
  Applied Mechanics 42 (1975).
- Railsback, O. L. "Scale temperament as applied to piano tuning", JASA 9 (1938).
- Renault, L., Mignot, R. and Roebel, A. "Differentiable piano model for MIDI-to-audio performance synthesis",
  DAFx (2022).
- Rigaud, F., David, B. and Daudet, L. "A parametric model and estimation techniques for the inharmonicity and
  tuning of the piano", JASA 133 (2013).
- Ros, R. and Hansen, N. "A simple modification in CMA-ES achieving linear time and space complexity", PPSN X
  (2008).
- Stulov, A. "Hysteretic model of the grand piano hammer felt", JASA 97 (1995).
- Weinreich, G. "Coupled piano strings", JASA 62 (1977).
- Modartt: [about](https://www.modartt.com/about), [Pianoteq features](https://www.modartt.com/pianoteq_features),
  and a forum thread ([forum.modartt.com, topic 12663](https://forum.modartt.com/viewtopic.php?id=12663)) for
  users' claims only.

The volume and year of each paper are as I know them; check page numbers against the journal before quoting.
