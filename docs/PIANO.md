# The grand piano: theory, measurements and targets

**Grand Piano 3** is the physical grand used by the player, Material, the resonant field and BUILT program slots. The soft pedal acts on that same instrument, including in a saved fixed-pedal operator. Earlier profiles remain available to offline fitting builds. Sampled pianos and wavetable hybrids are separate sounds.

| To investigate | Start with |
| --- | --- |
| Hammer, stiff strings, coupled unisons, soundboard and dampers | Sections 1 and 8 |
| Why the reference or baseline sounds different | Sections 2–7, including the original CONCERT GRAND measurements and MODEL GRAND targets |
| Fit to a recorded grand | Section 9, beginning with 62 notes at three dynamics |
| Attack, pedal and unison changes between profiles | Sections 9.8–9.16 |
| Which parts can move or break | The parts of the piano on the Table |
| Current upper register and microphone placement | Grand 3 treble voicing and The microphones |

The study began on 15 December 2026 with the aim of synthesizing the tone from physical interactions, using physical-modeling piano synthesis. The original measurements and later revisions are presented in order. The literature review gives the evidence for each approach, including ideas that remained proposals.

**Compare a note.** [piano_measure.mjs](../tools/piano_measure.mjs) uses the same measurements for recordings and engine renders. Synthetic signals in [piano-measure.test.mjs](../tests/piano-measure.test.mjs) check the method.

```sh
node tools/piano_measure.mjs --sample "WARM GRAND" --zone 58 --layer 4
node tools/piano_measure.mjs --preset "Layered grand, sampled" --key 60 --vel 96 --seconds 10
node tools/piano_measure.mjs any.wav --key 60
```

Use `--release 3` to release the key after three seconds or `--wav out.wav` to save a render. The full [survey](piano-survey.json) takes about 80 seconds to regenerate with `node tools/piano_measure.mjs --survey docs/piano-survey.json`.

| Check | Command |
| --- | --- |
| Model behaviour, about 20 seconds | `node tests/piano-model.test.mjs` |
| MODEL GRAND against section 5, about 7 seconds | `node tools/piano_targets.mjs` |
| Partials against WARM GRAND | `node tools/piano_compare.mjs` |
| External recorded grand in section 9 | `node tools/piano_measure.mjs --ref DIR` |
| Evaluate an offline fit, then report it | `node tools/piano_fit.mjs --ref DIR --eval --tag after`, then `node tools/piano_fit.mjs --report` |

These measurements locate differences. A listening test determines whether the change makes the instrument more convincing.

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

The PIANO operator in `src/stellate88/Piano.cpp` shares a hammer, string solver and
`PianoField.h` between two scales. Wave 0 plays Grand 3 and wave 1 recalls its soft pedal.
The earlier grands in section 9.14 remain available to the fitting tools.

Wave 2 plays the upright. The hand-written section of `PianoProfiles.h` follows the fitted tables.
It shortens the speaking lengths and moderates the resulting bass stretch to about −38 cents
at A0. The small vertical board has eight low modes and four shorter resonances from 367 to
701 Hz. The direct hammer drive into these modes fades below C3 and tapers off in the treble.
Felt mutes the rear string lengths. The over-dampers grip near the top bearing, and CC64
controls the lift of the sympathetic strings continuously through the MIDI hold threshold.

Both upright patches use that scale and its output regulation. Spread sets the distance
between strings in a course, with a small residual beat at zero. Each wire keeps its own
polarisation split. The honky-tonk opens out the unisons and hardens the hammer. The
original STRUCK operator remains available to songs that specify it directly.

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

The pedal (before section 9.9, which replaced this with `PianoField.h`): the track's `Soundboard.h` rings the other strings. For a PIANO patch (and only for one) the unstruck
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

### 9.8 THE ATTACK AND THE BEATS, REFITTED

2026-12-15. The task was the middle register's attack (6 to 7 ms against the recording's 20 to 29, by the old
measure) and the beats (2 of 15 checks). The attack turned out to be mostly a measuring fault. The beats are still
mostly missed. `tools/piano_targets.mjs` went from 119 to 133 of the 186 checks it had, and the new rise group
adds 3 of 13.

**What the recording does in its first 100 ms (measured, not assumed).**

- A precursor. Key and action noise comes 20 to 30 ms before the string, at about -32 to -40 dB re the peak (seen at
  C3, A3 and C4, and in the 88 to 177 Hz bands at C6). This is the touch noise Askenfelt (1994) and Goebl, Bresin and
  Fujinaga (2014) describe. The model has none, by design: it is the player's, not the piano's.
- The old attack measure (10 to 90 % of a 1 ms RMS envelope) finds crests. In the middle register its 90 % point is
  set by the first beat or swell, not by the string's rise. That is where the 20 to 29 ms came from.
- Read as energy over one period (2 to 10 ms) and aligned at the string's onset, the recording rises in 24 ms at C2,
  20 at A3, 15 at C4 and 3.6 at A5. That falls with pitch the way a resonance's build-up does (tau = Q / (pi f)).
  The energy then keeps growing 1 to 3 dB until 40 to 80 ms and holds to about 120 ms. The model peaked at 9 ms and
  fell.
- Hammer contact is 1.4 to 3.6 ms at these keys. It cannot make a 20 ms rise. The recording's highest bands peak in
  the first 4 ms (the click) and its low partials later.

**What changed in the measure.** `riseMs` in `tools/piano_measure.mjs` is the energy reading above. It is in
`docs/piano-survey.json` for every take and is checked as `rise mf` (keys 36 to 84, 30 %) by piano_targets. The old
`attackMs` stays, because the ff checks use it.

**What changed in the model.**

- BLOOM and BLOOM_MS: the strings' output starts held back by BLOOM and recovers with a time constant of BLOOM_MS.
  The knock is not held back. It stands in for the board's own build-up, which the twelve BODY modes answer at once.
- HLOSS and HDETUNE: the horizontal polarisation mode a partial now has its own loss to the bridge (HLOSS x the
  vertical's) and its own offset (HDETUNE cents, a fixed pattern a key). Weinreich (1977) and Aramaki et al. (2001)
  give it as the second source of two-stage decay.
- The unison's detune now carries a fixed per-key share (0.7 to 1.3, from a hash of the key). Smoothing the tables
  can no longer average the mistuning to zero, and the pattern is the same every time, as a tuner leaves it.
- EPS_TILT: the bridge coupling can rise or fall with the partial's frequency. It is in the code and the fit but set
  to 0. See the misses.
- The note's level constant moved from 1.011e-2 to 1.024e-2 so C3 at velocity 100 plays at the same RMS as before
  (-27.1 dB). `tools/levels.json` was not regenerated.

**What changed in the fit.**

- The attack term A is now the one-period energy envelope to 150 ms, weighted 2 (it was 2 ms RMS to 100 ms, a
  quarter). Takes whose first frame is within 12 dB of their top (the precursor) are not scored on A and O.
- New terms: E (partials 1 to 16 frame by frame to 25 s), O (the first 60 ms of the finest STFT) and M (beats:
  partials 1 to 6 from 0.3 to 15 s, the modulation at 21 rates from 0.08 to 2.5 Hz, read only where the recording
  is within 35 dB of its loudest). Without that floor, M was 20 to 44 dB at C3 and only measured the room's noise.
- `piano_fit joint`: chosen parameters for all keys at once, as straight lines between keys 21, 50, 79 and 108. Each
  candidate is scored on every fitted key. Nothing is lost to smoothing afterwards.
- `--free` takes a list. The tables' writer clamps HORIZ, UNEVEN, BOARD and BLOOM at 0.

**Fits run.** Seven full per-key rounds (f1 to f7, 90 to 150 s budgets each, 98,000 to 174,000 key evaluations a
round), one round on seven middle keys, and two joint fits (14,341 and 18,461 candidates, each one scored on 19
keys: 270,000 and 350,000 key evaluations, 7 and 9 minutes). Each round was smoothed at lambda 2, 0.3 or 0.05 and
scored on all 24 keys, the five held-out keys included.

**The loss, old tables against new, the new loss (24 keys).**

| tables | mean | fitted keys | held out (39 54 63 78 87) | keys 36 to 84 |
|---|---|---|---|---|
| before (HEAD's tables) | 23.59 | | | |
| f5, lambda 0.3 (shipped, then hand-set: below) | 20.92 | 20.95 | 20.10 | 17.10 |
| f7, lambda 0.3 | 20.90 | 20.90 | 19.66 | 16.82 |
| joint j2, lambda 0.05 | 19.27 | 19.27 | 20.07 | 16.46 |

The joint fit has the lowest loss but did worse on piano_targets (124 against 133). It traded the knock, the attack
at ff and the level span for the loss's E and S. The shipped tables are f5's. Two knots were then set by hand. HLOSS
at 45 to 72 was lowered to 0.044 to 0.09, because the fitted 0.1 to 0.14 made A3's partial 1 fall at -5.0 dB/s
against the recording's -3.5 (tests/piano-model.test.mjs). SPEED_PP at 99 and 108 was put back to 0.57 and 0.538,
because the fitted 0.35 made C8's pp to ff span 30.8 dB against 24.2. Both moves lowered the loss a little (20.947
to 20.917).

**Against the recording (tools/piano_targets.mjs), before and after.**

| check | before | after |
|---|---|---|
| B | 16/16 | 16/16 |
| stretch re A4 | 15/20 | 16/20 |
| level span pp-ff | 16/20 | 15/20 |
| 4-16 kHz dB/dB mf-ff | 10/18 | 14/18 |
| centroid rise mf-ff | 15/18 | 18/18 |
| attack ff | 14/21 | 13/21 |
| knock ff | 12/21 | 12/21 |
| p1 slope ff 1-3 s | 8/19 | 8/19 |
| p1 slope ff 3-10 s | 5/12 | 8/12 |
| p1 beat rate ff | 2/15 | 4/15 |
| key up, undamped | 6/6 | 6/6 |
| total | 119/186 | 133/186 |
| rise mf (new) | 2/13 | 3/13 |

Checks that passed and now fail, and why:

- Level span at 93 (19.4 dB against 25 +- 5). The fit made A6's pp louder to match its brightness.
- 4-16 kHz growth at 36 and 78. Both are on the edge. The fit bought the mf spectrum at the cost of the ff top.
- Attack ff at 39, a held-out key (20.7 ms against 4.9). By the old crest measure: its first swell now comes later.
- Knock ff at 69 (-14.0 dB against -8.3 +- 5). The bloom holds the strings back, not the knock. The knock is
  louder relative to the strings everywhere, but the fit lowered KNOCK at A4.
- p1 slope 1-3 s at 72 and 78. These now fall too slowly at C5 (-5.4 against -11.4) and too fast at F#5.
- p1 beat rate at 63 (0.29 Hz against 0.11, a held-out key). The per-key detune share lands it high.

Rise at mf, model against recording (ms): 36 10.9/24.0, 39 19.1/8.1, 45 16.0/11.0, 48 10.3/14.2, 54 15.2/13.1 ok,
57 17.1/20.4 ok, 60 8.9/14.8, 63 15.7/15.4 ok, 69 6.3/12.8, 72 15.9/11.7, 78 8.2/6.1, 81 10.4/3.6, 84 12.3/8.8. The
model's rise does not fall with pitch. At 39 and 81 it rises too slowly. BLOOM barely moved the rise (it moved 57
from 6.5 to 17.1 and little else), because its fitted time constants stay short where the recording's rise is long.

**The misses.**

- The beats. Eleven of fifteen keys still have no partial-1 beat the checker can find, or the wrong one. The grid at
  C3 shows why. A detune large enough to beat at the recording's 0.18 Hz makes the frame-by-frame partials (E) and
  the decay (D) worse, because the recording's p2 beats slower (0.08 Hz) than its p1. Cents of detune give a beat
  rate proportional to the partial number. What the recording shows needs a coupling that differs by partial, such
  as a bridge admittance with its own phase per partial (Weinreich 1977, Gough 1981). EPS_TILT was a first try: the
  joint fit used it (a tilt of -0.35 in the middle, +1 at the top) but did not raise the beat checks.
- The recording's two-stage decay is deeper than the model's. At C3 mf its partial 2 falls 34 dB in 2.5 s, dips to
  -64 and comes back to -55. The model's falls smoothly. A deep notch and a recovery need two near-equal components
  that cancel, which the fit avoids because the dip costs E everywhere it is misplaced.
- The rise is not done. The rule "within 30 % across the middle four octaves" holds at 3 of 13 keys.
- The precursor is not modelled.
- The recorded takes are taken to be anechoic (from memory of the collection's notes, not checked). If they are
  not, the rise and the bloom include the room.

**LISTEN FOR.**

- The middle register's onset. Is it softer and less of a click than before? Does it now bloom into the note? Or
  does it sound slow, like a pad?
- Held notes from C3 to C5, 10 s each. Is there any slow beating? Before, there was almost none. Now there is a
  little more from C5 up.
- The knock at A4 ff. Is it too quiet against the strings?
- C8 to A6 at pp. Is the top too loud at pp?

Sources for this section (marked as in L.14):

- Askenfelt, A. "Observations on the transient components of the piano tone", STL-QPSR 34 (1993) and in
  Askenfelt (ed.), Five lectures on the acoustics of the piano (1990). The touch precursor. [memory]
- Goebl, W., Bresin, R. and Fujinaga, I. "Perception of touch quality in piano tones", JASA 136 (2014). The touch
  noise is heard. [abstract]
- Weinreich, G. "Coupled piano strings", JASA 62 (1977). [read, via L.3]
- Gough, C. E. "The theory of string resonances on musical instruments", Acustica 49 (1981). [memory]
- Aramaki, M., Bensa, J., Daudet, L., Guillemain, P. and Kronland-Martinet, R. "Resynthesis of coupled piano string
  vibrations based on physical modeling", JNMR 30 (2002). [abstract]
- Cheng, T., Dixon, S. and Mauch, M. "Modelling the decay of piano sounds", ICASSP (2015). Partial decay in two
  stages, measured on many recorded notes. [abstract]
- Hansen, N. "The CMA evolution strategy: a tutorial" (2016). [read, via 9.7]

### 9.9 AROUND THE NOTE: the other strings, the pedal, the release, the touch, the near field

2026-12-15. What happens around a note, built after the owner heard section 9.8's piano: "It's good. Rings out too
pure on long tails and the bass has maybe too much rumble." The voice (the struck strings, section 8.1) is as section
9.8 left it, its attack included. What is new is around it:

- `src/stellate88/BodyField.h` (new, shared building blocks any kind or the rack may use):
  - `ModalBank`, a bank of complex one-pole resonators with their own left and right gains, driven by one input, run
    only on the modes the caller says are live, packed in lanes of eight, at a reduced rate.
  - `NearField`, a body's near field in stereo: five early reflections a channel, each darkened by its own one-pole
    and mixed from both channels in its own proportions, four short body modes with their own balance left and right,
    and two short all-passes a channel on the wet sound only.
- `src/stellate88/PianoField.h` (new): a PIANO track's other strings, its pedal's own sound and its near field, run once
  on the voices' sum. It replaces `Soundboard.h` for PIANO patches only. Every other patch is as it was (the golden
  renders change for MODEL GRAND alone).
- `Piano.cpp` and `Piano.h`, in blocks marked AROUND THE NOTE: `stringMode` (what the bank needs of each key's
  strings), `touchSpeed` (the touch), the damper's settling, its buzz and the key's return knock.
- The engine keeps the sustain pedal's value (`LiveRt::pedal`, 0 to 1) beside its on and off.

**(a) The other strings.** The engine had switched its sympathy path off for PIANO patches (Synth.cpp skips
`Soundboard::strike` for them) because the model strikes its own strings: a struck course in the board would have
doubled the voice. The old board still rang every open string at three partials, tuned by the model's stretch, at a
fixed decay (3.8 s over (1 + f / 490 Hz)), at the full rate. The piano now has its own bank:
- each key's unison as 6 partials (to key 47), 4 (to 71), 3 (to 89) and 2 (90 up), none over 5 kHz: 350 modes;
- a rear duplex segment behind the bridge from key 40 up, near two octaves over its key (each key its own +-15 cents
  from a hash), T60 1.5 s, never damped: 69 modes. Piano technicians' accounts disagree on the interval (an octave
  and a fifth, or a double octave and more) and say the duplex radiates weakly;
- each partial where the fitted tables put the voice's (`piano::stringMode`: B, the stretch), losing what the tables
  make it lose: `sigma + b3 w^2` and a quarter of the in-phase mode's `S eps`. The bridge drives it at the same
  quarter (reciprocity: what a string gives the bridge it takes from it, Weinreich 1977), so at exact coincidence a
  string answers at couple / loss of the partial that drives it. The quarter is chosen, not measured;
- driven one way by the voices' sum (Bank et al. 2010: one way, so stable for any coupling), at a third of the rate
  (16 kHz at 48), a mode live only while its string is open and anything sounds or it still rings;
- the dampers: a closed string loses the voice's damper loss on top. The pedal's value opens them part way from 0.2
  to 0.7 (CC64 25 to 89, eased, smoothed over 20 ms, heard from about 45), the loss between free and damped even in its logarithm. A key held
  down opens its own. Keys 90 up have no dampers. A key whose voice sounds is left out (its voice is that string);
- the radiation: two one-pole high-passes at 110 Hz on the bank's output, so the bass strings' fundamentals add
  little.

The pedal's own sound: down, a breath of band noise (500 Hz to 3.5 kHz, high-passed once more) into the open strings
and a little straight out, and a thump at 280 Hz (Q 4); up, a shorter noise as the felts land and a softer thump. A
pedal down and up with nothing played peaks at -44 and -48 dBFS (rms -55 and -63 dBFS over 0.3 s), about 25 dB under
a mf note's peak, with 10 dB of it under 100 Hz. SYMPATHY (the patch's, 30) scales the strings and the pedal's sound.
With SYMPATHY 0 the pedal changes nothing, as the test has it.

Measured (tests/piano-model.test.mjs), a staccato C3 at velocity 96, 1 to 2 s after:
- D3's fundamental (no partial of C3 near it): -100 dB with the pedal down, -142 with it up (C3's own fundamental
  -77);
- the pedal down against up over the whole sound: -13.2 dB (was -14.6 with the old board);
- with the pedal up, a staccato C5 leaves C7's undamped string ringing at -102 dB, against -184 with SYMPATHY 0;
- half pedal (D3, as above): CC 45 -140 dB, CC 56 -122, CC 63 -112, CC 64 and up -101. Under 64 the voices are
  damped as before (the engine holds a key at 64 and up): only the other strings follow the pedal part way.

**(b) The release.** The recording has no releases. Every take ends in an editor's fade to digital zero over the last
0.4 to 0.6 s, from -62 to -76 dBFS, accelerating in dB as a straight fade in amplitude does, every partial alike. So
damper times could not be fitted. The DAMPER table stays. What changed:
- the felt settles over DAMPER_RAMP_MS (90 ms at A0, 45 at C3, 22 at C5, 12 at F6), each mode's damper loss coming
  in a share a chunk, not at once;
- while it settles on a bass string, the part of the string's swing the felt clips (its envelope less 60% at the
  middle of the settling) is high-passed twice at 400 Hz and added (DAMPER_BUZZ 0.35 at A0, 0.15 at A2, none from
  E4). The felt moves the energy up, as Stulov, Välimäki and Lehtonen (2012) describe, and adds nothing to the
  rumble;
- the key's return knocks the case once (RELEASE_KNOCK, a doublet into the five case modes, 0.002 to 0.004 by the
  blow's speed).

Release times now (velocity 80, key up at 1 s, to -20 and -40 dB): C1 0.46 and 1.15 s; C3 0.38 and 0.80;
C5 0.34 and 0.72; F6 0.20 and 0.38. Before: C1 0.43 and 1.10, C3 0.37 and 0.79, C5 0.28 and 0.56, F6 0.19 and 0.38.
The literature gives under a second, longer in the bass (L.8). A listener must judge the knock and the buzz: neither
was measured.

**(c) The touch.** The fitted hammer puts velocity 33 25 dB under 112, and 13 of those dB in the top 32 velocities
(C4: velocity 80 at -21.4 dBFS peak, 112 at -8.7). A power curve on the velocity cannot fix that shape. What was
chosen is the operator's VEL, which a kind that shapes its own loudness never used, and which MODEL GRAND had at 0
already:
- VEL 50 and up: the hammer as fitted (`hammerSpeed`). The fit and `piano_targets` play at 50;
- VEL 0: even. The logarithm of the hammer's speed runs straight from the fitted pp at velocity 1 to the fitted ff at
  velocity 120, so each velocity step moves the level alike and the recording's whole range is still there;
- between, a blend.

MODEL GRAND keeps VEL 0, so its preset did not change. Measured: velocity 33 to 112 spans 14.7, 15.8 and 14.4 dB at
C2, C4 and C6 (was 22.5, 24.5 and 20.2). Velocity 1 is within 0.1 dB of the fitted pp. 127 is 1.1 to 1.3 dB over the
fitted ff. The fitted 127 (3.8 to 5 dB louder still) is no longer reached. `build/s88level presets` reads MODEL
GRAND at -21.5 LUFS, inside its 1.5 LU check, so `tools/levels.json` was not regenerated.

