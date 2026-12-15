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
    node tests/piano-model.test.mjs                                      # the model's own checks, about 45 s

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
| WARM GRAND (was KAWAI GRAND) | VCSL's Kawai grand, CC0, 32 kHz | 2 s, analysed to 1.75 s (the loop) | four layers | 24, 36, 48, 58, 70, 84, 93, 105 |
| GRAND STRIKE | the first 110 ms of the same Kawai | 110 ms | four | same |

One to two seconds tell the attack, the partials' tuning and `B`, the brightness at each dynamic, the knock, and the
first stage of the decay (0 to 0.3 s) and part of the second (0.3 to 1 s, and 1 to 1.75 s on the Kawai). They cannot
tell the aftersound's slope with any confidence, the T60 of a bass note (tens of seconds), beating slower than about
1 Hz (the analysis needs one and a half periods: below 1 Hz on a 1.75 s recording the rate is not measured), the
damper, the pedal, or a re-strike. The Kawai's softest layer (v1) sits near the recording's noise: its brightness and
knock read high. The four layers are four separate strikes, not one key at a controlled velocity, so the pitch
also moves between layers (key 24 reads +6, +13 and +13 cents at v2, v3, v4); that may be pitch rise at forte or
just different takes.

## 3. What the recordings measure

Decay in dB/s, early from the partial's peak to 0.3 s, mid 0.3 to 1 s. Beat: rate in Hz / depth in dB.
`p1` the fundamental, `p2` the second partial. B from the least squares fit (rms residual 0.8 to 2 cents where 6 or
more partials are found). "Partial 1" cents: the measured first partial against equal temperament at A440.

### 3.1 Inharmonicity and tuning

| key | Kawai B (v3, v4) | GRAND PIANO zone, B | Kawai partial 1, cents | note |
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
within a third through the middle. The Kawai's stretch from A#4 is mild: about +6 cents at C6, +8 at A6, -2 at A7,
less than the Railsback curve. These recordings were not made to measure tuning.

### 3.2 Loudness and brightness with dynamics (Kawai, v2 to v4)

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

### 3.3 Attack, knock and decay (Kawai v4 unless said)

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
  of A#1 (4e-5 against the Kawai's 1.8e-4 at C1) and keys 93 and 105 that of F#6 (2e-3 against 6e-3 to 2e-2).
  The top is ten times too harmonic.
- **The aftersound is an envelope on a loop.** Every partial decays at the same late rate (-0.8 dB/s at 21 to
  -8.3 at 105): the sample's loop held under the amplitude envelope. A real string's high partials keep dying
  faster.
