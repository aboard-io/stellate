# WIND: a saxophone and brass, simulated

The WIND and BRASS models simulate how a player drives a column of air. Use this study to trace a playing problem back to the bore, the exciter or the gesture.

| Question | Sections |
| --- | --- |
| How do reeds and lips sustain a note? | 1–2, the original PHYS models and the acoustics |
| What should a player hear? | 3–5, numerical targets, playing tests and measurement method |
| How did saxophone and brass change? | 6–10, the first builds and reviews |
| Which other winds use this approach? | 11–13 and 18, flutes, reeds, organs and additional instruments |
| How do I compare a whole preset? | 14–17, [fitting](FIT.md), audible faults, register changes and sections |
| Why does a note click, bend or start late? | 19–21, tonguing, breath, key changes and low brass |

**Measured** values come from [wind_measure.mjs](../tools/wind_measure.mjs), using `ui/samples.wav` or presets rendered through WebAssembly. Its checks are in [wind_measure.test.mjs](../tests/wind_measure.test.mjs). **Cited** values come from the named literature. **Direction** marks an early target still awaiting a source or measurement. The source list flags bibliographic details that need checking.

## 1. What exists: `src/stellate88/Wind.cpp`

The original [Wind.cpp](../src/stellate88/Wind.cpp) baseline uses two PHYS models, REED and JET, listed in `Kinds.cpp` under `PHYS_MODELS`. Both are the
Cook / STK style of waveguide instrument, one delay line and a memoryless nonlinearity. The breath is the operator's
envelope times BREATH (`pos`) times velocity, smoothed by a one-pole (0.002 a sample). NOISE (`snap`) multiplies the
breath by white noise. The other operators' sum `pm` is added into the bore.

**REED, what it models.** A single delay line `len = per * 0.5 - 1.5` samples, read with linear interpolation. At the
far end the wave is averaged with the previous sample (a two-point low-pass), passed through a one-pole low-pass set
by DAMP, and reflected with gain -0.95. At the reed, the pressure difference `pd = -0.95 lp - breath` picks a
reflection from a straight-line "reed table", `clip(0.7 + slope * pd, -1, 1)` (the STK ReedTable: offset 0.7, slope
set by REED, `posY`), and the new wave is `breath + pd * reed`. A DC blocker follows.

**REED, measured** (`--preset "REED PIPE"`, key 60 unless said):