**(d) The near field.** Five reflections a channel at 1.1 to 7.4 ms (the lid's at 2.6 ms left, 2.2 right, gain 0.3,
darkened at 9 kHz with the lid open and 1.5 kHz shut, 1.4 times as strong shut), four rim modes at 205, 330, 470 and
720 Hz (Q 10 to 18), and all-passes on the wet. The reflections pass four one-pole high-passes at 300 Hz: in the bass
they would add up in phase and lift it by about 2 dB. LID now shapes the reflections, as well as the voice's low-pass.
The image: the voice's key pan (panMode 3, width 40), and each sympathetic partial placed by its key and a hash. The
bench's view, bass left:

| | C2 | C4 | C7 |
|---|---|---|---|
| left over right, dB, before | 2.0 | 0.0 | -5.1 |
| left over right, dB, after | 2.2 | -0.2 | -7.5 |
| correlation, before | 0.78 | 1.00 | 0.88 |
| correlation, after | 0.78 | 0.99 | 0.84 |

**The rumble.** The 20 to 200 Hz band's energy, at the same hammer (VEL 50), velocity 80, in dB against before: C1
-0.1, C2 -0.7, C3 -0.9, C4 -0.1 in the first 2 s. A first build added 3.4 dB at C1: the reflections, adding up in
phase under 200 Hz. Four high-passes at 300 Hz took it out. Nothing is added under 200 Hz now, and the old board's
low strings are gone. The bass's own rumble is the voice's (its partials 1 and 2 and the
board's 52 and 88 Hz modes), which this task did not touch.

**The long tail, before and after.** `node tools/piano_tail.mjs` (new) reads, from 5 to 20 s, the energy between the
partials against the energy in them (with the take's own noise, its spectrum before the blow, taken away), each
partial's envelope less a quadratic trend (wobble), and the correlation and level difference of the two channels on
the partials' bins. mf, the key held, the pedal up unless said. The recording: its five takes; the model: velocity 80.

| | C2 | C3 | C4 | C5 |
|---|---|---|---|---|
| between, dB, recording, 5-10 s | -19.0 | -28.1 | -11.7 | -11.7 |
| between, model before | -76.5 | -76.3 | -76.8 | -71.1 |
| between, model after | -76.4 | -75.5 | -78.0 | -70.9 |
| between, model after, pedal down | -55.2 | -56.4 | -47.0 | -36.1 |
| between, model before, pedal down | -77.1 | -77.6 | -77.7 | -71.6 |
| wobble, dB, recording | 2.75 | 1.51 | 1.02 | 3.84 |
| wobble, model before / after | 0.02 / 0.02 | 0.61 / 0.61 | 1.95 / 1.93 | 3.66 / 4.04 |
| correlation, recording | 0.20 | 0.23 | -0.08 | -0.82 |
| correlation, model before / after | 0.78 / 0.78 | 0.95 / 0.95 | 1.00 / 0.99 | 0.98 / 0.95 |
| level difference's spread over time, dB, recording | 1.87 | 1.62 | 3.32 | 2.67 |
| the same, model before / after | 0.04 / 0.05 | 0.14 / 0.14 | 0.00 / 0.20 | 0.06 / 0.05 |

At 1 to 4 s, ff: between, recording -37 (C4), -37 (C5), -29 (C6); the model -83, -81, -75 after, the same with
SYMPATHY 0.

What the numbers say, honestly:
- **With the pedal down the tail is no longer one note's partials.** Between-partial energy rises by 20 to 35 dB,
  and the other strings answer at -13 dB against the note.
- **With the pedal up, the long tail is as pure as before.** The top strings and the duplex add energy at the note's
  own partials (in the bins), not between them, and with T60s of 1.5 to 5 s they are gone by 5 s. The recording's
  between-partial energy with the pedal up is of three kinds, none of them sympathy:
  - at C2 one component at 851 Hz, 11 dB under the strongest partial, 13.03 times f0 and not a partial (partial 13 is
    at 858). That is the string's longitudinal mode, section 2's work;
  - from C3 up, sidebands 5 to 15 Hz either side of the strongest partials, 37 to 42 dB under them. I do not know what
    makes them. They are not other strings (they sit on the struck note's own partials).
  - from C4 up at 5 to 20 s, the room's noise. Even with its spectrum taken away it is half the between energy (its
    share -2 to -4 dB), so those numbers are not the piano.
- **The wobble in the bass is the voice's.** The recording's C2 partials swell and fall 1 to 5 dB over 5 to 20 s. The
  model's do not move (0.02 dB), because the fitted unison spread below C2 is 0.02 to 0.14 cents (DETUNE) and the bass
  has one or two strings. Nothing around the note can move a partial that nothing else shares. The fix is in the
  voice: the bass's unison mistuning read from the recording's beats (task 1 and 2's tables), not done here.
- **The stereo movement is small.** The recording's two channels differ by 1.6 to 3.3 dB, changing over the tail,
  because its microphones were apart and each partial's modes radiate differently to each. The model's voice is one
  signal panned. Only the field's strings and reflections move it, by 0.05 to 0.2 dB. Moving more needs the voice to
  radiate its polarisations and unison modes from places of their own (a second output from the kind), which the
  engine does not have.

**The cost.** The old board ran 264 resonators at the full rate under the pedal. The bank runs up to 419 at a third
of it. Through the wasm on this machine, at the same time as the baseline: sixteen voices 70 ms a second of audio
(76 before), the worst case (sixteen bass notes ff, pedal down, two tracks) 93 ms (127 before). The bound is 160.

**The fit.** No fits were run. The takes have the dampers down on every string but the struck key's and the top
octave and a half, no pedal, no releases and no chords, so nothing this section built is in them to fit, apart from
the top strings and the duplex, which the between-partial measure above shows are under the room's noise.

**piano_targets.** 133 of 199 before, 132 after (VEL 50, the hammer as fitted). In: the level span at 93 (20.1 dB).
Out: the centroid rise at 78 (x1.44 against at most x1.42) and the rise at mf at 57 (6.7 ms against 15.7 to 26.6).
Both read the first 100 ms, where the reflections now add energy at 1 to 7 ms.

**LISTEN FOR.**
- Chords with the pedal: is the bloom of the other strings (-13 dB) right, or too much? SYMPATHY sets it.
- The pedal itself: going down and coming up, with nothing played. Is the noise and the thump heard? Too much?
- Half pedal: CC64 between 45 and 63 on a controller that sends it.
- A held bass note released: is the buzz as the felt settles there, or a distortion? A staccato in the middle: is
  the return knock heard?
- The touch: MODEL GRAND's velocities 1 to 127 now span pp to ff evenly. Is it playable? Too even?
- The image from the bench: bass left, treble right. Is the near field a body, or a comb? Try LID open and shut.
- The long tail with the pedal up: still pure in the bass (the voice's own, above).

Sources for this section (marked as in L.14):
- Bank, B., Zambon, S. and Fontana, F. "A modal-based real-time piano synthesizer", IEEE TASLP 18 (2010): the one
  way drive of the open strings. [read, via L.7]
- Zambon, S., Lehtonen, H.-M. and Bank, B. "Simulation of piano sustain-pedal effect by parallel second-order
  filters", DAFx (2008): a resonator bank for the open strings, 4 to 32 partials a key. [read, via L.7]
- Lehtonen, H.-M., Penttinen, H., Rauhala, J. and Välimäki, V. "Analysis and modeling of piano sustain-pedal
  effects", JASA 122 (2007). [memory]
- Stulov, A., Välimäki, V. and Lehtonen, H.-M. "Modeling of the part-pedaling effect in the piano" (2012): the felt
  limiting the swing moves energy upward. [abstract, via L.8]
- Weinreich, G. "Coupled piano strings", JASA 62 (1977). [read, via L.3]
- Goebl, W. and Bresin, R. "Measurement and reproduction accuracy of computer-controlled grand pianos" (2003): speed
  against MIDI velocity about logarithmic. [abstract, via L.11]
- Piano technicians' pages on duplex scaling (2020s): tuned an octave and a fifth, or a double octave and more,
  above the speaking length, weakly radiated. [read: they disagree]
- A patent on piano dampers: a damped string's release under a second, longer in the low range. [abstract, via a
  search]

### 9.10 THE TWO ENDS

The request was "rings out too pure on long tails and the bass has maybe too much rumble", with the top two octaves
too bright, flat on stretch and quiet, and the bass dull above 8 kHz. Everything new is marked THE TWO ENDS in
`src/stellate88/Piano.cpp` and `Piano.h`, in its own block after the old tables. The measurements are
`tools/piano_ends.mjs` (new): it renders the model (wasm, or `--native` through `build/piano_fit note`) and reads the
recorded grand's takes the same way, in shares of each take's own energy, floored at the take's own noise (the last
second, or the room before the note when the take was faded out).

**What was added to the engine (each inside the CPU bound).**

- The knock by band. The five fixed case modes and KNOCK_TILT are gone. The knock is now nine octave bands (63 Hz to
  16 kHz), each a pair of two-pole band-passes (Q 1.3 a stage, skirts 12 dB an octave), with a level per band and key
  in KNOCK_DB, fitted to the recording. The knock bank runs for 0.25 s after the blow and then stops. It no longer
  drives the board's low modes: the table is measured as the knock reaches the listener, board and all.
  `piano_ends --only knock` measures it: each take's first 52 ms less a least-squares fit of its partials (48, six
  basis functions each), the rest in octave bands against the partials' own level. `--fit-knock` moves the table by
  the difference, smoothed across the keys.
- Phantom partials. When the hammer has gone, the 32 strongest products of the first 48 partials become eigenmodes:
  pairs n, n + d (d up to 3) at f_n + f_m, losing sigma_n + sigma_m, through the first longitudinal mode as a resonant
  high-pass at f0 sqrt(ES_T) (Q 30). Level goes as the product of the parents' amplitudes, so it grows as the square
  of the blow (Conklin 1999, Bank and Sujbert 2005). ES_T is plain-string physics, (c_L / 2 L f0)^2, fitted only in
  the bass where the formant shows. PHANTOM is the share the bridge passes on, fitted to the recording's off-series
  peaks at 0.2 to 1.2 s. They cost nothing per sample beyond the 32 modes they add.
- The tuner's stretch. TUNE_EXTRA, cents over what the strings' inharmonicity asks for, fitted to the recording's
  partial 1 (`--fit-stretch`, against the recording's own pitch less its tuning constant, knots closer above key 96
  where the stretch turns fast). The strings' B is unchanged: the measured B was already within 30%.
- The top's level. LOUD_TOP, dB over GAIN, above key 81.
- KNOCK_POW now varies by key (0.8 in the bass to 1.0 at the top), to keep the pp to ff span.
- `build/piano_fit note KEY VEL SECONDS OUT [NAME=VALUE ...]` renders one note natively, and a job line `fix a,b`
  holds dimensions at their start.

The CPU bound: 16 bass voices at ff with the pedal down, 125 ms a second of audio (was 129 ms, bound 160).

**How the top's level was chosen.** The recording's top falls fast: at ff the RMS over the first second is 8.5 dB
under C4 at C7 and 20 dB under at A7 and C8. A level that follows that exactly loses the top in a mix. The target is
the recording's level against C4 (the mean of the peak and the 0-1 s RMS), with any fall past 6 dB under the middle
halved. The result: peaks at 93 to 108 within 2.7 dB of the recording and up to 2.7 dB louder, RMS within 0.5 dB at
96 to 108 (before: 4 to 11 dB quiet).

**Numbers, before (HEAD 1c7d20c8) and after.**

- piano_targets: 133 of 199 before, 144 of 199 after.
- Stretch against A4, top two octaves (84 to 108): before 105 at 23.1 cents against 39.5 and 108 at 31.2 against
  38.8, after every key 84 to 108 within 2.9 cents (105 36.7 against 39.5, 108 36.2 against 38.8). Lower down the
  recording's single takes jump by 5 to 9 cents from key to key (81 is 7.1, 78 is -2.5), and the smoothed table
  leaves 48, 72 and 81 4.5 to 7 cents off.
- Centroid at ff, 0-0.3 s, top octave: 96 +3.5%, 105 +4.8%, 108 +7.3% (target 15%). Below it 84 +16.7%, 87 +14.4%,
  93 +16.5%. The recording's top centroid sits under partial 1 (1.9 kHz at C8), so its knock and room set it.
- Knock at ff (piano_measure's reading): 105 +19.8 dB before, +8.9 after (target 6.7), 108 +20.2 before, +7.0 after
  (target 7.2).
- Bass 8 to 13 kHz at ff: in the first 50 ms model against recording 22 +5.7, 24 +2.6, 36 +1.7, 39 +5.3, 45 -0.2,
  48 -3.3 dB (before 30 to 40 dB short over 0-0.5 s). After 50 ms the recording's bass is at its own noise floor above
  8 kHz (about -100 dB), so a 0-0.5 s share there measures the room. Four of six keys are within 4 dB, all within 6.

**The rumble.** Measured three ways.

- Under partial 1, 0-0.5 s (piano_fit diag, bands under 0.85 f1, model less recording): the knock was the cause. Its
  band-passes were two-pole, so the loud 500 Hz to 2 kHz bands leaked into 60 to 110 Hz at only 6 dB an octave, and it
  drove the board's 52 and 88 Hz modes. At ff 45 was +19 dB at 60 Hz, 48 +16, 54 +16, 60 +14. With the knock off it
  was -6 to -8. After (pairs of band-passes, no drive to the board): 45 +12, 48 +7, 54 +5, 60 +3.
- The pedalled passage (24, 36, 45, 48, 54, 60 at mf, 0.25 s apart, 1.5 to 4 s): the model has less, not more, low
  end than the recording: 20 to 60 Hz -11.5 dB, 60 to 205 Hz -2.6 dB. The pedal changes it under 1 dB. Under 20 Hz the
  recording has -38 dB of room rumble and the model has none. Nothing was added there, and no high-pass.
- In the tenor's sustain (36 to 48, 0.5 to 3 s): the 60 to 205 Hz share is still 8 to 17 dB over the recording. It does
  not move with BOARD or the knock. Partials 1 and 2 near 110 to 150 Hz decay too slowly (48's partial 1 is 9 dB over
  by 1 to 3 s). That is the loss table's business, and the fit has not been rerun for it. This is the most likely
  rumble left, and the next fit should weight it.

**The pure tail.** In the recording, off-series content at 5 to 20 s is of two kinds. In the bass it is the piano:
phantoms (C2 ff at 5 to 10 s has peaks at 850.9 and 851.6 Hz, f_m + f_n, at -73 dB against partial 13's -75.6). From
the middle up it is the room: noise and a steady whine at multiples of about 538 Hz (1614, 3228, 5916, 8070 Hz) that is
in every take. Before, the model had nothing off its series (-51 to -57 dB re the series at 5 to 10 s, the recording
-8 to -34). After, at ff 5 to 10 s: 22 -14 against -8, 24 -20 against -11, 33 -12 against -10, 36 -12 against -12,
39 -17 against -23, 45 -28 against -34, 48 -30 against -34. At mf and in the middle the model stays cleaner than the
recording, which there is the room.

**How many fits.** No CMA-ES run this time. Table fits against the recording: about nine rounds of the knock table, four
of PHANTOM and ES_T, eight of TUNE_EXTRA, each round a full render of the measured keys. The knock table was then
trimmed by hand where its measure does not respond: the 1 and 2 kHz bands of keys 21 to 63 (the fit drove them to
its +15 dB clamp with no change in the reading) are held at +3 dB, and the top's low bands were set by the centroid.

**Misses.**

- piano_targets still misses the knock at 33 (-24.8 against -19.1), the attack at 24, 36, 39, 48, 57, 60 and 81 (as
  before), and the level span at 57, 69, 84, 87, 96 and 108.
- The knock measure (52 ms) and the 0-0.5 s band reading disagree in the tenor's low bands. The table follows the
  first. The second still reads +5 to +12 dB under partial 1 at 45 and 48.
- Phantom level at pp grows faster in the model than in the recording (36 pp -39 against -31 dB), and at 24 the model's
  peaks are 18 dB under the recording's.
- The tenor sustain's 125 to 177 Hz, above.

**LISTEN FOR.**

- The top two octaves in a mix: they should sit level with the middle on a chord, and not ping.
- The bass after five seconds: a faint shimmer and a buzz an octave or more over the note, which is the phantoms.
- A low note at ff: less thud under it in the first half second. If the tenor still sounds thick a second in, that is
  the decay left above, not the knock.
- C8 and A7: pitch against A6 played together.

Literature: Conklin, H. A. "Generation of partials due to nonlinear mixing in a stringed instrument", JASA 105
(1999). Bank, B. and Sujbert, L. "Generation of longitudinal vibrations in piano strings", JASA 117 (2005).
Bank, B., Zambon, S. and Fontana, F. "A modal-based real-time piano synthesizer", IEEE TASLP 18 (2010).
Etchenique, N., Collin, S. R. and Moore, T. R. "Coupling of transverse and longitudinal waves in piano strings", JASA
137 (2015). Railsback, O. L. (1938). Rigaud, F., David, B. and Daudet, L. (2013). Goebl, W., Bresin, R. and Fujinaga, I. "Perception of touch
quality in piano tones", JASA 136 (2014).

### 9.11 THE BEATS, THE MERGE AND A JOINT REFIT

The owner heard 9.9 and 9.10 together as "rings out too pure on long tails and the bass has maybe too much rumble".
This pass merged the two branches, measured both complaints, reviewed all three earlier passes, added one mechanism
for the beats and refitted every key at once. New code is marked THE BEATS in `src/stellate88/Piano.cpp` and
`Piano.h`.

**The merge.** 9.10 (THE TWO ENDS) and 9.9 (AROUND THE NOTE) both changed the case knock in `render()`. The merge keeps
both. The blow's knock rings for KNOCK_RING_S and then stops, as 9.10 has it. The key's return knocks the case once,
as 9.9 has it, and the case rings that out for the same time. Every test of both passes held after the merge except
one: the knock at 93 read -8.4 dB against -3.3 within 5. It reads -6.7 now. The goldens moved for MODEL GRAND only.

**The review.** Done as a piano technician and a DSP reviewer would, on the merged build.

- Sample rates. 44.1, 48 and 96 kHz agree within 0.3 dB in level and to 0.0 cents in pitch.
- DC and clicks. No DC worth the name. The release knock from 9.9 lifts the high band at key up by 11 to 14 dB at pp
  on keys 24, 84 and 89. That is the intended sound of the key's return, but a listener must judge its level.
- Denormals. None: CPU falls over a held minute, as the modes leave.
- Voice stealing. 72 notes under the pedal, no level spike over 9.4 dB, worst block 0.36 ms against 2.67 ms.
- Stabilisers hiding faults. The tail test counted notes struck before it. The top's second stage, near -90 dBFS,
  now outlives them by a few seconds, so the test was reading old notes. `tests/piano-model.test.mjs` now lets every
  note fall silent before the tail test. Its limits are unchanged.
- Parameters fighting. 9.10's knock and level fitted with its own tools raised the 9.8 loss at the top (105 from
  48.8 to 61.0, 104 from 25.7 to 36.3). The joint refit below took most of that back.
- Dead code. KNOCK_TILT was no longer read after 9.10. It is gone, with its fit dimension.
- Smaller. The other strings' bank is upsampled by linear interpolation, which leaves images near -17 dB re its
  5 kHz modes. The phantom modes start at full level when the hammer leaves, a step masked by the attack. Neither was
  changed.

**The mechanism: the bridge's reactance.** The recording's partial 2 beats slower than its partial 1 (at 45, 0.21 Hz
against 0.11, at 48 0.18 against 0.08). Mistuned strings give the reverse: n cents apart beat n times faster at
partial n. Weinreich's coupled strings explain it. Where the bridge's admittance has an imaginary part, it shifts
the unison's in-phase mode and not the others, so the modes split even with the strings in tune. A mass-like bridge
pushes the in-phase mode sharp, a spring-like one flat (Weinreich 1977; Gough 1981). With mistuning D and coupling
eps (Y + i X), the split is about 2 sqrt(eps^2 X^2 - D^2 / 4): the resistive part Y pulls the modes together and the
reactive part X pushes them apart. The coupling in `freeStrings` is now eps (Y(w) - i X_n), with
X_n = EPS_X n^EPS_XQ. EPS_XQ negative gives a beat that falls with the partial. The fit chose it near -0.6 in the
middle and positive in the low bass.

The board's radiation high-pass, a fixed 100 Hz until now, became a table, RADIATE_HZ. It was fitted to 117 Hz in the
tenor and 180 Hz at the top. A board small against the bass's wavelengths radiates its low partials weakly (Suzuki
1986), and this was the only lever on the bass's low share that did not also change the sustain.

**The fits.** Five CMA-ES runs over all 19 fitted keys at once, each with every loss term (S, L, E, D, A, O and M) and
the pp, mf and ff takes together. The held-out keys 39, 54, 63, 78 and 87 were never seen by a fit.

| run | what it moved | time | evaluations of every key | its loss |
|---|---|---|---|---|
| j1 | eps, its tilt, EPS_X, EPS_XQ, detune, uneven, the horizontal polarisation, sigma, b3 | 900 s | 29,621 | 22.90 to 20.28 |
| j2 | the hammer and felt, the knock, the bloom, the board, PHANTOM | 600 s | 20,221 | to 19.17 |
| j3 | j1's and some of j2's again, a small step | stopped at 231 s | | no gain, dropped |
| j4 | RADIATE_HZ with sigma, b3, eps, EPS_X, EPS_XQ, detune, uneven, the polarisation, x0, F1 | 900 s | 30,421 | to 19.45 |
| j5 | the beats' parameters with the beat term weighted 4 | 600 s | 20,461 | 21.00 on its own weighting |

Every run's tables were smoothed across the keys before use (lambda 0.05). After them, by hand: FELT_MU held at 0 or
more (j2 put a knot at -0.013). KNOCK moved once by `piano_targets`' knock readings, smoothed. Then KNOCK at 108 set
to 0.4 and HORIZ and EPS_X blended 70% and 100% toward a hand setting. The fit had traded partial 1's decay at 36 and
57 for the beats, and the test's long-ring checks failed. Seven blends were scored before choosing.

The loss (`tools/piano_fit.mjs --eval`, 24 keys):

| state | all | fitted 19 | held-out 5 |
|---|---|---|---|
| 39a173da, before 9.8 | 23.59 | | |
| the merge, the start of this pass | 22.41 | 22.90 | 20.54 |
| after j5, before the hand changes | 19.52 | 19.42 | 19.89 |
| as committed | 19.89 | 19.77 | 20.37 |

Held out, key by key, start to committed: 39 19.7 to 19.7, 54 17.3 to 18.2, 63 20.4 to 19.0, 78 20.7 to 19.8,
87 24.7 to 25.1. The refit beats the start on the held-out keys, by less than on the fitted ones. The hand changes
cost 0.5 on the held-out keys and buy back the decay checks.

**Before and after.** 39a173da is the build before 9.8. The merge is this pass's start. Played through the wasm
engine as shipped.

| | 39a173da | the merge | now | the recording |
|---|---|---|---|---|
| attack at ff, ms, bass / middle / treble / top (mean) | 13.4 / 9.2 / 9.0 / 4.9 | 18.1 / 11.7 / 11.0 / 6.0 | 15.9 / 11.8 / 10.9 / 6.3 | 32.8 / 20.3 / 8.0 / 6.5 |
| beat checks passing (piano_targets) | 2 of 15 | 5 of 15 | 3 of 15 | |
| 4-16 kHz rise mf to ff, at 93 and 96 | missed both | both | both | |
| stretch at 105 and 108, cents re A4 | 23.5, 31.9 | 36.6, 36.1 | 37.7, 37.1 | 39.5, 38.8 |
| level of 105 and 108 at ff, RMS 0-1 s re C4 | | -20.5, -21.4 | -23.1, -23.1 | -20.3, -20.5 |
| bass 8-13 kHz, first 50 ms at ff, 22 and 24, re the recording | -18.7, -17.6 | +4.2, +1.2 | +3.3, 0.0 | 0 |
| pp to ff, as played (VEL 0), 36 / 60 / 84 | 22.3 / 24.5 / 24.9 | 14.2 / 16.1 / 14.1 | 14.7 / 16.0 / 14.4 | |
| velocity 1 to 127, as played, 36 / 60 / 84 | 36.6 / 38.2 / 37.9 | 23.9 / 26.6 / 22.5 | 24.2 / 26.5 / 22.8 | |
| pedal: D3 1-2 s after a staccato C3, down / up | -84.6 / -116.5 | -79.4 / -117.6 | -79.6 / -117.5 | |
| release to -20 / -40 dB, s, 24 | 0.38 / 1.05 | 0.45 / 1.16 | 0.46 / 1.15 | |
| release, 48 / 72 / 89, to -20 dB | 0.38 / 0.25 / 0.20 | 0.38 / 0.26 / 0.17 | 0.36 / 0.29 / 0.18 | |
| CPU, 16 bass voices ff, pedal down, ms a second | 62.1 | | 45.2 | bound 160 |
| piano_targets | 123 of 199 | 143 of 199 | 140 of 199 | |

The CPU figures for 39a173da and now are from one quiet run each. The model test reads 92 ms for the same case on a
busier machine. 16 ordinary voices read 68 ms.

**The two complaints, measured.**

- Too pure. `piano_tail --model` at vel 80, the power between the partials at 5 to 10 s, dB re the partials:

  | | C2 | C3 | C4 | C5 |
  |---|---|---|---|---|
  | 39a173da | -73.5 | -76.5 | -74.9 | -74.9 |
  | the merge | -24.3 | -48.7 | -48.0 | -64.0 |
  | now | -25.6 | -41.8 | -47.2 | -73.1 |
  | now, pedal down | -25.4 | -41.6 | -44.3 | -31.4 |
  | the recording, mf | -19.0 | -28.1 | -11.7 | -11.7 |

  The merge fixed most of it: 25 to 50 dB more between the partials than before 9.9. This pass added 7 dB at C3. The
  recording's C4 and C5 figures are mostly the room's noise. The bass's slow swell is not there: partial 1 wobbles
  0.05 dB at C2 against the recording's 2.75.
- Rumble. `piano_ends`, the 60 to 205 Hz share at 0.5 to 3 s, model less recording, mf: 36 +16.8 before, +15.0 at the
  merge, +15.1 now. 45 +8.7, +6.9, +4.9. 48 +11.2, +9.1, +6.7. The pedalled passage at 1.5 to 4 s, 60 to 205 Hz:
  -3.1, -4.4, -3.6 re the recording. 20 to 60 Hz is now 9 dB under the recording there. The tenor's excess is a third
  smaller. C2's is not: its partials 1 to 3 still ring 10 to 29 dB too long between 1 and 3 s.

**Listening.** `tools/piano_play.mjs` renders MODEL GRAND through `ui/s88engine.wasm` to a stereo WAV outside the
repository (it refuses a path inside):

    node tools/piano_play.mjs OUT.wav [--part notes,passage,staccato,repeat] [--rate 48000] [--split] [--bits 16|24]

notes: A1, C3, C4, C5, C6 and C7 at velocity 35, 80 and 120, each held 5 s. passage: eight bars, a melody over broken
chords, pedalled and changed each bar. staccato: a chord with the pedal down and then up. repeat: C4 sixteen times,
pp to ff. `--split` writes each part to its own file too. It renders 185 s in about 3 s.

**What is still wrong.**

- The beats. The mechanism can give a beat that falls with the partial, and j5 reached 6 of 15 beat checks. But at
  that setting partial 1 at 36 and 57 decayed at -5.5 and +1.3 dB/s against -3.0 and -3.5, and the long-ring checks
  failed. As committed, 3 of 15 pass. Partial 1's beat is missing at 45, 48, 54, 57, 60 and 69, and too slow from 78
  up. The model has no room for both: one coupling sets both the beat and the decay. Weinreich's account also needs
  the soundboard's local mobility by frequency, which the model has only as a smooth curve.
- Partial 1's slope over 1 to 3 s: 7 of 19 (8 at the start).
- The attack in the bass and middle is still half the recording's length.
- The top. 105 and 108 at ff are 2.6 dB under the recording in RMS, and quieter than at the merge. The pp to ff span at
  108 reads 18.8 dB against 24.2 (the test's limit is 18.2). Key up at 105 is 8.7 dB over the held note, where it
  should equal it: the release knock stands out over a note that now fades faster.
- The top's second stage. Undamped keys from 90 up now take 10 s to fall silent, near -90 dBFS from 4 s. It is
  inaudible but holds the voice.
- C2's rumble, above. The 60 to 205 Hz excess there is unchanged.

**LISTEN FOR.**

- A held C3 or C4 after five seconds. It should no longer sound like a sine. Is the grain between the partials right,
  or now too noisy with the pedal down (C5 pedalled is at -31 dB)?
- A low C2 at mf a second in. If it is still thick, that is the slow decay of partials 1 to 3.
- The tenor's beats, F3 to A4. They are slower and shallower than the recording's. A listener must say whether the
  tone is now too still.
- The top in the passage. The melody's top notes should carry. If they fade under the chords, the top's level is
  short.
- The key's return at pp in the bass and the top. The knock is intended. A listener must decide whether it is too
  loud.

Literature: Weinreich, G. "Coupled piano strings", JASA 62 (1977). Gough, C. E. "The theory of string resonances on
musical instruments", Acustica 49 (1981). Suzuki, H. "Vibration and sound radiation of a piano soundboard", JASA 80
(1986). Hansen, N. "The CMA evolution strategy: a tutorial", arXiv:1604.00772 (2016). Volumes are from memory: check them
against the journals before quoting.

### 9.12 THE STRING: the beat apart from the decay, the bass, the rumble, the attack and the touch

The four faults section 9.11 left: the beats and the decay tied (3 of 15 beat checks), a still bass (C2's partial 1
wobbled 0.05 dB against the recording's 2.75), C2's rumble (60 to 205 Hz 15 dB over at 0.5 to 3 s) and an attack in
the bass and middle half the recording's length.

**What the recording does, read straight from it.** `tools/piano_string.mjs --ref` reads each partial of a take as two
lines in dB (the prompt sound and the aftersound, joined at a knee) and the aftersound, less its trend, as a
periodogram. From A2 to C4 at ff, partial 1 falls 13 to 40 dB/s to an aftersound 15 to 45 dB down that then falls 0.5
to 2.5 dB/s. Over it rides a beat of 0.15 to 0.4 Hz, 4 to 8 dB deep, about the same rate in Hz for partials 1 to 4
(not n times it). The model at 2e8c4e39 had the aftersound about 10 dB down everywhere and wobbled 0.1 dB. Its
antisymmetric vertical modes sit 40 to 88 dB under the in-phase one at the bridge, so they cannot beat. The bridge's
reactance (EPS_X) that 9.11 used for the beat also slowed the prompt sound (A3: 11.6 dB/s against the recording's 19).

**The mechanism: two eigen-polarisations (Weinreich 1977, his second mechanism, and Gough 1981).** The horizontal motion's
mode now rings as two, POL_HZ x n^POL_Q apart, the weaker at POL_SHARE of the stronger and turned by POL_PHASE (where
the two stand against each other as the hammer leaves). A string whose polarisation turns gives a beat whose rate is
the split and whose depth is the share (20 log10 |1 + s e^(i phi)|, 17.4 s dB peak to peak), set apart from how fast
anything decays. HORIZ_Q (0 as shipped) would tilt the aftersound's level with n. EPS_X is now 0: the reactance's beat
is replaced, and the prompt sound gets its pace back. Sixteen partials a note get the second mode (POL_PARTS).

**How the values were set.**

- The split and its tilt with n, POL_HZ and POL_Q, are straight lines in log-log through the recording's beat rates,
  key by key: a beat is a split, no model needed.
- The bridge's resistance at 33 to 72, EPS and EPS_TILT, are solved from the prompt sound's rate partial by partial
  (`--solve`, a fixed point on the model's own eigenvalues, `piano_fit modes`): the ratio of the recording's rate to
  the model's moves eps, and their trend with frequency moves the tilt. C2's partials 2 and 3 now lose faster than
  its partial 1 (EPS_TILT -0.61 at 36). Outside 33 to 72 the tables are as they were.
- What the line readings cannot settle where the beat is deep, the aftersound's level and loss (HORIZ, HLOSS), the
  share and the phase, is chosen on a small grid a key (7 x 3 x 4 x 3 renders, `--grid`) against the survey's
  windows for partials 1 to 3, the long-ring slopes and partial 1's beat rate. These are nonlinear in what they
  do to a reading. HLOSS at 33 is set by hand to 0.08 (the grid's 0.019 lost 33's 3 to 10 s check). 105 and 108 keep
  their old HLOSS: with the grid's, partial 1 is gone within half a second and the pitch reading finds another
  partial.
- The radiation's high-pass, RADIATE_HZ, is raised to 200 Hz at C2 and C3 (122 and 118 before): a plate radiates
  little below its coincidence (Suzuki 1986). This is most of what took the rumble down. Its neighbours stay
  between 135 and 160.
- The bloom (BLOOM, BLOOM_MS, section 10.1's building up of the board) is chosen per key on a grid of 20 through the
  shipped wasm, scored on piano_targets' attack at ff, rise at mf and knock at ff. The native render reads the 1 ms
  crest differently from the wasm's, so the grid ran through the engine as shipped.

**The touch (Askenfelt and Jansson 1990, Goebl, Bresin and Fujinaga 2014).** The key's press now makes a thud, a
two-pole band at 140 Hz rung by one impulse, and the hammer starts 20 ms (ff) to 30 ms (pp) later. The thud is -40 dB
under the strings' peak at ff and goes as the key's speed squared, so about -48 dB at mf and gone at pp (a pressed
touch has none). At -34 dB it moved every measure that starts at the first sound (the knock's 50 ms window gained 4 to
7 dB), so it stays at the quiet end of the recording's -32 to -40 dB. The note sounds that much later than the key:
PRE_ON in `Piano.cpp` turns it off.

**Before and after** (2e8c4e39 and now, through the wasm engine as shipped, the recording last).

| | before | now | recording |
|---|---|---|---|
| piano_targets | 140 of 199 | 167 of 199 | |
| beat checks | 3 of 15 | 11 of 15 | |
| partial 1 slope checks (1-3 and 3-10 s) | 15 of 31 | 27 of 31 (none lost) | |
| rise at mf | 3 of 13 | 8 of 13 | |
| attack at ff, ms, bass (22 to 45) / middle (48 to 69), mean | 15.9 / 11.8 | 39.2 / 18.3 | 32.8 / 20.3 |
| wobble 5-20 s at mf, dB, C2 / C3 / C4 / C5 (`piano_tail`) | 0.02 / 0.61 / 1.95 / 3.66 | 4.80 / 5.23 / 3.91 / 4.77 | 2.75 / 1.51 / 1.02 / 3.84 |
| 60-205 Hz share at 0.5-3 s, model less recording, dB, C2 pp / mf / ff | +12.6 / +15.4 / +16.7 | +1.7 / +4.2 / +4.9 | 0 |
| the same at 45 (A2) and 48 (C3), mf | +4.9, +7.5 | -0.2, +6.7 | 0 |
| test ring, partial 1 at 36, dB/s, 1-3 / 3-10 s | -3.96 / -1.17 | -3.19 / -1.27 | -3.04 / -2.17 |
| test ring at 57 | -2.72 / -2.06 | -3.58 / -1.40 | -3.46 / -2.19 |
| CPU, 16 bass voices ff, pedal down, ms a second (wasm) | 97 | 100 | bound 160 |
| 16 voices, the whole engine, ms a second | 69 | 71 | |

The rumble's figures before are the native render's (`piano_ends --native`). The level fell 2.2 LU (`s88level`: -22.2
LUFS), so MODEL GRAND's trim went from 13.3 to 15.5 dB (`tools/levels.json`, `ui/presets/patches.json`).

**Checks lost** (from 2e8c4e39): the stretch at 48 (-5.8 cents against -5.7 at the edge, from EPS_X's going), the
level span pp to ff at 84 (21.2 dB against 21.3), the 4 to 16 kHz rise mf to ff at 72 and 87, and the knock at 48
(-15.1 against -14.8). The bloom and the knock trade: a bloom that holds the strings back lets the knock stand out.

**What is still wrong.**

- The beats are too deep in the late tail. C3 and C4 wobble 5.2 and 3.9 dB at 5 to 20 s against 1.5 and 1.0. At ff
  in the first seconds the depth is near the recording's (A3 6 to 9 dB against 8.5). Late, the in-phase mode has
  gone and only the two polarisations are left, so the share is all the depth. Halving POL_SHARE brings C2 to 2.8 dB
  but loses five long-ring checks. A share that falls with time needs the polarisations to lose at different rates,
  which the bridge would give (the vertical one couples more) and the model does not yet.
- Partials 2 and 3 at C2 still hold too long against 4 to 7 (the recording's partial 2 falls 10 dB/s, its partial 5
  4). The bridge's admittance by partial is a smooth curve and the board modes, not a table, so the bumps are not
  there. C3's low band at 0.5 to 3 s is still 7 dB over: its partial 1 holds while the recording's falls 14 dB/s.
- The beat at 81, 93, 96 and 105 (1 to 14 Hz in the recording). The split there comes out under the readings'
  resolution. The 1 to 3 s slope at 60, 81 and 87, and 3 to 10 s at 22.
- The attack is a crest measure. The bloom tables jump from key to key (0 at 39 and 54, 0.93 at 24 and 33)
  because the 10 to 90 % of a 1 ms envelope follows the first swell. Rise at mf, the energy's, misses at 39, 60, 72,
  81 and 84.

**LISTEN FOR.**

- C3 to C4 held: the swell is now there. Is it too deep or too regular after five seconds?
- C2 at mf a second in: the thickness should be gone. Is the bass now too thin under the octave above?
- The touch. Play repeated notes at ff. The thud should be felt, not heard. Is 20 to 30 ms of delay acceptable to a
  player? If not, PRE_ON off.
- The attack in the bass at ff. It swells in over 30 to 80 ms now. Does it still strike, or does it bloom too slowly?

**Building blocks added.** The second polarisation mode (a phasor a partial for 16 partials: 100 ms a second against
97 for 16 bass voices ff with the pedal). The touch's band-pass (one two-pole section for 20 to 30 ms a note).

Literature: Weinreich, G. "Coupled piano strings", JASA 62 (1977). Gough, C. E. "The theory of string resonances on
musical instruments", Acustica 49 (1981). Aramaki, M., Bensa, J., Daudet, L., Guillemain, P. and Kronland-Martinet,
R. "Resynthesis of coupled piano string vibrations based on physical modeling", JNMR 30 (2001). Bank, B. "Physics-based
sound synthesis of the piano", MSc thesis, Budapest (2000). Chabassier, J., Chaigne, A. and Joly, P. "Modeling and
simulation of a grand piano", JASA 134 (2013). Suzuki, H. "Vibration and sound radiation of a piano soundboard", JASA
80 (1986). Askenfelt, A. and Jansson, E. V. "From touch to string vibrations", in Five lectures on the acoustics of
the piano (1990). Goebl, W., Bresin, R. and Fujinaga, I. "Perception of touch quality in piano tones", JASA 136
(2014). Volumes are from memory: check them against the journals before quoting.

### 9.13 THE PEDALS

All three pedals, and the release fitted to two more grands. SECOND GRAND has release noises, pedal noises and
resonance takes. THIRD GRAND has release takes at three dynamics on 29 keys, A0 to D#6. Neither is in the repository.
`tools/piano_release.mjs` measures them in place (`--third DIR`, `--second DIR`) and the model (`--model`) the same
way. The code is in blocks marked THE PEDALS in `Piano.cpp`, `PianoField.h`, `Live.cpp`, `EngineImpl.h`,
`Engine.cpp` and `KindVoice.cpp`.

**The soft pedal (CC67).** It is live and continuous now. It was only the UNA CORDA model switch, and CC67 did
nothing. The switch is now the pedal all the way down. The pedal's travel when a key is struck moves the action:

- Strings struck. Two of three, one of two in the bichords, all of them in the single-string bass, where only the
  felt changes. Half way, the third string takes a glancing blow, its share falling with the travel.
- The felt. The strings have grooved the felt where they always strike it. Shifted, the hammer meets felt they have
  not packed. That felt is softer (stiffness down to 0.5 times, UNPACKED_K) and more lossy (UNPACKED_MU 0.1 s/m added
  to the hysteresis, Stulov 1995). The felt's change follows a smoothstep of the travel.
- The unstruck string is left still and is driven through the bridge, as in Weinreich 1977. That gives the longer
  aftersound. The horizontal polarisation is driven a little more (1.5 times), since the hammer meets the strings off
  their crowns.

Measured on the model, the mean of C3, C4 and C5 at velocity 80, off, half and down:

| | before (any CC67) | off | half | down | the old switch |
|---|---|---|---|---|---|
| level 0 to 1 s, dB | -28.2 | -28.4 | -28.7 | -29.5 | -28.7 |
| centroid 0 to 0.3 s, Hz | 817 | 817 | 778 | 732 | 766 |
| fall 0.07 to 1 s, dB | -13.1 | -13.1 | -11.9 | -10.9 | -10.9 |

So down is 1.1 dB quieter, 10% darker, and holds 2.2 dB more at 1 s. Half lies between on all three. No set here
recorded the soft pedal. The literature gives the direction and not a number this model can be fitted to. The RWTH
Aachen measurements (publications.rwth-aachen.de/record/770363) and Valiente 2024 report a quieter, darker tone with
a slower decay and a longer aftersound.

**The sostenuto (CC66).** Going down (64 or more) it catches every key whose damper is up then: keys held down, keys
held by the sustain pedal, and with the sustain pedal down every key it holds. Caught keys stay off their dampers
until it comes up (under 48). Later notes damp as before. A caught key struck again rings and is held on. The pedal
board's other strings count a caught key as held. Letting it go damps what it holds, unless the sustain pedal or the
key still holds it. CC120 and CC123 drop what it holds. CC121 resets the sostenuto and the soft pedal.

Measured: C3 held, CC66 down, C3 let go, E3 played and let go. C3 at 1.4 to 2.4 s is at -51.7 dB, against -177.6
without the sostenuto. E3 is at -148.7. With the sustain pedal down, a C3 already let go is caught at -51.3. Let go
at 1 s, C3 is at -157.9 by 1.4 s.

**The engine.** CC64, CC66 and CC67 reach PIANO on its track. The mod system has no pedal source and no pedal
destination (`M.MOD_SRCS`, 28 sources, and the sustain was never one), so none of the three is a mod route. Adding
one needs a new source in the mod matrix for every kind. That is not this change. The card keeps its seven knobs.

**The dampers, fitted.** DAMPER (a guess) is now DAMPER_FIT, in s^-1, from THIRD GRAND's releases. The release's
time to fall 20 and 40 dB is read from the tracked partials' summed power. Frames are two periods long (at least
30 ms), every 5 ms, measured from the release's own first frame. Three findings set the shape:

- The bass damps slower, and a loud note slower than a soft one. At C1, -20 dB comes in 0.23 s at pp and 0.46 s at
  ff. The string swings wider under the felt. DAMPER_SWING (0.8) scales the damper's ramp by the swing against a mf
  note's: the blow's speed times how much of its level remains, clamped 0.3 to 3. The ramp is longer in the bass
  (DAMPER_RAMP_MS 250 ms at A0, 60 at C3, was 90 and 45).
- Partial by partial, the time to -20 dB hardly depends on the partial number in the middle and the top. In the bass
  it grows a little with the number, so the loss goes as n^-DAMPER_N, 0.2 at A0 to 0 from D3.
- The bass leaves a residue. The horizontal modes take DAMPER_H = 0.8 of the vertical ones' loss (was 0.35).

The model at velocity 75 against THIRD GRAND's median at mf to ff, seconds:

| key | before t20 / t40 | now t20 / t40 | THIRD GRAND t20 / t40 |
|---|---|---|---|
| 24 C1 | 0.47 / 1.17 | 0.38 / 0.57 | 0.37 / 0.55 to 0.83 |
| 36 C2 | 0.44 / 0.99 | 0.27 / 0.43 | 0.34 / 0.68 |
| 48 C3 | 0.38 / 0.80 | 0.17 / 0.30 | 0.18 / 0.34 to 0.44 |
| 60 C4 | 0.33 / 0.70 | 0.17 / 0.31 | 0.21 / 0.28 to 0.36 |
| 72 C5 | 0.30 / 0.59 | 0.12 / 0.23 | 0.09 / 0.24 to 0.41 |
| 84 C6 | 0.22 / 0.48 | 0.14 / 0.27 | 0.14 / 0.20 to 0.29 |
| 87 D#6 | 0.21 / 0.42 | 0.15 / 0.29 | 0.18 / 0.26 to 0.32 |

Over all 80 THIRD GRAND takes, at velocity 45, 75 and 105 for its dynamics 2, 3 and 4, the RMS of the log ratio is
0.656 before and 0.322 now for -20 dB, 0.777 and 0.338 for -40 dB. The undamped top strings of the board drove the
treble's -40 dB 0.2 s late. They and the duplex segments are now driven at TOP_DRIVE = 0.1 (PianoField.h). The
`undamped top strings` test still finds C7 ringing over 10 dB above nothing.

**The release sound, fitted.** The release knock was a doublet into the case. It put its energy at 8 kHz, so key up
added 11 to 14 dB over 4 kHz at pp, and the top's key up stood out. It is one impulse now. Its bands follow SECOND
GRAND's release noises (RELEASE_DB, re the 125 Hz band: -20, 0, -5, -8, -16, -27, -38, -54, -73 dB from 63 Hz to 16
kHz). Its level is set against the strings' own level at the blow, and scaled back to a mf blow's, so it falls a
little with a louder note. THIRD GRAND puts it about 45 dB under a mf note's first second at C4 (-34 to -55 in the
treble). SECOND GRAND's median is -47 dB. RELEASE_KEY_DB holds each key there:

| key | thump under the fundamental re the first second, v75, before | now |
|---|---|---|
| 48 | -44.8 | -42.8 |
| 60 | -44.2 | -41.4 |
| 72 | -55.4 | -42.8 |
| 84 | -71.7 | -42.9 |
| 96 (all bands, re held at key up) | -35.8 | -24.2 |
| 105 (the same) | -13.6 | -3.2 |

Key up over 4 kHz against the 100 ms before: C6 pp +11.4 dB before, -0.7 now. F6 pp +11.2 before, -2.1 now. G7
mf -1.3 now. C1 at pp shows a large rise because the model's held bass at pp has almost nothing over 4 kHz. After
key up that band is -62 dB re the held note, against THIRD GRAND's -60. Key 105 mf, the last review's +8.7 dB over
the held note: `tools/piano_targets.mjs` measured it 0.5 s after key up, where the note is near -100 dBFS. The last
render, an undamped 93, was still ringing under it, 10 dB over the 105 before its key came up. Each render there now
follows the same key held. It reads +0.02 dB. Rendered on a quiet engine, key up at 105 changes the level by
0.0 dB at every point from 0.05 to 0.9 s after it.

**The pedal's own sound, fitted.** SECOND GRAND's pedal noises, dB re a mf C4's first second, as its player mixes
them. The thump is now rumble through a resonant low-pass at 60 Hz (Q 1.5), with no click. It was a two-pole ringing
at 280 Hz. The noise is low-passed twice at 500 Hz.

| | SECOND GRAND | before | now |
|---|---|---|---|
| down, RMS over 0.3 s | -27.8, -32.9 | -33.9 | -30.0 |
| down, 63 / 125 / 250 / 500 Hz bands | -30 to -36, -36 to -44, -52, -55 | -72, -61, -46, -46 | -32, -39, -49, -49 |
| down, 4 / 8 / 16 kHz | -72, -81, -90 | -41, -42, -43 | -75, -83, -88 |
| up, RMS over 0.3 s | -37.2, -41.3 | -41.7 | -41.1 |
| up, 63 / 125 Hz | -47, -44 to -52 | -78, -66 | -44, -52 |

**The top, undamped.** Keys 90 up, key up at 0.25 s, velocity 80: -60 dB re the peak in 5.1 s at 90, 2.8 at 96, 2.0
at 100, 0.8 at 105, 0.6 at 108. SECOND GRAND's top notes at v8 reach -60 in 4.0 to 6.6 s. THIRD GRAND's sustains
from F#5 to C7 reach it in 1.6 to 3.4 s. The model falls to digital silence 9.5 s (108) to 16.8 s (90) after the blow. A voice is held until
then, so the voice budget pays for an undamped key's tail, inaudible after about 5 s.

**Cost.** Sixteen bass voices, fortissimo, the pedal down: 94 to 96 ms a second of audio (under 10% of one core) in
the shipped wasm, under the 160 ms limit. Sixteen voices across the keyboard: 68 to 70 ms.

**Checks.** `tests/piano-model.test.mjs` (THE PEDALS): release times within 1.5 times THIRD GRAND's by key, a loud C1
damping slower than a soft one, no hiss at key up, the sostenuto's three cases, the soft pedal's level, centroid and
aftersound with half between, the switch equal to the pedal down, and the pedal noises' levels.
`tools/piano_targets.mjs`: 141 of 199 (140 before). The golden: only MODEL GRAND changed. The level: -20.2 LUFS,
unchanged.

**What is still wrong.**

- The pedal down's late ring. From 0.3 to 2 s SECOND GRAND's open bass strings ring at 73 to 120 Hz, -31 and -40 dB
  in the 63 and 125 Hz bands. The model gives -61 and -61. The board's radiation high-pass at 110 Hz takes it. The
  fix is in the board, which another change owns.
- The soft pedal's amount is the model's, not a measurement. Nothing here recorded it.
- The treble's -20 dB time at 72 and 78 to 83. THIRD GRAND is uneven take to take (0.07 to 0.40 s), and the model is
  a smooth 0.12 to 0.15. Some of THIRD GRAND's slow ones are a partial on a neighbour's undamped string.
- The bass's -40 dB time is short by 0.1 to 0.3 s at loud takes. The bass's residue is the horizontal modes, and
  their share is a guess at 0.8.
- The top's fast fall (105 is down 40 dB in 0.4 s, the recordings in 0.5 to 1.5 s) belongs to the decay, not the
  pedals.

**LISTEN FOR.**

- Una corda down and half way in a soft passage. Is it veiled enough? The model's change is 1 dB and 10% of the
  centroid. A player may want more.
- A sostenuto bass note under staccato chords. The bass should ring and the chords stay dry.
- Staccato bass at ff. The dampers now take 0.4 to 0.5 s to bring C1 down 20 dB. Does it sound like a felt meeting a
  string, or like a fade?
- The pedal going down and up, alone and under a chord. The thump should be felt more than heard.
- Key up in the top octave at pp. The knock is meant to be there and quiet.

Literature: Weinreich, G. "Coupled piano strings", JASA 62 (1977). Fletcher, N. H. and Rossing, T. D. The Physics of
Musical Instruments, 2nd ed., Springer (1998), chapter 12. Stulov, A. "Hysteretic model of the grand piano hammer
felt", JASA 97 (1995). Lehtonen, H.-M., Penttinen, H., Rauhala, J. and Välimäki, V. "Analysis and modeling of piano
sustain-pedal effects", JASA 122 (2007). Stulov, A., Välimäki, V. and Lehtonen, H.-M. "Modeling of the part-pedaling
effect in the piano", Proc. Acoustics 2012. Valiente, P. "Modelling the una corda pedal", J. Phys. Conf. Ser. 2909
012036 (2024), read in its abstract only. The RWTH Aachen una corda study, publications.rwth-aachen.de/record/770363,
read in its abstract only. Volumes and titles are from memory or abstracts: check them against the journals before
quoting.

### 9.14 THE STRING and THE PEDALS merged, a review, PROFILES, and a joint refit

**The merge.** 8db27bbe (THE STRING) and ca529bb1 (THE PEDALS) were fitted apart, and three of their parameters
fought once they met. Each is fixed in the merge commit (d6e25cd1):

- The second eigen-polarisation (9.12) took a damper of 0.35. THE PEDALS' DAMPER_H, fitted at the same time, was
  meant for every horizontal mode. With 0.35 the dampers stopped C5 in 0.24 s against THIRD GRAND's 0.09. It now
  takes DAMPER_H (0.13 s).
- The soft pedal's darkening was diluted by the second polarisation, which the shifted hammer still struck in full.
  The centroid ratio read 0.948 against the test's 0.93. UNPACKED_K, the unpacked felt's stiffness, went from 0.5
  to 0.65 of the packed felt's, and the ratio reads 0.907.
- The pedal's noises were set against C4's level before THE STRING made C4 2.2 dB quieter. They read -22.7 dB
  against the measured -30. PianoField's LEVEL (0.43) scales all five of them back: down -30.0 dB, up -41.1.

The golden test changed only MODEL GRAND. `s88level`: -20.2 LUFS, the level unchanged. `tests/piano-model.test.mjs`,
`tests/piano-measure.test.mjs` and piano_targets (168 of 199) pass as merged.

**The review** (a piano technician's and a DSP reviewer's questions, through the wasm engine as shipped).

- DC and denormals. DC under -83 dBFS in every case below. No NaN or infinity at 44.1, 48 or 96 kHz.
- The rate. A1 (33), C4, C6 and A7 at velocity 100 read the same pitch within 0.3 cents, RMS within 0.3 dB and
  centroid within 6 Hz at 44.1, 48 and 96 kHz.
- Voice stealing. 120 notes in 2.4 s under the sustain pedal: peak -1.5 dBFS, the largest step from one sample to
  the next -17.7 dBFS at 44.1 kHz and -25.1 at 96. E2 struck 25 times a second at ff for 2 s: peak -3.5 dBFS, the
  largest step -23.0. Neither has a step out of scale with the notes' own.
- Stealing under the sostenuto. A1 held by the sostenuto, then 96 staccato notes in 4 s, more than the voices. A1
  at 5.5 s reads 0.0 dB against A1 alone, at all three rates. The sostenuto's voice is not the one stolen.
- The soft pedal moved under a held chord: the largest step at the moves is 10 dB under the chord's own.
- Clicks at the phantom partials. The phantom modes (9.10) started at full amplitude when the hammer left, a step.
  The 12 strongest now each come with a copy of opposite sign that dies over half the contact time (0.3 to 3 ms),
  so they rise from nothing as the hammer leaves, as they grow during the contact in the string. The phantoms'
  difference signal over its first 0.25 ms, against 2 to 4 ms later, at 24, 36 and 48: -5.2, -10.4, -3.2 dB before,
  -10.6, -24.1, -14.9 now. From 10 ms on their level is within 0.3 dB of before. Cost: 12 modes a note, inside the 384 a note has.
- The other strings' bank (PianoField) runs at about 16 kHz and was brought back to the rate by straight lines. That
  left images of its modes mirrored about the bank's rate: -27 to -34 dB under the line at 48 kHz and -14 dB at
  44.1 kHz. It is now a polyphase low-pass, a Kaiser-windowed sinc (beta 5) of 16 taps a phase, flat to 6.4 kHz and
  55 dB down at 9.6 kHz. The images read -59 to -82 dB at 48 kHz, -50 to -69 dB at 44.1 kHz, -58 to -81 dB at 96 kHz.
  The share of the bank's output over 9.6 kHz fell from -46 to -58 dB. It adds half a millisecond of delay to a
  resonance that builds over tens.
- CPU. 16 bass voices at ff with the pedal down, the worst case, best of five on a shared machine (load 24), CPU
  time: 95 ms a second of audio for GRAND, 101 for GRAND 2, 102 for GRAND 3 (bound 160). The test reads 100. 16
  voices across the keyboard: 70 ms.

**The top's level.** The task's complaint, 105 and 108 at -23.1 dB against -20.3 and -20.5, was 2e8c4e39's. THE STRING
then made the middle quieter, and the top came out over the recording. `tools/piano_ends.mjs --only top`, RMS
0-1 s re C4 at ff: 105 -15.7, 108 -16.3 at the merge. The rule of 9.10 (the recording's level against C4, the
mean of its peak and RMS, any fall past 6 dB under the middle halved) puts 105 and 108 within 1.4 dB, so they were
right by it. But 93 and 96 had come out 6 to 9 dB over it. LOUD_TOP was set again by the same rule: 87 6, 93 1.3,
96 3.9, 99 7.8, 104 13.8, 108 13 dB. 93 and 96 at mf now read -7.8 and -10.5 dB RMS re C4 (recording -11.0 and
-13.4), within 1 dB of the rule.

**The span at C8.** pp to ff at 108 read 18.8 dB at 2e8c4e39 and 19.9 at the merge, against the recording's 24.2.
SPEED_PP at 108 went from 0.538 to 0.36 by hand (105 held where it was), and it reads 24.1. The loss at 108 fell
from 27.8 to 26.4 with it.

**The numbers the owner has been told are wrong.**

| | 2e8c4e39 | the merge (d6e25cd1) | now | the recording |
|---|---|---|---|---|
| 105 and 108 at ff, RMS 0-1 s re C4, dB | -23.1, -23.1 | -15.7, -16.3 | -14.6, -16.8 | -20.3, -20.5 |
| 93 and 96 at mf, RMS 0-1 s re C4, dB | | +0.9, -3.7 | -7.8, -10.5 | -11.0, -13.4 |
| pp to ff at 108 (piano_targets), dB | 18.8 | 19.9 | 24.1 | 24.2 |
| the bank's images re their line, 48 kHz / 44.1 kHz, dB | -27 to -34 / -14 | the same | -59 to -82 / -50 | |
| phantoms' first 0.25 ms re 2-4 ms, 24 / 36 / 48, dB | -5.2 / -10.4 / -3.2 | the same | -10.6 / -24.1 / -14.9 | |
| knock at ff, 105 and 108 (piano_targets), dB | | 22.2, 16.1 | 22.2, 16.1 | 6.7, 7.2 |
| piano_targets | 140 of 199 | 168 of 199 | 168 of 199 | |
| beat checks | 3 of 15 | 11 of 15 | 11 of 15 | |
| loss, fitted 19 keys / held-out 5 | 19.77 / 20.37 | 21.02 / 22.09 | 20.95 / 22.09 | |
| CPU, 16 bass voices ff, pedal down, ms a second | 109 | 108 | 95 | bound 160 |

The CPU column was measured again for this table, all three builds one after the other (CPU time, best of five).
The loss rose at the merge: THE STRING's tables were chosen on piano_targets and the tests, not the loss.

**PROFILES: other grands, the same model.** A profile is a named set of the model's fitted tables. The PIANO kind's
MODEL row chooses it: GRAND and UNA CORDA are the reference grand (REF GRAND), GRAND 2 is SECOND GRAND and GRAND 3
is THIRD GRAND. MODEL GRAND keeps its name and the reference grand. The track's other strings (PianoField) follow
the track's profile.

How it is stored. Two ways were open. The modular cabinets keep their colourways as SPL data
(`ui/spl/libraries/modular`, `design.look`): a value the screen reads and the user can edit. A profile is not that.
It is about 35 tables of knots that the engine reads at every note's start, in C++, beside the physics that uses
them, and nothing on the screen edits them. Stored as data they would need a loader in the engine, a format, a
path into the wasm and a check that a profile is whole. The MODEL row already chooses between models of a kind and
is saved with the patch. So a profile is a C++ namespace in `src/stellate88/PianoProfiles.h`, holding only the tables
its fit wrote, and `const Profile PROFILE = PIANO_PROFILE`. Inside the namespace C++'s lookup finds the profile's
tables first and the reference grand's for the rest. A Profile struct (Piano.cpp, PROFILES) points at each
table, and the functions read `profileOf(p).NAME`. The restructure came first, its own commit (95446aff), and the
golden test passed unchanged over all 383 presets and 23 songs, so the reference grand is bit for bit as it was.

How it is fitted. One command a set, unattended:

    node tools/piano_profile.mjs --set second|third --dir DIR [--budget 120]

Its steps: prepare (the set's sustained takes nearest velocities 33, 80 and 112, as AIFF in a cache outside the
repository), survey (`piano_measure.mjs --ref --names`), clean, start, fit (`piano_fit.mjs --fit`, every key but
the held-out fifth, `--budget` seconds a key), write (smoothed into the profile's tables, with B and the stretch
measured straight from the takes), refit (pulled toward the smoothed tables, as the reference grand's second stage),
balance (GAIN from the takes' peaks, the top by 9.10's rule) and report. Each set took about 12 minutes on 20 cores.
What is measured is measured: B from the takes' partials (`fitBCurve`), the stretch from partial 1 less what B asks
for. What is searched is what is nonlinear or hidden: the felt, the losses, the coupling, the board.

The loss (the reference's loss terms, against each set's own takes):

| | fitted keys | held-out keys |
|---|---|---|
| SECOND GRAND with the reference grand's tables | 36.32 | 37.28 |
| SECOND GRAND, each key fitted alone | 19.27 | |
| SECOND GRAND as its profile (GRAND 2) | 23.54 | 25.45 |
| THIRD GRAND with the reference grand's tables | 35.21 | 41.50 |
| THIRD GRAND, each key fitted alone | 21.49 | |
| THIRD GRAND as its profile (GRAND 3) | 27.20 | 36.66 |

SECOND GRAND has 29 keys in minor thirds from A0 to A7 (C8 left out, below), held out 27, 42, 57, 72, 87 and 102.
THIRD GRAND has 37 keys from C1 to C8, held out 30, 45, 56, 66, 76, 84 and 99. THIRD GRAND's 99 scores 100 with any
tables (its take does not fit the model at all). Without it the held-out mean is 31.8 with the reference's tables
and 23.2 as the profile.

piano_targets against each set's own survey (`--survey FILE --source NAME --model 2`):

| | the reference grand's tables | the profile |
|---|---|---|
| SECOND GRAND | 153 of 278 | 184 of 278 |
| THIRD GRAND | 207 of 336 | 224 of 336 |

The gains are in B (SECOND GRAND 16 to 25 of 25), the stretch (20 to 25 of 25, and 19 to 24 of 34), the level
span (3 to 28 of 29, 23 to 28 of 33) and partial 1's slope (21 to 25 of 44, 21 to 27 of 47). The profiles lose a
few knock, attack and 4-16 kHz checks.

The fitted values against the reference grand's, each table's mean distance over keys 24 to 105 in the search's
own box (0 to 1, a logarithmic one where the search is):

- SECOND GRAND, most different: UNEVEN (0.32, the unisons more uneven), KNOCK (0.26, a quieter knock), BLOOM_MS
  (0.24, a faster bloom), BLOOM, HORIZ. Least: SPEED_MF (0.06), FELT_P (0.06), HDETUNE, SPEED_FF, EPS (0.09).
- THIRD GRAND, most different: HORIZ (0.32, ten times the horizontal share at C4), BLOOM_MS (0.27), RADIATE_HZ (0.24,
  87 Hz at C4 against 141), HAMMER_G (0.23, a hammer twice as heavy), BLOOM. Least: SPEED_MF (0.04), EPS (0.08),
  PHANTOM, B3, EPS_TILT.
- Both: a lossier felt (FELT_MU 0.6 and 0.8 against 0.4 at C4), a strike further in (STRIKE_AT 0.10 and 0.11
  against 0.07), more board (BOARD x4 at C4), a lower radiation cut and a faster bloom.

**What the fit needed by hand: the pipeline's defects.** Each was fixed in the tool, so the command runs alone:

1. The survey's pitch reading put SECOND GRAND's A0 at key 16 and C8 at 109. The sets name their notes, so
   `piano_measure.mjs --names` keeps a take at the key its name gives.
2. SECOND GRAND's C8 reads 72 cents sharp of its name and THIRD GRAND's A#0 153 cents. A take tuned to another note
   dragged the stretch (TUNE_EXTRA 59 cents at C8) and the top's tables after it. The clean step drops a key whose
   takes agree on partial 1 and sit more than 50 cents from where the B curve puts it.
3. EPS_X (the bridge's reactance) is 0 in the reference grand since 9.12. Left free, both fits took it back (1.1 at
   C4) for the beat. It is now held at 0 (`--fix epsX`).
4. Smoothing the per-key fits directly lost the top: each top key fitted alone found its own corner, and the spline
   between them fit none (SECOND GRAND's 99 went from 30 fitted alone to 66). The refit step, the reference's own
   second stage, took the mean from 26.2 to 24.0 (23.5 with EPS_X held, item 3).
5. The velocity layers. THIRD GRAND gives no velocity map, so its layers are taken as evenly spread (16, 48, 79,
   111). That is a description of the set, not a fit, and is written in the tool.
6. Not fitted for profiles at all: the eigen-polarisations (POL_*), the pedals' and dampers' tables, the knock's
   power, PRE_DB and the touch. The profiles have the reference grand's. These are the items a profile most likely
   gets wrong.

**The joint refit of the reference grand.** `piano_fit.mjs --joint` over the hammer, felt, strike, losses, coupling,
polarisation, knock, board, bloom, phantoms and radiation, 600 s, 8,001 evaluations of the 19 fitted keys, smoothed
at lambda 0.05 (`--tables` writes only those tables now). The loss fell from 21.02 to 19.59 on the fitted keys and
from 22.09 to 19.34 on the held-out ones. It was not kept. It lost checks the owner has heard and approved:

- PHANTOM fell ninefold in the bass (0.31 to 0.034 at A0) and BLOOM by half. Both are approved sounds.
- With those two put back (19.61 held out), partial 1 at C2 grew at +2.2 dB/s over 1 to 3 s against the recording's
  -3.0. Putting back THE STRING's knots at 33 to 39 and 57 fixed that and kept the held-out loss at 19.63.
- Then the knock at 84, 93 and 48 fell 1 to 4 dB under the test's band. The knock at 48 did not come back even with
  the knock table raised half again: the heavier hammer the fit chose (HAMMER_G x1.6 in the middle) changed the
  attack under it.

A refit that needs that many hand repairs is a different instrument with the same name. As in 9.11, the loss and the
checks disagree. The loss weighs the whole spectrum frame by frame, the checks weigh the knock, the attack and the
ring. The shipped tables are the merge's with SPEED_PP and LOUD_TOP above.

**What is still wrong.**

- The knock at 105 and 108 at ff reads 22.2 and 16.1 dB over the strings against 6.7 and 7.2. The top's strings die
  fast (EPS 5.4 and 10.7 at 99 and 108: 105 is down 40 dB in 0.4 s against the recording's 0.5 to 1.5), so the knock
  stands out. The joint refit took EPS at 108 to 2.3, the knock at 108 in (5.9) and at 105 to 13.8, but lost the
  checks above.
- The level span at 96 (24.6 against 32.5), 69, 84 and 87. The attack at 39 and 81. Rise at mf at 39, 60, 72, 81
  and 84. The beat at 81, 93, 96 and 105.
- The profiles' tops. SECOND GRAND's 99 scores 62 as its profile against 41 with the reference grand's tables, THIRD
  GRAND's 96 to 108 are worse than the reference's too. The top keys are few, far apart and fast to die, and the
  spline has little to hold to.
- The profiles share the reference grand's polarisations, dampers and pedal. A profile's beat and release are the
  reference grand's.

**LISTEN FOR** (in piano-pass3/, outside the repository):
`ref-grand.wav`, `second-grand.wav` and `third-grand.wav` play the same material (`tools/piano_play.mjs`, notes,
passage, staccato, repeat, `--model 0, 2, 3`). `una-corda-up-then-down.wav` plays four bars soft twice, the soft
pedal up then down. `sostenuto.wav` holds A1 and A2 by the sostenuto under staccato chords, then lifts it.

- Do GRAND 2 and GRAND 3 sound like other pianos, or like the same piano with another EQ? The fits moved the felt,
  the strike point and the board most, so the difference should be in the attack and the body.
- The top of the passage. 93 to 99 are 7 to 9 dB quieter than at the merge. Does the melody still carry?
- C8 pp to ff. It now spans 24 dB as the recording does. Is the pp too faint?
- The una corda. Veiled enough, too dull?
- The sostenuto. The bass should ring under dry chords, and the release at the end should stop it cleanly.
- A held chord with the pedal down, listening above 10 kHz: the other strings' images are gone. Any hiss or
  shimmer that went with them was the images.

`tools/piano_play.mjs` gained `--model N`, and the parts `unacorda` and `sostenuto`.

Literature: Weinreich, G. "Coupled piano strings", JASA 62 (1977). Conklin, H. A. "Generation of partials due to
nonlinear mixing in a stringed instrument", JASA 105 (1999), for the phantoms' growth during the contact. Bank, B.
and Sujbert, L. "Generation of longitudinal vibrations in piano strings: from physics to sound synthesis", JASA 117
(2005). Crochiere, R. E. and Rabiner, L. R. Multirate Digital Signal Processing, Prentice-Hall (1983), and Kaiser, J.
F. "Nonrecursive digital filter design using the I0-sinh window function", Proc. IEEE ISCAS (1974), for the
polyphase interpolator. Hansen, N. "The CMA evolution strategy: a tutorial", arXiv:1604.00772 (2016). Volumes are
from memory: check them against the journals before quoting.

### 9.15 THE UNISONS: what made GRAND 3 sound real, irregular beating, C3 and C4, the high middle, the strike

The owner on pass three: GRAND 3 "quite strong", more real than the others; the bottom end about right; C3 and C4
thinner; the hammer more defined from C5 up; the beating "a little too predictable ... everything is tuned about the
same"; the key thud good; the high middle a little too quiet. Nobody has heard this pass yet. New code is marked THE
UNISONS in `src/stellate88/Piano.cpp`, `Piano.h`, `tools/piano_fit.cpp` and `tools/piano_profile.mjs`; two tools are new.

**The tools.** `tools/piano_real.mjs` reads, the same way from a recorded grand's mf takes and from the model, what
real pianos share: `ring` (partials 1 to 4 at 2.5-3.5 s against their peak, the aftersound), `between` (energy between
the partials at 1-2 s), `noise` (the same over the first 40 ms: the strike's noise), `wobble` (1.5-5 s), partials 2 to
4 against 1, the centroid. `tools/piano_beats.mjs` reads every partial's beat (rate, depth, phase, through
piano_string's readPartial) and gives the scatter: partial to partial (each key's rates about a straight line in log
n, a robust rms in ln), key to key (partials 1 to 3 against a running median over the keys), the phases' spread (1 less
the mean resultant length: 0 all together, about 0.6 for six random phases), the depth's spread and median. The fit's
build (`build/piano_fit`) now takes `PIANO_PROFILE=N` (note, modes, design, level for a profile) and `PIANO_SWAP=TABLE,...`
(the reference grand with those tables taken from profile PIANO_SWAP_FROM, default THIRD GRAND).

**1. Why GRAND 3 sounds more real.** Keys 36 to 72 at mf, the median, the three recordings first:

| | ring dB | between dB | noise dB | wobble dB | p3 re p1 dB | centroid / f1 |
|---|---|---|---|---|---|---|
| REF GRAND, recorded | -25.2 | -30.1 | -4.5 | 2.77 | +3.1 | 3.49 |
| SECOND GRAND, recorded | -27.4 | -29.3 | -9.5 | 1.52 | -10.2 | 1.87 |
| THIRD GRAND, recorded | -23.2 | -31.9 | -8.9 | 3.00 | -10.4 | 2.06 |
| GRAND (the model), before | -29.1 | -44.2 | -12.2 | 2.00 | +1.9 | 2.26 |
| GRAND 3 (the model), before | -19.8 | -52.9 | -12.3 | 1.73 | -11.5 | 1.60 |

The reference grand with one of GRAND 3's groups of tables at a time (`PIANO_SWAP`), against the GRAND row:

| swapped in | what moved |
|---|---|
| HORIZ, HLOSS, HDETUNE (the aftersound's share and loss) | ring -29.1 to -14.9, between -44 to -55, wobble 2.0 to 1.7 |
| the hammer, felt and speeds | p3 +1.9 to -1.0, p4 -3.9 to -10.9, between -44 to -40: a darker, rounder strike |
| STRIKE_AT | p3 to -3.6, p4 to -9.1, centroid 2.26 to 1.95 |
| BOARD (x4 in the tenor) | noise -12.2 to -8.8: the board rings with the strike |
| SIGMA, B3, EPS, EPS_TILT | ring to -37.3 (GRAND 3's losses are higher: its aftersound share makes up for them) |
| BLOOM, RADIATE_HZ, DETUNE and UNEVEN, KNOCK, PHANTOM | under 1 dB on every reading |

What carries the realism is the aftersound: GRAND 3's notes keep ringing after the prompt sound where the reference's
fall away, most of all from C3 to C4, where all three recorded grands ring (-22 to -30 dB at C4) and the reference model
did not (-38 at C4, -33 at 62 to 64). The rest of GRAND 3's character, the darker strike (hammer and strike point) and
the noisier attack (the board), is that instrument's and was not carried over. The reference fit had the aftersound
short because pass three's grid (9.12) chose HORIZ against the ff windows and slopes, which a deep beat blurs; the mf
aftersound was not in its loss. HORIZ was solved again at 45 and 54 to 63 against the reference recording's own mf
ring (each key's level, three rounds of a ratio, `piano_real` as the loss), with 57 and 60 held between its mf and ff
readings, and 57 held to 0.22 (over 0.25 its partial 1's 1-3 s slope at ff goes flat against the recording's -3.5 dB/s):

| | 45 | 54 | 57 | 60 | 63 |
|---|---|---|---|---|---|
| HORIZ before | 0.0645 | 0.103 | 0.152 | 0.0645 | 0.0986 |
| HORIZ now | 0.0812 | 0.213 | 0.22 | 0.2 | 0.148 |
| ring at mf, model before / now / recording, dB | -29 / -27.9 / -27 | -31.5 / -25.5 / -25.2 | -27 / -24 / -17 | -33.3 / -22 / -21.7 | -33.7 / -30.5 / -30.2 |

The median ring over 36 to 72 reads -25.2 now, the recording's. `between` stays far under the recordings (-51 now):
the recordings' figure is mostly their room and noise (piano_tail, 9.11, puts the noise's share at C4 at -2.4 dB), so
it was not chased.

The profiles' own polarisations. `node tools/piano_profile.mjs --set second|third --dir DIR --only string` reads the
set's ff takes with piano_string's readNote, solves them on the profile's own modes (`PIANO_PROFILE`), smooths per key
and writes POL_HZ, POL_Q, POL_SHARE and POL_PHASE into the profile. Unattended, about a minute a set. Before, both
profiles beat as the reference grand. Not done: the dampers and release (DAMPER_FIT, DAMPER_N, DAMPER_H, RELEASE_DB)
are not profile tables. They were measured in 9.13 from THIRD GRAND's releases and SECOND GRAND's key noises and are
every grand's; the reference recording has no releases to give it its own.

**2. The beating.** `tools/piano_beats.mjs`, keys 33 to 84 at mf:

| | partial to partial, ln | key to key, ln | phase spread | depth spread, ln | depth median, dB |
|---|---|---|---|---|---|
| REF GRAND, recorded | 0.58 | 0.29 | 0.51 | 0.59 | 5.8 |
| SECOND GRAND, recorded | 0.43 | 0.42 | 0.64 | 0.61 | 6.3 |
| THIRD GRAND, recorded | 0.45 | 0.50 | 0.51 | 0.52 | 7.1 |
| GRAND, before | 0.51 | 0.35 | 0.07 | 0.51 | 7.5 |
| GRAND 3, before | 0.01 | 0.30 | 0.02 | 0.38 | 8.1 |
| GRAND, now | 0.63 | 0.32 | 0.66 | 0.56 | 4.5 |
| GRAND 2, now | 0.45 | 0.28 | 0.66 | 0.66 | 2.4 |
| GRAND 3, now | 0.37 | 0.42 | 0.74 | 0.50 | 3.0 |

What was uniform: every partial of a key started its beat at the same point (one POL_PHASE, phase spread 0.02 to 0.07
against the recordings' 0.5 to 0.64: all of a key's partials swell together); one rate law a key (POL_HZ x n^POL_Q, so
GRAND 3's partials sat on it to 0.01 in ln; GRAND's 0.51 came only from its horizontal offsets, HDETUNE); one depth a
key; the same loss for both polarisations, so the beat kept its depth to the end (C3 and C4 wobbled 5.2 and 3.9 dB at
5-20 s against 1.5 and 1.0); between the keys the recording read, straight lines through the tables; and the profiles
had the reference's beat. The mechanism (Piano.cpp, THE UNISONS): each deviate is the key's own hash, so the piano is
the same piano every time, at the recordings' measured size times CONDITION:

- a partial's split about its key's law, sd 0.4 in ln (partials 2 up; partial 1 is the table's where the recording
  read the key), its depth, sd 0.5 in ln, its phase anywhere (partials 2 up);
- a key's own rate about the trend, sd 0.4 in ln, and its phase, in full 3 keys or more from a key the recording read,
  none at one (the tables' knots hold those keys' own measured beat);
- each string's partials off its own pitch by 0.1 cent (sd), a partial at a time: terminations and stiffness differ
  string to string, so each partial of a unison splits its own way (Capleton's false beats; Hundley, Benioff and Martin
  1978);
- the weaker eigen-polarisation loses 1.15 to 1.45 times as fast (UN_LOSS 0.3): a beat's depth falls as the note goes
  on (Weinreich 1977). piano_tail, 5-20 s at mf: C3 2.85 dB (5.23 at 9.12, recording 1.51), C4 2.75 (3.91, 1.02; its
  partial 1 1.0 against the recording's 1.0), C5 4.18 (3.84);
- the strike: where the polarisations stand at the blow turns by 0.25 rad (sd) with the blow, seeded by the velocity.
  No measurement of blow-to-blow repeatability was found (Tan, Touze and Cotte 2015 show the polarisations' exchange
  depends on amplitude, so it is kept small); a test that plays the same note gets the same sound.

CONDITION (Piano.cpp, 1 this piano as measured) scales all of it: 0 puts every partial on the tables' law, 2 is a piano
left a few years. No control on the screen. Not done: the unisons' own mistuning (DETUNE, 0.1 cent in the middle) was
left as fitted. Kirk (1959) found tuners leave unisons off at random by up to a couple of cents, but a cent here moves
the prompt sound and aftersound the fit balanced, so it wants a refit, not a hand change.

**3. C3 and C4 thinner.** Keys 43 to 64 against the recordings: the aftersound (above) was the fault at 54 to 64, 6 to
16 dB short. The radiation's high-pass at 200 Hz at C3 was checked: partial 1's share of the first second at 48 reads
-17.5 dB in the 60-200 Hz band against the reference recording's -20.8 (the other two grands -15.4 and -2.2), so it does
not thin C3 against its own recording, and C3's ring (-23.3 against -24.1) was right. What the model lacks at 57 to 64
is anything under partial 1: the 60-200 Hz share of the first 0.1 s reads -50 dB against the recordings' -18 to -28,
and -95 against -38 to -41 over 0.1-1 s. Two tries did not move it and were taken out: the board's low modes driven
before the radiation's high-pass (the strings' force has nothing under partial 1 to drive them with: 1.3 dB), and the
knock's 63 and 125 Hz bands at 63 and 72 raised 20 dB (1.2 dB). It is the board and the room struck, which the model
has only as the knock's bands. The level at mf, RMS 0-1 s re C4, puts C4 itself 2 to 4 dB under its neighbours
against the recording (the model less the recording reads +2 to +4 dB at most keys, re C4): the same thinness, seen as
level.

**4. The high middle.** Pass three set LOUD_TOP by 9.10's rule (the fall past 6 dB under the middle halved). The three
recorded grands at mf, RMS 0-1 s re C4: 93 -11.0, -12.2, -1.8 (mean -8.3), 96 -13.4, -12.2, -0.8 (mean -8.8).
LOUD_TOP 93 1.3 to 4.7, 96 3.9 to 8.3, 99 7.8 to 11.5: 93 and 96 now read -7.1 and -9.0 re C4 (-10.9 and -12.9 before).
SPEED_PP gained a knot at 96, 0.35 (the line put 0.58 there): pp to ff at 96 reads 32.9 dB (24.7 before, recording
32.5). The test piece (`piano_play --part balance`: the passage's hands rendered apart, RMS over the passage) reads the
melody 2.0 dB over the accompaniment before and 2.7 now: its melody lies at 67 to 77, below the keys changed.

**5. The strike.** The first 30 ms against 30-150 ms, and 2-8 kHz in the first 30 ms against 100-250 ms, at ff, the median
by register (dB, the three recordings, then the model):

| | 33-47 | 48-59 | 60-71 | 72-84 | 85-96 |
|---|---|---|---|---|---|
| level, recordings | -0.1 / -1.0 / -1.4 | -0.2 / 2.0 / 0.4 | -1.0 / 1.8 / 1.4 | 3.5 / 1.9 / 4.1 | 5.2 / 6.8 / 7.2 |
| level, GRAND | -0.1 | -1.0 | -0.6 | 0.6 | 6.2 |
| 2-8 kHz, recordings | 4.1 / 1.7 / 4.3 | 2.8 / 2.7 / 4.7 | 1.8 / 3.2 / 6.4 | 9.3 / 7.7 / 11.0 | 11.9 / 16.1 / 16.9 |
| 2-8 kHz, GRAND | 1.1 | 2.7 | 3.7 | 4.2 | 10.2 |

The real grands' strike stands out more from C5 up too, and by more than the model's (a step of 5 to 8 dB at 72 against
the model's 0.5). The owner hears the instrument's behaviour. Below C5 the model's strike matches the recordings in the
middle and is 1 to 3 dB under them in the bass (33-47). Not changed: the bass is the part the owner likes, and the
knock is fitted (9.10).

**Checks.** piano_targets 166 of 199 (168 before). Gained: level span at 96 (32.9 against 32.5), knock at 48 (-14.5),
partial 1's 1-3 s slope at 60 (0.53 against 1.17). Lost: rise at mf at 69 (19.3 ms, target 9.9 to 16.7), partial 1's
3-10 s slope at 63 (-2.05, the edge -1.71) and at 78 (-6.38, the edge -6.37), its 1-3 s slope at 69 (1.27, the edge
1.54), and partial 1's beat at 78 (0.11 Hz against 2.74: its weaker polarisation now fades, and the reading finds
the slow swell instead). They are left as lost: each is the irregularity or the aftersound the owner asked for, read by a
check fitted to the regular model; none is re-targeted. The profiles against their own grands (`--survey`): SECOND GRAND 179 of
278 (184 at 9.14; its beat checks 6 of 16), THIRD GRAND 225 of 336 (224; 16 of 25). `tests/piano-model.test.mjs` and `tests/piano-measure.test.mjs` pass. The golden test changed MODEL GRAND only.
`s88level`: MODEL GRAND -20.9 LUFS with the old trim, so 15.5 to 16.4 dB (`tools/levels.json`, `ui/presets/patches.json`),
-20.0.

**The review.** Through the wasm engine, GRAND, UNA CORDA, GRAND 2 and GRAND 3, keys 33, 60, 84 and 105 at velocity
100, held 1.5 s, at 44.1, 48 and 96 kHz: no NaN or infinity; DC under -95 dB; partial 1 within 0.05 Hz across the
rates; RMS within 0.5 dB across the rates but GRAND 2 at 105 (1.1 dB louder at 96 kHz, its partials over 22 kHz); the
largest step between samples falls with the rate as a signal's does (no click). The pedals pass (the model test). CPU:
nothing a sample was added (the second polarisation was there; the deviates are worked out once a note), and the
machine was too loaded (load 30) to see it: the model test read 111 and 201 ms a second for 16 bass voices at ff with
the old engine and 113, 137 and 168 with the new (bound 160).

**What is still wrong, most audible first.**

1. Nothing under partial 1 from C4 up (above, 3): the first 0.1 s lacks the board's low thump the recordings have.
2. The beats in GRAND 2 and GRAND 3 may now be too shallow: their depth median reads 2.4 and 3.0 dB against their
   recordings' 6.3 and 7.1 (their solved POL_SHARE with UN_LOSS on top). GRAND reads 4.5 against 5.8.
3. C3 and C4 still wobble about 2.8 dB at 5 to 20 s against 1.5 and 1.0.
4. The unisons' mistuning is the fit's 0.1 cent in the middle: not refitted (above).
5. The knock at 105 and 108 at ff, the level span at 69, 84 and 87, the rise at mf from 60 to 84: as in 9.14.
6. GRAND 2 and GRAND 3 play C4 about 6 dB louder than GRAND at the same velocity (the review's RMS). Their GAIN is
   their takes'; the presets are levelled as GRAND.

**LISTEN FOR** (`piano-pass4/`, outside the repository):
`ref-grand.wav`, `second-grand.wav`, `third-grand.wav` (piano_play's notes, passage, staccato and repeat, `--model 0, 2, 3`),
`beats.wav` (C2, C3, G3, C4, E4, G4, C5, G5 and C6 at velocity 80, each held 12 s, GRAND) and `beats-before.wav` (the
same from 17ad91a7).

- In beats.wav against beats-before.wav: do the notes now differ from each other? Is any too wild, or too dead?
- C4 and the notes either side: is the thinness gone, or is the aftersound now too loud, a ringing that hangs?
- The passage's top: does it carry now?
- Is CONDITION 1 right, or should the piano be more freshly tuned (0.5) or more lived in (1.5)?

Literature: Weinreich, G. "Coupled piano strings", JASA 62 (1977). Kirk, R. E. "Tuning preferences for piano unison
groups", JASA 31 (1959). Hundley, T. C., Benioff, H. and Martin, D. W. "Factors contributing to the multiple rate of
piano tone decay", JASA 64 (1978). Capleton, B. Theory and Practice of Piano Tuning, Amarilli Books (2007), on false
beats. Gough, C. E. "The theory of string resonances on musical instruments", Acustica 49 (1981). Tan, J. J., Touze, C.
and Cotte, B. "Double polarisation in nonlinear vibrating piano strings", Vienna Talk (2015). Aramaki, M. et al.,
"Resynthesis of coupled piano string vibrations based on physical modeling", JNMR 30 (2001). Chabassier, J., Chaigne, A.
and Joly, P. "Modeling and simulation of a grand piano", JASA 134 (2013). Volumes from a search, not all read in full:
check them against the journals before quoting.

### 9.16 THE BOARD, THE UNISONS REFITTED, the beat's depth, the models' levels

Pass four was not heard before this one. Pass five builds on it and keeps the bass and the key's thud. Nobody has
judged it by ear.

**1. The board (tools/piano_board.mjs).** The low band is the 60-200 Hz share of the note's energy, capped at 0.8 of
partial 1, under a Blackman-Harris window. It is read over 0-0.1 s from the blow and over 0.1-1 s. The mf median at
57-64 reads -26.7 / -37.4 dB in the reference recording, -28.3 / -35.6 in GRAND 2's and -18.3 / -40.4 in GRAND 3's.
The model read -56 / -99: nothing sounded under partial 1 from C4 up. That emptiness is the "thin" C3 and C4.

The board's own modes are measured from the recordings, not from the papers. A set's takes whose partial 1 lies over
400 Hz are pooled from 30 to 330 Hz over the first 0.4 s, each normalised by its own first 0.1 s. The pooled peaks
are the same on every key. Each mode's decay is read key by key from the complex envelope.

- REF: twelve modes at 95, 108, 127, 146, 155, 172, 187, 231, 275, 286, 295 and 326 Hz, T60 0.55 to 1.6 s.
- GRAND 2: twelve modes from 50 to 324 Hz, T60 0.6 to 2.5 s. Its 30-45 Hz peaks are left out (the band starts at 45),
  to keep the bass as it is.
- GRAND 3: eight modes from 63 to 229 Hz, T60 0.47 to 1.03 s.
- The loss factors are 1.4 to 3 %, the range the literature gives for a soundboard's low modes (Suzuki 1986;
  Giordano 1998; Conklin 1996; Ege and Boutillon; Chabassier 2013). These are cited from memory and not checked
  against the papers.

The bank is NBOARD = 12 two-pole resonators per note. Each strike's bridge force (fNow during the blow) drives it,
times (F / F_loud)^BOARD_POW. It is added after the radiation high-pass, beside the knock, and it is worked out only
until 1.5 of the longest T60.

The fit runs eight rounds of mf and ff renders. Each round moves the mode levels by the pooled spectra's difference,
the level by key (BOARD_DB) by the band's difference, and BOARD_POW by the mf-to-ff change in the band. Then a
3-median smooths them. Below 48 the bank fades out to 36, so the bass is untouched. The fit's rms error is 0.8 / 1.0 dB
for REF (band at mf / its mf-to-ff change), 0.7 / 0.9 for GRAND 2 and 0.6 / 0.5 for GRAND 3. The model now matches each
recording within 1 to 3 dB from 45 to 88. REF's top pp is too strong (-5 against -12), but the recording there is near
its noise floor.

The thud does not double: the model's pre-blow band sits about 40 dB under the board's thump.

**2. The unisons, refitted (piano_string.mjs --unison, --unison-write, --unison-ring).** Each key's mistuning comes
from inverting Weinreich's model on the ff readings. For each point of a grid from 0.03 to 4 cents, the string is
solved with HORIZ_Q 0 and the polarisations held, and the misfit of each partial's aftersound and decay is scored. The
strong coupling's aftersound grows as the mistuning grows; the horizontal polarisation's does not. So the trend
across n identifies the mistuning.

A reading counts only when its minimum is bounded (or lies at the grid's bottom) and its misfit is under 9. A first
run that kept one-sided readings put 4 cents at 57 (misfit 7.5, at the grid's top). The beat that gave turned partial
1 upward by 14 dB/s over 1 to 3 s, where the recording falls 3.5. Such keys take the trend.

Readings used:

- REF: 39 0.65 cents, 48 1.15, and at most 0.2 at 54, 60, 63 and 96. That is six of sixteen keys; the rest are poor
  fits or flat.
- GRAND 2: twelve keys, 42-90.
- GRAND 3: nine keys, 39-90.

The trend is smooth in log cents (smoothKnots, lambda 4): REF about 0.66 at 45, 0.41 at 54, 0.21 at 72 and 0.17 at 90.
The residual spread is 0.51, 0.64 and 0.96 (ln). UN_DETUNE_LN = 0.7, their mean, scatters keys between read knots.

DETUNE_FRESH keeps the old DETUNE, the fit's own. The engine now takes `fresh + CONDITION (measured - fresh)`:

- 0 is a fresh concert tuning;
- 1 is as recorded (the default);
- 2 is neglected (the difference doubled).

It stays a constant, with no control on screen.

The mistuning took some of the aftersound that HORIZ gave. The first write left REF's mf ring (partials 1 to 4 at
2.5-3.5 s) at -27.9 dB against the recording's -25.2. --unison-ring then moves HORIZ key by key until the model's mf
ring equals the recording's, rebuilding the fit each round. After it, the median over 36-72 is:

| | ring | wobble |
|---|---|---|
| REF model | -25.7 | 1.9 |
| REF recording | -25.2 | 2.8 |
| GRAND 2 model | -27.2 | 2.0 |
| GRAND 2 recording | -27.4 | 1.5 |

GRAND 3's ring was held at df2d7798's (-19.7 against its recording's -23.2) with --keep, because the owner hears GRAND
3 as the most real.

**3. The beat's depth (POL_DEPTH, piano_beats.mjs --fit-depth).** POL_DEPTH multiplies POL_SHARE, a grand's own
number, fitted until the model's median depth at mf (keys 24-96) reads the set's own:

| | POL_DEPTH | depth median | recording | before |
|---|---|---|---|---|
| GRAND 2 | 4 | 5.7 dB | 6.3 | 2.4 |
| GRAND 3 | 4 | 6.3 dB | 7.1 | 3.0 |
| GRAND | 1 | 4.6 dB | 5.8 | 4.5 |

Both GRAND 2 and GRAND 3 sit at the bound, because the share is held under 0.95. GRAND's fit read 1.54 (5.7 dB), but
it put partial 1's ff slope at 57 over 1 to 3 s at +1.5 dB/s against -3.46 (the model test's ring check), so GRAND
stays at 1.

The late wobble at C3 and C4 (piano_tail, 5-20 s) still reads 3.5 and 2.6 against the recording's 1.5 and 1.0. The
recording's tail there is half its noise (noise share -2.5 dB), so its own reading is not trusted.

**4. Levels.** The passage (`piano_play --part passage`), as integrated loudness (BS.1770, scratch meter):

| | before | after |
|---|---|---|
| GRAND | -24.2 | -23.8 |
| UNA CORDA | -26.7 | -26.6 |
| GRAND 2 | -18.5 | -24.5 |
| GRAND 3 | -21.4 | -23.9 |

GRAND 2's GAIN was scaled by -5.74 dB and GRAND 3's by -2.83 dB. UNA CORDA stays the softer.

GRAND's C4 sat 2 to 3 dB under its neighbours. Measured as mf RMS 0-1 s re C4, the model's minus the recording's read
54 +3.0, 63 +2.1 and 69 +2.2. GAIN gained knots at 58 (1.27), 60 (1.66) and 62 (1.44). These now read 54 +1.6, 63 +0.6,
69 +0.7 and 72 -1.0. `s88level --check`: every preset is within 1.5 LU, with no trim change.

**5. The strike by key: not changed.** `piano_board.mjs --burst` reads the 2-8 kHz band in the first 30 ms against
100-250 ms at ff, the grands' mean against the model's. The knock's 2, 4 and 8 kHz bands, raised 10 dB at 72-84, moved
the model's reading by 0.4 dB. The model's burst there is its strings' high partials. A larger high-partial loss
(hloss) raises it by 4 to 13 dB, but HLOSS is fitted to the partials' decays. The step at C5 wants a fast early decay
of the high partials (a two-stage decay, or the felt's own noise), which the model does not have. This is left for a
pass that adds it as a primitive.

**6. The span, the rise and the knock.** These were not fitted in this pass:

- The span at 84 now passes (21.3 dB), and the rise at 69 passes (11.9 ms).
- The span at 69 and 87, the rise at 60, 72, 81 and 84, and the knock at 105 and 108 still miss.
- The knock reading at 105 reads 21.4 with the knock set to zero, so it is not the knock. It is the measure's residual
  after the partials, which are few up there.

**Checks.**

- piano_targets: 166 of 199 (166 before).
  - Gained: the level span at 84, and the rise at mf at 69.
  - Lost: partial 1's beat at 87 (none read, against 0.45 Hz), and its 3-10 s slope at 81 (-5.99, the edge just past).
- `tests/piano-model.test.mjs` and `tests/piano-measure.test.mjs` pass.
- The golden test changed MODEL GRAND only.
- `node tools/test.mjs "/^(kinds|sound: )/"`: 10 of 10.

**The review.**

- 44.1, 48 and 96 kHz through the wasm engine, all four models, the notes and staccato parts:
  - no NaN, and DC under -117 dB;
  - RMS equal across the rates;
  - the largest step between samples falls with the rate (no click).
- The pedals pass (the model test).
- CPU on the model test's 16 bass voices at ff with the pedal down, at load 4 to 8: 97 ms a second of audio, median of
  five runs (bound 160). The df2d7798 engine read 97 on the same machine, so the board bank costs nothing that can be
  seen.
- Per-strike variation: sixteen strikes of C4 (and of C2) at velocity 80 are bit-identical (correlation 1.000, level
  spread 0.00 dB). UN_STRIKE is seeded by the velocity alone. No round robins exist to compare with: the salamander set
  has none, and the vcsl set has rr1 only. Not changed (a listener's decision, below).

**Pipeline defects (hand changes):**

1. REF's HORIZ at 78 and 81 stays at df2d7798's (0.965 and 0.409). --unison-ring swung them between 0.12 and 1.5,
   because the ring there is not stable.
2. REF's HORIZ at 57 stays at 0.22 (the ring fit wanted 0.52, matching the recording's loud -17 dB ring), to keep the
   ff slope at 57.
3. REF's HORIZ at 33 and 93 went back to 0.962 and 1.01. --unison-write scales HORIZ from the table as it stands, so
   it is not idempotent, and a first run with readings later dropped had scaled them.
4. GRAND 3's ring was held with `--keep` (df2d7798's build) rather than fitted to its recording.
5. GRAND's POL_DEPTH stays at 1 (the fit said 1.54).
6. GRAND 2's and GRAND 3's GAIN were scaled by the passage's LUFS difference, by hand.
7. GRAND's GAIN knots at 58, 60 and 62 were set by hand.
8. UN_DETUNE_LN was copied by hand from --unison-write's printout.

piano_profile.mjs gained the steps board, unison (with --keep-ring) and depth. The reference grand's commands are
listed at its head.

**What is still wrong, most audible first.**

1. Repeated notes are identical: the machine gun.
2. The strike's 2-8 kHz burst from C5 up is 5 dB under the recordings, and the model has no means to make it.
3. C3 and C4 wobble late, 2.6 to 3.5 dB against 1.0 to 1.5.
4. GRAND's beats are a little shallow (4.6 against 5.8 dB). GRAND 2 and GRAND 3 are at POL_DEPTH's bound.
5. The span at 69 and 87, the rise at mf from 60 to 84, and the knock reading at 105 and 108.
6. REF's mistuning rests on six readings. Most keys fit Weinreich's model poorly (misfit 9 to 15).

**LISTEN FOR** (`piano-pass5/`, outside the repository):
`ref-grand.wav`, `second-grand.wav` and `third-grand.wav` (notes, passage, staccato, repeat), and `beats.wav`.
`middle.wav` plays keys 48, 52, 55, 60, 64 and 67 at mf, then C3-E3-G3-C4 and C4-E4-G4, on GRAND; `middle-before.wav`
is the same from df2d7798.

- middle against middle-before: is C3 to G4 still thin? Is the board's low ring under the notes too much, a boom or a
  box?
- second-grand and third-grand: are their beats now too deep, too seasick?
- Should repeated notes differ from one strike to the next?
- Is CONDITION 1 (as recorded) right?

## The parts of the piano on the Table

For whoever puts them into the physics engine (`docs/PHYSICS.md`: a form, a material, a bond with an area). Centimetres, in the thing's own place as `thing.spl` has it: x from the keys (-137) to the
tail (137), y from the bass (-78) to the treble (78), height from the floor. Materials are the names of `ui/table/materials.json`; the strengths are those of `table/Matter.h`.
**D** drawn: read from `case.bin`, `look.js` or `thing.spl`. **M** the sounding model's own number. **S** a source, below. **R** reckoned here from the others. **E** estimated: change it if you know better.

### What moves as a body, or breaks

| Part | Size | Material | Weight | Held by | Gives way |
| --- | --- | --- | --- | --- | --- |
| The whole | 274 x 156 x 101 D | | 480 kg S | three legs | |
| Case, rim, beams, key bed | wall 10.6 thick, 61.8 to 100.6 high D | maplePly, spruce | 174 kg R: what is left of the whole | glued | not by anything on this table |
| Lid | 223 x 157 x 2.2, 52 dm³ D | maplePly, blackLacquer | 38 kg R | hinges along the bass edge: y -78.4, height 100.1, x -65 to 89 D. It turns about x | hinge screws, about 1.5 kN each, five hinges E |
| Lid's front leaf | 30 x 157 x 2.2 D | the same | 7.5 kg R | a hinge across the lid at x -86.1, height 102.2 D. Turned back it lies on the lid | as the lid's |
| Long prop | 69 x 4 x 1.9 D | maple | 0.4 kg R | a pin at x -34, y 47.5, height 99.4 D; its upper end only stands in a cup under the lid | as a strut it would bear 5.9 kN R, and the lid puts 0.22 kN on it R. So it does not break: it is knocked **out of its cup**, by the lid lifted 1 cm or by a push across of about 90 N (friction 0.42) R |
| Short prop | the same, to 13° D | maple | 0.15 kg E | the same | the same |
| Lid falling from the long prop | 36° D | | 205 J, its edge at 5.2 m/s when it lands R | | the blow goes to the case: `Blow::wood` |
| Music desk | 82 x 6 x 5 folded D | maplePly | 4 kg E | slides on two rails, lifted off by hand | not held upwards at all |
| Fall (over the keys) | 123 x 13 x 1.8 D | maplePly | 2 kg R | a pin at each end | pins 1 kN E |
| Leg, three | 13.6 x 13.6 x 54 on a castor 13.6 across, 11 high D | maple; castor brass, a ball 9.8 across that weighs 4.2 kg E | 8 kg R | a plate with four screws and a lock, at (-114, -67.4), (-114, 67.4), (99, -26) D | not the wood (that would take 46 kN m R) but its plate: about 600 N m E, which is **1 kN across at the castor** R |
| Pedal box and rods | box 46 x 30 x 53, foot 16 x 39 D | maplePly, brass | 14 kg E | hangs from the key bed on two screwed posts, and two stays 0.55 thick to the back D | stays 1 kN, posts 3 kN E |
| Pedal, three | 13 x 2.6 x 2.3 D | brass | 0.6 kg R | a pin 7 above the floor; a spring of 40 N at the toe E | bends, does not break |
| Key, white | seen 15.4 x 2.3, the whole 45 long E, 2.2 x 2.2 thick | spruce, ivorySubstitute | 0.17 kg with its lead E | rests on a pin 25 behind its front D; 1 cm deep in front; a second pin keeps it straight | over the pin, where the hole leaves 60 %: 75 N m, **300 N at its front, or pulled up** R |
| Key, black | seen 9.6 x 1.1, 2.5 high D | spruce, ebony | 0.17 kg E | the same | the same; its ebony comes off at 1 kN across E |
| Hammer | shank 12.7 long, 0.5 to 0.6 thick; head 3.6 high D | maple, hammerFelt | head 6.7 g at A0, 13.0 at E3, 3.6 at C8 M | a pin at the shank's end; it is thrown and falls back on its check | the shank: 2.3 N m, **18 N at the head** when it is held or hit from the side R |
| Damper | head 1 x 0.7, felt 1 x 1 on a wire 0.12 thick D | maple, damperFelt, iron | 20 g E | its wire goes through a guide; lies on the string by weight | the wire bends at 0.07 N m R and stays bent: that is a damper which no longer closes |
| Plate | 243 x 146, 1 to 4 high D | castIron | 170 kg S | screws round the rim, and nosebolts | tension: 189 kN of strings M stand on it. It does not bend: a **bar** cracks, and then the piano is done for |

Of its 480 kg, then: plate 170, lid and leaf 45, legs 24, pedal box 14, keys and hammers 18, board 9, strings and pins 20, desk and fall 6. The rest, 174, is the case. The keys and hammers together, and the strings and pins, are E.

**The shank and the string.** What a hammer's head gets from its string is taken by the head's own mass, not by the shank. Do not put that force on the bond, or the first loud note breaks it. What breaks
a shank is something in the way of it: a hand, an axe, a string that has come loose.

### What stays the piano's

| Part | What it is | Who has it |
| --- | --- | --- |
| Strings | 243 on 88 keys, 5 to 200 cm long, 650 N to 1300 N each M | `PreparedStrings` |
| Board and bridges | spruce, 2.5 m² under everything and 1.7 m² that sounds, 0.8 thick E, 9 kg R | the same |
| Hammer felt, damper felt, the pedals' travel | how hard, how far, how fast | the same; `PianoAct` |
| What lies on the strings | screws, paper, chains | the same |
| What a blow on the case sounds like | newton seconds and hardness in | `PianoBlow.h`, `Blow::wood` |
| What is worn or gone | each string, hammer, damper, leg; the board's crack | `PianoWear.h`, `Put::worn` |

### What each tells the other

- **From the engine to the piano:** the lid's angle at every step (it filters what goes out and what is heard: today the four places of `LID`); a blow on a string (key, how far along, newton seconds, how hard, how wide) goes to
  the strings as `met` does for any; a blow on the wood as newton seconds and hardness; a hammer, damper, key or leg that broke, to `Wear::takes` and `Wear::kicked`.
- **From the piano to the engine:** each key's depth, each hammer's angle, each damper's height, which it already tells the page (the action's 176 bytes after the wear's; `PianoAct`). They are led bodies as long as they are whole, and free ones after.
- **Taken away since:** the legs' own fall and its 0.30 s, the rule that a leg goes after 36 J, and the sums in `look.js` that tilted the piano. Lid, leaf, legs, keys and hammers are bodies with bonds now ([PHYSICS.md](PHYSICS.md#what-breaks)). The song's `worn` list says how strings, felts and dampers begin, and `broken` what has come off.

**Sources.** 480 kg is what `thing.spl` says, and what a search gave for a concert grand; the same search gave some 200 kN for all its strings, where ours come to 189. A concert grand's plate, 160 to 180 kg:
the lectures on the piano at <https://www.speech.kth.se/music/5_lectures/conklin/thecastiron.html>. All three were read in the search's summary; the pages were not opened. Nothing found gave a lid's weight, a key's, or what breaks a shank.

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

## LITERATURE

2026-12-15. What the literature of piano synthesis knows, with its numbers, which cheap method it recommends for real
time, and how each maps onto `Piano.cpp` as it is now (the tables and the four parts of section 8.1, fitted as in
section 9). It ends with the ten changes most likely to make MODEL GRAND sound real, ranked, each with its source.
Nothing in the engine was changed for this section.

How sure each statement is. Every source in the list at the end is marked:
- **[read]**: I read the paper's text, whole or the sections quoted, in this session;
- **[abstract]**: I read only its abstract, a summary page, or another paper's account of it;
- **[memory]**: not read here. Anything marked *(unverified)* in the text comes from memory and needs checking
  against the paper before it is relied on.

Units follow section 1: `sigma` is a decay rate of amplitude in 1/s (dB/s = 8.69 sigma), `B` the inharmonicity,
keys are MIDI numbers (A0 21, C4 60, C8 108).

### L.1 The hammer

**What is known.**
- The force law `F = K c^p` with `p` from 2.3 at C2, 2.5 at C4 to 3.0 at C7, and `K` 4.0e8, 4.5e9 and 1.0e12
  (SI, N/m^p), hammer heads 4.9, 2.97 and 2.2 g (Chaigne and Askenfelt 1994, their table as reproduced in Bank et
  al. 2003 [read]). At 1 mm of compression that is 50 N at C2, 142 N at C4 and 1000 N at C7.
- Static measurements give `p` from 2.2 to 3.5 on hammers taken from pianos and 1.5 to 2.8 on new ones (Hall and
  Askenfelt, as summarised by Russell's notes on the nonlinear hammer [abstract]). Giordano's review puts `p` at 2.5
  to 4 where a power law is assumed, and Giordano and Winans (2000) found that real hammers do not follow a single
  power law at all [abstract].
- The felt has memory. Stulov's hereditary law (1995) is
  `F = Q0 [c^p - (eps / tau0) integral c(s)^p exp((s - t) / tau0) ds]`. His fitted set across the keyboard (Stulov
  and Kartofelev 2009, after Stulov 2005 [read]): mass `m = 11.07 -/+ 0.074 n + 1e-4 n^2` g, `p = 3.7 -/+ 0.015 n`,
  `Q0 = 183 exp(-/+ 0.045 n)` N/mm^p, `eps` near 0.99, `tau0` a few microseconds, with `n` the hammer number 1 to 88.
  The signs were lost in the text I could extract, so check the 2005 Acta Acustica paper before using them. Later
  papers on wool felt use `eps = 0.96`, `tau0 = 10 us` [abstract]. Note Stulov's `p` is 3.7 or more, well above
  Chaigne and Askenfelt's: his law splits the force into a stiff instantaneous part and a relaxing one.
- A one-parameter form of the same memory, `F = Q0 [c^p + alpha d(c^p)/dt]`, has `alpha = 248 + 1.83 n - 0.055 n^2`
  microseconds by key number (Smith's Physical Audio Signal Processing, citing Stulov [read]). It is 233 us at C4 and
  falls to zero near the top. Since `d(c^p)/dt = p c^(p-1) dc/dt`, it is Hunt and Crossley's law with
  `mu = alpha p / c`: at 1 mm and `p` 2.5 that is about 0.6 s/m at C4 and 0.4 s/m in the bass, rising as the
  compression shrinks.
- Contact lasts about 4 ms in the bass to under 1 ms at the top, and changes about +/-20% around mezzo forte from p to
  ff at C4. In the bass it is about a tenth of the fundamental's period (Askenfelt and Jansson, KTH lecture pages
  [read]). Bass hammers 1, 5 and 10 against a rigid surface touch for 1 to 2.5 ms over 0.5 to 3 m/s (Stulov and
  Kartofelev 2009 [read]): a light bass hammer leaves the string by its own felt's spring, without waiting for the
  pulse from the agraffe.
- Hammer speed runs about 0.5 to 5 m/s from pp to ff (Askenfelt and Jansson; section 9.4).
- The strike point is 1/8 to 1/16 of the length (Bensa et al. 2003 [read]). Chaigne and Askenfelt's C4 strikes at
  0.12 (as used by a later paper on collisions that takes their C4 [abstract]).

**The cheap method.** A lumped mass on a nonlinear spring against the string's modes, one sample delay in the loop,
the modes discretised by the impulse invariant transform so the loop has no delay-free path (Bank, Zambon and Fontana
2010 [read]: they leave hysteresis out). Stulov's integral is one first-order filter on `c^p` a step. Its simplified
form is Hunt and Crossley's with a `mu` that grows as `1/c`.

**In `Piano.cpp` now.** Hunt and Crossley with a fitted `mu` (FELT_MU, 0.045 s/m at A0 to 0.67 at key 81), `p`
(FELT_P, 1.96 to 2.55) and the force at 1 mm (FELT_F1: 115 N at A0, 138 N near C4, about 1200 N at C7). The force
at 1 mm agrees with Chaigne and Askenfelt in the middle and the top, and is about twice theirs in the bass.
Where the fit departs from the literature:
- the hammer mass (HAMMER_G) is 5 to 7 g, heaviest at the middle, where every source has it falling from bass to
  treble (6.8 g at C4 against 2.97, 6.3 g at C7 against 2.2). Mass and speed trade in the sound (section 9.4);
- `p` at the top is 2.5, against 3.0 at C7;
- `p` at A0 is 1.96, under the 2.2 measured on any used hammer;
- `mu` in the bass is ten times under what Stulov's `alpha` gives at 1 mm;
- the strike point is 0.068 to 0.078 from C3 up (about 1/14), against 0.12 at C4.

Three of the misses in section 8.5 and 9.5 sit on this list: the bass brightening too steeply, the treble not
brightening, and the bass ff short at 8 to 13 kHz.

### L.2 The stiff string, inharmonicity and the losses

**What is known.**
- `f_n = n f0 sqrt(1 + B n^2)` (Fletcher 1964), `B` lowest near the bass break and rising about two orders of
  magnitude to the top (Conklin 1996; Rigaud, David and Daudet 2013).
- Losses: `sigma(f) = b1 + b2 beta^2` with `beta` the wavenumber. Bensa, Bilbao, Kronland-Martinet and Smith (2003
  [read]) give `b1` 0.25, 1.1 and 9.17 1/s and `b2` 7.5e-5, 2.7e-4 and 2.1e-3 m^2/s at C2, C4 and C7, and fitted
  across a grand: `b1 = 4.4e-3 f0 - 0.04`, `b2 = 1.0e-6 f0 + 1e-5`. In this model's units (`b3 = b2 / c^2`, `c` the
  wave speed) that is `b3` 2.9e-9 s at C2, 2.5e-9 at C4 and 1.2e-8 at C7. Their `b1` is one decay for a string that
  stands in for the whole unison, so it mixes the prompt sound and the aftersound.
- Listeners do not notice a note's overall decay time changed by -25% to +40% (Tolonen and Järveläinen, as
  summarised by Bank et al. 2003 [read]).
- Dispersion in waveguides: a cascade of allpass filters tuned to `B` (Rauhala and Välimäki 2006, a tunable
  design from closed formulas [abstract]). Bank et al. (2003) show an 18th-order dispersion filter for C2 [read].
  In modal synthesis dispersion costs nothing: each mode is placed at its own frequency.

**The cheap method.** One two-pole resonator, or one complex phasor, per mode, at `n f0 sqrt(1 + B n^2)` with its own
decay (Bank, Zambon and Fontana 2010 [read]). Their string costs 2 multiplies a mode a sample once free, 3 while
driven. Waveguides with a dispersion filter are cheaper, but their modes are not orthogonal, which rules out the
modal treatment of the longitudinal motion (Bank 2006, as argued in Bank et al. 2010 [read]).

**In `Piano.cpp` now.** This is what the model does, with one complex phasor per eigenmode and `B` fitted to the
recorded grand (section 9.1, rms 8%). B3 is 1.8e-9 at key 36, 1.9e-9 near C4 and 5.4e-9 near C7: close to Bensa's
values in the bass and the middle, half of theirs at the top. Nothing to change here. The losses after the fit
already ring as long as the recording does.

### L.3 Unisons, polarisations, two-stage decay and beats

**What is known.**
- Weinreich (1977; his KTH lecture pages [read]): in his example the prompt sound falls about 8 dB/s and the
  aftersound under a quarter of that, under 2 dB/s. In the same pages he also gives the second mechanism: a single
  string's vertical polarisation drives the bridge more, so it decays faster and leaves the horizontal one ringing.
  With mistuning under a threshold the strings lock to one frequency and the mistuning sets only the aftersound's
  level. In his worked example beats appear only above about 0.3 Hz of mistuning: 0.64 Hz beats, 0.22 and 0.06 Hz
  do not. 0.3 Hz is 2 cents at C4 and 4.7 cents at A2. The threshold depends on the coupling, so it differs by note
  and partial.
- A triplet struck together loses energy to the bridge about three times as fast as one string. Dephasing by
  mistuning gives the slow, uneven late decay (Hundley, Benioff and Martin 1978, as summarised by later reviews
  [abstract]).
- Tuners leave unisons slightly apart, varying from note to note at random (Kirk 1959, cited by Weinreich [read]).
  How far apart, in cents, I did not find in a source read here *(unverified: about 1 cent or less in a good
  tuning)*.
- Synthesis: Aramaki, Bensa, Daudet, Guillemain and Kronland-Martinet (2002) resynthesise two coupled strings from
  measured mode pairs [abstract]. Bank (2001 [read]) keeps one string model and adds a few second-order resonators,
  5 to 10, at the partials where beating and the double decay are audible. Each resonator's frequency, decay,
  amplitude and phase are set from analysis of the recording, not from physics. He reports that this raises quality
  "significantly" in informal listening. Rauhala's beating equalizer (2007 [abstract]) is a peak filter a partial
  whose gain is modulated.
- Bensa et al. (2003 [read]) show the beating of partials 1 to 6 at C2 reproduced "essentially perfectly" by two
  coupled waveguides.

**The cheap method.** Per partial, a pair (or triple) of exponentially decaying sinusoids, frequencies a fraction of a
hertz apart, each with its own decay and phase. Either physical (two or three strings coupled through the bridge's
admittance) or fitted per partial from the recording.

**In `Piano.cpp` now.** The physical version, done exactly: each partial's unison is diagonalised through the bridge
(`freeStrings`), and one horizontal mode a partial is added. The horizontal mode is not coupled to the vertical ones,
loses `sigma + 0.05 S Re(eps)`, and sits a hashed fraction of a cent away. The fitted DETUNE is 0.24 cents at A0, 1.0
at F#3, 1.35 at C5. At F#3 (185 Hz) 1 cent is 0.11 Hz, under Weinreich's threshold in his example, so the model
mostly locks. That fits what section 9.5 found: the recording swells and fades at 0.1 to 0.4 Hz from A2 to C4, the
model falls smoothly at 3 to 4 dB/s. Two gaps:
- the vertical and horizontal motions do not exchange energy. Weinreich's second mechanism, a polarisation that
  turns, is absent;
- the fit cannot see a beat slower than its windows. Its L and D terms average 1-3, 3-10 and 10-25 s, so a 0.2 Hz
  swell in partial 1 reads as a slope, and a larger detune costs more in S than it gains (section 9.5).

### L.4 Longitudinal vibration and phantom partials

**What is known.**
- Phantom partials sit at sums `f_m + f_n` of transverse partials, "even" ones near `2 f_n` and "odd" ones from
  adjacent parents (Conklin 1999, via Bank and Sujbert 2005 [read]). They are the forced response of the
  longitudinal motion, and the longitudinal modes its free response: one system (Bank and Sujbert 2005).
- The longitudinal fundamental is 16 to 20 times the transverse one (Conklin 1996, via Bank et al. 2010 [read]). In
  their G1 example the first longitudinal mode is near 690 Hz, the second near 1380 Hz.
- The longitudinal force grows with the square of the transverse amplitude. Etchenique, Collin and Moore (2015)
  confirmed it on a string driven at two frequencies [abstract]. Rokni, Neldner, Adkison and Moore (2017 [read])
  found that the soundboard and case alone, all strings damped, make sum-frequency partials, with the power at the
  sum frequency exactly proportional to the product of the two powers (slope 1.000 +/- 0.002). So part of the
  phantom power may come from the wood, by the same quadratic law.
- Perception: Bank and Sujbert hear the low notes' "metallic" character in the longitudinal part, and judge that the
  phantom partials help set the perceived pitch. The forced response matters more than the free [read].
- Levels: I found no number in a source read here *(unverified: in loud bass notes the phantoms run 10 to 30 dB under
  neighbouring normal partials, and fill the spectrum between them above about 1 kHz)*.

**The cheap method.** Bank, Zambon and Fontana (2010 [read]):
1. the tension's uniform part, `T(t) = pi^2 E S / (4 L^2) sum n^2 y_n^2`: one multiply-add a transverse mode;
2. one excitation for the odd longitudinal modes and one for the even, each a correlation of the vector of mode
   amplitudes with itself shifted (`sum n (k + n) y_n y_(k+n)`);
3. 2 to 10 longitudinal resonators, as resonant high-passes, for the modes the excitation reaches near or above their
   resonance;
4. only modes under a quarter of the rate enter the products, which keeps the sums from aliasing.

This was about a quarter of their model's arithmetic. Simionato and Fasciani (2024) add even phantoms at `2 f_n` with
squared amplitudes and odd ones from neighbouring pairs, directly in an additive synthesiser [read].

**In `Piano.cpp` now.** Nothing (section 8.5). There is a much cheaper route in this model *(my inference, not a
published method)*. After the blow every mode is a complex phasor `z_m p_m^t`. The product of two phasors is itself a
phasor, at `f_m + f_n`, decaying at `sigma_m + sigma_n`. So the quadratic sum-frequency terms can be added once at
`freeStrings` as extra eigenmodes, with amplitudes `g_k z_m z_n`, for the strongest pairs of the bass and middle. They
then cost one phasor each and nothing else. They grow with the square of the blow, so loud notes get more of them, as
they should. What it misses: the longitudinal resonances' formant shape `g_k`, which needs a few numbers a key, and
the phantoms made during the blow.

### L.5 Soundboard and bridge

**What is known.**
- The bridge's impedance is about 10^3 kg/s from 100 to 1000 Hz, falling about 5 dB an octave to about 160 kg/s at
  10 kHz. A string's characteristic impedance is about 10 kg/s in the bass and 5 in the treble, a hundredth of the
  bridge's (Giordano 1998 and Askenfelt 2006, as summarised by Ege and Boutillon [read]).
- Modes (Ege and Boutillon, an upright's board in playing condition, 300 to 2500 Hz [read]):
  - the 21 lowest modes are about 22 Hz apart, as on a small grand (22.3 Hz) and another upright (24.8 Hz);
  - the loss factor is about 2% (1 to 3%), except for the four lowest modes, which lose more through the rim;
  - up to 1.1 kHz the board behaves as a homogeneous isotropic plate with clamped edges;
  - above 1.1 kHz the ribs confine the waves (Berthaut, Ichchou and Jézéquel 2003) and the mode density falls. They
    give 0.05 down to 0.01 modes/Hz.

  A loss factor of 2% is a decay rate of `pi eta f`: a T60 of 0.55 s at 200 Hz, 0.11 s at 1 kHz, 37 ms at 3 kHz.
- Trévisan, Ege and Laulagnet (2017) model a ribbed board by its modes to 3 kHz and show that where the strings
  meet the bridge changes the radiated power [abstract].
- The board is a linear system: shaking it in playing condition shows a response that is essentially linear (Ege and
  Boutillon [read]), apart from the weak sum-frequency terms of L.4.
- How long a filter it takes: 1000 to 2000 FIR taps at 44.1 kHz for the board's tone, and "tens of thousands" to
  reproduce the knock of the middle and high notes (Bank et al. 2010 [read]). A multirate board of about 100
  operations a sample matched a 2000-tap FIR, except that "the attack of high notes sounds sharper", because the
  response above 2.2 kHz had been cut short (Bank et al. 2003 [read]).

**The cheap method.**
- Treat the board as radiation only, the impedance's effect folded into the strings' frequencies and decays (Bank
  et al. 2010 [read]).
- Then either:
  - a partitioned FFT convolution with a measured response (four 20000-tap convolutions cost a quarter of their whole
    string model);
  - or a parallel bank of second-order sections with fixed, logarithmically spaced poles, whose numerators are fitted
    by least squares to a measured response (Bank 2007). 100 sections, order 200, follow the long-ringing modes.
    It is the same structure as the strings, a "fully modal" piano.
- Feedback delay networks give the board's density for little cost, and suit the high notes, where the knock matters
  most (Bank et al. 2003 [read]), but their modes cannot be set one by one.
- One board for all notes: it is linear, so it runs once on the sum of the bridge forces, per region of the bridge
  if the regions differ.

**In `Piano.cpp` now.** Each note carries its own board:
- the radiation's 100 Hz high-pass;
- 12 modes from 52 to 815 Hz with Q 6 to 30, a loss factor of 3% to 17%. They are 30 to 130 Hz apart, against about
  22 Hz in the literature, and lose more;
- five case modes (82 Hz to 3.4 kHz);
- three all-passes of 1.1 to 3.1 ms, which spread the attack over about 6 ms.

Nothing above 815 Hz rings longer than a few milliseconds. That is the "too short above 2.2 kHz" case that Bank et
al. (2003) heard as a sharp attack in the high notes. The board is linear and the same for every note but its
`BOARD` drive. It could move to the track (as `Soundboard.h` already does for the sympathetic strings), run once on
the sum of the notes, and afford ten times as many modes for less than it costs now with 16 voices.

### L.6 Modal piano synthesis, and the commercial modelled pianos

**What is known.** Bank, Zambon and Fontana (2010 [read]) is the full real-time modal piano:
- a modal string with the hammer solved against it;
- a secondary bank of resonators for beating, the double decay and the pedal;
- longitudinal modes as in L.4;
- a measured board by FFT convolution.

10000 resonators and four 20000-tap convolutions ran at full polyphony at 30% of a 2.4 GHz laptop core of 2009. The
cost was transverse modes 40%, the hammer 5%, the secondary resonators 30% and the longitudinal part 25%. Dampers
were only a faster decay, and a physical damper was left as future work. Bank and Chabassier's review (2019) covers
the field from the full finite-difference grand of Chabassier, Chaigne and Joly (2013, 2014) down to real-time models
[memory: not read, the server refused]. The full model includes the string's geometric nonlinearity, the precursor
and the phantom partials, and the board's modes in the transient [abstract].

**The commercial ones, as described in public.** A software piano by physical model came out in 2006, and the first
digital piano by physical model in 2009 (Bank et al. 2010 [read]). Section 1.8 has what the software one's maker
says in public. Renault, Mignot and Roebel (2022 [read]) used that software piano, which they describe as relying on
modal synthesis (citing Bank and Chabassier 2019), as the physical-model reference in a listening test. It was rated
better than their own differentiable model. Nothing public gives the equations of either product.

**In `Piano.cpp` now.** The same family as Bank et al. 2010, with two differences. The unison is diagonalised exactly
instead of a secondary bank (better). The board is twelve modes per note instead of a measured response (much
poorer, L.5).

### L.7 Sympathetic resonance and the pedal

**What is known.**
- With the pedal down the residual (everything but the struck note's partials) grows. Zambon, Lehtonen and Bank
  (2008 [read]) fit a bank of second-order resonators to the measured response of the board with the strings free,
  minus the board alone:
  - about 2500 poles found by frequency-zoomed ARMA in 104 bands, pruned to the ones that ring long enough;
  - when no measurement exists, 4 to 32 partials a key from the modal string, 700 to 1200 resonators up to 10 kHz;
  - the pedal's effect matters most in the low and middle range.
- Lehtonen, Penttinen, Rauhala and Välimäki (2007 *(title and finding unverified: Analysis and modeling of piano
  sustain-pedal effects, JASA)*) use a reverberator of 12 simplified string models for the lowest tones, as Zambon et
  al. (2008) describe it [read].
- Bank et al. (2010 [read]) feed the struck strings' summed output to every key's secondary resonators, one way only,
  so the system is stable for any coupling, with 8 regions of the keyboard and an 8 x 8 gain matrix (64
  multiply-adds).
- Stulov, Välimäki and Lehtonen (2012) model part pedalling: in the bass the damper's limit on the string's amplitude
  moves energy from low partials to high ones [abstract].

**The cheap method.** One-way coupling into per-key resonator banks, by region, as above.

**In `Piano.cpp` now.** The track's `Soundboard.h`: every other key's fundamental, second and third partials, tuned to
the stretch, fed one way from the sum of the notes (section 8.1). The method agrees with the literature. It has fewer
partials (3 against 4 to 32 a key) and one region, not 8.

### L.8 Damper, release, key and action noise

**What is known.**
- In a staccato C4 the damper landed about 80 ms after the hammer hit, because the key came up that soon (Askenfelt,
  section 1.6).
- Damping is a contact. The felt limits the string's amplitude where it touches, and in the bass that moves energy to
  higher partials while it damps (Stulov, Välimäki and Lehtonen 2012 [abstract]). Patent literature describes the
  release as a short, slightly distorted burst when the damper meets the moving string [abstract].
- The key bottom's thump. The key hits the key bed after the hammer at p, at the same time at mf, before it at f, by
  up to about 20 ms; pp to ff spans 33 dB at C4 (Askenfelt, KTH lecture pages [read]). Musicians can tell a tone with
  the key-bottom sound from one without. A finger-key noise comes 20 to 30 ms before the tone in a struck touch
  (Goebl, Bresin and Fujinaga 2014, citing Askenfelt 1994 [abstract]). The thump excites the key bed, partly the
  board and the frame, and is "a strong contributor" to the tone's character (Askenfelt [read]).
- Bass dampers stop the note more slowly than treble ones and leave a residue *(unverified: from about 0.2 s in the
  treble to about 1 s in the low bass)*.

**The cheap method.** Every published real-time model damps by raising the modes' losses (Bank et al. 2010 [read]).
Release noise and the thump are recorded or shaped noise bursts added at the right time *(the literature I read
gives no cheaper physical model)*.

**In `Piano.cpp` now.** The damper lands after 8 to 30 ms (DAMPER_MS) and multiplies every mode's loss at once, the
high partials most, the horizontal modes less (the bass's residue). There is no release sound, and the damper does
not move energy upward. The key bed's thump is `0.02 vh^2` into the case modes at the first sample of the blow, at
every dynamic. In the literature it comes after the string's blow at p and before it at f.
THE PEDALS (9.13) since: the damper's loss is fitted by key and grows slower with the swing, and the key's return
sends one impulse into the case at SECOND GRAND's release noise's bands.

### L.9 The top octave and the knock

**What is known.**
- No dampers on the top octave and a half (section 1.6; the model's cut is key 90).
- The hammer-string "attack thump" is most audible in the treble and cannot be changed by touch apart from the
  hammer's speed (Goebl, Bresin and Fujinaga 2014, after Askenfelt 1994 [abstract]).
- The knock is the board's dense, short response to the hammer's force pulse (L.5). Reproducing it takes
  tens of thousands of taps of measured board response, and a response cut short makes the high notes too sharp
  (Bank et al. 2003 and 2010 [read]).
- The recorded grand puts its knock at A7 +7 dB over the strings (section 9.1), and the top octave's decay in the
  first second at half of what the short samples gave.

**The cheap method.** Feed the hammer force (or its derivative) of the high notes into the board's response, which
has to be dense and long enough above 2 kHz (L.5).

**In `Piano.cpp` now.** The knock is five case modes fixed at 82, 230, 640, 1580 and 3400 Hz, tilted by KNOCK_TILT and
driven by `F (F / F_loud)^0.5`. That shape is the same at every key. It puts energy at 82 and 230 Hz under notes that
have none there: the treble's 60 to 205 Hz bands are 6 to 14 dB too loud (section 9.5), and the knock at A7 and C8 reads
+16 and +22 dB against +7.

### L.10 Tuning stretch

**What is known.** Railsback (1938) measured the stretch. A model with the right `B` can compute it by matching
partials as a tuner does. Hinrichsen (2012 [abstract]) tunes by minimising the entropy of the summed spectra and
reproduces both the stretch curve and the irregular note-to-note deviations of a good aural tuning. Rigaud, David
and Daudet (2013) give a parametric model of `B` and the tuning together.

**The cheap method.** Offline, once: an 88-entry table.

**In `Piano.cpp` now.** `stretchCents` matches the upper note's m-th partial to the lower's 2m-th, `m` from 600 Hz
over the pitch. The recorded grand is stretched more at both ends: about +40 cents at A7 and C8, where the model is
8 to 16 cents short (section 9.5). Either fit the table to the 24 measured keys, or tune by entropy over the model's
own partials.

### L.11 Loudness, and velocity to hammer speed

**What is known.**
- Hammer speed about 0.5 to 5 m/s from pp to ff (Askenfelt and Jansson, section 9.4). pp to ff spans about 33 dB
  at C4 in their key-bottom measurements (KTH lecture pages [read]).
- On reproducing pianos the hammer's speed follows the MIDI velocity about logarithmically, and saturates near
  velocity 85 to 100 depending on the register (Goebl and Bresin 2003 [abstract]).
- The brightening with loudness comes from the felt, not from a filter (section 1.1).

**The cheap method.** A per-key table of speed against velocity, logarithmic.

**In `Piano.cpp` now.** This is what `hammerSpeed` does, through SPEED_PP, SPEED_MF and SPEED_FF (section 9.4). The
fitted speeds (0.2 to 4.7 m/s) agree with Askenfelt and Jansson.

### L.12 Parameter estimation and machine learning

**What is known.**
- **Frequencies do not fit by gradient through a spectral loss.** Turian and Henry (2020 [read]) tested whether
  common audio distances point the right way in pitch between two sinusoids. Most score near chance. The
  multi-scale spectral loss (MSS) is best: 77% with analytic gradients, 98% at a 600-cent step. Its gradient is
  bumpy at fine scale, and its level gradient pushes the level down even when the estimate is too quiet. Hayes,
  Saitis and Fazekas (2022 [abstract]) show that the loss surface of a sinusoid's frequency is full of local minima,
  and fit a complex surrogate instead. Torres, Peeters and Richard (2024 [abstract]) propose a spectral loss from
  optimal transport, which measures how far energy must move in frequency.
- **The differentiable pianos keep frequencies out of the spectral loss.**
  - Renault, Mignot and Roebel (2022 [read]), a polyphonic DDSP piano. Its inharmonicity follows an explicit model
    and its detuning a small network. The weights that set the partials' frequencies are frozen in the first phase
    of training because "the correct placement of partials in frequency is decisive for training stability". They
    are fine-tuned later with an L1 pull toward their start. The loss is an MSS of linear and log magnitudes at FFT
    sizes 64 to 2048. A learned inharmonicity network did worse than the explicit model. In the listening test the
    physical model (L.6) still sounded better.
  - Simionato, Fasciani and Holm (2024 [read]) learn `B` with a separate loss on the first partial's frequency
    against a pitch tracker, in a first stage. Then they learn decays (`b1`, `b3` and a per-partial scale),
    amplitudes and one detuning with MSS and RMS losses. They model no attack, noise or release. Their errors grow
    above the ninth partial.
  - Simionato and Fasciani (2024 preprint, 2025 journal [read]) add a transient network and a noise filter. A
    listening test with 20 people still separates the model from the recordings, and the attack is its main
    weakness. Predicting phases made training diverge.
- **Derivative-free and staged fitting.** Gabrielli et al. (2019 [abstract]) start a physical model's parameters
  from a network's estimate and refine them by optimisation. I found no published Bayesian optimisation of a piano
  model. CMA-ES (Hansen) is what this repository uses (section 9.2).
- **What a loss must weigh.** Decay times within -25% / +40% are not heard (L.2). The attack's first tens of
  milliseconds and the top two octaves weigh far more with the ear than their share of an STFT (section 9.6).

**The cheap method for this model.** Measure what can be measured directly: `f0`, `B`, the stretch and, per partial,
the beat rate, beat depth and the two decay rates. Fit those by analysis, as Bensa et al. (2003) did for `b1` and
`b2`, and as Aramaki et al. (2002) and Bank (2001) did for mode pairs. Leave the CMA-ES the parameters that act on
levels and spectra: felt, mass, speed, strike point, knock and board. Score the beats with a loss on each partial's
envelope over the whole ring, not on window averages.

**In `tools/piano_fit.mjs` / `tools/piano_fit.cpp` now.** CMA-ES on `S + L/2 + D/2 + A/4` (section 9.2). `B` and the tuning are already fixed
from the survey, as the literature advises. The detune is fitted through S, L and D, which cannot see a 0.2 Hz beat
(L.3). The loss averages windows of 1 to 15 s, so beats, swells and the aftersound's onset are invisible to it.

### L.13 The ten changes most likely to make it sound real, ranked

Ranked by how much of what a listener hears they should move, against what the fit and section 9 say is wrong.
None is built.

1. **Beats and the aftersound in the middle register.**
   - Couple each partial's horizontal mode to the vertical ones through a small off-diagonal admittance, so energy
     turns between the polarisations (Weinreich 1977).
   - Let the fit see beats: either a per-partial envelope loss over 0 to 20 s, or per-partial mode pairs measured
     from the recording (Aramaki et al. 2002; Bank 2001), with detune and coupling inverted from them.
   - Section 9.5's largest audible miss: the recording swells at 0.1 to 0.4 Hz from A2 to C4, the model falls
     smoothly.
2. **A dense, longer soundboard, shared by the track.** About one mode per 20 Hz to 1 kHz at a loss factor near 2%,
   then a decaying dense tail to a few kHz lasting 50 to 300 ms. Either a fixed-pole parallel filter (Bank 2007;
   Bank et al. 2010) or a feedback delay network for the top (Bank et al. 2003). Run once per track on the sum of
   the notes. Sources: Ege and Boutillon; Giordano 1998; Bank et al. 2003 and 2010. It addresses the treble's sharp
   attack and what section 8.6 calls "a tick or a click".
3. **The knock as the board's response to the hammer, not as five fixed case modes.** It removes the 82 and 230 Hz
   energy under treble notes (section 9.5: +6 to +14 dB at 60 to 205 Hz) and makes the knock's spectrum follow the
   key (Bank et al. 2003 and 2010; Goebl, Bresin and Fujinaga 2014).
4. **Stulov's hysteretic felt, with the literature's hammers as priors.** Stulov's one-pole memory, or at least
   `mu` growing as `1/c`. Masses falling from bass to treble (4.9, 2.97 and 2.2 g heads at C2, C4 and C7). `p` up to
   3 at the top. A strike point near 1/8 in the middle. All held near the literature by the fit's prior. Sources:
   Stulov 1995 and 2005; Chaigne and Askenfelt 1994; Giordano and Winans 2000. It addresses three misses at once:
   the bass brightening too steeply, the treble not brightening, and the bass ff short at 8 to 13 kHz.
5. **Phantom partials as product phasors.** Add `z_m z_n` eigenmodes for the strongest pairs at the end of the
   blow, scaled per key (my inference from the modal form, after Bank et al. 2010; Bank and Sujbert 2005; Conklin
   1999; levels to be checked against the recording, Etchenique et al. 2015 and Rokni et al. 2017 for the square
   law). It gives the bass its metallic character at ff for almost no cost.
6. **A fit that hears what the ear hears.** Fix frequencies from analysis, never through the spectral loss (Turian and
   Henry 2020; Hayes et al. 2022; Renault et al. 2022). Add per-partial envelopes (1). Weight the first 50 ms and the
   top two octaves more. Relax decay errors inside -25% / +40% (Tolonen and Järveläinen). With the faster fit, run
   several restarts and candidate structures (1 to 5) against the same held-out keys.
7. **The key bed's thump timed by the dynamic.** After the blow at pp by up to about 20 ms, with it at mf, before it
   at ff (Askenfelt and Jansson). Optionally a finger-key noise 20 to 30 ms ahead at a struck touch (Goebl et al.
   2014). It costs a delay line.
8. **A damper that sounds.** A short release noise, and in the bass a brief shift of energy upward as the felt limits
   the string (Stulov, Välimäki and Lehtonen 2012), instead of a pure rise in loss. The landing time should follow
   the key's release speed.
9. **The stretch fitted to the recording, or tuned by entropy.** The top is 8 to 16 cents short at A7 and C8
   (Railsback 1938; Hinrichsen 2012; Rigaud, David and Daudet 2013). An 88-entry table, no cost.
10. **Sympathetic resonance in regions, with more partials.** 4 to 32 partials a key, not 3, and a small region
    matrix, so a bass chord rings the bass strings more than the treble (Zambon, Lehtonen and Bank 2008; Bank et al.
    2010). The cost is per track, and grows with the partials kept.

Items 1, 4 and 6 change only `Piano.cpp`'s tables and `freeStrings` and the fit. Items 2, 3 and 10 move work from
the voice to the track.

### L.14 Sources for this section

Marked as at the top: [read], [abstract], [memory].

- Aramaki, M., Bensa, J., Daudet, L., Guillemain, P. and Kronland-Martinet, R. "Resynthesis of coupled piano string
  vibrations based on physical modeling", Journal of New Music Research 30 (2002). [abstract]
- Askenfelt, A. and Jansson, E. V., the KTH lecture pages on the piano action: contact, the pianist, the key bottom.
  [read]
- Bank, B. "Accurate and efficient modeling of beating and two-stage decay for string instrument synthesis", MOSART
  workshop (2001). [read]
- Bank, B., Avanzini, F., Borin, G., De Poli, G., Fontana, F. and Rocchesso, D. "Physically informed
  signal-processing methods for piano sound synthesis: a research overview", EURASIP JASP (2003). [read]
- Bank, B. "Direct design of parallel second-order filters for instrument body modeling", ICMC (2007). [abstract,
  via Bank et al. 2010]
- Bank, B. and Sujbert, L. "Generation of longitudinal vibrations in piano strings: from physics to sound synthesis",
  JASA 117 (2005). [read]
- Bank, B., Zambon, S. and Fontana, F. "A modal-based real-time piano synthesizer", IEEE TASLP 18 (2010). [read]
- Bank, B. and Chabassier, J. "Model-based digital pianos: from physics to sound synthesis", IEEE Signal Processing
  Magazine 36 (2019). [memory: the open copies refused the fetch]
- Bensa, J., Bilbao, S., Kronland-Martinet, R. and Smith, J. O. "The simulation of piano string vibration: from
  physical models to finite difference schemes and digital waveguides", JASA 114 (2003). [read]
- Berthaut, J., Ichchou, M. N. and Jézéquel, L. on the ribbed soundboard as waveguides (2003). [abstract, via Ege and
  Boutillon]
- Chabassier, J., Chaigne, A. and Joly, P. "Modeling and simulation of a grand piano", JASA 134 (2013); "Time domain
  simulation of a piano. Part 1: model description", ESAIM M2AN 48 (2014). Chabassier, J., Duruflé, M. and Joly, P.
  "Part 2: numerical aspects", ESAIM M2AN 50 (2016). [abstract]
- Chaigne, A. and Askenfelt, A. "Numerical simulations of piano strings" I and II, JASA 95 (1994). [their hammer
  table read as reproduced in Bank et al. 2003]
- Conklin, H. A. "Design and tone in the mechanoacoustic piano" III (1996); "Generation of partials due to nonlinear
  mixing in a stringed instrument" (1999). [abstract, via Bank and Sujbert 2005]
- Ege, K. and Boutillon, X. "Vibrational and acoustical characteristics of the piano soundboard" (2010, arXiv
  1212.3068). [read]
- Etchenique, N., Collin, S. R. and Moore, T. R. "Coupling of transverse and longitudinal waves in piano strings",
  JASA 137 (2015). [abstract]
- Gabrielli, L. and others, a multi-stage algorithm for acoustic physical model parameter estimation, IEEE TASLP
  (2019). [abstract]
- Giordano, N. "Mechanical impedance of a piano soundboard", JASA 103 (1998). [abstract, via Ege and Boutillon]
- Giordano, N. and Winans, J. P. "Piano hammers and their compression characteristics: does a power law make
  sense?", JASA 107 (2000). [abstract]
- Goebl, W. and Bresin, R. "Measurement and reproduction accuracy of computer-controlled grand pianos", SMAC (2003).
  [abstract]
- Goebl, W., Bresin, R. and Fujinaga, I. "Perception of touch quality in piano tones", JASA 136 (2014). [abstract]
- Hayes, B., Saitis, C. and Fazekas, G. "Sinusoidal frequency estimation by gradient descent", arXiv 2210.14476
  (2022). [abstract]
- Hinrichsen, H. "Entropy-based tuning of musical instruments", Revista Brasileira de Ensino de Física 34 (2012).
  [abstract]
- Hundley, T. C., Benioff, H. and Martin, D. W. "Factors contributing to the multiple rate of piano tone decay", JASA
  64 (1978). [abstract, via a later review]
- Lehtonen, H.-M., Penttinen, H., Rauhala, J. and Välimäki, V. "Analysis and modeling of piano sustain-pedal effects",
  JASA 122 (2007). [memory]
- Rauhala, J. and Välimäki, V. "Tunable dispersion filter design for piano synthesis", IEEE Signal Processing Letters
  13 (2006). [abstract]
- Rauhala, J. "The beating equalizer and its application to the synthesis and modification of piano tones", DAFx
  (2007). [abstract]
- Renault, L., Mignot, R. and Roebel, A. "Differentiable piano model for MIDI-to-audio performance synthesis", DAFx
  (2022). [read]
- Rokni, E., Neldner, L. M., Adkison, C. and Moore, T. R. "The production of phantom partials due to nonlinearities in
  the structural components of the piano", JASA Express Letters 142 (2017). [read]
- Simionato, R., Fasciani, S. and Holm, S. "Physics-informed differentiable method for piano modeling", Frontiers in
  Signal Processing (2024). [read]
- Simionato, R. and Fasciani, S. "Sines, transient, noise neural modeling of piano notes", arXiv 2409.06513 (2024),
  Frontiers in Signal Processing (2025). [read]
- Smith, J. O. Physical Audio Signal Processing, the pages on the hammer's hysteresis. [read] Smith, J. O. and Van
  Duyne, S. A. "Commuted piano synthesis", ICMC (1995). [abstract, via Bank et al. 2010]
- Stulov, A. "Hysteretic model of the grand piano hammer felt", JASA 97 (1995); "Experimental and computational
  studies of piano hammers", Acta Acustica 91 (2005). [abstract] Stulov, A. and Kartofelev, D. "Piano hammer-string
  interaction: the influence of the elastic parameters of bass hammers on the contact time duration", Acoustics High
  Tatras (2009). [read]
- Stulov, A., Välimäki, V. and Lehtonen, H.-M. "Modeling of the part-pedaling effect in the piano" (2012). [abstract]
- Tolonen, T. and Järveläinen, H. "Perceptual study of decay parameters in plucked string synthesis", AES 109th
  Convention (2000). [abstract, via Bank et al. 2003]
- Torres, B., Peeters, G. and Richard, G. "Unsupervised harmonic parameter estimation using differentiable DSP and
  spectral optimal transport", ICASSP (2024). [abstract]
- Trévisan, B., Ege, K. and Laulagnet, B. "A modal approach to piano soundboard vibroacoustic behavior", JASA 141
  (2017). [abstract]
- Turian, J. and Henry, M. "I'm sorry for your loss: spectrally-based audio distances are bad at pitch", arXiv
  2012.04572 (2020). [read]
- Weinreich, G. "Coupled piano strings", JASA 62 (1977), and his KTH lecture pages. [lecture pages read]
- Zambon, S., Lehtonen, H.-M. and Bank, B. "Simulation of piano sustain-pedal effect by parallel second-order
  filters", DAFx (2008). [read] Zambon, S., Bank, B. and others, "Expressive physical modeling of keyboard
  instruments: from theory to implementation", AES 134th Convention e-Brief (2013). [memory: title only]

## Grand 3 treble voicing · December 2026

The live Grand 3 model interpolates six corrections every three semitones above A4. Hammer hardness, strike position, soundboard coupling and decay change the physical settings. Two more gains adjust the second and third partials at the bridge throughout contact and free vibration. The existing pitch and unison tables stay in place. The same settings apply to Grand 3 with Player off. Other profiles use the original path.

The Bach targets come from Kimiko Ishizaka's [Open Well-Tempered Clavier](https://archive.org/details/bach-well-tempered-clavier-book-1), BWV 846, 848, 850 and 860. A spectral flux detector identified 381 candidate attacks after screening. For each pitch group, compare the second and third partial energies relative to the fundamental, subtracting the preceding spectrum and giving each piece a separate median. Room sound, neighboring notes and unknown velocity limit this comparison. A first attempt favored the preludes too strongly and performed worse on [Open Goldberg](https://archive.org/details/cassetteur-open-goldberg-v1) Variation 5. The revision gives repeated pitches less influence and penalizes large changes to the existing sound. BWV 866 served as a fresh check.

Alexander Holm's [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3) Yamaha C5 recordings are [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The analysis uses the original 44.1 kHz WAVs, velocity layers 6, 9 and 12, C5 to C8 in minor thirds. The fit compares normalized spectral energy in the first 40 ms and the fundamental 300 ms later. From C6 upward only Yamaha notes provide targets. The engine contains fitted coefficients. No recording is embedded.

Mean absolute differences in dB, measured again through the rebuilt WASM engine, are below. The Bach numbers compare smoothed pitch groups. The Yamaha numbers compare individual keys and velocities. These are feature errors, not ratings of perceived realism.

| Comparison | Before | Fitted |
|---|---:|---:|
| Four Bach preludes | 5.625 | 4.488 |
| Goldberg Variation 5, development check | 2.009 | 2.119 |
| BWV 866, separate check | 3.773 | 3.739 |
| Yamaha C6–C8 second partial | 12.008 | 7.065 |
| Yamaha C6–C8 third partial where measurable | 13.239 | 7.316 |
| Yamaha C6–C8 low attack energy | 4.828 | 3.503 |
| Yamaha C6–C8 fundamental decay | 9.491 | 7.294 |

To reproduce, use Python with NumPy, SciPy and SoundFile. Put the original FLACs listed in tools/model_lab/piano_references.json under ~/Library/Caches/Stellate/Bach and the unretuned Yamaha WAVs directly under ~/Library/Caches/Stellate/Yamaha. The saved grand3_baseline.npz contains only measured features from the pre-fit engine and its eight parameter perturbations. To establish a new baseline run the probe against an uncorrected build with sweep as its second argument, then pass the resulting directory in place of baseline. Each strike gets a fresh engine.

```sh
mkdir -p /tmp/grand3-check
node tools/model_lab/grand3_probe.mjs /tmp/grand3-check
python tools/model_lab/fit_grand3.py baseline /tmp/grand3-check
python tools/model_lab/fit_grand3.py baseline
```

### The microphones

In Sound & Mix, a track whose sound is a model shows the instrument, what
plays it and two microphones, L and R. Off is the bench view. Dragging
either letter, or its arrow keys (Shift for single steps), turns the pair on.
OPEN shows it large, with a view from the side for the distance, the pickup
pattern and the model's settings. Coincident positions give the same
pickup in both channels.

The patch stores micPair (0 off, 1 on), micLX, micLY, micRX, micRY,
micHeight (0–100), and micPattern (0 omni, 1 cardioid, 2 figure eight).
X and Y run across and down the drawing: on a piano, bass to treble and
tail to keyboard. Height spans 12 cm to 1.02 m. The size of every instrument
and its two sources, the attack and the body, are in src/stellate88/CaptureTable.h,
written by tools/model_shapes.mjs from the drawings (ui/kit/model-shapes.js),
so a letter in the picture is where the engine has the microphone. On instruments
with a bar, string or pipe a key, the sources move with the key.
Moving a mic changes path delay, attenuation and pickup angle. The
delay line holds 512 samples, 3.6 m of air at 48 kHz. The common sympathetic bank
is driven before pickup, then captured along with pedal noise. The fixed
bench reflections are bypassed in this view. The mic pair does not feed
the NEURON modulation matrix. With matrix processing or ring modulation
the key uses the processed body alone to keep the dry action from leaking.

Other single-copy physical operators approximate attack and body with
two frequency bands. Both microphones face the drawing, so a brass bell is
heard from beside it, not from in front. This is a near-field
approximation. It does not simulate walls or a full room impulse response.