- **The loop flutters.** The loops are about 0.12 s long: at 45 it shows as 7.9 Hz in partials 10 to 22, at 93 as
  9.9 Hz in the first two partials (the loop's rate, transposed).
- **Beats are a fixed detune.** At 81 the beats are 1.02 Hz in p1 and 2.04 Hz in p2, in proportion: the layers'
  -2 and +2 cents, the same in every partial. Real unisons beat at rates that differ partial to partial.
- **Dynamics are narrow.** Velocity 32 to 127 spans 8 to 13 dB of peak level; the Kawai's v2 to v4 spans 16 to
  25 dB. The soft notes are too bright: at key 60, velocity 32 already has a 1300 Hz centroid, the Kawai's A#3 at v2
  has 571 Hz. The rise in centroid from soft to loud is a factor of 1.05 to 1.95 against the Kawai's 1.35 to 2.5.
- **The middle attacks late.** 30 to 71 ms at keys 57 and 60 against 5 ms on the Kawai's A#3: the layers' own
  attack times (9 and 12 ms) and their sum, whose fundamental dips 7 dB at about 120 ms and swells back.
- **The top octave is damped.** A grand's top one and a half octaves have no dampers.

## 5. TARGETS

What the model must hit. "Measured" means measured here from the repo's recordings (Kawai unless said, section 3),
with the tolerance the measurement can support. "Literature" means a published figure, cited. "Open" means neither
the repo nor a number I can cite settles it: the recordings in section 6 would.

| quantity | where | target | tolerance | source | present CONCERT GRAND | MODEL GRAND (section 8) |
|---|---|---|---|---|---|---|
| B | C1 (24) | 1.8e-4 | factor 1.5 | measured | 3.9e-5 at 21 (miss) | 1.8e-4 (ok) |
| B | C2 (36) | 1.4e-4 | factor 1.5 | measured (GRAND PIANO A#1: 4e-5) | 4.0e-5 at 33 (low) | 1.55e-4 (ok) |
| B | C3 (48) | 1.9e-4 | 30% | measured | 7.9e-5 at 45 (low) | 1.7e-4 (ok) |
| B | A#3 to D4 (58 to 62) | 2.4e-4 to 3.2e-4 | 30% | measured, both pianos | 3.2e-4 (ok) | 2.7e-4 at 58, 3.0e-4 at 60 (ok) |
| B | A#4 to D5 (70 to 74) | 6.9e-4 to 8.9e-4 | 30% | measured, both pianos | 9.0e-4 at 69 (ok) | 6.6e-4 at 70 (ok) |
| B | C6 (84) | 2.6e-3 | 30% | measured | 9.0e-4 at 81 (low) | 2.6e-3 (ok) |
| B | A6 (93) | 6e-3 to 1.1e-2 | factor 2 | measured, 5 to 6 partials | 2.0e-3 (low) | 6.6e-3 (ok) |
| B | A7 (105) | about 2e-2 | factor 2 | measured, 3 partials | 2.0e-3 (miss) | 2.3e-2 (ok) |
| B, shape | whole compass | lowest near the bass break, rising about 100 times to the top; wound strings their own curve | | Conklin 1996 III; Rigaud et al. 2013 | flat by zone | two exponentials in the key, lowest near 40 (1.6e-4), about 140 times higher at 105 |
| stretch | A7 against A4 | sharp; size from B | | Railsback 1938; model from B | none (equal) | from B: partial 1 -31 cents at 21, +24 at 105 (octaves matched by partials) |
| contact time | bass to top | about 4 ms to under 1 ms | 25% | literature: Askenfelt and Jansson (KTH lecture) | no hammer | 3.3 to 3.8 ms at 21 to 36, 1.4 to 1.9 at 60, 0.35 to 0.6 at 108 (velocity 32 to 96) (ok) |
| contact time | with dynamics | +/-20% around mf from p to ff, shorter when louder | | literature: same | no hammer | 60: 1.9 ms at velocity 32 to 1.4 at 96, about 15% each way (ok) |
| contact, bass | | about a tenth of the fundamental period; more than one contact allowed | | literature: same; Hall | | 21: 2.6 to 3.3 ms against a 36 ms period; two contacts at 24 from velocity 64 (ok) |
| strike point | | about 1/8, nearer 1/12 to 1/16 at the top | | literature: Chaigne and Askenfelt 1994; Conklin 1996 | | 0.122 to 72, then nearer, 1/16 at 108 (as built) |
| level span | soft to loud | 16 to 25 dB from a quiet to a loud blow, peak | 4 dB | measured (v2 to v4) | 8 to 13 dB (narrow) | 18 to 26 dB from 21 to 81; 34 at 93, 43 at 105 (wide at the top) |
| brightness | C1 to C6 | 4-16 kHz share rises 1.3 to 1.7 dB a dB of level; 0.6 to 0.8 at A6, A7 | 0.3 dB/dB | measured | 1.7 to 1.9 at 21 to 45 (over a narrow span), 0.8 to 1.1 at 57, 60, under 0.3 at 69 and 105, negative at 81 | 3.5 at 21, 2.7 at 33, 2.2 at 45 (steep in the bass), 1.7 to 2.1 at 57 to 81, 0.7 at 93, 0.3 at 105 |
| centroid rise | v2 to v4 | x2.1 to x2.5 from C1 to A#4, x1.8 at C6, x1.35 at A6, A7 | 25% | measured | x1.9 in the bass falling to x1.05 at 105 | x2.58 at 24, 2.46, 2.07, 2.33, 2.32 to 70, 2.15 at 84, 1.55 at 93, 1.60 at 105 (all within 25%) |
| centroid, soft | middle (58) | about 570 Hz at v2 | 25% | measured | 1300 Hz at 60, v32 | 645 Hz at 58, velocity 32 (ok) |
| attack 10-90% | middle and treble | 3.5 to 11 ms (5 at A#3) | 50% | measured | 30 to 71 ms at 57 to 60 | 4 to 12 ms at 57 to 105 (ok) |
| attack 10-90% | C2 | about 22 ms | 50% | measured | 10 ms at 33 | 8 ms at 33, 13 at 36 (short) |
| early decay p1 | C6, A6, A7 | -54, -118, -127 dB/s | 30% | measured | -58 (81), -120 (93), -91 (105) | -43, -98, -106 (ok) |
| second stage p1 | C6, A6, A7 (0.3 to 1 s) | -14, -39, -29 dB/s | 40% | measured | +3, -30, -4 | -20, -31, -27 (C6 just over; the rest ok) |
| decay vs frequency | per note | high partials faster: b1 about 1.3 /s (C1) to 7.5 /s (C6); b3 1e-8 to 2e-8 s in the bass, a few 1e-9 above | factor 2 | measured, loose fits | late rate identical in every partial (miss) | each partial its own loss, sigma + b3 w^2 from the tables, plus what the bridge takes |
| aftersound slope | by register | two slopes, the second set by the unison coupling | | open (needs long notes); Weinreich 1977 for the form | envelope on a loop | two slopes where a key has three strings (the eigenmodes of the unison) |
| T60 of p1 | by register | | | open (needs long notes) | 73 s at 21 to 7 s at 105, from the envelope | late slope -2.5 dB/s at 21 (24 s) to -15.6 at 81 (4 s) |
| unison beats | A#3 to C6 | 1 to 1.6 Hz on p1, 7 to 14 dB deep, a different rate on p2 | rate 30%, depth 4 dB | measured | fixed detune, beats in proportion to n | 1.0 to 1.3 Hz on p1 at 58 to 84 read over 2 s as the Kawai's; read over 10 s the strongest is 0.4 to 0.5 Hz |
| unison beats | A6 to A7 | 2 to 4 Hz on p1, partials apart | 40% | measured | loop flutter at 9.9 Hz | p1 1.5 Hz at 93, 1.6 at 105, p2 2.8 to 3.2 (low) |
| knock, first 50 ms | bass and middle | -11 to -18 dB re partials at a loud blow | 4 dB | measured | -8 to -20 (ok) | -19 at 21, -26 at 33 (low), -17 to -13 at 45 to 69 (ok) |
| knock | C5 to C6 | about -6 dB | 4 dB | measured | -6 to -9 (ok) | -12 at 81, -7 at 84 (ok) |
| knock | A7 | about 0 dB | 4 dB | measured | -6 | -3 at 105 (ok) |
| knock with dynamics | bass | rises with the blow | | measured (24: -31 to -18) | rises at 21 (-28 to -17), flat at 105 | rises at 21 (-59 to -19); falls a little at 93 |
| phantom partials | bass forte | sums `f_m + f_n` growing with amplitude squared | | literature: Conklin 1999; Bank and Sujbert 2005 | none | none (not modelled) |
| damper fall | bass to treble | slower in the bass, a residue; none in the top 1.5 octaves | | open (no key-up recordings); dampers' extent is standard | -87 to -110 dB/s everywhere, top damped (miss) | key up: -29 dB/s at 21, -38 at 45, -67 at 60, -76 at 69, faster above; none from 90 up (ok) |
| sympathetic | pedal down | the other strings ring at their own partials | | open (no pedal recordings) | fundamentals only (Soundboard.h) | all strings open: Soundboard.h's courses ring, fundamentals for the unstruck ones; -23 dB re the held note at 48 |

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
   modes (up to 96 partials, each an exact two-pole step under a force held over the step), excited at the strike
   point through a hammer `width` (a smooth window, not a point). The two are solved together, four steps a sample
   while there are 32 partials or fewer, two above, until the hammer has gone for good. In the bass it may strike
   twice: the pulse back from the agraffe throws it off and on (24 at velocity 64 and up).
2. **The strings.** When the hammer has gone, each partial `n` (at `n f0 sqrt(1 + B n^2)`, losing
   `sigma + b3 w^2`) becomes the eigenmodes of its unison: one to three vertical strings, mistuned by a few cents,
   coupled through the bridge. The bridge's admittance at that partial's frequency (1 plus the board's resonances,
   complex) makes the coupling `eps`. The eigenvalues are the roots of `1 + eps sum 1 / (s - d_s)` (Sherman and
   Morrison on the rank-one coupling; Durand and Kerner for the roots); each residue carries the string's state into
   its mode. The in-phase mode gives its energy to the board fast (the prompt sound), the others ring on (the
   aftersound); they beat, at rates that differ partial to partial because the admittance does (Weinreich 1977). One
   horizontal mode a partial takes what the hammer's unevenness puts in it and loses slowly. Every mode then is a
   complex phasor: one complex multiply a sample, eight held in registers through a 16-sample chunk.
3. **The board and case.** The bridge's sum through a 70 Hz high-pass (radiation), twelve soundboard modes 52 to
   815 Hz, three all-pass diffusers, and the lid (a low-pass, shut at LID 100). The case's knock is five short modes
   (82 Hz to 3.4 kHz) driven by the hammer's force, grown faster than the force (`F (F / F_loud)^q`, `q` 0.5 to 1.3
   up the keys) so that it rises with the blow, and the key bed's thump.
4. **The damper.** On key up (or pedal up) the felt lands after 8 to 30 ms (slower in the bass) and every mode's
   loss rises, the high ones most; the bass keeps a residue. Keys 90 (F#6) and up have no damper. Modes under
   -100 dB are dropped every 256 samples; the note ends when the last one has.

Per-key design (`piano::design`, every table a smooth function of the key with its units, at the top of
`Piano.cpp`): speaking length (2.0 m at A0 to 0.05 m at C8), tension, hammer mass (10.5 g to 1.9 g), the felt's
`p` (2.3 to 2.5) and its force at 1 mm, its hysteresis, the strike point (0.122 of the length to key 72, 1/16 at
the top), the hammer's width, `sigma` and `b3`, the coupling, the horizontal share, the unison's mistuning (0.8 to
6 cents, widest near 58), the dampers, the knock, and strings a key (one below 31, two to 43, three above).
`B` is a fitted curve, `B(k) = e^(-7.54 + 0.104 (k - 69)) + e^(-9.56 - 0.020 (k - 69))`, within 20% of every
measured key. The tuning is stretched from `B` as a tuner would: each key's partial matched to the partial an
octave down that a tuner listens to (Railsback), A0 -33 cents to C8 +33.

The player's fields: HAMMER (the felt, softer to harder: its stiffness by up to 4 times either way and its
exponent), STRIKE (the strike point), STIFF (`B` from a quarter to four times), DETUNE (the unisons' mistuning, 12 as
the table has it), DECAY (the losses), BODY (the board's ring and the case's knock), LID (0 open). The stretch is
the operator's `dens` (50 as a tuner sets it, 0 none, 100 twice), kept off the card. UNA CORDA shifts the hammer: it strikes one string fewer, with felt the strings have not packed (70%
of the stiffness), and the string it misses sounds only through the bridge.

### 8.2 Measured the same way as section 4

Rendered through the shipped wasm at 48 kHz, held 10 s, mono (`docs/piano-survey.json`, `MODEL GRAND (engine)`).

| key | B | peak dBFS v32..v127 | centroid v32..v127 | attack ms (127) | knock (127) | p1 late dB/s | beats seen (10 s) |
|---|---|---|---|---|---|---|---|
| 21 | 1.9e-4 | -21 -13 -6 -2 | 264 349 457 623 | 10 | -19 | -2.5 | |
| 33 | 1.6e-4 | -23 -16 -9 -4 | 368 498 674 895 | 8 | -26 | -2.7 | |
| 45 | 1.6e-4 | -24 -17 -10 -3 | 461 589 781 1060 | 7 | -17 | -3.4 | p2 0.27 |
| 57 | 2.5e-4 | -27 -18 -10 -4 | 702 843 1046 1350 | 9 | -15 | -5.3 | p1 0.44, p2 1.27 |
| 60 | 3.0e-4 | -26 -17 -9 -3 | 688 862 1112 1471 | 12 | -15 | -5.9 | p1 0.37, p2 0.16 |
| 69 | 6.1e-4 | -30 -19 -10 -3 | 864 1021 1222 1486 | 11 | -13 | -9.6 | p1 0.46, p2 0.34 |
| 81 | 1.9e-3 | -28 -17 -7 -3 | 946 1095 1406 1735 | 4 | -12 | -15.6 | |
| 93 | 6.6e-3 | -38 -24 -13 -4 | 1416 1639 1862 2197 | 6 | -9 | (two stages) | p1 0.71, p2 2.81 |
| 105 | 2.3e-2 | -46 -30 -16 -4 | 2013 2905 3155 3214 | 4 | -3 | (two stages) | p2 3.15 |

Key up at 3 s (velocity 96): -29 dB/s at 21, -34 at 33, -38 at 45, -64 at 57, -67 at 60, -76 at 69, -185 at 81
(40 dB down in 1.5, 1.1, 1.0, 0.64, 0.62, 0.53 and 0.41 s). 93 and 105 ring on: no dampers there.

The Kawai's keys, velocity 32 against 127 (`tests/piano-model.test.mjs`, 2 s notes, read as section 3 reads the
recordings):