| what | measured | what a saxophone needs |
|---|---|---|
| harmonics | odd only: the even ones 58 dB under the first (key 56) | all harmonics (a cone) |
| centroid against level | falls, -0.3 to -0.8 harmonics a 10 dB | rises with level |
| threshold | none: BREATH 0 plays at -24.8 dBFS, BREATH 70 at -22.8 | silence and air under a threshold pressure |
| level against breath | 2 dB over BREATH 0..70, 1 dB over a pressure ramp 0.2..1 | tens of dB from threshold to forte |
| choke | BREATH 100 chokes after 70 ms (-43 dBFS) | a gradual pinch as the embouchure tightens |
| tuning | 260.2 Hz for 261.63 (-9.5 cents), 206.7 for 207.65 (-7.8 cents) | within a few cents (the loop filters' delay is not taken off, as JET does) |
| noise | NHR -58 to -64 dB, the noise multiplies the breath | turbulent noise proportional to flow, -20 to -45 dB (TARGETS) |
| attack | 85 ms 10-90 % at velocity 100 | articulated attacks of tens of ms, tongued (TARGETS) |

So against THE DIRECTION:

- **The bore is a cylinder, not a cone.** One delay of half a period with an inverting reflection: the round trip is
  half the period and only odd harmonics come back. This is a clarinet. There is no conical junction, no missing-apex
  inertance, no mouthpiece volume.
- **The reed does not beat in any physical sense.** It is a memoryless line clipped at plus and minus one. There is no
  mass, no spring, no reed resonance, no Bernoulli flow, no lay to beat against, no reed-induced flow. The clip at 1
  is the nearest thing to closure.
- **Losses are not viscothermal.** A fixed two-point average and a one-pole set by DAMP, not a loss rising as the square
  root of frequency with the bore's radius.
- **No tone holes, no lattice cutoff, no register key, no bell.** The output is the bore pressure at the reed with its
  DC taken off: no radiation high-pass, so the spectrum is the internal one.
- **No player.** Noise multiplies the breath rather than following the flow. No tonguing (the attack is the operator's
  envelope), no jaw vibrato (the presets' vibrato is an LFO on pitch alone), no scoop, no growl, no vocal tract, no
  register jumps.
- **No lip valve for brass and no nonlinear propagation.** Nothing in the engine models an outward-striking valve or
  wave steepening. The brass presets are samples (TRUMPET, TROMBONE, FRENCH HORN, TUBA), FM (FM TRUMPET, FM BRASS, the
  FM6 brasses), a shaper (SHAPED BRASS) or subtractive (POLY BRASS).
- What it does have that carries over: a waveguide in the operator's memory (`memLen` 4096 floats: a bore of up to
  4092 samples, enough for a 12 Hz round trip at 48 kHz), the BREATH, REED and NOISE fields routed like any operator's
  X, Y and Z, velocity, the envelope as breath, and JET's practice of taking its filters' phase delay off the line
  (`lpDelay`, `dcDelay`), which REED should share.

**JET** is a flute: a bore of a wave and a half, a jet delay of 0.30 to 0.34 of it, and the cubic `pd (pd^2 - 1)`.
It is outside this work.

**The sample presets.** TENOR SAX PLAYED and ALTO SAX PLAYED (commit e4d51e0a, now in `ui/spl/presets/patches/woodwind.spl`) are
one recorded note per region, with an LFO on pitch (vibrato, delayed 420 ms) and velocity routed to cutoff, drive and
a buzz oscillator's level. What they measure as (part 5): their brightness rises with velocity through the filter
(TENOR SAX PLAYED key 49: +6.9 harmonics a 10 dB, r 0.98) but every harmonic grows more slowly than the first
(slopes 0.3 to 0.9), the vibrato is in pitch alone (4.3 Hz, 21 cents peak to peak; brightness and level do not move),
and the pitch does not move with level.

---

## 2. The theory

### 2.1 The family: an exciter on a resonator

McIntyre, Schumacher and Woodhouse (1983) put reed, bow and jet instruments in one form: a linear resonator,
described by its reflection function r(t) (the bore's response to an impulse at its input, the inverse Fourier
transform of the input reflection coefficient), driven by a memoryless (or nearly so) nonlinearity at its input. In
waves at the input, with p = p+ + p- and u Z_c = p+ - p-:

    p-(t) = (r * p)(t) = ∫ r(t') [p+(t - t') + p-(t - t')] dt'      (the bore: what comes back)
    u(t) = F(p_mouth - p(t))                                         (the valve: flow from the pressure across it)

Each sample, the incoming wave p_h = (r * p)(t) is known before the valve is solved, and the valve equation
`u = F(Δp)`, `p = p_h + Z_c u`, is solved for p (a root of one equation in one unknown). This is the structure to build:
everything else is what F is (the reed, the lips) and what r is (the cone, the tone holes, the cylinder and bell).

Schumacher (1981) made this work for the clarinet ab initio: the measured reflection function of the bore, the
quasi-static reed of Backus, and the time-domain convolution, and got self-sustained tones. Wilson and Beavers (1974)
mapped the clarinet's operating modes with an artificial mouth: the threshold mouth pressure against reed parameters,
which register sounds, and the role of the reed's own resonance and damping in which mode wins.

### 2.2 The reed: a pressure-controlled valve that beats

The reed is a damped oscillator driven by the pressure difference across it (Δp = p_m - p, the mouth less the
mouthpiece). Its opening h above the lay (rest opening H, 0 is shut):

    (1/ω_r²) h'' + (q_r/ω_r) h' + h - H = -Δp / K                      (reed: per-area stiffness K, resonance ω_r, damping q_r)

The flow through the slit (width w) is Bernoulli's, a jet forming at the slit and its energy lost in turbulence:

    u = w h sqrt(2 |Δp| / ρ) sign(Δp)      for h > 0,     u = 0 when the reed is shut (h ≤ 0)

plus the reed-induced flow `S_r h'` (the volume the moving reed sweeps, S_r its effective area). Closure pressure
p_M = K H shuts the reed statically. With γ = p_m / p_M (the breath) and ζ = Z_c w H sqrt(2 / (ρ p_M)) (the
embouchure: rest opening against bore impedance), the quasi-static flow is (Dalmont, Gilbert and Ollivier 2003,
measured on a clarinet mouthpiece; the same form for the saxophone):

    u Z_c / p_M = ζ (1 - γ + p/p_M) sqrt(|γ - p/p_M|) sign(γ - p/p_M)      while 1 - γ + p/p_M > 0, else 0

This is the valve that makes the player's controls the physics' own:

- **Breath** is γ. For a cylinder (the analysis is cleanest there) Dalmont, Gilbert, Kergomard and Ollivier (2005)
  give the thresholds analytically. In the lossless limit, oscillation starts at γ = 1/3, the reed begins to beat at
  γ = 1/2, and oscillation stops (the reed held shut) at γ = 1. With losses the threshold rises above 1/3 and depends
  on ζ. The oscillation can start directly (a direct Hopf bifurcation) or with a jump and hysteresis (inverse), and
  which depends on ζ and the losses. Below threshold, only the air noise.
- **Embouchure** is ζ and the reed's damping: a tighter lip lowers H (smaller ζ, less flow, the reed shuts sooner:
  the note chokes as γ nears 1 with H small), and adds damping q_r.
- **Beating** (from γ ≈ 1/2) is what gives the loud sound its edge: the reed slaps shut on the lay for part of each
  period, the flow is cut to zero, and the mouthpiece pressure gets corners. A hard stop is a discontinuity in h'. A
  softened stop (a contact stiffness that rises as h nears 0, or the reed rolling onto the curved lay, its effective
  length shortening) keeps it finite and band-limited, which matters for aliasing.

The reed's resonance ω_r sits far above the playing frequencies in normal playing: THE DIRECTION puts it at 2 to 3
kHz for the saxophone (**direction**, to confirm against Scavone 1997 and the reed measurements cited there). It
matters for two things: it pulls the playing frequency slightly (the reed's compliance adds to the bore's length) and
it is the squeak the reed speaks at when the bore does not support a note.

Real-time form (Guillemain, Kergomard and Voinier 2005): the bore's input impedance as a digital filter, the reed as
a discretized oscillator, and the nonlinear flow equation solved explicitly. Their insight is that with the reed's
displacement computed from the previous samples, the flow equation becomes a quadratic in sqrt(|Δp|) with a closed
form root: no iteration, deterministic and cheap, finite for any input. That is the scheme to use.

### 2.3 The bore: a truncated cone

A cone has the resonances of an open pipe of the same length, all harmonics: f_n = n c / (2 L) with L the length to
the (missing) apex, against odd harmonics only for a cylinder closed at the reed, f_n = (2n - 1) c / (4 L). This is
why a saxophone overblows the octave and a clarinet the twelfth.

The saxophone's cone is truncated: the apex is cut off at the mouthpiece. Seen from the truncation, a cone of
apex distance x_0 presents an inertance in parallel with the wave impedance:

    Z_in(ω) = Z_c(x_0) / (1/(j k x_0) + 1/(j tan(k L')))      (k = ω/c, L' the length of the truncated cone)

that is, the missing apex is an air mass `ρ x_0 / S_0` in parallel with the bore. The mouthpiece's volume V is chosen
(by instrument makers, Benade) to equal the volume of the missing cone, `V ≈ S_0 x_0 / 3`, which makes the lower
resonances nearly harmonic. Wolfe's UNSW pages: the mouthpiece "has approximately the same volume" as the missing
cone (**cited**).

The waveguide form (Scavone 1997, Smith's Physical Audio Signal Processing, "conical acoustic tubes"): spherical
waves in a cone travel like plane waves in two delay lines, with p scaled by 1/x. At a junction where the taper
changes, the reflection is not a scalar but a one-pole filter (the junction's reactance, `x_0 / c` its time constant).
The truncated cone's input gives a first-order reflection filter that can be unstable on its own (a growing exponential
from the apex inertance) and has to be paired with the mouthpiece volume, as Scavone shows. The **cylindrical saxophone**
(Dalmont and Kergomard 1995; Ollivier, Dalmont and Kergomard 2004) is the same thing at low frequency: a cylinder of
the cone's length with a short closed side tube (the missing apex) at its input. Ollivier, Dalmont and Kergomard show
the conical reed instrument behaves like a bowed string in its ideal regime: the reed closed for a fraction x_0/L of
the period, open for the rest. That gives the cone's spectrum its shape (missing harmonics near multiples of L/x_0)
and a natural parameter: the apex-to-length ratio.

Cone angles (**cited**, Wolfe, UNSW "bore-angle"): half angle 1.74° for the soprano, 1.52° for the tenor. Adolphe
Sax's first instrument had a three-degree taper (Yamaha's guide; whether full or half angle is not stated).

**Losses.** Viscous and thermal boundary layers attenuate a plane wave per metre as (Fletcher and Rossing, after
Benade)

    α(f) ≈ 3 × 10^-5 sqrt(f) / a      (m^-1, f in Hz, a the bore radius in m)

with a matching dispersion (the phase velocity falls slightly at low frequency). In a cone the radius grows along the
bore, so the loss is the integral of α over x. In the waveguide this is a filter whose magnitude falls as
exp(-α(f) L): a low-order IIR fitted to sqrt(f) (Abel and Smith's fits, or a fractional-order approximation), with its
phase delay taken off the line so the tuning stays right.

### 2.4 Tone holes, the register key and the bell

**The lattice cutoff** (Benade 1960, Fundamentals of Musical Acoustics 1976). The row of open holes below the
fingered note is a periodic high-pass ladder: below its cutoff, a wave turns back at the first open hole; above it,
the wave passes down the lattice and out. Benade's estimate, for holes of radius b on a bore of radius a, spaced 2s,
with effective chimney height t_e:

    f_c ≈ 0.11 c (b / a) / sqrt(s t_e)

Above f_c the bore barely reflects, so the resonances weaken and the radiated spectrum falls faster. The spectral
envelope's knee near f_c shapes the formant-like timbre and changes with fingering (fewer open holes on the long notes:
the bell, not the lattice, sets the top). Wolfe's UNSW sax pages: the cutoff is **about 800 Hz for the tenor and 1300
Hz for the soprano** (**cited**), and the bell's own cut-in is 1.8 kHz for the tenor and 2.6 kHz for the soprano
(**cited**). Benade and Lutgen (1988, "The saxophone spectrum") describe how the radiated spectrum is built from the
internal one, the lattice and the bell.

Note what the measurement in part 5 shows: the knee of the *radiated* recordings lies near 2 kHz for the tenor, well
above the 800 Hz lattice cutoff, because above the lattice cutoff the holes and bell radiate more efficiently
(radiation rises as f² at low frequency), which flattens the external spectrum above f_c while the internal one falls.
The model should get the internal spectrum and the radiation each right, and the radiated one follows.

**Simulation** (Scavone 1997; Scavone and Smith's two-port tone hole). Each open hole is a two-port with a shunt
impedance (the hole's radiation and inertance) and a series term. A full lattice per fingering costs too much and
changes discontinuously. The practical form: per fingering, one reflection filter at the first open hole that has the
lattice's cutoff (a 2nd or 3rd order high-pass in transmission, its complement in reflection), its cutoff and order
interpolated as the fingering changes, and the delay of the bore set by the note.

**The register key.** A small hole near the top of the bore (on the saxophone two holes worked by one key, the lower
for written D5 to G#5 and the upper from A5: Wolfe, UNSW, **cited**). It is too small to move the second resonance
much but leaks and detunes the first, so the reed can only lock to the second: the octave. Model it as a small shunt
inertance in parallel with the bore at its place: it adds loss and detuning to resonance 1 and almost nothing to 2.

**The bell and radiation.** At the open end, the reflection is a low-pass (a pipe reflects low frequencies and
radiates high ones), the radiated pressure the high-passed complement: a first-order (Levine and Schwinger's
unflanged-pipe reflection, approximated by a one-pole) with ka ≈ 1 its corner, a the bell radius. Bell notes (all
holes shut) radiate only from the bell and honk: their spectrum is the bell's, not the lattice's.

### 2.5 The player: noise, tongue, jaw, voice, vocal tract

- **Turbulent noise** is produced at the reed's slit by the jet: proportional to the flow, rising with Reynolds number,
  so noise ∝ u (or u² in power) times a band-passed white noise, gated by the opening h. It is loudest at threshold
  (the subtone: a soft, loose reed that barely closes, much air and little edge) and a small part of the forte sound.
- **Tonguing**: the tongue on the reed is a force on it, or simply an opening held at 0. Release the tongue: the reed
  opens on a mouthpiece already pressurized, flow starts at once, and the note's first period is a transient the bore
  builds from (the attack's noise and its scoop come from here). Staccato is a short opening, legato a tongue that
  only touches (h dips, doesn't close), slurred notes have no tongue at all and only a change of bore.
- **Jaw vibrato**: the jaw moves the lip on the reed, so H (and ζ) moves at 4 to 7 Hz: pitch, level and brightness
  move together, which an LFO on pitch alone cannot do. Gilbert, Simon and Terroir's study of alto saxophone vibrato
  (JASA 2005, doi 10.1121/1.2036027) separates jaw vibrato from air vibrato.
- **Scoops and falls**: the lip and the vocal tract move the playing frequency a little below the bore resonance (up to
  a semitone or so in normal registers, more in the altissimo). In the model, embouchure moves the reed's stiffness and
  rest opening, and the vocal tract adds an upstream impedance.
- **The vocal tract** is an acoustic resonator upstream of the reed, in series with the bore as seen by the reed
  (the reed is driven by p_m - p, and p_m now has its own dynamics). Chen, Smith and Wolfe (Science 2008; JASA 2011)
  measured it: in the standard range, no consistent relation between tract and note; in the altissimo, professionals
  tune a strong tract resonance slightly above the note they play, and players who did not could not play there
  (**cited**). Model: one or two resonances (a second-order filter for the tract impedance) whose frequency is a
  player control. When the tract peak is larger than the bore's, the tract sets the note (altissimo, bends).
- **Growl**: the voice in the throat modulates the mouth pressure at its own pitch (80 to 200 Hz, **direction**): an
  oscillator added to p_m, with the nonlinearity making the sidebands and roughness.
- **Overblowing and register jumps** come from the valve and the bore, not from a switch: with the register key, or
  with more breath and a tighter lip, the second resonance wins. The bifurcation has hysteresis (Wilson and Beavers;
  Dalmont et al.): going up and coming down change register at different breaths.
- **Multiphonics**: two inharmonic resonances both above threshold (fork fingerings). They fall out of a model with a
  real lattice and are not a goal.

### 2.6 Brass: the lips

The lips are a valve that opens outward with mouth pressure (an outward-striking, "swinging door", (+,−) valve in
Fletcher's terms), unlike the reed, which the mouth pressure closes. Adachi and Sato (1996) modelled the trumpet's lips
as a two-dimensional oscillator (the lip a mass on a spring hinged to swing out and up, pushed by the mouth and the
mouthpiece pressures and Bernoulli's pressure in the channel), and got self-sustained trumpet tones and the slots. The
one-mass outward valve:

    m x'' + m (ω_l / Q_l) x' + k_l (x - x_0) = S_l (p_m - p)          (mouth pushes the lip open)
    u = w x sqrt(2 |p_m - p| / ρ) sign(p_m - p)

An outward-striking valve plays slightly above its own resonance (Wolfe, UNSW: "normal playing frequency is above the
resonance", **cited**), and the player tunes the lip resonance ω_l near the note they want. The horn's resonance and
the lip's pull each other: that pull is the slot. A lip tuned near a horn resonance locks to it. Tuned between two,
it can jump between them (the split or cracked note) or lock to the wrong one. A lip slur is ω_l moving from one
slot to the next: the frequency stays in the first slot, then jumps (the click of the slur) to the next.

Cullen, Gilbert and Campbell (2000) did linear stability analysis against an artificial mouth: which lip models
(outward, inward, sliding) give the measured thresholds and playing frequencies. Their result supports a two-mode lip
(one outward-striking, one sliding) for a full account. Campbell (2004) surveys brass acoustics.

### 2.7 Brass: the bore, the bell and the mouthpiece

A brass bore is mostly cylinder (trumpet, trombone) or long and conical (horn, tuba, flugelhorn, euphonium), ending in
a flaring bell. A closed cylinder alone has odd resonances. The bell (Bessel horn: radius ∝ (x_0 - x)^-ε) reflects
low frequencies from a point that moves out along the flare as frequency rises: the low resonances see a shorter tube
and are raised. The mouthpiece's cup and throat, a Helmholtz resonator (the "popping frequency": slap the cup on a
palm), lower the high resonances. Together the resonances 2, 3, 4, 5... line up with a near-harmonic series on a
missing fundamental, the first resonance standing well below it (the pedal is played on the series, not on resonance
1). Wolfe's UNSW pages: the resonances from the second up form a series in ratios 2:3:4:5..., the pedal C3 of a C
trumpet has no resonance of its own, and the 7th and 11th harmonics are about half a semitone sharp to equal
temperament; a larger cup or a narrower throat lowers the popping tone (**cited**). The bell's cutoff above which
the trombone "acts as a megaphone": about 700 to 800 Hz (**cited**, UNSW).

Simulation (Smith, PASP: "the trumpet" and "bell modeling"; Scavone; Berners' bell filter): the cylinder as a delay
line with wall loss, the bell as a reflection filter fitted to a measured or calculated bell reflection function (a
low-order filter; the long low-frequency tail of the bell's impulse response is the costly part, and Smith shows it can
be truncated into a short FIR plus a one-pole), the mouthpiece as a two-port with the cup's compliance and the throat's
inertance. Valves add tubing: each a change of the cylinder's delay (the valve slides a fixed length in). The slide
is a continuous change of delay, which needs an interpolated, click-free variable delay line (a fractional delay whose
read point moves, Lagrange or allpass with state correction, as Smith describes for variable delay).

Instruments from one model: trumpet (Bb, about half the trombone's length, **cited**), trombone (twice the trumpet's
length, less than twice its cross-section, **cited**), French horn (long, narrow, conical, the hand in the bell: a
low-pass and a pitch pull, hand stopping raises the reflection), tuba (wide, conical, short cylinder).

### 2.8 Brassiness: nonlinear propagation

At forte the pressure in a trombone's mouthpiece is a large fraction of atmospheric. The wave's peaks travel faster
than its troughs (the particle velocity adds to the sound speed, and compression heats the air):

    dx/dt = c_0 + β u,      β = (γ + 1)/2 ≈ 1.2 in air

so the wavefront steepens along the bore. For a plane wave the shock forms at

    x_s = ρ c_0³ / (β max(∂p/∂t))

(Hamilton and Blackstock, Nonlinear Acoustics), which is why the steepest part of the mouthpiece waveform, set by the
lips' closure, matters, not only the amplitude. Hirschberg, Gilbert, Msallam and Wijnands (1996) measured shock waves
in a trombone played fortissimo: the internal waveform steepens into a shock by the bell. The result is the energy
moving up the harmonics as the level rises: Wolfe's UNSW pages, in a trombone crescendo the fundamental rises about 8
dB while the ninth and higher harmonics rise more than 45 dB (**cited**), a slope of L_9 against L_1 above 5.

In a flaring section the velocity falls as D_0/D(x) and the steepening slows (Pyle 2010, after Pyle and Myers):

    dx/dt = c_0 + 1.2 (D_0 / D(x)) u_0

Integrated over the instrument, the equivalent length of cylinder with the same distortion, over the instrument's
equivalent conical length, is the **brassiness potential** B (0 to 1): high for narrow instruments (trumpet, trombone),
low for wide ones (flugelhorn, euphonium) (Myers, Pyle, Gilbert, Campbell, Chick and Logie 2012; Pyle 2010 plots B
from about 0.5 to 0.8 across trumpets, cornets and flugelhorns against their minimum bore) (**cited**). B is a
property of the bore that a model can compute from its own profile: one number for "how brassy can it get".

Real-time forms: Msallam, Dequidt, Caussé and Tassart (2000) put the nonlinear propagation into a trombone waveguide as
a pressure-dependent delay (each sample's travel time a little shorter when the pressure is high: a variable fractional
delay read at `t - L/(c_0 + β u)`), simulating loud tones. Thompson and Strong (2001) put wave steepening into a
frequency-domain trombone model (harmonic balance) and matched measured spectra. In a time-domain waveguide the
cheapest faithful form is the pressure-dependent delay, distributed over a few sections of the cylinder (each section
its own small modulation of delay) so the steepening grows with length. It is not an output distortion: it lives in the
outgoing wave, and the reflected wave from the bell (mostly low frequency) does not steepen further.

### 2.9 The brass player

Breath (p_m) and lip tension (ω_l and the lip's rest opening), as for the reed. Tonguing as a lip stopped by the
tongue, single (one per note) and double (two places of the tongue alternating, a different transient on each).
Vibrato by the lip (ω_l moving: pitch and timbre) or by the slide (the delay moving: pitch alone, wider). Falls and
doits: ω_l swept down or up through the slots, the notes on the way clicking past (on a valved instrument, often with
half valves). Shakes: a fast lip trill between adjacent slots. Half valve: a valve part way, a second bore in parallel,
the resonances weakened and inharmonic, the tone choked and nasal. Flutter: the tongue rolling (20 to 30 Hz, a
modulation of p_m or of the opening). Mutes: a filter at the bell with its own resonances (the straight mute a
high-pass and a resonance, the cup a band, the harmon a strong resonance with its stem moving it). Wolfe, UNSW: mutes
typically make formants in the 1 to 3 kHz range (**cited**).

### 2.10 Cost and safety

All of it is per sample: a few delay lines (the operator's 4096-float memory holds a bore of up to 4092 samples, a
29 Hz tuba pedal at 48 kHz is 1655 samples a round trip), a reed or lip oscillator (two state variables), a closed-form
flow solve, a handful of low-order filters (loss, the lattice or bell reflection, radiation, the tract), and for brass
a few modulated fractional delays. Everything is deterministic (the noise from the operator's seeded Rng), finite for
any input when the flow solve is clamped and every filter's state is snapped to zero (`snap0`) when small, and silent
when idle (no breath, no flow, the loop decays). What one voice costs should be measured with the engine's budget tools
(`s88budget`, tools/budget_check.cpp), on a quiet machine.

---

## 3. TARGETS

Each line: the number, its tolerance, **cited** (with source), **measured** (here, part 5) or **direction**.
Pitches are concert (sounding), MIDI numbers in brackets.

### 3.1 Saxophone: ranges and geometry

| | written range | sounding (transposition) | **cited** / notes |
|---|---|---|---|
| soprano (Bb) | Bb3 to F6, F#6 on most | Ab3 to Eb6 [56..87] (a major second down) | standard; lowest written Bb3 (UNSW) |
| alto (Eb) | Bb3 to F6 | Db3 to Ab5 [49..80] (a major sixth down) | standard |
| tenor (Bb) | Bb3 to F6 | Ab2 to Eb5 [44..75] (a major ninth down) | standard |
| baritone (Eb) | Bb3 (A3 on low-A) to F6 | Db2 (C2) to Ab4 [37 (36)..68] (an octave and a sixth down) | standard |
| altissimo | above written F#6 | | needs the tract (Chen, Smith, Wolfe) |

- Cone half angle: soprano 1.74°, tenor 1.52° (**cited**, UNSW bore-angle), each ±0.1° in the model. Alto and baritone:
  no source found yet (**direction**: interpolate by size, about 1.6°, to confirm).
- Bore length: the cone to its apex sets the lowest note: L_apex ≈ c / (2 f_low) with the end correction, e.g. the
  tenor's Ab2 (103.8 Hz) wants about 1.66 m of complete cone (c = 345 m/s), the soprano's Ab3 about 0.83 m. The
  physical instrument is shorter than its complete cone by the missing apex and the end corrections: UNSW gives the
  soprano as "about 700 mm" against the clarinet's 670 (**cited**).
- Mouthpiece volume equal to the missing cone's (**cited**, UNSW, Benade): the first few resonances harmonic to within
  ±15 cents of the cone's.
- Lattice cutoff f_c: tenor about 800 Hz, soprano about 1300 Hz (**cited**, UNSW), alto between (about 1 kHz,
  **direction**), baritone below (about 550 Hz, **direction**). Tolerance ±15 %. Visible as the resonances' end in the
  model's input impedance (a test can read it from the bore filter alone), not from the radiated sound.
- Bell cut-in: tenor 1.8 kHz, soprano 2.6 kHz (**cited**, UNSW).

### 3.2 Saxophone: the sound

From the recordings in `ui/samples.wav` (one dynamic, one take a note: **measured**, steady part = each sample's loop):

| note | f0 | centroid (harmonics, Hz) | NHR dB | attack 10-90 % | spectral knee | WIND SAX after the review (the MODEL presets, velocity 100; part 7): centroid; NHR; attack; scoop |
|---|---|---|---|---|---|---|
| ALTO 54 | 183 | 6.7, 1230 | -36.8 | 29 ms | (irregular) | 1482 Hz; -23.0; 22 ms; scoop -11 c |
| ALTO 62 | 293 | 4.9, 1433 | -33.0 | 47 ms | 2.2 kHz, -22 dB/oct above | 1870 Hz; -29.1; 16 ms; scoop -18 c |
| ALTO 76 | 656 | 2.3, 1515 | -34.2 | 22 ms | 1.7 kHz, -20 dB/oct | 1854 Hz; -26.8; 11 ms; scoop -36 c |
| TENOR 44 | 104 | 9.7, 1007 | -26.1 | 27 ms | 2.2 kHz, -20 dB/oct | 1058 Hz; -19.6; 119 ms; scoop -15 c |
| TENOR 56 | 208 | 8.1, 1680 | -27.0 | 27 ms | 2.2 kHz, -14 dB/oct | 1475 Hz; -25.6; 20 ms; scoop -19 c |
| TENOR 72 | 523 | 4.1, 2156 | -45.2 | 12 ms | 2.1 kHz, -14 dB/oct | 1762 Hz; -27.5; 13 ms; scoop -49 c |
| TENOR 84 | 1047 | 2.4, 2471 | -38.8 | 8 ms | | the throat open (THROAT 40): a lower register, 1050 c flat; THROAT 110: speaks, +18 c |
| BARI 40 | 82 | 12.8, 1050 | -22.3 | 14 ms | (fundamental and 2nd 30 dB under the 3rd) | 742 Hz; -19.8; 38 ms; scoop -19 c |
| BARI 48 | 131 | 8.4, 1097 | -32.9 | 16 ms | 1.9 kHz, -16 dB/oct | 1009 Hz; -22.4; 31 ms; scoop -1 c |
| BARI 57 | 220 | 7.4, 1633 | -27.1 | 14 ms | | 1389 Hz; -28.1; 33 ms; scoop -40 c |

Targets drawn from these and the literature:

- **Centroid at mezzoforte**: 1.0 to 1.7 kHz for the alto, tenor and baritone over their low and middle range, rising
  toward 2.5 kHz at the top (**measured**). Tolerance ±25 %.
- **Spectral knee of the radiated sound** near 2 kHz with 14 to 22 dB an octave above it (**measured**, tenor and alto).
- **Centroid against level** (the brightness-loudness law): rises with level. The recordings have one dynamic so
  the slope is not measured here. **Direction**: at least +1 harmonic a 10 dB from p to f in the middle register, the
  rise much faster once the reed beats (from γ ≈ 1/2). To be measured on a recording with a crescendo.
- **Noise-to-harmonic ratio**: -25 to -45 dB in the steady part at mezzoforte (**measured**), higher (-10 to -25 dB)
  in the attack (**measured**: attack NHR -10 to -29 dB), and higher still in subtone (**direction**: above -20 dB).
- **Attack**, tongued, mezzoforte: 8 to 30 ms 10 to 90 %, shorter as the note rises (**measured**, 8 ms at 1 kHz to
  29 ms at 180 Hz). Noise before the tone: 5 to 45 ms (**measured**, within the pitch window's resolution: 8 to 128 ms
  by register). Slurred: no noise burst, the pitch moving from the last note (**direction**).
- **Scoop** at the onset: the recorded alto notes start 29 to 47 cents flat and settle in 115 to 125 ms (**measured**),
  the tenor notes 3 to 29 cents flat and settle at once. A model should produce some flat start from the tongue's
  release without being asked, more when the lip is loose (**direction**).
- **Vibrato**: jaw vibrato moves pitch, level and brightness together. Rate 5 to 6.7 Hz for soprano and alto, 4.3 to 6
  Hz for tenor and baritone (**cited**: teaching practice gives 300 to 400 undulations a minute for soprano and alto,
  260 to 360 for tenor and baritone, Futterer's handout, one undulation read as one cycle). Depth 20 to 60 cents peak
  to peak (**direction**; read it from Gilbert, Simon and Terroir 2005). The present presets: 4.3 and 4.9 Hz, 21 cents,
  pitch alone (**measured**).
- **Pitch against level**: a real saxophone goes a little flat as it gets loud (**direction**: -5 to -15 cents from p
  to ff, to measure on a crescendo recording). The sample presets: no movement (**measured**).
- **Threshold**: no tone below a threshold breath, γ_th ≈ 1/3 of the closure pressure in the lossless cylinder
  (**cited**, Dalmont et al. 2005), somewhat higher with losses. The breath control's range should put the threshold at
  15 to 35 % of travel (**direction**), extinction (the reed held shut) at the top only with a tight embouchure.

### 3.3 Brass: ranges and the slots

| | sounding range | slots (sounding) | notes |
|---|---|---|---|
| trumpet (Bb) | E3 to about C6 [52..84] | resonances 2..8+ on Bb2 (116.5 Hz): Bb3, F4, Bb4, D5, F5, (Ab5 flat), Bb5 | written a tone higher |
| tenor trombone | E2 to about F5 [40..77], pedals Bb1 down | resonances 2..8 on Bb1 (58.3 Hz) | |
| French horn (F/Bb) | B1 to F5 [35..77] | high on a long series, slots close | written a fifth higher |
| tuba (Bb or CC) | about D1 to F4 [26..65] | | |

(Ranges: standard orchestration practice. The slots: **cited**, Wolfe UNSW, the series 2:3:4:5... on a missing
fundamental, the 7th and 11th about half a semitone sharp, the pedal with no resonance.)

- **Slot tuning**: resonances 2 to 6 within ±10 cents of the harmonic series of the missing fundamental, the 7th and 11th
  sharp by 40 to 50 cents to equal temperament (**cited**, UNSW, "half sharp" read as about half of a semitone).
- **Lipping**: the note can be pulled off its slot, more down than up (**cited**, UNSW). **Direction**: about -50 to +20
  cents in the middle slots before it cracks or jumps.
- **Bell cutoff**: trombone about 700 to 800 Hz (**cited**, UNSW). Trumpet higher, by its smaller bell (**direction**,
  about 1.5 kHz).
- **Mouthpiece popping frequency**: lowered by a bigger cup or narrower throat (**cited**, UNSW). No number was found in
  a source read for this work (**direction**: trumpet about 800 Hz to 1 kHz, to confirm from Benade's mouthpiece
  writings or by measuring a mouthpiece model's Helmholtz frequency).
- **Mouth pressure**: under 1 kPa to about 10 kPa from soft to loud (**cited**, UNSW).

### 3.4 Brass: the sound

From the recordings (**measured**, steady part = the loop):

| note | f0 | centroid (harmonics, Hz) | NHR dB | attack 10-90 % |
|---|---|---|---|---|
| TRUMPET 72 | 523 | 4.3, 2251 | -46.2 | 8 ms |
| TRUMPET 79 | 784 | 3.6, 2795 | -44.8 | 6 ms |
| TRUMPET 88 | 1320 | 2.9, 3781 | -41.7 | 5 ms |
| TRUMPET 96 | 2100 | 2.3, 4865 | -39.8 | 2 ms |
| TROMBONE 46 | 116 | 10.8, 1249 | -15.0 | 39 ms |
| TROMBONE 53 | 174 | 6.7, 1156 | -16.4 | 33 ms |
| TROMBONE 63 | 311 | 4.0, 1251 | -15.8 | 112 ms |
| FRENCH HORN 45 | 110 | 6.4, 699 | -33.8 | 39 ms |
| FRENCH HORN 51 | 155 | 4.7, 734 | -33.9 | 342 ms |
| FRENCH HORN 63 | 311 | 3.5, 1084 | -36.4 | 36 ms |
| TUBA 29 | 44 | 5.7, 249 | -16.8 | 20 ms |
| TUBA 39 | 78 | 5.3, 409 | -12.6 | 34 ms |
| TUBA 54 | 185 | 3.8, 705 | -12.5 | 30 ms |

Pooled over each instrument's notes (sixth-octave bands, each note to its own power): the trumpet's envelope knee at
1.8 kHz falling 14 dB an octave above, the trombone's at 1.25 kHz falling 21 dB an octave (**measured**). The trombone
recordings' centroid stays near 1.2 kHz from 116 to 311 Hz: a fixed formant, as a bell and mouthpiece make. The
trombone and tuba NHR (-12 to -17 dB) is high: the recordings carry room or noise, so it is not a target.

Targets:

- **Centroid at mezzoforte**: trumpet 2 to 3 kHz in its middle range, trombone 1.1 to 1.3 kHz, horn 0.7 to 1.1 kHz,
  tuba 0.25 to 0.7 kHz (**measured**). Tolerance ±25 %.
- **Brassiness**: L_n against L_1, slope by harmonic, over p to ff. For a trombone, the ninth and higher harmonics rise
  above 45 dB while the first rises 8 dB (**cited**, UNSW): slope above 5 for n ≥ 9 at the loud end. Trumpet similar,
  slightly less (its B is a little lower than the trombone's, **direction**), flugelhorn and euphonium much less, tuba
  and horn least. At soft levels every slope near 1 to 2 (the lips' own nonlinearity, no shock). The ordering by B is the
  test: trombone ≥ trumpet > horn > flugelhorn and euphonium > tuba (**cited** for the narrow against wide ordering,
  Pyle 2010). The present sample presets give slopes of 1.0 to 1.7 and a rise of 0.07 to 0.1 a harmonic (**measured**):
  no brassiness.
- **Attack**: trumpet 2 to 8 ms rising up the range, trombone and horn 30 to 40 ms in the low and middle range
  (**measured**). Double tonguing: two transients alternating (**direction**).

---

## 4. BEHAVIOUR

Each a test that can be run: render through the wasm (wind_measure's `render`) with the named controls, analyse with
`analyse` and `againstLevel`, and assert. The breath is a curve sent as channel pressure, routed to the model's breath.

1. **It will not speak under threshold.** Breath ramp 0 to 1 over 4 s, held key. Frames with breath under the
   threshold: level at least 30 dB under the forte level and NHR above 0 dB (air only). The tone starts (tone onset,
   3 frames voiced) at a breath between 0.15 and 0.35. Ramp back down: the tone stops at a breath at or below where it
   started (hysteresis allowed, never the reverse).
2. **Brighter with breath.** Over the voiced frames of the same ramp, `centroidPer10dB.harmonics` > 0.5, r > 0.8.
3. **The note chokes if the embouchure is too tight.** Embouchure at its tightest, breath at full: the level drops at
   least 20 dB under the same breath at a normal embouchure, or the tone stops.
4. **Overblows the octave with the register key.** Same fingering, the register key on: f0 is 1200 ± 15 cents above the
   key off (a cone). For the cylinder (the old REED, a clarinet): 1902 ± 15 cents (a twelfth).
5. **All harmonics.** A low and a middle note: the 2nd harmonic within 15 dB of the 1st and 3rd (no missing even
   harmonics: the present REED has them 58 dB down).
6. **The tone-hole cutoff moves the formant, not the pitch.** The bore filter's input impedance (rendered as an impulse
   response through the bore alone) has its resonance peaks stop at f_c ± 15 % for a short fingering.
7. **Tonguing.** Repeated notes, staccato (tongue on between notes) and legato (tongue touching): staccato shows a noise
   lead above 5 ms and a level gap of at least 20 dB between notes, legato a gap under 10 dB and no new scoop.
8. **Jaw vibrato moves pitch and brightness together.** With jaw vibrato on: `vibrato.pitch` and `vibrato.brightness`
   both at the same rate ± 0.2 Hz, brightness depth above 0.1 harmonics, and level depth above 0.5 dB.
9. **Flatter when louder.** Breath ramp in the voiced range: `centsPer10dB` between -15 and 0.
10. **Subtone.** Loose embouchure, breath just above threshold: NHR above -20 dB and the centroid under 3 harmonics.
11. **Growl.** Growl at 120 Hz: the spectrum shows sidebands at f0 ± 120 Hz within 20 dB of the harmonics, and the note
    keeps its pitch (± 10 cents).
12. **Altissimo with the tract.** A note above the normal range, tract resonance tuned slightly above it: speaks. The
    tract detuned by a third: does not, or drops to a lower register.
13. **Bends with the tract.** In the top register, the tract lowered: the pitch falls at least 50 cents without
    changing fingering.
14. **Brass slots.** Hold a fingering, sweep the lip tension slowly up: f0 takes only values within ± 50 cents of the
    resonances 2, 3, 4, 5, 6 of the bore, jumping between them (no frame more than 50 cents from a resonance while
    voiced for more than 30 ms).
15. **A lip slur clicks from slot to slot.** The same sweep, fast: the jump between slots completes in under 30 ms, and
    the level does not drop more than 10 dB across it (no gap, no click of the output itself: the largest sample step
    stays under the note's own).
16. **A note cracks if mis-lipped.** Lip tension set halfway between two slots: either the note alternates between two
    slots or speaks on one with a noisy, unstable start (the scoop above 50 cents or the settle time above 150 ms).
17. **Lipping.** Lip tension a little off the slot: the pitch moves by up to 50 cents down and less up before it jumps.
18. **A slide glissando is continuous.** Trombone, slide moved from first to sixth position over 1 s with the lip
    fixed: f0 falls smoothly through the whole span (each 5 ms step under 30 cents) until the slot changes, and the
    output has no discontinuity (no sample-to-sample jump above the note's own largest).
19. **Brassiness grows with loudness and length.** A crescendo p to ff: the slope of L_9 on L_1 above 3 for trombone and
    trumpet, under 2 for a flugelhorn setting. The same breath, a longer cylinder: more slope.
20. **Valves change length, half valve chokes.** A valve down: f0 drops by its interval ± 10 cents. Half way: NHR up at
    least 10 dB and level down at least 6 dB.
21. **Mutes.** Straight, cup, harmon: each moves the pooled envelope's knee and adds a peak in 1 to 3 kHz, the level
    falling by at least 6 dB.
22. **A section.** Four voices of the same patch, each with its own seed and slight tuning: all four finite, the sum
    not more than 12 dB above one voice, the pitches spread by under 10 cents.
23. **Safe.** Any parameter at its ends and any breath curve (steps, noise, full on at once): output finite, peak under
    1, and silent (under -120 dBFS) within 2 s of breath zero and key off.

---

## 5. Measured here: the tool and what it found

`tools/wind_measure.mjs` reads a WAV, a library sample (`--sample "TENOR SAX"`, every root, the loop as the steady
part), or renders a preset through the shipped wasm (`--preset NAME --key K --vel V` or `--vels a,b,c`, `--breath
"t:v,..."` as channel pressure, `--route "PRESSURE>TABLE X:60"`, `--op pos=10` for operator A's fields). It reports:

- pitch by YIN (de Cheveigné and Kawahara 2002) every 5 ms, its window sized to the note (8 to 128 ms: the resolution of
  "noise before tone");
- each harmonic's amplitude from a Blackman-Harris frame of ten harmonic spacings, peak-interpolated;
- the harmonic centroid (Beauchamp's: Σ k A_k / Σ A_k, in harmonics, and in Hz);
- the noise-to-harmonic ratio: the noise's density read between the harmonics' main lobes, against the harmonics'
  power above it;
- the attack (10 % and 90 % of the steady RMS), the sound's onset (-40 dB), the tone's (three voiced frames), the
  attack's NHR, the scoop (the pitch at the tone's onset against the steady pitch) and when it settles (within 10
  cents for 50 ms);
- vibrato in pitch, brightness and level: the strongest period between 3 and 9 Hz in each track, rate, peak-to-peak
  depth, and the share of the track's variance it explains;
- the spectral envelope: a broken line in dB against octaves through the harmonics, its knee and the slopes either
  side, and pooled across notes in sixth-octave bands;
- against level (frames whose level moves: a breath curve, a velocity sweep): centroid and pitch per 10 dB, and each
  harmonic's level against the first's (brassiness: slope 1 for a linear horn, n for a steepening wave).

Unit test: `node tests/wind_measure.test.mjs` checks each on synthetic notes with known answers (harmonic levels to 0.3
dB, vibrato rate to 0.1 Hz and depth to 10 %, NHR to 1.5 dB at -20 and -10 dB, attack to 6 ms, noise lead and scoop,
the knee to 6 % and its slopes to 1 dB, brassiness slopes n to 0.15, pitch against level to 1 cent a 10 dB, WAV in and
out).

**What the recordings cannot give.** Each library sample is one note at one dynamic, 0.4 to 0.7 s long with its loop:
no crescendo (so no brightness-loudness law, no pitch against level, no brassiness from the recordings), and too short
for vibrato (under 0.3 s steady). The "over N dB" lines the tool prints for single samples come from the attack and
release and are not the law. The recordings' pooled envelopes are noisy with only three or four notes an instrument.
A recorded crescendo on one note, for a sax and for a trombone, would close these gaps. It must not be downloaded
here.

**Presets measured** (velocity 30, 64, 100, 127, the steady parts pooled):

| preset | centroid a 10 dB | r | cents a 10 dB | L_n slopes n = 2..9 |
|---|---|---|---|---|
| ALTO SAX PLAYED key 62 | +2.4 harmonics | 0.17 | +9.6 | 1.05 0.18 0.12 0.79 1.61 2.96 1.3 0.38 |
| TENOR SAX PLAYED key 49 | +6.9 | 0.98 | -0.6 | 0.91 0.61 0.74 0.65 0.71 0.63 0.68 0.29 |
| TRUMPET key 60 | +0.6 | 0.04 | +1.8 | 0.98 1.02 0.98 1.15 1.19 1.47 1.66 1.62 |
| TROMBONE key 53 | +1.3 | 0.92 | -3.9 | 0.98 1.05 1.06 1.12 1.18 1.32 1.27 1.48 |
| FRENCH HORN key 53 | +0.6 | 0.08 | -1.7 | 1.24 1.09 0.61 0.75 1.3 1.04 1.31 1.13 |
| TUBA key 41 | +0.2 | 0.21 | -0.3 | 0.96 0.96 0.94 0.99 0.98 0.96 0.79 0.85 |
| REED PIPE key 60 | -0.3 | -0.07 | -0.4 | odd ones about 1, even ones noise (absent) |
| MODEL TENOR key 56 (WIND SAX) | +2.3 | 0.96 | +0.2 | 1.05 1.41 1.38 1.75 1.49 1.7 2.83 1.76 |

**CPU, roughly.** The whole wasm engine rendering one held note of REED PIPE, TENOR SAX PLAYED or TRUMPET at 48 kHz
took 2.4 to 2.5 % of one core on this machine, setup included (loading the 20 MB sample library), best of three. This
does not isolate one voice. The budget tools should, on a quiet machine, when the new kind exists.

**What a listener must still decide.** None of the numbers says whether it sounds like a saxophone. The targets are
necessary, not sufficient: the attack's character (the bark of a tongued forte, the breathiness of a subtone), whether
the growl sounds like a voice through a horn or a ring modulator, whether the slots feel like a trumpet's under the
hand, and whether the brassiness sounds like a trombone's blare or like distortion. Those need ears, and a player.

## 6. Built: WIND SAX (`src/stellate88/Reed.cpp`, `Bore.h`)

A kind of its own, WIND, cost 3; its four models are the four sizes, SOPRANO, ALTO, TENOR and BARITONE, one
simulation with the geometry interpolated (the size is the MODEL row, not a knob: a card holds seven knobs). No
unison (a player is one voice). It owns its envelope: the
operator's ADSR is the breath (the attack the lungs, the release the breath let go), and the note lasts until the
horn is quiet. Every constant below that is not cited was fitted here, by the measurements in this section.

**The reed** (2.2). A mass on a spring, the reed's opening `y` (1 at rest, 0 on the lay), its own resonance 1.8 to
3.2 kHz by size, harder reeds higher (REED), damped by the lip (more for a loose lip). Pushed shut by the pressure
across it; on the lay it stops dead (an inelastic stop) and lies there until the pressure lets it go. The flow
through the slit is Bernoulli's, `u = zeta y sqrt|pm - p|`, solved in closed form each sample with the bore's answer
(Guillemain, Kergomard and Voinier 2005), plus the reed's own swept flow and turbulence proportional to the flow.
gamma is the mouth pressure over the closure pressure; the closure pressure is the reed's stiffness times its
opening, so a tight lip shuts at less breath and a soft reed at less than a hard one.

**The bore** (2.3, 2.4). The cone as the "cylindrical saxophone" (Ollivier, Dalmont and Kergomard 2004): at the reed two open pipes in parallel, the bore and the missing apex, so every harmonic is a
resonance. The bore's far end reflects through a low-pass at the tone-hole lattice's cutoff (800 Hz tenor to 1300 Hz
soprano; the bell's cutoff on the lowest four notes, which radiate from the bell alone); a part of the wave over the
cutoff still comes back (from further down and the bell). The walls' loss rises as the root of frequency (the
integral of 3e-5 sqrt(f) / r along the cone, fitted by a one-pole at the note and four times it). Every filter's phase
delay at the note is taken off its line, so the note plays in tune. The register key is a small hole at the middle of
the cone (a node of the second resonance), a leak whose flow is low-passed by its inertance; the altissimo vents sit
at a third or a quarter. What leaves the horn is the end's flow, differentiated by its radiation (a high-pass under
the bell's cutoff), plus the air at the mouthpiece.

`Bore.h` holds the parts brass will reuse: the delay line and its Lagrange reading, the biquads that know their own
phase delay, the wall loss of a cone, the side hole.

**The player** (2.5). Breath: the operator's envelope times BREATH (`pos`) and velocity. A player playing softly
closes the reed's opening with the lip as the breath falls, so the breath moves the mouth pressure and the opening
together: soft is quiet and dark, loud is open and bright (the flow's share of the opening falls faster than the
opening: fitted). The breath's support builds from a little over the threshold (faster behind a tongue), as a
player starts a note; blown at once to full, a cone overblows the octave. An ear listens in the mouthpiece: if the
octave over the note is louder than the note for 30 ms in its first two seconds, the breath is let go under the
threshold for a moment, the jaw dropped a little, and the note found again (three tries: a bitten lip squeaks on).
The tongue presses the reed shut at a struck note and comes away as the breath builds behind it (TONGUE: from the
breath alone to a hard tongue, with an accent at velocity); a tongued player stops the note with the tongue. On a MONO
track a held note slurs: the fingers move and the tongue stays put. LIP is the embouchure: its rest opening,
damping and give (a looser lip, a longer apex, a lower note), the control's travel squared so the middle is relaxed,
and at the top a bite that closes the reed and chokes it. The scoop: the lip settles over the first 0.4 s, so a note
starts a little flat and dark. GROWL hums into the horn at about 115 Hz, modulating the mouth pressure. THROAT
puts a resonance upstream, from an open throat to tuned near the note (Chen, Smith and Wolfe 2008). NOISE is the air.
The knobs: BREATH, LIP, REED, TONGUE, NOISE, GROWL, THROAT (the names asked for, EMBOUCHURE and VOCAL TRACT, are
over the card's eight letters).

**How it answers the keyboard.** Velocity: the attack's breath and the tongue's accent. Pressure (aftertouch): more
breath (the presets route PRESSURE to TABLE X, which is BREATH). The mod wheel: the jaw's vibrato (MOD WHEEL to LFO 1
AMOUNT; LFO 1 to PITCH and to TABLE Y, the LIP). Pitch bend: the model reads a bend as the lip and the throat,
looser and lower down. Legato: a MONO track slurs held notes.

**Presets** (`ui/spl/presets/patches/woodwind.spl`, no samples): MODEL SOPRANO, MODEL ALTO, MODEL TENOR, MODEL BARI,
MODEL TENOR SUBTONE (a ballad: loose lip, soft breath, more air, breathed attacks), MODEL TENOR GROWL (rock: the hum,
hard breath, tongued), MODEL ALTO FUNK (a firm lip, a hard reed, every note hit with the tongue and stopped short).
Operator presets, category WIND, in `ui/spl/presets/ops/kinds.spl`. The sampled saxophones are kept.

**Measured as first built** (commit fc6d3723; `node tests/sax-model.test.mjs`, the wasm; the tool as in part 5). Part 7
reviews this build, says what was wrong and what changed, and gives the numbers that hold now:

| BEHAVIOUR | result |
|---|---|
| 1. threshold | no tone at BREATH 10 and 20 (-83, -77 dBFS); speaks at 40; a pressure ramp 0..1 starts the tone between 0.2 and 0.3 |
| 2. brighter with breath | centroid 5.7 to 7.8 harmonics from BREATH 60 to 120, 7 dB louder; by velocity +2.3 harmonics a 10 dB (r 0.96); on the ramp 4.3 to 6.7 harmonics over 10 dB |
| 3. choke | LIP 127: -131 dBFS; 120 squeaks at the octave |
| 4. octave with the register key | D 146.65 Hz to 292.63 Hz (4 cents short of an octave) |
| 5. all harmonics | the 2nd within 1 dB of the 1st (tenor 56) |
| 7. tonguing | to within 6 dB of the held level: TONGUE 95 45 ms, TONGUE 0 135 ms; a slur on MONO dips 0.4 dB |
| 8. jaw vibrato | MODEL TENOR with the LFO: 4.9 Hz, 19.5 cents, level 0.6 dB, brightness 0.1 harmonics p-p |
| 9. flatter when louder | -3 cents from a ramp's 0.3 to 1 (about -6.5 cents a 10 dB on that ramp; by velocity +0.2) |
| 10. subtone | MODEL TENOR SUBTONE: NHR -23 dB, centroid 5.1 harmonics (wanted above -20 dB and under 3: not met) |
| 11. growl | sidebands at f0 +- 115 Hz 13 dB under the fundamental (72 dB without), pitch kept |
| 12. altissimo with the tract | key 78 on the tenor: open throat 563 cents low (a lower register), THROAT 110: 27 cents |
| 23. safe | finite; 800 ms after the release -114 dBFS; the same twice to the sample |
| tuning | tenor Ab2 to C5 within 12 cents; the four presets' middle notes -19 to -6 cents |
| cost | 214 ns a sample a voice native (`build/s88kinds --time`), as FM4; the wasm engine with one voice 47 times real time |

**What was not done, or not met, as first built** (part 7 says what of it the review fixed). The regimes are close to one another, as a real cone's are (the first resonance of
a low note is weaker than the second): with a tight lip (LIP over about 64) or full breath the lowest notes
crack to the octave and the ear catches them late or not at all; the lowest two notes of the baritone's second
register overblow at the default lip. The fixes that hold this together (the apex 2.6 times long on the low notes, the
breath's support built from the threshold, the ear) are fitted, not physics. Altissimo speaks only for the lowest
notes over the second register, and only with the tract tuned (measured at key 78 on the tenor). Subtone is not dark
enough. The attack of a breathed or a cracked-and-caught note is slow (bari 48: 716 ms). Bends with the tract
(BEHAVIOUR 13) are not measured. Brass is the next stage: its lips, slots and brassiness (2.6 to 2.9) are not built.

**What a listener must still decide** (as first built; part 8 for now). Whether it sounds like a saxophone: the bark of a tongued forte, the breath of
the subtone, whether the growl is a voice in a horn or a ring modulator, whether the crack-and-catch on a low note
sounds like a player or a fault, and how the four sizes sit against the sampled ones.

---

## 7. The review: what was wrong, what changed, what holds now

Read as an acoustician, against part 2, and measured: every note of the four sizes at 44.1, 48 and 96 kHz, 168 renders
with every control at random ends (fast slurs over the whole range, pitch bends of two octaves a tenth of a second,
breath steps), the BEHAVIOUR list, every slur between nine notes of each size in both directions, and the recorded
saxophones harmonic by harmonic. The measuring was done on the model alone, natively (a harness that runs the kind's
start, block and tick the way the engine does, 32-sample blocks), with `tools/wind_measure.mjs`'s analysis; the
committed test `tests/sax-model.test.mjs` checks the same things through the wasm engine.

### 7.1 The questions

- **Is the bore conical in its reflection?** Yes, at low frequency. The "cylindrical saxophone" is two open pipes in
  parallel at the reed, the bore and the missing apex, so its input impedance is that of a cone of the whole length:
  resonances at every harmonic (Ollivier, Dalmont and Kergomard 2004). Measured: the octave key's octave is 1200.2
  cents, the 2nd harmonic is within 2 dB of the 1st on a low and a middle note. Two departures from a real cone,
  kept: the apex pipe is lossless and, on the low notes, 2.6 times the size's apex (fitted, so the low register holds),
  so its half-wave notch falls near the 3rd harmonic of the low notes and makes a deeper formant dip than a real horn
  (visible in 7.4 as the model's weak 3rd and 6th harmonics). A shorter apex (1 or 1.6 times) was tried: 15 to 62 notes
  of the range then crack to the octave or the twelfth at the presets' settings.
- **Does the reed beat?** Yes. The reed is a mass on a spring that stops dead on the lay (an inelastic stop) and lies
  there until the pressure across it lets it go; the flow is zero while it is shut. Its threshold and its extinction
  are the valve's: the tone starts at 0.34 of a slow breath ramp and, coming down, stops at 0.14 (hysteresis, as the
  inverse bifurcation Dalmont et al. 2005 describe), and LIP at 127 holds the reed shut (silence).
- **Does the cutoff come from a tone-hole lattice?** No. It is a second-order low-pass on the end's reflection at the
  cited cutoffs (800 Hz tenor to 1300 Hz soprano), with 0.6 of the wave over it still coming back, and on the top
  notes of the second register and the altissimo the cutoff is held at 1.5 times the note so the note's own resonance
  survives. It is the "practical form" of 2.4, not a lattice: it does not change with fingering except on the four bell
  notes, which take the bell's cutoff. A real lattice per fingering is the largest physical gap left.
- **Does the player's control behave as on a horn?** Threshold: yes (above). Brighter with breath: +3.3 harmonics a 10
  dB on the low and middle notes, +1.9 on a high one. Flat when loud: -2.7 to -10 cents a 10 dB (the target -15 to 0).
  Choking: yes, but only in the last stretch of LIP's travel (LIP 110 is still louder than LIP 50; LIP 127 is silent):
  a bite, not a gradual pinch.

### 7.2 What was wrong, and the fix (each in `Reed.cpp` or `Bore.h`, commented there)

1. **The vocal tract and the reed sang on their own.** The tract's answer to the flow was taken a sample late. The
   Bernoulli valve's slope is infinite where no pressure is across it, so that one-sample loop was unstable at tiny
   amplitudes: with THROAT high, after the breath had stopped, the voice came back by itself at -61 dBFS and stayed.
   Now the tract is solved with the flow in the same closed form (its filter is b0 u + z1, z1 known): the tail is
   silent (-168 dBFS).
2. **The glides were per sample.** Seven smoothing constants (the controls, the lip, the lines' lengths, the ear, the
   register key, the growl's wobble, the DC blocker) were fixed per sample, so at 96 kHz everything moved half as
   fast. Each is now set from a time. Tuning and timbre now agree across 44.1, 48 and 96 kHz (7.3).
3. **The ear killed good notes.** It called a note cracked when the octave's band held twice the note's power, which a
   low saxophone note does by nature (its 2nd harmonic is often the stronger). It then cut the breath under the
   threshold for 0.3 s and let it back at a crawl: the tenor's E3 never sounded (-36 dBFS), the bari's held notes took
   0.7 s. Now: ten times the power through narrower filters (a crack has no fundamental at all), only from 50 ms into
   a note or a slur, a 40 ms dip, and the support built again at the normal rate.
4. **The tongue struck the reed.** At a tongued note's start the reed was at rest and the tongue pushed it shut in a
   few samples: the reed's swept flow made a click 10 ms before the note (-34 dBFS). The reed now starts shut under
   the tongue, and the breath is built behind the tongue (the operator's attack runs faster by the tongue's share), as
   a player's is. Attacks fell from 47 to 100 ms (median by size) to 13 to 33 ms.
5. **Only the tenor was in tune.** The bore's correction was one formula fitted on the tenor; the soprano was up to 29
   cents flat. It is now a table by size and semitone (`ReedTune.h`), fitted by measuring each note at its size's
   preset and taking the error off, three passes.
6. **A bore stopped by the tongue rang for seconds,** and so did any bore far under the horn's range (a closed reed and
   the lossless apex pipe). Once the breath is gone the bore's ring now fades, an e-fold each 30 ms: a guarantee that
   the voice ends, not physics.
7. **Slurs down over the register's break went to the octave.** The cone's regimes hold (hysteresis): slurring from the
   second register to the first, the oscillation stayed in the new fingering's second resonance. Now a player eases
   the breath for a moment and builds the support again, as at a start. Fitted.
8. **The altissimo spoke on one note at one throat setting** (the tenor's F#5 at exactly THROAT 110). In the altissimo
   the bore's resonances are weak and the tuned tract's sets the note (Chen, Smith and Wolfe 2008); the bore's end is
   held reflecting there so the other registers hold, so the tract is made four times as strong there instead. Now
   the altissimo speaks over six semitones on the alto, tenor and baritone with THROAT about 105 to 120, and the
   throat bends it.
9. **No scoop.** The lip's give moved only the split between the apex and the bore, not the horn's length, so a note
   started at its pitch. Now the jaw's settle lengthens the horn at the start (3 % at a loose lip, less with the
   tongue) and settles over 100 ms. Fitted to the recordings' flat starts.
10. **The level.** The radiation's corner was moved from 1.5 to 3 times the bell's cut-in (holes of about a centimetre:
    ka = 1 near 5.4 kHz on the tenor), which matched the recordings' harmonics better (7.4); the gain was set so the
    presets play about as loud as the sampled saxophones (MODEL TENOR -25.4 dBFS against TENOR SAX PLAYED -21.5, the
    alto -25.4 against -23.9), and the soft limit on a voice moved to 2 (the engine takes a voice down well under it).
11. **The presets were blown too gently for the recordings.** BREATH 100 to 106 and LIP 38 to 40 (from 78 to 82 and 48
    to 50) put the centroid within 30 % of the recordings' (it was 60 %); NOISE 6 to 8 (from 15 to 20) puts the noise
    nearer theirs. The default WIND operator follows (Model.cpp).
12. **Frugal.** The ear's filters run only while it listens (two seconds), no noise is drawn when NOISE is 0, and the
    growl's hum takes one sine and one cosine a sample, not three sines.

### 7.3 Final numbers (the MODEL presets' settings, velocity 100, unless said)

| what | result |
|---|---|
| tuning | every note of each size's written range at 44.1, 48 and 96 kHz within 8 cents (the table fitted at 48 kHz to 0.4 cents); through the wasm engine -3 to 0 cents |
| 1. threshold | a breath ramp: speaks at 0.34, stops at 0.14 coming down; 0.1 is 50 dB under 0.9; BREATH 10 and 20 give -77 and -71 dBFS, 40 speaks (wasm) |
| 2. brighter with breath | +3.3 harmonics a 10 dB (tenor 49 and 56), +1.9 (tenor 64); BREATH 50 to 127 is 10 dB |
| 3. choke | LIP 127 silent at full breath; LIP 110 4 dB louder than LIP 50 |
| 4. octave key | 146.83 to 293.69 Hz, 1200.2 cents |
| 5. all harmonics | the 2nd within 2 dB of the 1st (tenor 46 and 58) |
| 7. tonguing | attack medians by size 13, 19, 23, 33 ms (soprano to bari); TONGUE 95 35 ms, TONGUE 0 105 ms to within 6 dB (wasm); the slowest are the lowest notes (tenor 44 119 ms, bari 37 115 ms) |
| 8. jaw vibrato | the lip moved 5 Hz: pitch 4.9 cents, level 0.6 dB, brightness 0.2 harmonics, all at 5 Hz (the brightness weakly: 28 % of its variance) |
| 9. flatter when louder | -2.7 to -10 cents a 10 dB |
| 10. subtone | MODEL TENOR SUBTONE: NHR -15 dB (met), centroid 8.7 harmonics (not met: wanted under 3) |
| 11. growl | sidebands 9.8 dB under the fundamental (56 without, wasm); the fundamental stays (a pitch tracker reads the growled note an octave low: the hum and the note share a long period) |
| 12. altissimo | tenor 77 to 82 with THROAT about 115: -24 to +1 cents; open throat: a lower register, 530 to 560 cents down. Alto 82 to 87 and bari 70 to 75 alike; the soprano only on some notes (89, 91) |
| 13. bends with the throat | THROAT 0.6 to 0.72 of travel: tenor 74 -76 cents, 72 -56, 68 -9 |
| slurs | 288 (nine notes a size, each to each): up, all land clean. Down over the break, 66 land in tune with a dip of 10 to 21 dB for about 50 ms (the breath eased); 2 land an octave high (the bari slurred to its lowest note) |
| cracks | none at the presets, at LIP 70, BREATH 127 or softly (BREATH 60, velocity 60); at LIP 80, 4 low notes go to the octave and 4 top notes go about 42 cents sharp (a tight lip) |
| 22. a section | four voices, their own seeds and -4 to +6 cents: the sum 4.8 dB over one |
| 23. safe | 168 renders, every control at random ends, 44.1/48/96 kHz: finite, under the voice's limit, -142 dBFS or less 1.8 s after the release |
| cost | the model alone 64 ns a sample natively (tenor, 48 kHz: 0.3 % of a core), 86 with GROWL; a WIND voice through the engine 200 to 210 ns (`build/s88kinds --time`; FM4 196 to 211); the wasm engine with one voice 47 times real time |

### 7.4 Against the recordings, harmonic by harmonic

Each recorded note (its loop as the steady part) against the model at the same key and its size's preset (0.6 to 1.1
s). Centroid in Hz; the harmonic difference is the root mean square, over the first 16 harmonics, of the model's level
less the recording's, each normalised to its strongest harmonic.

| note | centroid rec. / model | NHR dB rec. / model | attack ms rec. / model | scoop cents rec. / model | harmonics, rms dB |
|---|---|---|---|---|---|
| ALTO 54 | 1230 / 1482 | -36.8 / -23.0 | 29 / 22 | -47 / -11 | 8.1 |
| ALTO 62 | 1433 / 1870 | -33.0 / -29.1 | 47 / 16 | -42 / -18 | 10.7 |
| ALTO 76 | 1515 / 1854 | -34.2 / -26.8 | 22 / 11 | -29 / -36 | 11.6 |
| TENOR 44 | 1007 / 1058 | -26.1 / -19.6 | 27 / 119 | -3 / -15 | 6.6 |
| TENOR 56 | 1680 / 1475 | -27.0 / -25.6 | 27 / 20 | -11 / -19 | 10.3 |
| TENOR 72 | 2156 / 1762 | -45.2 / -27.5 | 12 / 13 | -11 / -49 | 11.2 |
| TENOR 84 | 2471 / (a lower register at the preset's throat) | -38.8 / | 8 / | -28 / | |
| BARI 40 | 1050 / 742 | -22.3 / -19.8 | 14 / 38 | -12 / -19 | 11.1 |
| BARI 48 | 1097 / 1009 | -32.9 / -22.4 | 16 / 31 | -39 / -1 | 9.5 |
| BARI 57 | 1633 / 1389 | -27.1 / -28.1 | 14 / 33 | -15 / -40 | 16.9 |

The mean harmonic difference is 10.3 dB (13.0 as first built). What is left: the alto 20 to 30 % brighter than its
recordings, the tenor and baritone 10 to 30 % darker; the model's 3rd harmonic (and 6th) weak on many notes, the apex
pipe's notch (7.1; the baritone's 57 worst, 16.9 dB); the model 4 to 18 dB noisier than the recordings (their noise
floor between harmonics is very low, and the model's beating reed adds energy between them even at NOISE 0); the low
notes' attacks slower (the low register is held back on purpose so it does not crack). The recordings are one take
at one dynamic each, so the brightness's growth with breath and the pitch's fall cannot be checked against them.

### 7.5 Not done, or not met

- Brass (2.6 to 2.9): built since, as its own kind, BRASS (part 9).
- A tone-hole lattice that changes with fingering (7.1). The cutoff is a filter at a fixed frequency per size.
- Subtone is not dark (centroid 8.7 harmonics, wanted under 3). Near threshold the model jumps straight to a large
  oscillation (an inverse bifurcation), and the radiation brightens what leaves; a darker subtone wants the lip's
  damping of the reed's motion to matter more than it does here.
- Slurs down over the register's break dip 10 to 21 dB for about 50 ms (a real player's is smoother).
- The choke comes only at the very end of LIP's travel, not as a gradual pinch.
- The low register's protection is fitted, not physics: the apex 2.6 times long on the low notes, the breath's support
  built from the threshold, the ear, the eased breath on a slur down.
- The soprano's altissimo is patchy; no size speaks above about six semitones over the second register.
- Jaw vibrato moves the brightness only weakly (0.2 harmonics).
- Multiphonics: not modelled (no lattice).

---

## 8. LISTEN FOR

What no number here settles, in the order worth listening:

1. **Is it a saxophone?** Play MODEL TENOR from Ab2 to C5, slowly, then MODEL ALTO and MODEL BARI. Against TENOR SAX
   PLAYED and ALTO SAX PLAYED: does the model sound like a horn in a room or like a synthesizer's reed?
2. **The attack.** A tongued note (MODEL ALTO FUNK) should bark; a breathed one (MODEL TENOR SUBTONE, or TONGUE 0)
   should bloom. Is the start's scoop (10 to 50 cents, settling in 100 ms) natural or seasick?
3. **The low notes.** The tenor's and bari's bottom fifth: do they honk, and is their slower start (about 0.1 s)
   acceptable? Blow them hard (BREATH 127, LIP 80): a crack and a catch is what a player does; does it sound like one?
4. **Slurs on a MONO track.** Up is smooth. Down over the break (C#5 to A4 written, on any size) the breath eases for
   about 50 ms: a real slur, or a hiccup?
5. **Loud against soft.** With aftertouch on BREATH: does the tone open up and edge as it gets louder, and is the slight
   flattening at full breath (up to about 10 cents) right?
6. **GROWL** at 40 and 80: a voice humming into a horn, or a ring modulator?
7. **The altissimo.** The tenor's top: play F5 up (sounding) with THROAT about 115 and move THROAT a little: the note
   should speak and bend. Is it a squeal a player would make?
8. **NOISE** at the presets' 6 to 8: enough breath in the tone? The recordings are cleaner.
9. **The sizes.** Is the soprano too thin, the bari too dark (it measures 10 to 30 % darker than its recordings)?

---

## 9. Built: BRASS (`src/stellate88/Brass.cpp`, `BrassTune.h`)

A kind of its own, BRASS, cost 3 (as WIND), its models the instruments: TRUMPET (B-flat), FLUGEL (flugelhorn),
TROMBONE (tenor), HORN (double horn, F and B-flat) and TUBA (BB-flat). Its fields, named as a player names them:
BREATH (`pos`, the mouth pressure), LIP (`posY`, the lips' tension: on the note at the middle, a slot down or up at
the ends), VALVE (`posZ`, valves part way down; not the trombone), SLIDE (`posZ`, the trombone: how the slide moves
between notes, quick or a smear), BRASS (`damp`, how readily the wave steepens: 0 none, 50 the instrument as built,
100 twice), MUTE (`snap`, open, straight, cup, harmon by quarters; not the horn), HAND (`snap`, the horn: out, in,
stopped), TONGUE (`cons`) and FLUTTER (`breath`, the rolled tongue). The operator's envelope is the breath.

### 9.1 The model

- **The lips** (2.6): one mass on a spring, outward striking, the opening x in mm pushed open by the pressure across
  it (mouth less mouthpiece, kPa), damped, and critically damped while closed (the flesh). Its resonance sits under
  the slot's frequency by a ratio LIPR (0.80 to 1.03 of it), the outward valve playing above its own resonance (Wolfe,
  UNSW). A second, weaker mode (review, 9.5) moves the same opening: its resonance 1.15 times the first's, over the
  note, driven by the mouthpiece's pressure (it opens as that pressure rises: the inward-striking resonance that
  Newton, Campbell and Gilbert 2008 measured above the played note on players' lips), its give a fifth of the first's.
  The flow through the slit is Bernoulli's, solved each sample in closed form together with the mouthpiece's answer
  (as Reed.cpp solves the reed). LIP moves both resonances by up to a slot each way. The lips' rest opening, give and
  Q scale with the note (tighter, stiffer and sharper up the range).
- **The mouthpiece** (2.7): a Helmholtz resonator between the lips and the bore, the cup's compliance and the throat's
  inertance, its popping frequency 1000 Hz (trumpet), 800 (flugelhorn), 600 (trombone), 750 (horn), 350 (tuba)
  (**direction**: set by the bore fit below, inside the 800 to 1000 Hz the plan gave for the trumpet; no source read
  gave a number).
- **The bore and the bell** (2.7): one delay line, the round trip, read with Lagrange interpolation, its end a
  reflection: a second-order low-pass at the bell's cutoff (trumpet 1.5 kHz, flugelhorn 1.1, trombone 750 Hz
  (**cited** 700 to 800, UNSW), horn 1 kHz, tuba 500 Hz), a low cut at the open horn's pedal, a 2 Hz all-pass that
  inverts DC, two first-order dispersion all-passes, and the walls' loss rising as the root of frequency (Bore.h
  WallLoss). `tools/brass_bore.mjs` computes the input impedance at the lips of exactly this (mouthpiece, line,
  reflection) and fits the dispersion corners and the popping frequency so the resonances from the second up stand on
  the harmonic series of the missing fundamental, open and with the valves all down. The fit (**measured**, the tool,
  48 kHz): resonances 2 to 8 within about 10 cents of the series on every instrument (the second the worst, +5 to +25
  cents), the horn's to the 16th; the first resonance at 0.86 to 0.88 of the fundamental and 10 to 20 dB under the
  others, too weak to play (2.7: the pedal is played on the series, not on resonance 1).
- **Tuning the bore to the note**: at a note's start or a change of fingering the line's length is found from the
  impedance itself (a grid and a golden-section search for the peak near the slot, three passes), so the resonance
  stands on the note whatever the filters do to the phase. Then a table (`BrassTune.h` TUNE) takes off what the lips
  add: an outward valve pulls the note sharp of the bore, 13 to 47 cents here, measured note by note at BREATH 90 and
  tuned out. The same fit found, for each note, the run of lip ratios over which it sounds on its slot, and LIPR is
  that run's middle. (Refitted in the review, 9.5: TUNE -5 to 36 cents, the note a little above its bore's resonance
  as a player's is, Boutin et al. 2020.)
- **Valves and slide**: a fingering chooses the slot and the semitones of tubing (fewest valves first; slots 7 and 11,
  flat or sharp on a real horn, and 13 up avoided; the pedal last). A valve is a second tap on the line, crossfaded as
  the valve travels (4 ms); a half valve (VALVE) is that second tap, a semitone away, mixed into the loop: two horns at
  once, the resonances split and weakened. The trombone's slide is the tap gliding (SLIDE: 25 ms to 300 ms), and it
  follows the pitch as it bends: the pitch bend and the LFO's vibrato on the trombone move the slide, on the others
  they move the lips (lipping, a lip vibrato).
- **The steepening** (2.8): the wave leaving the mouthpiece passes two short sections (four before the review), each read sooner where the
  pressure is high (the peaks travel faster: Msallam et al. 2000's pressure-dependent delay), never so far that a
  later sample overtakes an earlier one (a shock, not a fold). The push is Hamilton and Blackstock's dx/dt = c + 1.2 u
  with u = p / (rho c), over the instrument's cylinder-equivalent length (the brassiness potential's share of the
  length, after Pyle 2010 and Myers et al. 2012: trombone 0.80, trumpet 0.70, horn 0.50, flugelhorn 0.40, tuba 0.25,
  **direction**, the ordering cited, the values set here), then 1.5 times that (set so the trumpet's and trombone's
  slopes reach the target), times BRASS. It lives in the outgoing wave inside the loop, not on the output.
- **What leaves**: the part of the wave the bell does not turn back (the bell's high-pass, the complement of its
  low-pass), then the mute (a high-pass, a resonance between 1 and 3 kHz and a top cut for each kind, after Wolfe's
  "formants in the 1 to 3 kHz range"; the values set here, not fitted) or the horn's hand (a top cut as it goes in,
  stopped: thin and buzzing near 3 kHz). An open bell beams its highs forward (review, 9.5): toward the listener the
  pressure rises as ka above ka = 1 (a the bell's radius), up to 12 dB; none for the horn, whose bell faces away, 6 dB
  for the tuba's, which faces up; a mute radiates through its own openings and does not beam. The level is evened
  over the range (the model's own falls 6 to 10 dB an octave down; a player evens much of it out).
- **The player**: BREATH sets the mouth pressure (none at BREATH 0, up to 5 to 7 kPa, inside UNSW's under 1 to about
  10; a player blows harder for the higher slots), velocity adds to it; TONGUE holds the lips at the start and lets go (a hard tongue
  fast, a soft one slow) with an accent of pressure; a slur on a MONO track keeps the lips going and moves them (and the
  valves, or the slide) to the new note; FLUTTER closes the slit at 25 Hz; air noise follows the flow.
- **Under the range** (an addition the plan did not ask for): below its lowest note an instrument is made bigger by
  octaves (a bass trumpet, a contrabass tuba): the same horn run at a half (a quarter...) of its rate, so its every
  frequency falls an octave and it costs less. The trombone's pedals and the gap under its E2 play this way.
- **Rate**: the model runs at the engine's rate up to 50 kHz (at 96 kHz, at 48), interpolated up. Memory: the line
  (up to 1990 samples a round trip) and the two sections, in the operator's 4096 floats; the state in its 2048 bytes.

### 9.2 Measured (`node tests/brass-model.test.mjs`, the wasm at 48 kHz, the MODEL presets, velocity 100, unless said)

After the review (9.5). "Native" is `tools/brass_play.cpp`, the same source run natively at 48 kHz, which sweeps what
the test does not.

| | target (part 3, 4) | here |
|---|---|---|
| in tune over the range | ±10 c | every third semitone of every instrument within 1 c, and up to four over the top (trumpet 52..88, flugelhorn 52..85, trombone 40..79, horn 35..80 within 2, tuba 26..68); every semitone within 2 c, native; six or seven over the top the flugelhorn, trombone and horn go 5 to 11 c flat |
| an octave under | | within 1 c, the tuba's lowest (14) 7 c |
| pitch against breath (native, tuned at 90) | | BREATH 40: -4 to -19 c, 60: -3 to -10, 110: +2 to +7, 127: +5 to +12 (trumpet 72 and 60, trombone 53 and 46, horn 63, tuba 39) |
| 44.1 and 96 kHz | | 0 c (the test), within 1 c on six notes native; every control at its end finite, peak 0.27 |
| threshold | silent below | BREATH 5: -115 dBFS; BREATH 20: -53 dBFS, -13 c. Native, held 2.5 s: most notes speak by BREATH 15 to 25; the tuba's lowest by 30; the longest valve fingerings on the second slot (trumpet E3, trombone G2, horn B1) need 50. A slow BREATH ramp: speaks at 31 (trumpet B-flat4), 40 (trombone F3), 57 (tuba E-flat2) going up, stops at 6 to 11 coming down |
| louder, brighter | | BREATH 5 to 127: -115 to -15 dBFS; the centroid 3.3 to 6.2 harmonics |
| the slots (BEHAVIOUR 14, 16) | | LIP 100 on the open B-flat4 cracks to D5 (+380 c), LIP 10 falls to F4 (-492 c), LIP 76 holds it (+9 c) |
| lipping (17): LIP moved slowly from the middle | down to -50 c, less up (UNSW); a tone down, half a semitone up (Boutin et al. 2020) | the test, trumpet B-flat4 (mod wheel to TABLE Y): down 81 c, up 117 c before the jump. Native, the most held before the jump, up/down: trumpet B-flat3 +203/-36, F4 +220/-71, B-flat4 +126/-59, F5 +49/-36, B-flat5 +34/-41; trombone B-flat2 +207/-38, F3 +231/-66, B-flat3 +132/-57, F4 +74/-42, B-flat4 +25/-39; horn F3 +111/-61, F4 +67/-31; tuba B-flat1 +199/-53, B-flat2 +160/-72; flugelhorn B-flat4 +144/-87. **Down met** (36 to 87 c, from 30 before); **up more than down on the low slots, not met** |
| lip slur (15) | under 30 ms, dip under 10 dB | the test (trumpet F4 to B-flat4, MONO): on the new note 70 ms after the key, the level dipping 19 dB. Native, twelve slurs on five instruments: 60 to 200 ms, mean 106 (161 without the flick, 9.5), the deepest dip -22 dB; down a slot the dip is 2 to 7 dB. **Not met** |
| slide glissando (18) | steps under 30 c in 5 ms | a 2-semitone bend over 0.8 s: steps 3.2 c at most, ending at -200 c; the trumpet, bent the same, stays on its slot (-15 c) |
| brassiness (19): L9's rise over L1's, BREATH 70 to 127 | over 3 trombone and trumpet, under 2 flugelhorn | at B-flat4 (the test): trombone 4.2, trumpet 4.4, flugelhorn 2.6, horn 4.9; tuba at F4 2.1; trombone at B-flat3 3.6. Native, at B-flat3 / F4 / B-flat4: trumpet 1.8 / 3.3 / 4.1, flugelhorn 2.8 / 3.2 / 2.6, trombone 3.4 / 4.5 / 4.2, horn 3.2 / 4.6 / 4.7, tuba 2.2 / 2.1. Trombone and trumpet over 3 **met** at B-flat4; the flugelhorn under 2 **not met** (2.6); the horn steepens as much as the trombone (its long narrow bore), which part 3 did not ask for |
| BRASS | | trombone at BREATH 127, the centroid 2.65 (BRASS 0), 3.24 (50), 6.55 (100) harmonics |
| centroid against the recordings (3.4), native, BREATH 90 (110) | ±25 % | trumpet 72: 1595 (1940) Hz against 2264, 79: 1768 (2101) against 2802; trombone 46: 481 (561) against 1163, 53: 776 (887) against 1120, 63: 962 (1189) against 1206; horn 45: 421 (473) against 718, 51: 472 (529) against 762, 63: 783 (923) against 1022; tuba 29: 287 at 110 against 253, 39: 278 (291) against 303, 54: 443 (502) against 335. Met: trumpet 72 at 110 to 127, trombone 63 at 110, horn 63 at 110 to 127, the tuba's lower two. **Not met**: the trombone's and horn's low notes (40 to 60 % under at any breath), the tuba's high one (32 % over) |
| harmonic by harmonic, the first second (native, BREATH 90, dB under the strongest, H1 to H12) | | trumpet 72 recording -7 0 -1 -7 -7 -7 -13 -18 -22 -26 -24 -24, model -1 -1 0 -5 -9 -17 -20 -26 -32 -37 -44 -46: within 6 dB to H5, then 10 to 22 dB short. Trombone 46 recording -25 -17 -13 0 -9 -5 -8 -8 -8 -14 -5 -16, model -6 -5 -1 0 -6 -8 -14 -23 -23 -26 -29 -35: the recording's first three far weaker, its highs flat to H12; the model's fall. Tuba 39 recording -10 0 -1 -6 -5 -10 -15 -23 -26 -27 -32 -35, model -6 -4 0 -1 -9 -12 -24 -27 -44 -28 -46 -42: close to H8 |
| mutes (21) | 6 dB down, a peak in 1 to 3 kHz | straight -6.2, cup -7.9, harmon -6.1 dB on the open bell; the share of the power in 1.3 to 2.1 kHz: open -3.8 dB, harmon -1.0 dB (native centroid open 1549 Hz, straight 1545, cup 1232, harmon 1508: the open bell now beams its highs, 9.5) |
| horn stopped | | centroid 759 Hz hand out, 1017 stopped |
| half valve (20) | NHR +10 dB, level -6 dB | level -9.8 dB, NHR -22.9 to -9.8 dB (+13). **Met** |
| flutter | | the level's 20 to 30 Hz modulation -56 to -24 dB |
| tongue | | TONGUE 100 to within 6 dB of the held level in 80 ms, TONGUE 0 105 ms |
| section (22) | | MODEL BRASS SECTION (two trumpets, a flugelhorn, a trombone, apart by a few cents, breath, lip and attack): -3 c, finite |
| safe (23) | silent within 2 s | -182 dBFS 350 ms after the release; deterministic to the sample |
| cost | | native, one voice, B-flat4 (the trombone F3 with vibrato): trumpet 80, flugelhorn 81, trombone 83 (84), horn 90, tuba 47 ns a sample; before the review 107, 111, 111 (163), 108, 59. `build/s88kinds --time` (the whole kind, a busy machine): 196 to 237 ns a sample. The wasm, one voice and the engine, 46 times real time |

### 9.3 Not done, or not met

- **Slurs are slow.** 60 to 200 ms with dips to -22 dB, where a player's is under 30 ms and barely dips. The flick (a
  brief pull of the lips toward the new note, 9.5) took the mean from 161 to 106 ms; the rest is the bore's wave
  settling into the new standing pattern, which a one-delay bore with a two-mode lip does slowly. A player's tongue
  and air change with the lips; that is not modelled.
- **Lipping up beats lipping down on the low slots.** Boutin et al. measured about +50 c and -200 c on the trombone;
  here the low slots go up 200 c and down 40 to 70. The inward second mode lets the note go under the bore's peak
  (down 36 to 87 c, from about 30 before), but not a tone. A second degree of freedom with its own flow (Adachi and
  Sato's two-dimensional lip, or Boutin's sweeping flow) is the next step.
- **The low trombone and horn are dark.** At any breath their centroids are 40 to 60 % under the recordings', whose
  first harmonics are 13 to 25 dB under their strongest; the model's are within 7. A player's mouthpiece and bell
  pass less of the fundamental than this one-pole radiation. The tuba's highest is the other way (32 % bright). The
  bell's high-pass corner and the mouthpiece's popping frequency are fitted to the bore, not to these recordings.
- **The horn steepens as much as the trombone**, and the flugelhorn's slope (2.6) is over 2. The brassiness potential
  is the bore's (cited, 2.8); the ordering at one pitch is a consequence, not fitted.
- **The harmon is not fitted** to the MUTED TRUMPET recording: fitting its three filters went to their bounds (peaks
  of 20 dB and more) and still missed by 8 to 11 dB. Its filters are set by hand from UNSW's description.
- **The long fingerings speak late.** The longest valve combinations on the second slot need BREATH 50 to speak (most
  notes 15 to 25). Blowing them harder made the loudest breath tip low notes 60 to 80 c sharp, so the low slots are
  blown a fifth less than before the review and these speak later.
- **The trombone's own pedal** (slot 1) does not sustain in this bore: tried, it is silent or a wrong tone 270 to 350
  c sharp. The octave under the range plays the bigger instrument instead. UNSW: the pedal "does not correspond to a
  resonance"; the lips must be driven by the harmonics' resonances above it, which this lip does not lock to.
- **Not built**: double tonguing, shakes (a lip trill: LIP moved by an LFO comes close), falls and doits as gestures, a
  harmon's stem, the mutes' effect on the bore's resonances, the hand's pitch pull on the horn.
- The tables are fitted at 48 kHz, BREATH 90; other rates measured on six notes.

### 9.4 LISTEN FOR

1. **Is it brass?** MODEL TRUMPET from E3 to C6, slowly, against TRUMPET and CUBE TRUMPET (the samples); MODEL
   TROMBONE, MODEL HORN, MODEL TUBA against theirs. A horn's tone or a synthesizer's?
2. **Too dark?** The trumpet matches its recording's centroid at BREATH 110 to 127, the low trombone and horn never
   do. Blow harder (BREATH 110 to 127, or aftertouch): does it open into a blare, and is the blare brass or
   distortion? Is the low trombone too round?
3. **The bell's beam.** The open bell is now brighter toward the listener than a mute (a few dB over 2 kHz). Does the
   trumpet sound like it faces you, and the horn (no beam) like it faces away?
4. **BRASS** at 0, 50 and 100 on a loud trombone: which sounds right?
5. **The slur.** A MONO track, legato up the open slots (B-flat3, F4, B-flat4, D5, F5): a lip slur, or a hiccup (60
   to 200 ms, dipping up to 20 dB)? Down a slot should sound smoother than up.
6. **LIP.** Move it slowly from the middle (the mod wheel to TABLE Y): the note bends down 40 to 90 c, or up, then
   cracks to the next slot. A player's lipping and crack?
7. **The slide.** MODEL TROMBONE on a MONO track with glide, and the pitch bend: a trombone's smear?
8. **The half valve.** HALF VALVE up: the tone chokes and hisses. Airy, or noisy?
9. **The mutes** (MODEL HARMON TRUMPET, MUTE through its quarters) and the horn's HAND: recognisable?
10. **The section**: four players, or one chorused?
11. **Under the range**: the bass trumpet and the contrabass tuba made by the octave below: useful, or wrong?

### 9.5 The review

An acoustician's reading of the first build (commit ac879eb8), its questions, what was found, and what changed.

- **Is the lip valve outward striking, and does it lock to the bore?** Yes, one mass, (+,-), Bernoulli flow, solved
  in closed form with the mouthpiece. It locks: every note is on its slot, LIP 100 and 10 crack to the slots either
  side. But a lone outward valve plays only above both its own resonance and the bore's (linear stability), so it
  could be lipped up about 80 c and down only 30, the reverse of what players do: UNSW says players "can lip down
  rather further than they can lip up", and Boutin, Smith and Wolfe 2020 measured trombonists lipping down about a
  tone and up about half a semitone, the range about symmetrical about the bore's impedance peak, the normal note a
  little above it. Newton, Campbell and Gilbert 2008 measured on players' lips a strong outward resonance under the
  note and a weaker inward-striking one above it. **Changed**: a second lip mode at 1.15 times the first, driven open
  by the mouthpiece's pressure, a fifth of the first's give (more, 0.3, and the loudest breath broke notes 50 to
  100 c sharp). Lipping down went from about 30 c to 36 to 87; the tables were refitted so the note sits up to 36 c
  above the bore's resonance (a few notes 5 c under), as a player's does.
- **Slurs.** 95 to 180 ms with 12 to 21 dB dips, one slur (D5 to F5) failing. **Changed**: at a slur the lips' tuning
  is pulled 20 % toward the new note for about 20 ms (a player's lips move first; the number fitted, not cited). The
  mean went to 106 ms, all twelve land. Still slow (9.3).
- **Does the bell make the series, and is the pedal where a real one is?** The series: yes, every semitone within 2 c
  after the refit (1 to 5 c before), from the bell's low-pass and the fitted all-passes. The pedal: no. The octave
  under is the bigger instrument, and the trombone's true pedal, tried, does not sustain (9.3).
- **Is the brassiness in the propagation, growing with level and length, absent at piano?** Yes: Msallam's
  pressure-dependent delay, the potential times the cylinder-equivalent length, so a long narrow bore steepens more.
  At BREATH 70 the slope is small; the ninth harmonic rises 2 to 5 dB faster than the first from 70 to 127; BRASS 0
  takes most of it away. **Changed**: two sections, not four. The brassiness measured within 0.3 of four's on the
  test notes, a fifth less work a sample.
- **Brightness against the recordings.** The model was 35 to 60 % dark. Part of it: the radiation was the bell's
  high-pass alone, the power leaving, where a listener or microphone on the bell's axis hears it beamed: a piston's
  on-axis pressure rises as ka above ka = 1. **Changed**: a first-order shelf from ka = 1, up to 12 dB, none for the
  horn (it faces away), 6 dB for the tuba (it faces up); a mute does not beam. And the mouth pressure: it had a 0.25
  kPa floor so that BREATH 5 played a faint tone; that is gone (BREATH 5 is -115 dBFS), and the low slots, blown
  harder before, are blown a fifth less (at full breath they went 60 to 80 c sharp). The trumpet now meets its
  recording at BREATH 110 to 127; the low trombone and horn do not (9.3).
- **Stable at extremes and at 44.1, 48 and 96 kHz?** Yes: every control at its end, finite, peak 0.27, in tune within
  1 c at all three rates. The model runs at the rate up to 50 kHz (96 kHz at 48).
- **The half valve** choked but did not hiss (its NHR measured -5.8 dB). **Changed**: the leak's flow is turbulent, a band of noise
  in proportion to it, most at half open: NHR +13 dB.
- **The slide's small moves** retuned the bore through the full fit each block (163 ns a sample with vibrato).
  **Changed**: within 60 c of the last fit the bore's length scales with the frequency, the fit's correction kept: 84
  ns, the glide's steps 3.2 c.
- **Frugal**: 80 to 90 ns a sample native for one voice, from 107 to 111 (the tuba, run at half the rate, 47 from 59).
  Two steepening sections, the mute filters skipped when open, the slide's quick retune.
- **The tables** (BrassTune.h): refitted with `tools/brass_play.cpp` (the model's source run natively, the fit's
  numbers overridable): each note's run of lip ratios that holds its slot, from fresh starts, its middle LIPR; TUNE
  the cents of bore under the note, corrected twice on the residuals.

## 10. The second pass: the parts the fit pointed at, and the releases

### 10.0 The releases: what clicked, and why

The owner heard the fitted winds click at the release, nearly all of them. Two causes, one in the render and one in
the model.

**The render.** The listening script that made `winds-fit/after.wav` never released a note: it rendered each for its
whole length with the breath held and cut the buffer there, at full level. Every note ended in a hard cut. The
renders of this pass (`winds-pass2/`) release each note by its note off and keep its tail.

**The model.** Every preset is tongued (TONGUE 50 and over), and at the note off a tongued player's tongue stops the
note. In the first build it shut the opening in 4 ms. In the saxophones it also pushed the reed onto the lay; in the
brass it froze the lips where they were. The soprano's soft release read a corner 14 dB over its steady note's (below).
Now the tongue travels for 25 ms (a tongue's stroke is of that order: it is a muscle, not a valve), and as it closes it
damps the reed or the lips, as flesh on them does, rather than pushing or freezing them (`Reed.cpp`, `Brass.cpp`, the
threshold `STOP_TG` in `Bore.h`). Lengthening the breath's release was not the fix and was not done.

**The measure** (`releaseClick` in `tools/wind_measure.mjs`). In the 80 ms after the note off, every 2.5 ms, the
sharpest corner (the largest second difference) against the level about it (10 ms RMS, never under the steady note's),
in dB against the same reading of the steady note (the quarter second before the note off); and the share of the
signal over 5 kHz, in dB against the steady note's. A note released in its attack is read against its own attack. A
hard cut reads 20 dB and more, a tongue slammed shut 10 to 15; a recorded release -5 to +2. The high share counts only
where the release is within 20 dB of the note (under that it is the breath's noise outlasting a tone that never built).
It is in the fitter's checks (no fit ships a release past the recordings' 90th percentile, at least 3 dB, plus 3), and
in `tests/sax-model.test.mjs` and `tests/brass-model.test.mjs` for every model: pp, mf, ff, a short note, a long one,
and one released 30 ms into its attack (both under 6 dB).

The recordings' own releases (winds-iowa dynamics/, every note that has 150 ms of silence after it; corner and highs
in dB, median and 90th percentile; the median decay to -40 dB):

| instrument | notes | corner | highs | decay |
|---|---|---|---|---|
| alto | 96 | -4.1, -1.2 | -2.3, +1.0 | 335 ms |
| soprano | 96 | -4.3, -1.6 | -3.7, +1.2 | 279 ms |
| trumpet | 107 | -4.1, -1.8 | -4.1, -0.1 | 198 ms |
| trombone | 98 | -5.0, -0.3 | -3.2, +3.2 | 414 ms |
| horn | 5 | -4.4, +0.5 | +3.2, +19.2 | 103 ms |
| tuba | 100 | -0.9, +0.7 | +4.1, +18.0 | 331 ms |

(The horn has five releases with silence after them, too few to read; the tuba's and horn's high share is the breath's
noise after a short low tone.)

The model, the worst of its eighteen releases at its middle key (the six above and the tenor and baritone, which have
no recordings of this kind), before (commit aebc5590) and after the fix (before the horn's fit; with it shipped, the
tests read the worst corner 3.5 dB for the saxophones and 3.7 for the brass, the most highs 0 and 3.3):

| instrument | corner before | corner after | highs before | highs after |
|---|---|---|---|---|
| alto | -0.1 | 0.0 | -1.1 | -0.5 |
| soprano | **15.2** (pp short) | 4.2 (pp in the attack) | 2.1 | -0.2 |
| trumpet | 0.5 | -0.1 | -1.3 | -0.8 |
| trombone | 2.9 | 2.4 | **13.3** (pp in the attack) | -0.3 |
| horn | 1.5 | 0.0 | 0.4 | 0.7 |
| tuba | 3.7 | 5.3 (ff short) | 4.8 | 2.2 |
| tenor | 0.0 | 0.4 | -1.5 | -0.8 |
| baritone | 0.9 | 2.6 | -2.3 | -0.7 |

The tuba's ff short note, 5.3: it is not a click. Its high share is 2 dB over the steady note's, and its waveform
grows for 30 ms after the note off and then decays smoothly. A 0.3 s tuba note at ff is still swelling, and a bore's
length of wave (30 ms in the tuba) is in flight at the note off. The corner reading follows the waveform's changing
shape. A tongue travel three times as long read higher (6.8), not lower. It is over the recordings' tuba (0.7),
whose notes are all long.

Before this pass, rendered by its own listening script, every note clicked; rendered as here (each note released), the
models clicked only where the table shows it in bold. The owner's clicks were mostly the render's.

### 10.1 The parts built (each skipped at its default, so the shipped sound moves only where a fit ships a value)

| part | where | what | from |
|---|---|---|---|
| lips that close for part of each cycle (CLOSE) | `Brass.cpp` | the lips' rest opening less a share of the mouth's push: blown harder they are held shut for part of the cycle. A line over the keys, rail 0 to 0.9 | Bromage, Campbell and Gilbert 2010 (the lips filmed closed for much of the cycle loud, not soft); Boutin, Smith and Wolfe 2020 (no flow while they are shut) |
| breath that leaks past the lips or the reed (LEAK) | `Brass.cpp`, `Reed.cpp` | band noise (2.5 kHz brass, 3 kHz reed) heard from the player, its flow the root of the mouth's pressure, so its share of a soft note is larger than of a loud one | Fletcher and Tarnopolsky 1999 (the tone grows about 15 dB a doubling of pressure); Chafe 1995 (noise pulsed with the flow: the existing AIR/NOISE) |
| the attack's two gestures | the fitter (`play.tongue.*`, `play.attackx.*` by dynamic; `fit.cpp` reads `attackx` from the gesture) | the tongue's release and the breath's rise fitted per dynamic, so a soft attack may be slow and a loud one fast | (a fitter change, no engine change) |
| the player lipping the pitch back (LIPHOLD) | `Bore.h` `PitchEar`, `Brass.cpp`, `Reed.cpp` | the player's ear: two band-passes at the note and a zero-crossing period in the mouthpiece, its error in cents smoothed over 0.15 s, fed back to the lips' tuning (brass, at most 150 c) or the reed's (at most 100 c) | Boutin, Smith and Wolfe 2020 (lipped about 10 % either side); the gain by judgement |
| radiation by key, against the bell's cutoff (HP a line, RADS) | `Brass.cpp` | the radiation corner a line over the keys, and the slope under it: 0 the bell's reflection's complement, 1 toward a piston's 6 dB an octave, -1 toward 18 | Fletcher and Rossing 1998; Benade 1976 |
| the reed's own resonance (REEDF) | `Reed.cpp` | a scale on the size's reed frequency, rail 0.7 to 1.2 | a review's table of reed resonances 1.9 to 3.3 kHz (Acta Acustica 2024, read second hand) |
| the saxophones' cutoff (FC rail) | `tools/fit/instruments/sax.mjs` | the rail 0.65 to 1.25 (was to 1.4, where the first fit sat) | Chen, Smith and Wolfe 2011: tenor 760 +- 250 Hz, soprano 1340 +- 240 |
| the tongue at the release | `Bore.h` `STOP_TG`, `Brass.cpp`, `Reed.cpp` | 10.0 | |

Cost: 10.4.

The vocal tract was not made a fitted part: Chen, Smith and Wolfe 2011 found no tract tuning in the normal range, and
the saxophones' rejected checks (10.2) point at the pp spectrum and attack, not at the tract.

### 10.2 The fits (`node tools/fit/fit.mjs all trumpet horn trombone tuba sax -- --apply --budget 600`, a loaded machine)

| instrument | result | loss fitted | loss held out | why not shipped, and what it points at |
|---|---|---|---|---|
| horn | **shipped** | 34.0 to 26.3 | 38.2 to 29.2 | (the soft notes much nearer: pp harmonics 12.8 to 4.2 dB rms, centroid 1109 to 695 Hz against 611; but ff darker, 757 to 572 Hz against 739, and ff pitch worse, 35 to 46 c. CLOSE 0.74 low to 0.08 high, LIPHOLD 0.38, AIR 0.67 to 1.84) |
| trumpet | accepted, undone by its test | 37.6 to 30.4 | 36.1 to 26.5 | `a half valve chokes the tone`: 5.8 dB of choke against the test's 6 (the fit's AIR 2.1 and the longer added tubing, LENV 0.96). The first seed was rejected for ff noise 6 dB over the recording's |
| trombone | rejected (both seeds) | 29.7 to 17.5 | 29.4 to 22.6 | ff fixed (harmonics 20.5 to 6.1 dB rms, centroid 1082 to 1710 Hz against 1871) but the held mf and pp harmonics broke (5.2 to 7.4 dB rms): one set of lips can not be bright loud and dark soft; CLOSE 0.21 to 0.32 is the part, too weak at the bottom of the dynamic |
| tuba (fitted since: section 21) | rejected (both seeds) | 59.0 to 31.4 | 68.0 to 36.9 | ff fixed (harmonics 19 to 5.8, centroid 409 to 689 Hz against 806) but the lowest soft note (26, pp) no longer sounds, the soft attack slowed (80 to 173 ms against 35) and a soft note went 23 c out: the low soft notes are the threshold, which the lips' model sets too high once PM rises (1.5, its rail) |
| saxophones | rejected (both seeds) | 34.2 to 26.8 | 47.8 to 47.0 | the held-out pp notes' centroid (1236 to 837 Hz against 2055) and attack: the held pp recordings are mostly breath (noise +4.9 dB over the harmonics as a median); REEDF went to its rail (1.2) both times, FC to 0.75 to 0.85: the reed wants a higher resonance than the rail allows |

The tenor, against a room recording at two levels (harmonic envelope and pitch only: a room is no measure of the attack,
the noise or the level; three notes pass the length rule): 7.9 to 9.4 dB rms, centroid 951 and 1345 Hz against 891 and
1402, pitch within 2 c. The baritone, against a sample library's short notes (trimmed and looped: harmonics and pitch
only, 36 notes): 11.5 to 12.4 dB rms, centroid within 1 to 14 % (1005 to 1183 Hz against 1165 to 1191), pitch with the
dynamic 31 to 49 c (the library's notes' own tuning is not known). Both are the shipped values: the saxophones' fit was
rejected, so nothing was carried.

### 10.3 The clarinet: not built then (section 12)

The WIND kind's register machine is the octave's throughout (`Reed.cpp`): the register hole at the middle of the
cone, the ear listening for a crack to the octave, the breaks and their hysteresis by octave, the tract's help in the
altissimo. A clarinet overblows a twelfth, its bore is a cylinder with no apex stub, and its register hole sits a third
of the way down. That is a second register machine, not a row in `SIZES`, and it was not a small change. The
recordings are ready (`flutes-reeds/clarinet-bb-iowa/dynamics`), and the fitter needs only a description.

### 10.4 Reviewed (a loaded machine; the other agents' jobs were running and were not stopped)

- Every model at its lowest, middle and top key, BREATH 45, 85 and 125, at 44.1, 48 and 96 kHz: no NaN, no DC (under
  1e-7), every note silent 0.5 s after its release. Not playing, as before this pass: each saxophone's top key at BREATH
  45 (breath only), the trombone's lowest at 45, the soprano's top at 125 at 48 and 96 kHz (970 c flat, another
  register). New: the shipped horn's top two keys at soft breath (76 and 77 at BREATH 45, 75 to 77 at 30) sound a
  semitone low (-109 to -126 c); before it, only 75 at 30.
- CPU: the fitter's own thread time, one voice: trumpet 92 to 111 ns a sample, horn 103 to 116, trombone 90 to 115, tuba
  54 to 60, saxophones 72 to 82 (the ear and the leak are most of it, and only when a fit ships them nonzero: the
  shipped horn). The wasm at 48 kHz, ten seconds of one voice, the engine included: 0.21 s (saxophones), 0.22 s (brass).
  One run each on a loaded machine: not a median.

## 11. Built: the flutes (`src/stellate88/Flue.cpp`, `AirJet.h`)

WIND's models 11 to 16: FLUTE, PICCOLO, RECORDER, PAN PIPES, SHAKUHACHI, OCARINA. They replace the kit's `jet.flute` graphs
for the flute and the piccolo; a song that has the old graph in it keeps it (a graph travels in the song).

- **The jet** (`wind::AirJet`, shared with the pipe organ). The air moving in the mouth pushes the jet as it leaves; the push
  arrives at the edge a share of the period later (TJ), through two poles (FJ: a fast swing dies on the way), and saturates
  as tanh; its rise drives the air column (Verge 1995). A loss as the square of the mouth's air (KV) is the eddies'.
- **The pipe**: a delay there and back with the tone holes' cutoff at the end; open, stopped (pan pipes: the odd
  harmonics), or a cavity with one resonance (ocarina).
- **The player**: BREATH, LIP (the jet's aim off the edge: the even harmonics), JET (its travel), PULSE (vibrato of the
  breath), FLUTTER, TONGUE (with a chip of air), NOISE. A soft note is let in over .1 s, one from mf up over .05 s.

A sax's lattice of controls and envelope are kept, so tonguing, slurs and lanes work as on the reeds.

## 12. The clarinets, the double reeds and the free reeds

- **CLARINET, BASS CLARINET** (WIND 9 and 10, `Reed.cpp`): the sax's reed on a cylinder. No apex; the period is two trips
  there and back; the register key opens a sixth of the way up and the twelfth speaks; over that the altissimo.
- **Over the range**: a conical horn asked for a note over its second register with THROAT at rest used to be silent. It
  now goes on up the second register, as a shorter horn would. THROAT at 60 and over is the altissimo as before.
- **At a note's start** the lip opens as the breath builds: .1 s at pp, .02 s at ff (the recorded notes').
- **FREE REEDS** (`FreeReed.cpp`, PHYS ACCORDION, HARMONICA, REED ORGAN and MELODICA): a tongue that swings at its own pitch
  (a van der Pol limit), the slit it opens and shuts, Bernoulli's flow through it held back by the air's mass and cut off
  sooner than it rises, radiated as its rise in time. Run at twice the rate. BANK brings in a second tongue, tuned apart.

## 13. The organs (`Organ.cpp`, `Tonewheel.cpp`)

- **PIPE ORGAN** (PHYS model 34): six ranks of air jets on pipes (stopped 16', principal 8', stopped flute 8', octave 4', fifteenth
  2', a mixture that breaks back), each speaking in its own number of cycles, each a hair out of tune (TEMPER), on one wind
  that sags as pipes fill and is shaken by SHAKE, its tremulant. STOPS draws them from one flute to the full organ; a rank not drawn
  costs nothing.
- **TONEWHEEL** (PHYS model 33): ninety-one wheels geared as the real ones (a hair off equal temperament), folded back where they
  run out, their phases read from the song's clock, so two notes that share a wheel share its phase; nine contacts closing
  over 4.5 ms (CLICK); percussion on the second or third harmonic; a scanner's vibrato and chorus; a valve (DRIVE); then the
  rotary speaker: a horn over 800 Hz and a drum under it, each with its own Doppler, level and brightness as it turns, the
  horn's echo off the cabinet, .8 to 6.7 turns a second, off the same clock, so a chord is one speaker's. DRIVE works on
  each note alone, not on the chord: two notes do not distort each other.

## 14. The fit through the whole engine (`tools/model_lab/tonefit.py`)

The [wind inventory](../tools/model_lab/wind_round4.md) distinguishes this historical fit from inherited parameters, neutral settings and manual edits. The current tool routes these instruments to the locked wind study.

`tools/fit/play.cpp` (`s88playfit`) plays patches through the engine with any fitted constant set for the job. For each
candidate the fitter renders every third key and the ends of the range at pp, mf and ff; solves the radiation (a smooth curve
over frequency, the same for every note) straight from the recordings; and scores what is left: each harmonic's error, the
breath's level, the range from pp to ff, evenness along the keys, tuning between dynamics, notes that do not speak, late or
wobbling ones. CMA-ES moves only the nonlinear constants. The radiation is stored as at most six filter bands an instrument
(`tools/fit/radiation.json`, `Radiation.h`), never as a note's partials. The other two thirds of the keys decide: a fit
that does not beat the shipped model there, or that loses a note there, is dropped. `tune()` then measures every key of the
built engine and takes its cents off.

How near is near: two neighbouring keys of one recorded instrument differ by 5 to 6.6 dB harmonic by harmonic (flute 5.0, alto
5.0, oboe 5.7, bassoon 6.0, clarinet 6.6; the trumpet only 2.0), so a model at that figure is as near a key as the key next to it.

**A held note is never still** (`tools/model_lab/unsteady.py` on notes from `windkit.py`): its level drifts .2 to .4 dB under 3 Hz and
trembles .1 dB over it, its pitch 1 to 1.8 cents and .5. The models held theirs to .01 dB and .04 cents. `KindVoice.cpp`
now moves the breath and the pitch of every wind and brass by that much, scaled by the patch's PLAYER (0 leaves the old
stillness).

## 15. The faults the ear would find first (measured, and mended)

- **Brass were rough at every note.** Between the harmonics lay a hiss 27 dB under the note (the recordings': about 45). Not
  the air: with no noise drawn at all it stayed. The lips' extra damping came on whole at the first sample they met, so each
  cycle's closing was thrown about by up to a sample, and the bore's slow modes rang on it. The damping now grows as the
  lips press together, whole at four times the rest opening: 45 to 55 dB under the note on all five horns. The fits before
  this had been trading the spectrum against that noise.
- **Reeds began their low notes twice.** The alto's lowest four keys, and the bassoon's from D2 to B flat 2, spoke an octave
  high, were heard to crack, were let go and began again: a hole of 10 to 30 dB from 80 to 160 ms. The mouth now leans on the
  reed a little at the note's own pitch as it starts (a quarter of the reed's closing pressure, an e-fold each 90 ms), and
  the register meant takes at once. No key of any reed falls back more than 5 dB now. The brass start the same way, which
  halves the time the low notes take to speak (tuba E1: 375 to 240 ms).
- **Brass slurs landed between notes.** 14 to 87 of 300 slurs a horn settled on a chord of two slots. Three causes: the fitted
  constants were read at the first note's key, the lips' flick past the new slot was too large, and the old note's ring
  stayed in the bore. Constants follow the key; the flick is halved; the bore loses two thirds of its ring as the valves
  move, over 2.4 round trips (a tuba's takes 80 ms, a trumpet's 20); and the mouth leans at the new note's pitch as at a
  note's start, which halves the hole between the notes (the median from 9 dB to 4). No slur of 1,600 lands wrong now.
- **Brass sang on after the note's end**, a third of a second within 9 dB: the stopped lips closed a bore with no loss. A
  released horn now loses an e-fold each 60 ms.
- **Reeds fell silent in slurs down over the break**, 20 to 39 dB for a tenth of a second at the worst (the alto's G4 down a
  fifth, softly). The breath is eased for 18 ms, not 30, and the mouth leans at the new pitch: 10 dB at the worst on any reed.
- **The flutes and the double reeds were held dead straight** (under a cent of movement). A flutist's vibrato, measured on
  recordings at three dynamics: 5 a second, 25 cents from top to bottom, 4 dB, in step. PULSE gives that now at its old
  setting; the oboe, cor anglais and bassoon have a smaller one, from the player, once a note is a third of a second old.
- **Hiss.** The eddies of the flutes' jet and the air past the brass player's lips were white far above where the recordings'
  end: +10 to +23 dB over 8 kHz. Each now falls off above its own size (6 kHz; 3.2 kHz).
- **Saxophones over their range** speak at every velocity to 40 semitones over the lowest note: up there the reed speaks only
  near one breath, so the player keeps to it and the loudness follows by the gain.
- **Blown past fortissimo, brass went a semitone sharp and rough** (BREATH 127, velocity 100: every key of the trumpet, 17 of
  18 of the trombone's). The lips' breath now levels off there; what is over it is heard as edge (the steepening) and
  loudness. Every key tested holds within 26 cents, but for the horn's lowest three (76 to 88 at the very hardest).
- **The softest touches were silent** on brass, clarinets, low saxophones and free reeds. The player's breath has a floor a
  little over what the note needs to speak, and the loudness goes on falling under it by the gain.
- **The trumpet's mutes were hardly quieter than its bell** once the horn was brighter: they are 5 to 9 dB down now.
- **A harder touch could be quieter.** A reed has two ways of moving, one that never shuts and one that beats, and the
  tenor changed from one to the other between velocity 66 and 76: 5 to 7 dB down and 10 to 18 cents flat on 21 of its 33
  keys, 2 to 3 dB on 12 of the soprano's. The recordings hold two or three dynamics, so no fit had seen it. The fitter
  (tools/model_lab/tonefit.py) now also plays each candidate up nine velocities on six keys, and it costs a setting to be
  quieter, or to jump in pitch, for a harder touch. The tenor refitted so: none of its 33 keys; the soprano: 3, the topmost.
- **BREATH drawn down did the same**, on 27 of the tenor's keys. On a saxophone the lip now closes with it and the pressure
  falls less, so the reed goes on beating: 6 keys are left, 2 dB each.
- **A slurred note could stay in the other way of moving** (a tenor's: 83 of 636 settled 3 dB or more, or 6 cents, from the
  same note tongued). A slur has a push of breath now, a note heard to crack is leant on at its own pitch, and the fitter
  plays each reed 14 slurs. 63 are left on the tenor: this is mended in part only.
- **The contrabassoon sounded the octave** at the top of its range: at key 49 its odd partials were 21 dB under its even
  ones, where eight recorded notes have them within 2 dB. tests/articulation.test.mjs caught it (the wave matched at half
  its period by .98). The new model matches there by .06, and passes on all 35 keys at three velocities. (The check is
  only good at the keys it names: a recorded key 48 has its odd partials 16 dB down, and would nearly fail it.)
- **TONGUE under 50** (no preset is there) starts a brass note on the breath, over a tenth of a second.
- **Every brass slur clicked**: the ring the bore loses went in one sample. It takes 3 ms.
- **Brass went sharp as it was played louder**, 5 to 20 cents from soft to loud, the most in the trombone's low octave and the
  horn's: a loud wave is steeper and comes round sooner. The player lips it back (`STEADY`): within about 5 cents on the
  presets, 7 on the plunger trombone's low B flat.
- **PLAYERS ran away on the lowest keys.** So big a horn is worked out at a few thousand samples a second, and the section's
  all-passes were tuned past half of that: a burst at the limiter, then silence. `tests/s88edges.cpp` holds it now.

## 16. The whole keyboard: the family rule and the bend (`Family.h`)

A keyboard goes from 21 to 108 and no horn does. Before, each model let its notes fade, flatten or stick where its range
ended. Now one rule serves every blown model: **past its range the next size of the family carries on.** An alto flute is
a flute scaled, a contrabass tuba a tuba scaled. So for a note `over` semitones outside, the instrument is made
2^(over/12) times larger (below) or smaller (above) and plays its nearest true note: the same bore, reed or lips and
radiation, all their frequencies moved together. The player is not scaled: attack, tongue, vibrato and the glide of a bend
stay in real seconds. In code each model works out its design at `sr * size` and its player at `sr`; `tickAt` runs the core
once for several engine samples (at 88 kHz and over) or two to four times for one (small horns, a short pipe).
Inside the range nothing is changed. The seam is one semitone like any other. (The tuba's longer horn begins at B1, inside its range: section 21.)

The saxophones keep their altissimo: with THROAT at 60 or more the family rule begins 44 semitones over the lowest note.

**A bend is the tubing on every horn.** Lips can pull a valved note about half a semitone before it drops off its slot, so
the pitch wheel never reached two semitones. Now a valved horn bends as if its tuning slide were long enough (12 ms), and
the player leans on the moving note as in a slur, or the high slots, closer together than a wheel's travel, let the bore
go by and take the next one. LIP still bends and cracks the note the old way.

## 17. A section (`Players.h`)

PLAYERS on BRASS sounds two, three or four on one line for the price of one horn and a few reads of a delay line. Each
further player is the first read back 2 to 19 ms late, with a drift of his own (3 to 8 cents), a vibrato of his own that
comes when the note is settled, two all-passes so that his partials are not in step, and a tone a little darker. The delay
is a late entry; the drift, not the delay, is what the ear takes for more than one. The section preset is a trumpet with
three beside it on the left and a trombone with two beside it on the right: seven players for two simulated horns.
Measured on G4 as each harmonic's level in the steady tone, dB rms about its mean: 4 to 7 dB for every harmonic, against 1
to 3 for the four simulated horns it replaced, which agreed with each other above the fourth harmonic.

**A chord on one horn.** A POLY track with one blown instrument on it used to keep one note of a chord. Now notes struck
together (within 30 ms) are that many players, and while two or more are held a new note is another player. A note over
one held is still a slur, and the note under it comes back when it ends (`Engine.cpp`, noteOn).

## 18. The bagpipe, the shehnai, the bottle and the whistle

- **BAGPIPE** (`Reed.cpp`): the oboe's double reed on a narrow cone with wide holes close together. The bag holds its
  pressure, so the touch does almost nothing to the tone. No tongue.
- **SHEHNAI** (`Reed.cpp`): the same reed on a short wide cone.
- **DRONES** (`Drones.cpp`): a bass and two tenors, the tenors 0.7 cents apart. They stand on the song's key, or, with the
  layer's pitch FIXED, wherever that is. A drone is steady, so it is not simulated by its reed: a cycle is worked out at the
  start (a pulse's harmonics, the even ones held back) and read from the song's clock. That makes one set of drones
  whatever is played: overlapping voices are in step and hand them on, so a chord has three drones, not nine.
- **BOTTLE** and **WHISTLE** (`Flue.cpp`): the ocarina's cavity. A bottle is Helmholtz's resonator with a slow start and
  much air. A whistler's mouth is one too, the lips the hole and the tongue the size (Wilson et al. 1971): almost a sine,
  its second harmonic about 45 dB down.

## 19. Notes tongued on one breath (`OneBreath.h`)

A run of separate notes used to be a run of whole starts: the level fell 30 to 54 dB before each and the breath began again from nothing, ten times a second, all alike. A player blows through such a run and only touches the air with the tongue.

**Whether the player goes on with a breath** is one decision for every instrument (`Synth.cpp`, `breathGoesOn`). The last note was let go no more than 70 ms ago, a twentieth of its breath is left by its own release, and the new note is not an accent or a phrase's first. A key struck again while it is held is a new note too. After a rest the start is a full one. So is the first note after PLAY, STOP, a jump or a host's loop: what the transport let go belongs to a take that is over, and no note takes it up (`Sequencer.cpp`, `endTake`). When a chord follows a chord on a POLY track, each new note goes on with the breath of the nearest player who has just let go; one who is still blowing keeps his note. An accent on a held key is a breath of its own, and the key under it is still down.

**How much tongue** is in a table: how far it shuts the way, how long, how fast it comes away, and how much lighter the notes between the beats are. TONGUE scales it. A recorder and a clarinet tongue cleanly, a flute and a sax lightly. The shakuhachi, the ney, the kaval and the quena start softly, and say a repeated note again with a finger. These last three go on with a breath only when notes come within a quarter of a second of each other.

**How it answers** is each model's own. A reed keeps its lip and its opening and finds its register again; down over the break it gets half the tongue, as more choked it. A flute gets a small chiff. Brass lips stop, and most of the last note is taken out of the horn.

Measured in a run of about eleven notes a second (dips in dB on the beat, half way, between):

| Instrument | Was | Now |
| --- | --- | --- |
| Trumpet, flugelhorn | 43, 48 | 14, 12, 10; 15, 11, 9 |
| Clarinet, bass clarinet | 47, 40 | 8, 14, 5; 11, 10, 8 |
| Oboe, bassoon | 45, 47 | 17, 9, 8; 9, 8, 7 |
| Alto, tenor sax | 47, 49 | 10, 6, 4; 9, 6, 5 |
| Flute, recorder, tin whistle | 49, 44, 31 | 11, 8, 7; 13, 10, 8; 15, 12, 10 |
| Shakuhachi, ney, kaval, quena | 54, 36, 36, 39 | 12, 9, 7; 3, 5, 5; 9, 6, 6; 10, 9, 7 |

**The trombone, the horn and the tuba still start each note afresh.** On so long a horn the last note goes round for another twentieth of a second, and lips that are only touched burble between it and the new one. Lighter and shorter tongues were tried and measured no better than a fresh start.

All of it is a guess at how players do it: there was no recording of a fast tongued run to compare with.

## 20. What clicked in the reeds, and the flute's breath

Four reeds clicked by ear (clarinet, alto sax, oboe, bassoon) where the cornett, the trumpet and the ney did not. Bursts above 6 kHz do not tell the two apart: the cornett has the most. There were two faults, and every reed had both.

**The end of a note.** A note that is not stopped by the tongue ends on the breath. The reed beat at full strength for some 60 ms while the breath under it fell, then dropped below its threshold and stopped: 20 dB gone in 20 ms, a knock. Now the lips close as the breath falls (`S.lips`), and the breath itself falls slower, so the tone is small by the time the reed stops. The measure is the most that goes in 20 ms while the note is within 10 dB of full, and it puts the instruments in the ear's order (a mean over three or four notes, dB):

| Instrument | Was | Now |
| --- | --- | --- |
| Clarinet, bass clarinet | 24, 13 | 6, 7 |
| Alto, tenor sax | 18, 14 | 7, 7 |
| Oboe, English horn, bassoon | 30, 24, 12 | 5, 5, 6 |
| Shehnai | 36 | 10 |
| Cornett, trumpet, ney, kaval, recorder, tin whistle | 6, 7, 4, 5, 6, 10 | the same |

**The start of a tongued note.** The bore changed its length while the last note was at full, and the tongue then shut the reed in 1.5 ms: 6 to 10 ms of splash between 1 and 5 kHz, cut off, the same at every note. Now the tip lands over 5 ms, the fingers wait for it, and one fingering fades into the next over 3 ms (`LAND`, `WAIT`, `CHANGE`). A slur changes over the same way. This one is measured by how steeply any band falls as the notes meet, and only against the same instrument as it was: the cornett's tone falls as steeply, all of it together, and is liked.

`tests/s88gestures.cpp` checks both, and the old reed fails.

**Quick fingers.** The wait and the fade have clocks of their own. A note that comes while the last one's fingering still waits gives that one its turn at once, and comes itself a little less late, so a run catches up and no note is left out; neither the wait nor the tongue takes more than about a third of a quick note. A fade once begun runs to its end, and then the next begins. A key let go in the wait speaks as it is let go. A key struck over a held one and let go before the fingers moved goes back with no hole. A bend over a register's break changes the fingering as a new key does. Every fingering of a run has at least 45 % of its note's length in the bore, down to notes 4 ms apart, though so short a note is a colour more than a pitch.

**How long a breath lasts.** The release as written is for the note; the breath under it lasts three times as long (`breathOut`), and whether the next note goes on with it is asked of that. A voice is given back 50 ms after it falls silent, once a tenth of the breath is left.

`tests/s88reeds.cpp` holds all this, from 4 to 40 ms and from 44.1 to 192 kHz. One wave let loose in the bore dies away however the fingers leap, down to a leap each 5 ms; leaping two octaves each 3 ms, which no hand does, a clarinet's was still going round after a second, no louder than twice what it was.

**The clarinet** was too even. Against a recorded one: a soft low note was too bright (its third partial 8 dB under the first where the recording has 22; now 13), the brightness of a held note stood still (.05 semitones; the recording .3, now .1), and neighbouring notes were too much alike (in the throat 1.5 semitones of brightness; the recording 4.2, now 2.1). So a soft note closes the reed more, the lip is never quite still, and each fingering has a colour of its own. Which fingering is the brighter is a guess.

**The flute** had its breath as a hiss straight to the ear, no stronger at a note's start than in its middle. It now breathes as the ney does (`FLUTE_BREATH`): into the pipe, a gust ahead of the tone, more of it in a soft note, and a slower start (a low note takes 85 ms to come within 3 dB, where it took 40; the recorded one takes 120). Between the partials at 1 to 2.5 kHz a low note at medium strength starts with its breath 28 dB under the tone (it was 40; the recorded flute 33, the ney 31) and holds it at 35 (it was 41; the recording 38, the ney 35). So it leans to the ney's side of the recording, by choice.

## 21. How a trombone's, a horn's and a tuba's notes start and end

`python3 -I tools/listen/spread.py starts` and `ends` measure the recordings, and our own when given a folder. The starts study uses Philharmonia phrases. The tuba start is a hand transfer. The ends study uses University of Iowa MIS runs for trombone, horn and tuba. The starts and the ends follow PLAYER, and at 0 are the old ones to the last bit. The trumpets and the cornett were heard and approved as they are, and take none of it. (How a horn is held, and how one note differs from the next, is in [PLAYER.md](PLAYER.md).)

**The end.** As the breath left the lips, each of our notes fell 15 to 35 cents: the same rubbery bend on every one. Recorded players hold the pitch, or let it rise. Now the bore shortens a little as the note is let go (`ENDS`). Cents moved, 60 ms after the note is 3 dB down:

| | Recorded, soft, medium, loud | Was | Now |
| --- | --- | --- | --- |
| Trombone | +10, +7, +3 | -15 | +2 |
| Horn | +16, +6, +7 | -18 | +5 |
| Tuba | -7, -3, -6 | -33 | -6 |

**The start.** Short tongued notes in one recorded phrase differ in how soon they come by half an octave (trombone, 16 notes) and by 1.4 octaves (horn, 154), and in how bright their first 50 ms are by 2.5 and 6 dB. Ours were within a quarter of an octave and 1.4 dB. Each note's breath now comes a little sooner or later (`OWN_START`): .9 octaves apart for the horn, .8 for the tuba, their first moment 2 to 3 dB. The trombone's had .6, and lost: heard blind it was turned down 2 to 0, and again 3 to 1 once its held notes moved, with 8 the same. Its notes still differ in colour, pitch and weight. There is no recorded tuba phrase to hold the last one to.

**Sooner, not later.** At first the starts were spread evenly both ways, and a listener who did not know which was which turned the tuba down five times and never chose it. A short low note that comes four times as slowly is over before it has a pitch, and what is heard is its air. Recorded single notes of a horn and a tuba come in 20 to 55 ms, and ours took 45 to 105. So theirs now go mostly to the quick side, and a tuba's is never slower than it is set to.

**The tuba's lowest notes.** Under B1 the valves run out on the third resonance and the tuba plays on its second, which is weak, and at 41 Hz an echo of it takes a twentieth of a second. So those notes blew air for a tenth to a quarter of a second before they had a pitch, and E1 and below often never found one in .3 s. A real tuba, played loud, finds it within 55 ms on every key but the lowest, C1, which takes 85. A harder push of breath, a longer or stronger buzz and lips already beating each helped one key and hurt another. What works is the rule of section 16, begun at B1: the note is B1's, on a longer tuba, with this one's bell. Milliseconds to a pitch, medium loud:

| | B1 | B-flat 1 | A-flat 1 | F-sharp 1 | E1 | D1 |
| --- | --- | --- | --- | --- | --- | --- |
| Was | 55 | 138 | 175 | 198 | 222 | never |
| Now | 55 | 60 | 68 | 88 | 102 | 118 |

This is so at every setting of PLAYER, 0 too. A soft E1 still takes 165.

**The air itself was left alone.** Against the note's body, the air in the first 100 ms of a recorded tuba is 20 to 25 dB down, medium and loud. Ours is 24 to 28.

**A tuba blown hard is brighter.** Ours was not. From soft to loud its tone over 1200 Hz grew by 5 dB, and the recorded one's grows by some 20, nearly all of it above mezzo forte. So a loud note was dull, and a soft one too bright. These lips give their mouth almost the same pressure however hard they are blown, and more steepening adds only a few dB on so wide a horn. The rest is now given at the bell: the shelf that stands for its beam goes up with the square of the blow (`BRASS_EDGE`), and tips about 450 Hz, so that a brighter note is not a louder one. It is part of the model, at every setting of PLAYER. No other horn has it. DB under the note's whole power, C2 to B2, median of 12 keys:

| | 600 to 1200 Hz, soft, medium, loud | 1200 to 2400 Hz |
| --- | --- | --- |
| Recorded (Iowa) | -18, -17, -5 | under the room's noise, -35, -14 |
| Was | -7, -6, -6 | -28, -26, -23 |
| Now | -11, -8, -5 | -35, -26, -15 |

On the notes that were not fitted, the error a harmonic went from 5.6 dB to 4.1, where two neighbouring notes of one real instrument differ by 5 or 6. The lowest octave is still short of the top a real one has when loud, by 10 dB or so.

**The recorded growth is steeper than this.** The fourth power fits it better (3.8 dB), and a listener who did not know which was which turned it down on every phrase, 8 to 0: a hum that turns into a blat from one note to the next. A run of recorded notes at three loudnesses does not say how the way between them goes. With the square, spread over the whole reach of the blow, the same phrases came out even, the loud ones for it and the soft ones against.

Two things to know before it is fitted again. The fitter could not see this fault. A low note's harmonics stand so close that they leaked into the noise measured between them, which hid everything over 500 Hz of a loud E1; `wind_score.py` now takes the floor from far above them. And left to itself it buys its score with breath: three runs in four matched the tone no better and the recordings' hiss much better. The shipped numbers are its best run, moved on by hand with the hiss held down.

A second recorded tuba (Philharmonia) is 20 dB darker than this one at every loudness. It too brightens by 20 dB from medium to loud, and that growth is what is copied here, more than how bright either is.

## Sources

- Adachi, S. and Sato, M. (1996). Trumpet sound simulation using a two-dimensional lip vibration model. JASA 99(2),
  1200-1209.
- Boutin, H., Smith, J. and Wolfe, J. (2020). Trombone lip mechanics with inertive and compliant loads ("lipping up
  and down"). JASA 147(6), 4133-4144, doi 10.1121/10.0001466 (read for this work: lipping up about half a semitone,
  down about a tone, the range about the bore's impedance peak, the normal note a little above it; the trombone's
  first resonance near 38 Hz).
- Benade, A. H. (1960). On the mathematical theory of woodwind finger holes. JASA 32, 1591-1608.
- Benade, A. H. (1976). Fundamentals of Musical Acoustics. Oxford University Press.
- Benade, A. H. and Lutgen, S. J. (1988). The saxophone spectrum. JASA 83(5), 1900-1907.
- Bromage, S., Campbell, D. M. and Gilbert, J. (2010). Open areas of vibrating lips in trombone playing. Acta Acustica
  united with Acustica 96, 603-613 (the lips' open area against their height; closed for part of the cycle loud).
- Chafe, C. (1995). Adding vortex noise to wind instrument physical models. Proc. ICMC, 57-60 (noise pulsed with the
  flow).
- Dickens, P., Smith, J. and Wolfe, J. (2007). Improved precision in measurements of acoustic impedance spectra using
  resonance-free calibration loads and controlled error distribution. JASA 121(3), 1471-1481 (the clarinet's cutoff,
  about 1.5 kHz).
- Fletcher, N. H. and Tarnopolsky, A. (1999). Blowing pressure, power, and spectrum in trumpet playing. JASA 105(2),
  874-881 (the sound grows about 15 dB a doubling of the pressure).
- Fuks, L. and Sundberg, J. (1996). Blowing pressures in reed woodwind instruments. KTH STL-QPSR 37(3), 41-56 (alto
  saxophone pp 1.8 to 2.6 kPa, ff 2.5 to 6.0; clarinet pp 2.3 to 3.2, ff 3.6 to 6.4).
- A review in Acta Acustica (2024) whose table gives reed resonances measured with a lip, 1.9 to 3.3 kHz, Q 4 to 7:
  read second hand through a summary, its title and authors not retrieved; to be checked before it is quoted.
- Campbell, D. M. (2004). Brass instruments as we know them today. Acta Acustica united with Acustica 90, 600-610.
- Chen, J. M., Smith, J. and Wolfe, J. (2008). Experienced saxophonists learn to tune their vocal tracts. Science 319,
  776. And (2011) Saxophonists tune vocal tract resonances in advanced performance techniques. JASA 129, 415-426.
- Cullen, J. S., Gilbert, J. and Campbell, D. M. (2000). Brass instruments: linear stability analysis and experiments
  with an artificial mouth. Acta Acustica 86, 704-724.
- Dalmont, J.-P., Gilbert, J. and Ollivier, S. (2003). Nonlinear characteristics of single-reed instruments:
  quasistatic volume flow and reed opening measurements. JASA 114(4), 2253-2262.
- Dalmont, J.-P., Gilbert, J., Kergomard, J. and Ollivier, S. (2005). An analytical prediction of the oscillation and
  extinction thresholds of a clarinet. JASA 118(5), 3294-3305.
- de Cheveigné, A. and Kawahara, H. (2002). YIN, a fundamental frequency estimator for speech and music. JASA 111(4),
  1917-1930.
- Fletcher, N. H. and Rossing, T. D. (1998). The Physics of Musical Instruments, 2nd ed. Springer.
- Gilbert, V., Simon, B. and Terroir, J. (2005). Vibrato of saxophones. JASA, doi 10.1121/1.2036027 (HAL hal-00474666;
  the attribution from the HAL record).
- Guillemain, Ph., Kergomard, J. and Voinier, Th. (2005). Real-time synthesis of clarinet-like instruments using
  digital impedance models. JASA 118(1), 483-494.
- Hamilton, M. F. and Blackstock, D. T., eds. (1998). Nonlinear Acoustics. Academic Press.
- Hirschberg, A., Gilbert, J., Msallam, R. and Wijnands, A. P. J. (1996). Shock waves in trombones. JASA 99(3),
  1754-1758.
- McIntyre, M. E., Schumacher, R. T. and Woodhouse, J. (1983). On the oscillations of musical instruments. JASA 74(5),
  1325-1345.
- Msallam, R., Dequidt, S., Caussé, R. and Tassart, S. (2000). Physical model of the trombone including nonlinear
  effects. Application to the sound synthesis of loud tones. Acta Acustica 86, 725-736.
- Myers, A., Pyle, R. W., Gilbert, J., Campbell, D. M., Chick, J. P. and Logie, S. (2012). Effects of nonlinear sound
  propagation on the characteristic timbres of brass instruments. JASA 131(1), 678-688.
- Kinsler, L. E., Frey, A. R., Coppens, A. B. and Sanders, J. V. Fundamentals of Acoustics (Wiley): a baffled
  piston's directivity, its on-axis gain growing as (ka)^2 in power for ka over 1 (from memory, not reread).
- Nederveen, C. J. (1969). Acoustical Aspects of Woodwind Instruments. Frits Knuf, Amsterdam.
- Newton, M. J., Campbell, D. M. and Gilbert, J. (2008). Mechanical response measurements of real and artificial
  brass players' lips. JASA 123(1), 14-20 (its abstract read for this work: a strong outward-striking resonance under
  the played note, a weaker inward-striking one above it).
- Ollivier, S., Dalmont, J.-P. and Kergomard, J. (2004). Idealized models of reed woodwinds. Part I: Analogy with the
  bowed string. Acta Acustica 90, 1192-1203.
- Pyle, R. W. (2010). The influence of mouthpiece cup shape on "brassiness". Proc. Second Vienna Talk, 117-120
  (the brassiness potential B and its definition, read for this work).
- Scavone, G. P. (1997). An acoustic analysis of single-reed woodwind instruments with an emphasis on design and
  performance issues and digital waveguide modeling techniques. PhD thesis, Stanford University (CCRMA).
- Schumacher, R. T. (1981). Ab initio calculations of the oscillations of a clarinet. Acustica 48, 71-85.
- Smith, J. O. (2010). Physical Audio Signal Processing. Online book, CCRMA (conical tubes, the trumpet, bell models,
  variable delay lines).
- Thompson, M. W. and Strong, W. J. (2001). Inclusion of wave steepening in a frequency-domain model of trombone sound
  reproduction. JASA 110(1), 556-562.
- Wilson, T. A., Beavers, G. S., DeCoster, M. A., Holger, D. K. and Regenfuss, M. D. (1971). Experiments on the fluid
  mechanics of whistling. JASA 50(1B), 366-372 (from memory of the literature).
- Wilson, T. A. and Beavers, G. S. (1974). Operating modes of the clarinet. JASA 56(2), 653-658.
- Wolfe, J. et al., UNSW Music Acoustics: saxacoustics.html, bore-angle.html, SaxTract.html, brassacoustics.html
  (read for this work; the numbers marked UNSW).
- Futterer, saxophone vibrato handout (Arkansas Tech University VDA), for the teaching rates.
- Yamaha, The Structure of the Saxophone (the three-degree taper of Sax's first instrument).

Volume and page numbers not read in the original for this work (Benade and Lutgen, Cullen et al., Msallam et al.,
Myers et al., Ollivier et al., Bromage et al., Chafe, Dickens et al., Fletcher and Tarnopolsky, Fuks and Sundberg, Scavone, Schumacher, Thompson and Strong, Wilson and Beavers, Dalmont et al. 2003 and
2005, Guillemain et al., Campbell) are from memory of the literature and should be checked before they are quoted
further.