| key | B | centroid v32, v127 | rise | p1 early, mid dB/s | unison beat p1 (2 s) |
|---|---|---|---|---|---|
| 24 | 1.80e-4 | 268, 691 | x2.58 | | |
| 36 | 1.55e-4 | 403, 990 | x2.46 | | |
| 48 | 1.68e-4 | 563, 1167 | x2.07 | -20, -21 | |
| 58 | 2.67e-4 | 645, 1504 | x2.33 | -36, +5 | 1.0 Hz, 11 dB |
| 70 | 6.62e-4 | 725, 1679 | x2.32 | -28, -12 | 1.0 Hz, 7 dB |
| 84 | 2.61e-3 | 952, 2049 | x2.15 | -43, -20 | |
| 93 | 6.62e-3 | 1416, 2197 | x1.55 | -98, -31 | 1.5 Hz, 10 dB |
| 105 | 2.28e-2 | 2013, 3214 | x1.60 | -106, -27 | 1.6 Hz, 10 dB |

Contact time (native, `piano::probe`), velocity 32, 64, 96: 21 3.3, 2.8, 2.6 ms; 36 3.8, 3.5, 3.1; 48 2.5, 2.2,
1.9; 60 1.9, 1.6, 1.4; 72 1.6, 1.3, 1.1; 84 1.5, 1.1, 0.9; 96 1.0, 0.7, 0.6; 108 0.6, 0.45, 0.35.

### 8.3 What it costs

Six pool slots a voice (`OP_COST`, as VOICE and ADD). The cost goes with the partials sounding: up to 96 partials
of up to four modes in the bass, about 15 at C6, 4 at C8. Through the wasm build on the machine these numbers came
from (an Apple laptop, the engine whole, mono out), sixteen voices held across two tracks from C2 to E7 take 73 ms a
second of audio, 7% of one core (`tests/piano-model.test.mjs` prints it, and fails over half real time). Natively,
`build/s88kinds --time` reads 178 ns a sample for its two-note phrase, whole engine, against 130 to 220 for the
other kinds. The blow costs more than the ringing (four steps a sample in the treble while the hammer is on).

### 8.4 Where it misses, and why

- **The soft top is too quiet.** Velocity 32 to 127 spans 34 dB at 93 and 43 at 105 against 16 to 25 for the
  Kawai's v2 to v4. At a soft blow the felt stays on longer than the string's period there, and the strings hardly
  sound. Softer felt at the top, or a hammer speed curve that rises faster at the low end, would narrow it; I left
  it, as which velocity is the Kawai's v2 is not known.
- **The bass brightens too steeply.** The 4-16 kHz share rises 3.5 dB a dB of level at 21 against 1.3 to 1.7: the
  soft bass is too dark (centroid 264 Hz at velocity 32). The cap of 96 partials also stops A0 near 4.4 kHz and C1
  near 5 kHz (stiffness spreads them), where a real bass string still has partials.
- **The beats read slow over long notes.** Read over 2 s, as the recordings can be, p1 beats at 1.0 to 1.5 Hz.
  Read over 10 s the strongest is 0.4 to 0.5 Hz: the slow beat between two of the three strings. The recordings are
  too short to say whether the real piano has it.
- **C2's attack is short and its knock low** (8 to 13 ms against about 22; -26 dB against -14 at 33).
- **No phantom partials** (the longitudinal motion and the tension's modulation are not modelled), **no repeated
  strike of a ringing string** (a key struck again is a new voice, summed with the old), **the pedal opens the other
  strings only at their fundamentals** (`Soundboard.h`'s courses), and **no hammer noise** beyond the knock.

### 8.5 What a listener must still decide

The numbers above say the model is a piano in the ways the recordings can measure. A listener must decide:

- whether the attack sounds like felt on steel, or too smooth (the knock's level, BODY);
- whether the aftersound sings or sounds like a synthesiser held on (the unisons' mistuning, DETUNE, and the double
  decay's balance);
- whether the bass is woolly or clear (its brightness, the 96-partial cap);
- whether the soft notes at the top are too faint to play;
- whether the stretch sounds in tune in chords and octaves (the operator's `dens`);
- whether the pedal's wash is enough (the track's `sympathy`).

## Sources

- Askenfelt, A. and Jansson, E. V. "From touch to string vibrations", I: timing in the grand piano action, JASA 88
  (1990); II: the motion of the key and hammer, JASA 90 (1991); III: string motion and spectra, JASA 93 (1993). The
  KTH lecture pages summarise them: [contact](https://www.speech.kth.se/music/5_lectures/askenflt/stricont.html),
  [the pianist](https://www.speech.kth.se/music/5_lectures/askenflt/pianist.html).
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
- Fletcher, H. "Normal vibration frequencies of a stiff piano string", JASA 36 (1964).
- Giordano, N. "Mechanical impedance of a piano soundboard", JASA 103 (1998). Giordano, N. and Jiang, M.
  "Physical modeling of the piano", EURASIP Journal on Applied Signal Processing (2004).
- Hall, D. E. "Piano string excitation", a series in JASA from 1986.
- Hunt, K. H. and Crossley, F. R. E. "Coefficient of restitution interpreted as damping in vibroimpact", Journal of
  Applied Mechanics 42 (1975).
- Railsback, O. L. "Scale temperament as applied to piano tuning", JASA 9 (1938).
- Rigaud, F., David, B. and Daudet, L. "A parametric model and estimation techniques for the inharmonicity and
  tuning of the piano", JASA 133 (2013).
- Stulov, A. "Hysteretic model of the grand piano hammer felt", JASA 97 (1995).
- Weinreich, G. "Coupled piano strings", JASA 62 (1977).
- Modartt: [about](https://www.modartt.com/about), [Pianoteq features](https://www.modartt.com/pianoteq_features),
  and a forum thread ([forum.modartt.com, topic 12663](https://forum.modartt.com/viewtopic.php?id=12663)) for
  users' claims only.

The volume and year of each paper are as I know them; check page numbers against the journal before quoting.
