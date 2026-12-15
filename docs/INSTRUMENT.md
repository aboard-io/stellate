# The modelled instrument: parts and the join

The engine has three hand-built modelled kinds, each closed on itself: PIANO (`Piano.cpp`, docs/PIANO.md), WIND
(`Reed.cpp`, `Bore.h`, docs/WIND.md) and BRASS (`Brass.cpp`, docs/WIND.md part 9), and the older PHYS models
(`Bowed.cpp`, `Modal.cpp`, `Wind.cpp`). The goal is one general modelled instrument: the engine provides parts
(exciters, resonators, radiators), any exciter can drive any resonator through one standard two-way connection, and an
instrument is a small script that wires parts and carries fitted values. This document designs that connection, the
join, and reports a proof of it in code: `src/stellate88/Port.h` (the port, two modal resonators, two waveguides, five
exciters, a radiator) and `tests/port.cpp` (`build/porttest`, ctest `port`), which plays every exciter on every
resonator. Nothing here is wired into the engine's kinds, the UI or a preset.

## 1. What others do

**One loop, two halves.** McIntyre, Schumacher and Woodhouse ("On the oscillations of musical instruments", 1983)
showed that the reed, the bow and the flute's jet are one structure: a linear resonator, known by its impulse response
(the reflection function), fed back through a memoryless or nearly memoryless nonlinearity at one point. Their
numerical recipe is the important part for us: at each time step the resonator's contribution from the past is a known
number, the instantaneous response is a constant, and the nonlinearity is solved against that straight line. Every
later method keeps this split; they differ in what the "straight line" is called.

**Waveguides and wave variables.** J. O. Smith ("Physical modeling using digital waveguides", 1992; *Physical Audio
Signal Processing*, 2010; "Efficient simulation of the reed-bore and bow-string mechanisms", 1986) writes a resonator
as delay lines carrying travelling waves; at a junction the pressure is the sum of the waves and the flow their
difference over the wave impedance. At an excitation point the incoming waves are known, so the junction's pressure is
`p = 2 p_in + Z u`: the straight line is explicit. The bow and the reed become a table or a closed-form intersection
with it. The Synthesis ToolKit (Cook and Scavone, "The Synthesis ToolKit in C++", 1999) packages such instruments as
classes, but each is closed: its bow-table and its delay lines are wired inside one class, not joined by a contract.

**Wave digital filters.** Fettweis ("Wave digital filters: theory and practice", 1986) builds a network of one-ports
joined by adaptors, each port carrying incident and reflected waves `a = e + R f`, `b = e - R f` with a port resistance
`R` the designer chooses. Choosing `R` so a port's reflected wave does not depend on its incident wave in the same
sample ("adapting" it) is what removes delay-free loops. One nonlinear element can sit at the root of the tree and be
solved there. Werner, Nangia, Smith and Abel ("Resolving wave digital filters with multiple/multiport nonlinearities",
DAFx 2015) collect several nonlinearities into one vector at the root, with the rest of the tree reduced to a matrix
(an R-type adaptor) seen from there. Bilbao (*Wave and Scattering Methods for Numerical Simulation*, 2004) gives the
passivity argument: every adaptor and every element is passive in the wave power `(a^2 - b^2) / R`.

**The K-method.** Borin, De Poli and Rocchesso ("Elimination of delay-free loops in discrete-time models of nonlinear
acoustic systems", 2000) state the general case: a linear system in state form joined to a memoryless nonlinearity
`f(w)` whose input `w` depends instantly on its own output. Write `w = p + K f(w)` with `p` everything already known and
`K` the instantaneous gain; solve that one equation (a table in `p` precomputed, or Newton) and the loop is exact. This
is exactly the straight line again, called `p` and `K`.

**Energy-guaranteed schemes.** Port-Hamiltonian formulations (Falaize and Helie, "Passive guaranteed simulation of
analog audio circuits: a port-Hamiltonian approach", 2016) write every element as stored energy, dissipation and ports
whose effort times flow is power, and discretise with a discrete gradient so the discrete energy balance holds exactly
and passivity is a theorem, not an observation. Chatziioannou and van Walstijn ("Energy conserving schemes for the
simulation of musical instrument contact dynamics", 2015) do this for collisions: the contact force is the discrete
gradient of the contact potential, `F = (V(c') - V(c)) / (c' - c)`, so a hammer-string collision conserves energy to
rounding, at the price of one scalar nonlinear solve a step. Van Walstijn and Bridges ("Simulation of distributed
contact in string instruments: a modal expansion approach", 2016) do it on a modal string. Bilbao, Ducceschi and others
remove the solve: energy quadratisation and the scalar auxiliary variable (Ducceschi, Bilbao, Willemsen and Serafin,
"Linearly implicit schemes for collisions in musical acoustics based on energy quadratisation", 2021; Ducceschi and
Bilbao, "Simulation of the geometrically exact nonlinear string via energy quadratisation", 2022) give explicit,
non-iterative, provably stable updates at the cost of an auxiliary variable whose drift must be watched. Bilbao
(*Numerical Sound Synthesis*, 2009) is the reference for finite-difference instruments with the same energy method.

**Modal resonators under a contact.** Bank, Zambon and Fontana ("A modal-based real-time piano synthesizer", 2010)
run the string as modes driven by the hammer's force, solving the felt law against the modes sample by sample; PIANO
does the same. A modal bank gives the straight line naturally: its velocity at the contact point after the step is
(free response) plus (sum of the modes' instantaneous gains) times force. Avanzini and Rocchesso ("Modeling collision
sounds: non-linear contact force", 2001) join a Hunt-Crossley contact (Hunt and Crossley, 1975) to modal resonators with
the K-method.

**Modular systems.** Modalys and its predecessor Mosaic (Morrison and Adrien, "MOSAIC: a framework for modal
synthesis", 1993) are the closest thing to the goal: objects (strings, plates, tubes, as modes) and connections (strike,
bow, reed, glue) between named access points, any connection on any object, solved together each step. Their
connections are exactly exciters; their access points are ports. CORDIS-ANIMA (Cadoz, Luciani and Florens, "CORDIS-ANIMA:
a modeling and simulation system for sound and image synthesis", 1993) builds everything from masses and links, a
single domain, with interactions as nonlinear links; it is general but every instrument is a large network.
Rabenstein, Petrausch, Sarti, De Sanctis, Erkut and Karjalainen ("Block-based physical modeling for digital sound
synthesis", 2007) compare the block interconnection rules of waveguides, wave digital filters and finite differences and
show that wave variables (with a port resistance) are the interface that lets blocks of different kinds meet without
delay-free loops. The Faust physical modelling library (Michon, Smith, Chafe, Wang and Wright, "The Faust physical
modeling library: a modular playground for the digital luthier", 2018) chains bidirectional blocks, each carrying a
left-going and a right-going wave and an output, so `chain(nonLinearity : string : bridge : body)` composes; its joins
are waveguide junctions and the nonlinear exciters are written against them by hand.

**Domains.** A hammer is mechanical (force, velocity), a reed or a jet acoustic (pressure, volume flow). Port-Hamiltonian
and bond-graph practice joins them with a transformer (effort and flow scaled inversely, power kept: a piston of area S,
`F = S p`, `v = u / S`) or a gyrator (effort of one side proportional to flow of the other: an electrodynamic pickup).
Fletcher ("Autonomous vibration of simple pressure-controlled valves in gas flows", 1993) classes valves by whether the
upstream pressure opens or shuts them, (+,-) lips and (-,+) reeds, the sign that matters here.

## 2. The port

**Decision.** A port carries an effort `e` and a flow `f` whose product is power: force and velocity, or pressure and
volume flow. Each sample the resonator states its straight line

    f = f0 + Y e        (Y >= 0)

`f0` the flow it will have this sample with no effort, `Y` its instantaneous admittance. This is the K-method's
`p + K f(w)`, the waveguide's `p = 2 p_in + Z u` written the other way up, and a wave digital filter's adapted port (a
port resistance `R = 1 / Y` makes the reflected wave independent of the incident one). A modal bank and a waveguide
both give it exactly (2.2). The exciter solves its own law against the line inside the sample and returns `e`; the
resonator commits `e`. There is no delay-free loop and no sample of lag.

**Why effort and flow, not wave variables, at the interface.** The two are equivalent (`a = e + R f`), but:

- the exciters are written in effort and flow (Bernoulli's flow against a pressure difference, the felt's force against
  a compression, friction against a velocity difference), and the closed forms below are simplest there;
- the energy check is `e f dt`, the same expression in every domain, so passivity is bookkeeping;
- a modal bank has no natural wave impedance (its `Y` is a sum over modes), while a waveguide gives `f0, Y` as easily as
  `a, R`. Inside a resonator built of waveguides, waves remain the right variables; the port converts at the junction.

**The resonator's units are physical.** Force in newtons, flow in m^3/s, energy in joules. A fitter's ranges are then
the literature's, and the transformer between domains is an area in m^2.

### 2.1 The three roles

| role | does | the interface (Port.h) |
|---|---|---|
| exciter | a nonlinear law with a player's controls: hammer, plectrum, bow, reed, lips, jet, glottis | `solve(Drive) -> e`, `on(drive)`, `off()`, `end()` (Closed for a flow-like source, Open for an effort-like one), `Ydesign()` (the admittance it was designed for), `energy()`, `sourceWork()`, `params()` |
| resonator | linear (or linear at the port) and passive: string, air column, bar, membrane, vocal tract | `drive() -> {f0, Y}`, `commit(e)`, `out()`, `energy()`, `Ynom()` (its characteristic admittance), `tune(hz, end)`, `damp(on)`, `params()` |
| radiator | turns what the resonator gives into sound: soundboard, bell, body, pickup | `run(in) -> out`, one way |

The join (`Join` in Port.h) holds one exciter, one resonator and the transformer between them:

    d  = resonator.drive()                       f = d.f0 + d.Y e   (resonator's domain)
    dx = d seen through the transformer          Y' = Y S^2 (acoustic exciter on a mechanical resonator)
                                                 Y' = Y / S^2 (mechanical exciter on an acoustic one)
    e' = exciter.solve(dx)                        its law against the line, its state advanced
    e  = e' S  or  e' / S                         back to the resonator's domain
    resonator.commit(e);  work += e (d.f0 + d.Y e) dt

**The transformer's ratio.** `S` (m^2) is chosen so the exciter sees, through it, the admittance it was designed to
play into: `S = sqrt(Ydesign / Ynom)` for an acoustic exciter on a mechanical resonator, `sqrt(Ynom / Ydesign)` the
other way. A reed then meets a string as it would meet its own bore. `Ynom` is each resonator's characteristic
admittance, independent of the sample rate: `1 / 2Z` for a string struck between its ends (`Z = sqrt(T mu)`), `1 / Z`
for an air column at its end (`Z = rho c / area`), `1 / (w1 M)` for a bar (a mass at its fundamental). The script may
state `S` instead; it is a fitted value of the hybrid. A gyrator (a pickup, a loudspeaker driving a string) fits the
same join with `e` and `f` exchanged and is not built here.

**Which end.** A flow-like exciter (a reed, the lips, a bow while it grips) leaves the port shut; an effort-like one (a
jet's pressure, a hammer between blows) leaves it open. An air column's pitch depends on it: closed at the port it
plays a quarter wave, open a half. `tune(hz, exciter.end())` tunes the resonator for its exciter, so the same tube plays
the asked note under a reed (a quarter wave) and under a jet (a half wave). Strings do not care.

### 2.2 The one-sample solve, part by part

**A modal bank.** Each mode a mass `m`, a spring `k` (prewarped so the discrete mode rings at its own frequency) and a
damper `r`, stepped by the trapezoidal rule. With `v_mid` the mid-step velocity:

    x' = x + dt v_mid,    m (v' - v) = dt (phi F - k (x + x')/2 - r v_mid)
    v_mid = a v - b x + c F          a = 2m / D, b = dt k / D, c = dt phi / D, D = 2m + k dt^2/2 + r dt

The port's flow is `sum phi v_mid`, so `f0 = sum phi (a v - b x)` and `Y = sum phi c`, a constant. The energy
`1/2 m v^2 + 1/2 k x^2` changes by exactly `dt phi F v_mid - dt r v_mid^2`: the port's power is `F v_port` with the
mid-step velocity, and the modes are passive by construction. With modes to near Nyquist `Y` tends to the string's
`1 / 2Z` times the bilinear warp's mean `cos^2` (about 0.55): the port sees a string, not a mass. Cut the modes short
and `Y` falls toward a mass's `dt / 2m`, which depends on the sample rate; PIANO's `chi` (the static compliance of the
modes not kept, as a spring in series with the felt) is the remedy for that, and in this form it is one more term of
`f0` and `Y` (a spring's flow `chi (F - F_last) / dt`).

**A waveguide.** At the port the incoming waves are known. For an air column at its end, `p = p_in + p_out`,
`u = (p_out - p_in) / Z`, so `u = -2 p_in / Z + p / Z` and `p u = (p_out^2 - p_in^2) / Z` exactly. For a string
struck between its ends, two lines meet in parallel: `v = v_in1 + v_in2 + F / 2Z`, and `F v` is exactly the waves'
power `Z sum (v_out^2 - v_in^2)`. The ends are a low-pass of gain `g <= 1` and a first-order all-pass (the fraction of a
sample), `|H| <= 1` at every frequency; a causal filter so bounded and starting at rest never returns more energy than
it took over any stretch of time. So the energy stored in the lines (`dt / Z` times the waves squared) can never exceed
the work that crossed the port.

**A felt hammer.** `F = K c^p` plus Hunt and Crossley's damping `K mu c^p dc/dt`. The step uses the discrete gradient
of `V(c) = K c^(p+1) / (p+1)` (Chatziioannou and van Walstijn). With the line `v_s = f0 + Y F`, the compression after
the step `c' = c + r` solves

    r + b F(r) = a,    a = dt (v_h - f0),  b = dt (dt / 2M + Y),  F(r) = (V(c + r) - V(c)) / r + R_d r

monotone in `r` (`V` convex), so one root, found by Newton in a bracket (3 to 5 steps). The hammer's energy and the
resonator's change by exactly the port's work less the felt's loss. The hammer keeps the string's displacement under it
by integrating the port's flow: it needs nothing of the resonator but its line.

**A valve (reed or lips).** Its opening `y` is a damped mass on a spring driven by the pressure across it, stepped
explicitly from that pressure (a state: no loop), stopped at zero (the reed on the lay, the lips shut); the sign of the
drive is Fletcher's (-,+) for the reed, (+,-) for the lips. The flow is Bernoulli's, `u = w y sqrt(2 |q| / rho) sign q`
with `q = Pm - p`. With `Z = 1 / Y` and `A = Pm + Z f0`, `q = A - Z u` and `sqrt|q|` solves `s^2 + Z W s - |A| = 0`:
closed form, as `Reed.cpp` and `Brass.cpp` already do. The player's work is `Pm u dt`, the port's `p u dt`, the jet's
loss `q u >= 0`: a valve is a resistance the player modulates, so it cannot make energy whatever its opening does.

**A bow.** Friction `mu(dv) = mu_d + (mu_s - mu_d) v0 / (v0 + |dv|)` on a normal force `N`. If the force that would
hold the string to the bow, `(v_b - f0) / Y`, is within `mu_s N`, it sticks; else it slips and `dv` solves a quadratic
(the curve is convex, so one slip root on the side the string is pulled). Friction loses `F dv >= 0`. The hysteresis
McIntyre, Schumacher and Woodhouse discuss (several intersections) does not arise with this curve and an exact line;
with a measured friction curve it would, and the rule "stay on the branch you were on" belongs in `solve`.

**An air jet.** The jet leaves the flue at `U = sqrt(2 Pm / rho)`, is deflected by the acoustic velocity at the mouth
it met a travel time `tau = l / 0.4 U` ago, low-passed (a jet amplifies a band of Strouhal numbers), and splits on the
edge: `Q = W b U tanh((eta - y0) / b)`. Its drive is `p = -(rho delta / S_m) dQ/dt` (the jet-drive model of Verge,
Fabre, Hirschberg and others, 1997, after Coltman and Fletcher). It depends only on the past: an effort source, no
solve. It is active by nature (the jet's kinetic energy feeds it) and its work is not bounded in this model; its source
work is booked equal to the port's, so the exciter-side check is empty for it.

**A radiator** (`Body`): six modes of a box driven one way by the resonator's `out()` (a string's bridge force, the
bell's transmitted wave), heard as their velocity, plus a little direct sound.

## 3. The proof (`build/porttest`)

Every exciter on every resonator, played soft (0.3) and loud (1.0), at C2, C4 and C6, held (1 s) and repeated (three
0.25 s notes), at 48 kHz with the energy checked every sample; the loud middle held note again at 44.1 and 96 kHz.
Resonators: `mstring` a stiff string's modes (to 0.45 of the rate, up to 256, B from docs/PIANO.md's curve), `wstring`
a waveguide string (no stiffness), `bar` a free bar's modes, `tube` a cylinder open at the far end. The table, on this
machine (an Apple laptop, one core, doubles, `-O2`; the ns column is noisy: other work had the machine at a load of
about 30 while it ran, see 4):

    pairing          S m^2   speaks cents low/mid/high (loud)  level dB      click on/off  rates dc/dB     energy made  ns/sample  (resonator alone)
    hammer>mstring   1.0e+00 12/12  +10/+13/+12                -52..-18      +14/-7        0.6/0.0         2e-16        110        (95)
    hammer>wstring   1.0e+00 12/12  -0/+0/+1                   -35..-5       +37/-1        0.0/0.1         5e-16        15         (14)
    hammer>bar       1.0e+00 12/12  +112/+130/+3               -50..-8       +22/-23       0.0/0.0         0e+00        28         (20)
    hammer>tube      1.3e-03 12/12  -0/+0/-4                   -51..-16      +74/-12       0.1/2.9 DIFF    4e-16        15         (9)
    reed>mstring     1.2e-03 12/12  +1/+0/+0                   -65..-39      -9/+15        0.0/0.0         0e+00        131        (93)
    reed>wstring     1.2e-03  8/12  +1/+18/-                   -45..-27      +57/+100      1.4/0.2         2e-25        44         (80)
    reed>bar         2.0e-02 11/12  +0/+0/+0                   -43..-4       +36/+41       0.0/0.3         0e+00        52         (20)
    reed>tube        1.0e+00 12/12  -4/-14/-41                 -33..-18      -99/+24       5.3/1.4 DIFF    1e-19        26         (9)
    lips>mstring     9.5e-04 12/12  +9/+0/+0                   -61..-33      +11/+44       0.1/0.0         0e+00        128        (97)
    lips>wstring     9.5e-04  2/12  -/-/-                      -40..-21      +68/+111      silent at all   1e-23        36         (11)
    lips>bar         1.6e-02  8/12  -0/+0/+0                   -38..3        +52/+86       0.0/0.3         0e+00        52         (20)
    lips>tube        1.0e+00 11/12  +53/+46/+51                -54..-14      +56/+116      4.7/1.4         6e-20        36         (9)
    bow>mstring      1.0e+00 12/12  +8/+1205/+6                -55..-31      -13/-0        1177.2/5.2 DIFF 2e-22        128        (97)
    bow>wstring      1.0e+00 12/12  +0/+1/+5                   -30..-17      -7/+17        2.0/5.8 DIFF    2e-19        17         (11)
    bow>bar          1.0e+00 12/12  -0/+0/+0                   -86..-32      +19/-4        0.0/0.3         0e+00        53         (20)
    bow>tube         1.3e-03  8/12  -1/-4/-                    -58..-51      +195/+198     5.4/0.0 DIFF    3e-15        14         (9)
    jet>mstring      1.5e-03 12/12  +2541/+1926/+1923          -23..-3       -35/+2        527.0/8.1 DIFF  3e-16        208        (155)
    jet>wstring      1.5e-03 12/12  +2404/+1903/+1906          -14..4        -7/+12        0.8/2.1 DIFF    2e-16        40         (11)
    jet>bar          2.6e-02 11/12  +2626/+2624/-28            -53..-2       -15/-0        0.7/17.6 DIFF   1e-16        67         (19)
    jet>tube         1.0e+00 11/12  -0/+1/+1273                -49..-6       -8/+14        1901.6/2.0 DIFF 2e-23        41         (9)

(speaks: of 12 cases, a period found by YIN under 0.2 aperiodicity, over -90 dB. cents: the loud held note against the
note asked. click: the second difference's peak in the first 5 ms and the 30 ms after the stop, against its rms
mid-note. rates: the spread of the loud middle note's pitch and level over 44.1, 48 and 96 kHz, "DIFF" past 5 cents or
1.5 dB. energy made: the most the resonator held over the port's work, or the exciter over the player's, relative to
the energies' scale. ns/sample: one voice, the body included; in brackets the resonator alone.)

**Energy.** No pairing, in any of the 300 runs, made energy beyond rounding (worst 5e-16 of the energies' scale; the
test fails over 1e-9). The check is not vacuous: the same test shows it a string whose first mode gains (it reads 0.33
of the scale made) and a bow whose friction pushes with the slip (1.0), and both are caught. No NaN, no runaway.

**What speaks.**
- The designed pairings speak in tune or near it: hammer on either string within 13 cents (the modal string's
  +10 to +13 is its stiffness: the stretched partials pull YIN's period), the reed on the tube 4 to 41 cents flat (high
  notes flatter: the end filter's dispersion and the reed's own compliance; WIND corrects the same with a fitted
  table), the bow on the waveguide string within 5 cents, the bow on the bar in tune.
- The lips on the tube play 46 to 53 cents sharp with their resonance at 0.7 of the note (they sounded 280 cents sharp
  at 0.92). An outward-striking valve plays above its own resonance; the bore pulls it down only so far. BRASS sets the
  lips under the note and adds the mouthpiece and a second lip mode; here neither exists, and the threshold is high
  (about 9 kPa, against a trumpet's 1 to 3). A fitted lip, not the join, is what is missing.
- The jet on the tube speaks the note at C2 and C4 and overblows at C6 loud (by an octave and a half), with one jet
  length for every note, as a real flute held at one embouchure would. Its register also follows how the breath
  arrives: with the smoothed breath the valves use (below) it jumped to upper registers, so the jet keeps a linear one.
  The jet's travel time is a player's control, not a constant.
- **Hybrids that speak the note:** the reed on the modal string (within 1 cent, every register), the lips on the modal
  string (within 9), the reed on the bar (in tune, 11 of 12 cases) and the lips on the bar (in tune, 8 of 12), the bow
  on the bar (a bowed bar, exact), the hammer on the tube (a struck pipe, within 4 cents), the bow on the tube at C2 and
  C4 (quiet, -51 to -58 dB), the reed on the waveguide string at C2 and C4 (+1, +18).
- **Hybrids that speak, not the note:** the jet on either string and on the bar speaks a high partial (19 to 26
  semitones up): a string's partials are all equally strong resonances to a jet, and the jet picks the one its travel
  time suits. The bow on the modal string at C4 plays the octave (and not at 44.1 kHz: see rates).
- **Silent:** the lips on the waveguide string (2 of 12 speak). The reed on the waveguide string at C6.
- The hammer on the bar reads 112 to 130 cents sharp at C2 and C4. That is the measurement: early in the note the bar's
  inharmonic partials (1 : 2.76 : 5.40) pull YIN's period; read at 0.4 to 0.7 s, after they have died, it is 65.42 Hz
  for 65.41 and 261.68 for 261.63.

**The rates.** 10 of the 20 pairings give the same note at 44.1, 48 and 96 kHz within 5 cents and 1.5 dB, and one
(the lips on the waveguide string) is silent at all three. The other nine: the reed on the tube 5.3 cents (the reed's
explicit step: its resonance at 2.5 kHz is 0.36 rad a sample at 44.1 kHz, where the explicit step warps it; a prewarped
or exact step would fix it), the hammer on the tube 2.9 dB (a struck pipe is mostly its attack), the bow on the
waveguide string 5.8 dB and on the tube 5.4 cents, the jet on the waveguide string 2.1 dB and on the bar 17.6 dB, and
the pairings whose register is fragile: the bow on the modal string and the jet on the modal string and on the tube
(an octave or more apart at one rate; the jet's noise is drawn a sample at a time, so its spectrum, and the register it
seeds, changes with the rate). None of this is the join, whose arithmetic is rate-free; it is the parts'
discretisation and how close each hybrid stands to a change of register.

**Clicks.** A struck note's start is its attack. A valve's start clicked when the breath was a linear ramp of
pressure: Bernoulli's flow goes as the square root of the pressure, so it starts with an infinite slope. The breath is
now a smoothstep squared, whose square root is smooth: the reed on the modal string went from +42 to -9 dB, the reed on
the tube to -99. The measure is the second difference's peak against the note's own steady part, so it still reads
loud wherever the note is quiet (the soft lips, the valves on the waveguide string and the bar, the bow on the tube):
those are not clicks so much as notes that barely speak. The stop clicked on the waveguides when a damper was a step in
their end loss; it now lands over 5 ms (the end's gain glides; still `<= 1`, still passive).

**The felt on the stiff string** (96 kHz, contact from first touch to last leaving, Chaigne and Askenfelt's hammers,
1994 part I):

| note | soft (1 m/s) | mezzo (2.5 m/s) | loud (5 m/s) | docs/PIANO.md |
|---|---|---|---|---|
| C2 | 4.0 ms, 3 N | 3.6 ms, 9 N | 4.7 ms, two contacts, 25 N | 3.1 to 3.7 ms at key 36; two contacts in the bass at a loud blow |
| C4 | 2.3 ms, 3 N | 2.1 ms, 9 N | 1.9 ms, 26 N | 1.9 to 2.3 ms at key 60 |
| C7 (key 96) | 1.1 ms, 7 N | 0.8 ms, 18 N | 0.7 ms, 49 N | between 0.8 to 1.1 at key 84 and 0.32 to 0.43 at 108 |

Shorter and harder when louder, about 10% each way around mezzo forte, as Askenfelt and Jansson measured and PIANO
reproduces. The same hammers on the waveguide string give the same contacts within 7%, though its port admits about
twice as much: the contact is the hammer's mass on its felt, the string's reaction a small part of it. (With the masses
doubled for the shank, as PIANO does with its own stiffnesses, the contacts were 1.4 times longer: the felt's stiffness
and the mass are fitted together.)

**The reed's threshold and brightness** (the tube at 147 Hz, the mouth pressure ramped over 4 s, the mouthpiece's
pressure, a linear ramp): silent to `gamma = Pm / P_closing` of 0.54, speaking from 0.59 (the lossless theory's 1/3, raised by the
losses of the tube's end and the reed's damping, as Dalmont and others find), the harmonic centroid rising from 2.8
harmonics at threshold to 4.5 once the reed beats, then flat (the onset is abrupt: the oscillation is born at full
size, as with losses it may be). The lips (233 Hz): speaking from 6.1 times 1.5 kPa, centroid 1.0 to 1.15 harmonics:
brighter blown harder, but barely, and late (above).

## 4. What it costs

ns a sample, one voice, at C4, 48 kHz, doubles, virtual calls, unoptimised, the body included (in brackets the
resonator alone, ringing); the lowest of four runs, the machine shared with other work (load about 30), so read them to
about 20%:

| | the join (Port.h) | the hand-built kind |
|---|---|---|
| hammer on stiff string modes (85 modes at C4) | 108 (93) | PIANO 41 at key 60, 57 at 21, 27 at 108 (floats, complex phasors in registers, modes culled under -100 dB, unisons and board included: docs/PIANO.md 8.4) |
| reed on the air column | 24 (9) | WIND tenor 64, 86 with GROWL (tract, register hole, tongue, ear, noise: docs/WIND.md) |
| lips on the air column | 34 (9) | BRASS 47 to 90 (mouthpiece, steepening, valves, mutes: docs/WIND.md 9) |
| bow on the waveguide string | 16 (10) | BOWED (no figure published) |
| jet on the air column | 36 (9) | (Wind.cpp, no figure published) |

What the general join itself costs is the difference between a pairing and its resonator alone: 5 ns a sample for
the hammer on a waveguide string, 15 to 25 for a valve (one square root, the explicit lip or reed step), 27 for the jet
(its tanh, its history line), about 15 for the modal bank (its extra pass to form `f0` while the exciter is attached).
Two virtual calls a sample are in every figure. The waveguides plus a valve cost less than WIND's or BRASS's whole model
because they do less (no tract, no tone holes, no steepening, no player); the comparison says the join does not make a
wind instrument dearer.

The modal string is the expensive part, and the price is the modes, not the join: 85 modes stepped as mass, spring and
damper, in doubles, every sample, where PIANO runs floats as complex phasors, eight in registers, and culls the quiet.
The join demands one thing PIANO avoids: while an exciter is attached, every mode takes part in `f0` every sample.
PIANO switches to free-running phasors when the hammer leaves for good; the general form needs the same: an exciter
that says it is detached (a hammer gone, a bow lifted, a valve shut with no breath) lets the resonator run its cheap
free path and skip `drive()`. With that, floats, and PIANO's phasor kernel inside a modal resonator, the general string
should cost what PIANO's does, since the solve during contact (3 to 5 Newton steps for 2 to 4 ms of a note) is a
rounding error over a note's length. That is a claim to measure, not measured here.

## 5. The existing instruments against the port

**PIANO.** The blow fits as it stands: it is the hammer on the modal string (`Piano.cpp` solves the felt against the
modes with Newton from the last force, two to four steps a sample, the modes not kept as the series spring `chi`). The
hammer's width fits (a shape `phi` windowed over the felt). The damper fits (`damp()`). The knock fits if the join
lets a radiator listen to the port's effort (the hammer's force), a tap worth adding. What does not fit without change:

- **The unisons and the bridge.** After the blow PIANO turns each partial into the eigenmodes of one to three strings
  coupled through the bridge's complex admittance, solved per partial in the frequency domain (Sherman and Morrison,
  Durand and Kerner). That is not a time-domain port at all: it is a closed-form solution of a multi-port network for
  a stationary case. In this design it is a second kind of join, resonator to resonator, with a vector port (several
  strings on one bridge: `f = f0 + Y e` with `Y` a matrix, the bridge's admittance shared). A linear-to-linear join can
  always be solved exactly in one sample (an adaptor; Werner and others' R-type), but PIANO's frequency-domain trick
  is cheaper and should stay inside one resonator part ("the strings of a key on their bridge") rather than be rebuilt
  from three string parts and a bridge part.
- **Two polarisations.** A second port direction on the same string (horizontal), coupled at the bridge: the same
  vector port.
- **The soundboard's back-reaction on the strings** is the bridge again: today the board is driven one way (as this
  design's radiator) except for the admittance the eigenmodes already contain.

**WIND (the saxophone).** The reed fits closely: `Reed.cpp` already solves Bernoulli's flow in closed form against
the bore's line (`p = u / 2 + pin`, two pipes in parallel at the reed), and it folds in the vocal tract's line on the
other side (`p_mouth = gm - (b0 u + z1)`). That makes the reed a **two-sided exciter**: a valve between two resonators,
the mouth's and the bore's, whose lines add (`q = A - (Z_bore + Z_tract) u`). The port takes it if an exciter may hold
two ports; the solve is the same closed form. The reed's swept flow (`lam (y - y1)`) is a known flow, part of `f0`.
The "cylindrical saxophone" (two lines in parallel), the register hole (a shunt at a junction inside the bore), the
end's low-pass: all inside one air-column resonator. As separate parts (tone holes, a register key) they would need
resonator-to-resonator junctions of three or more waveguides: scattering junctions, exact and passive, but a second
kind of join. The player (the breath's support from threshold, the ear that lets a cracked note go and finds it again,
the tuning table by size and semitone) is not physics and sits above the instrument as now.

**BRASS.** The lips fit (`Brass.cpp` solves the flow in closed form with "the mouthpiece's answer"). The mouthpiece's
Helmholtz resonator between the lips and the bore is a lumped resonator in series with the bore: linear, so it folds
into the air column's `f0, Y` (the bore's line seen through the cup and throat), or it is a resonator-to-resonator
join. What does not fit cleanly:

- **The nonlinear propagation** (the pressure-dependent delay that steepens the wave over the cylinder-equivalent
  length) breaks the resonator's linearity, though not the port: the steepening acts on the outgoing wave a sample or
  more later, so `Y` stays `1 / Z` and the solve is unchanged. What breaks is the energy proof: a delay read sooner
  where the pressure is high, by interpolation, has no stored-energy form here, so the bookkeeping cannot certify it.
  It needs either a passive form (a nonlinear wave digital element) or a run-time guard.
- **Valves and the slide** change the lines' lengths while they sound. A delay that shortens does work on the waves
  (there is no free lunch in a moving boundary); the energy check needs a tolerance or the length change must be done
  by crossfading two fixed lines, as the two-tap valve in `Brass.cpp` partly does.
- The second lip mode, the flutter and the mutes are inside the exciter and the radiator: they fit.

**The PHYS models.** BOWED is the bow on the waveguide string with an explicit friction grip (`grip = 1 / x^4`
applied to last sample's velocity difference); under the port it becomes the exact intersection. The MODAL kinds (BELL,
BAR, MALLET, DISC, TUBE) drive their modes with a fixed pulse; they become the hammer on a modal resonator, and gain a
contact that hardens with the blow. Wind.cpp's jet is the jet on the air column.

**A vocal tract.** A ladder of cylinder sections is a waveguide resonator with a port at the glottis
(`p = 2 p_in + Z_1 u` from the first section): it fits. Two things do not fit the resonator contract as drawn: a tract
is not tuned to the note (its formants follow the phoneme), so `tune(hz)` must be allowed to mean nothing, and its
shape moves while it sounds (the same moving-boundary energy question as the slide). The engine's glottis today is a
table of flow derivatives (`Glottis.h`), a flow source with no physics to solve; a two-mass glottis would be a valve.

## 6. The script

**What an instrument says.** Parts, their fitted values, joins, and the player's map:

```
# REED ON STRING: a clarinet's reed on a piano's stiff string
use "instrument"
let i = instrument("REED ON STRING")
let s = part(i, "string.modes", {strike: 0.12, B: "fitted", b1: 0.5, b3: 6.25e-9})
let r = part(i, "valve.reed", {width: 0.012, opening: 0.0004, closing: 4000, resonance: 2500, Q: 1.5})
let b = part(i, "body.box", {})
join(i, r, s)                 # the transformer by match; join(i, r, s, {area: 0.0012}) to state it
radiate(i, s, b)
play(i, r, {drive: "breath", soft: 0.42, loud: 0.85})
```

Each `part` names a kind the engine compiles in and sets its named parameters (`params()`: name, unit, physical
range); each `join` names an exciter and a resonator; `radiate` hangs a radiator on a resonator's `out()`; `play` maps
the player's gestures to the exciter's `on(drive)`. A script never says how to step a mode or solve a valve.

**Reuse the microcode's machine, or sit beside it?** Beside it, sharing SPL and the DESIGN graph, not the interpreter.

- The microcode (MicroProg.h, Micro.cpp, ui/os/core/micro.js) runs instructions over 64-sample chunks; a LIVE voice
  program (spec 72) runs a sample a call but may hold no delay lines and no NATIVE blocks. The join is a two-way
  exchange every sample, and its resonators are delay lines or banks of a hundred modes. In the microcode a modal
  string would be roughly five instructions a mode a sample (four multiply-adds and a store, each a dispatch with
  `REGION_STEP` overhead), several hundred dispatches a sample against the native loop's ~1 ns a mode measured here:
  an order of magnitude or more. And the energy proof depends on the exact update forms (the trapezoidal step at the
  mid-step velocity, the waves' power at a junction); a program free to write its own update has no such guarantee.
- THE RACKS already show the right split: each module is one instruction "with its loop over the samples inside it",
  native, and SPL only wires them. An instrument should be the same: the parts are native C++ in a fixed set
  (Port.h's roles), and the script is data the engine reads when the song loads, building the parts (memory sized
  then, off the audio thread) and the joins. At run time a voice is a few virtual calls a sample around native loops:
  measured here, two virtual calls and the join's arithmetic cost 5 to 27 ns a sample.
- What to reuse: SPL itself (a library `instrument`, as `racks` is a library of functions over `design.*` commands),
  the DESIGN page's graph and rack view to draw the parts and the joins, and the operator's slot as the place a
  modelled voice sounds (a kind, as PIANO, WIND and BRASS are). One new operator kind, MODEL, whose patch carries the
  script's parts, values and joins.

**What a fitter needs from a part.** Every parameter named, with its unit and its physical range (`Param`: name, unit,
lo, hi, a pointer to the value), so a fitter (as `tools/piano_*` and `tools/brass_*` are today) can move any part of
any instrument by name within bounds the physics allows; a deterministic run (no state shared between voices, noise
seeded); and measures that do not depend on the part (contact time, threshold, pitch, centroid, the energy balance),
which `tests/port.cpp` begins. Per-key tables (PIANO's mass, stiffness and strike point by key) are a part's
parameters as functions of the note: the script should be able to say "a smooth function of the key, these knots", not
only a number.

## 7. Risks

- **Several exciters on one resonator** (two hammers on a string, a bow and a finger, the reed and the tract on either
  side of one valve) make the solve a small system, `f = f0 + Y e` with `Y` a matrix. Linear exciters fold in; two
  nonlinear ones need a two-dimensional Newton (Werner's vector root). Not built.
- **Resonator to resonator.** The unisons on a bridge, a mouthpiece between lips and bore, tone holes, a soundboard
  that pushes back: these need the second kind of join (linear to linear, an adaptor). It is exact and passive in
  theory; it is not in this proof.
- **Modes cut short.** A modal bank whose modes stop well under Nyquist has a port that looks like a mass whose size
  depends on the sample rate; a hammer then strikes differently at 44.1 and 96 kHz. The series compliance of the modes
  left out (PIANO's `chi`) must come with every modal part.
- **Time-varying resonators** (a slide, valves, a moving tract, a pitch bend) do work on their waves; the energy
  bookkeeping needs a stated tolerance or a passive way to change length.
- **Active exciters** (the jet) cannot be certified by the port; they need their own bound.
- **Floats.** The proof is in doubles. The engine's parts would be floats; the energy identities then hold to float
  rounding, and a slowly growing error in a long-ringing resonator is possible. The check should run in the tests in
  doubles and the engine run floats, with the same update forms.
- **The explicit valve step** warps the valve's resonance near a quarter of the rate (the reed on the tube's 5 cents
  across rates). An exact or prewarped step is cheap.
- **Fitting is the work.** The join makes any pairing passive and in one sample; it does not make it sound like an
  instrument. The lips, the jet, and every hybrid's transformer are values to fit, and some hybrids are fragile between
  registers (the bow on the modal string, every jet pairing).

## 8. What was not verified

Only native, only this machine, doubles. Not in floats, not in the wasm, not inside the engine's voice loop, not
against recordings, not by ear. The detached-exciter fast path, the vector port, the resonator-to-resonator join, the
two-sided valve and the chi term are designed here, not built. The cost against PIANO, WIND and BRASS compares this
proof's figures with those documents' published figures, measured at other times and in floats.

## Sources

- M. E. McIntyre, R. T. Schumacher, J. Woodhouse, "On the oscillations of musical instruments", JASA 74 (5), 1983.
- J. O. Smith, "Efficient simulation of the reed-bore and bow-string mechanisms", ICMC 1986; "Physical modeling using
  digital waveguides", Computer Music Journal 16 (4), 1992; *Physical Audio Signal Processing*, 2010 (online book).
- A. Fettweis, "Wave digital filters: theory and practice", Proc. IEEE 74 (2), 1986.
- K. J. Werner, V. Nangia, J. O. Smith, J. S. Abel, "Resolving wave digital filters with multiple/multiport
  nonlinearities", DAFx 2015.
- S. Bilbao, *Wave and Scattering Methods for Numerical Simulation*, Wiley 2004; *Numerical Sound Synthesis*, Wiley 2009.
- G. Borin, G. De Poli, D. Rocchesso, "Elimination of delay-free loops in discrete-time models of nonlinear acoustic
  systems", IEEE Trans. Speech and Audio Processing 8 (5), 2000.
- A. Falaize, T. Helie, "Passive guaranteed simulation of analog audio circuits: a port-Hamiltonian approach", Applied
  Sciences 6 (10), 2016.
- V. Chatziioannou, M. van Walstijn, "Energy conserving schemes for the simulation of musical instrument contact
  dynamics", Journal of Sound and Vibration 339, 2015.
- M. van Walstijn, J. Bridges, "Simulation of distributed contact in string instruments: a modal expansion approach",
  EUSIPCO 2016.
- M. Ducceschi, S. Bilbao, S. Willemsen, S. Serafin, "Linearly implicit schemes for collisions in musical acoustics
  based on energy quadratisation", JASA 149 (5), 2021.
- M. Ducceschi, S. Bilbao, "Simulation of the geometrically exact nonlinear string via energy quadratisation", Journal
  of Sound and Vibration, 2022.
- B. Bank, S. Zambon, F. Fontana, "A modal-based real-time piano synthesizer", IEEE Trans. Audio, Speech and Language
  Processing 18 (4), 2010.
- F. Avanzini, D. Rocchesso, "Modeling collision sounds: non-linear contact force", DAFx 2001.
- K. H. Hunt, F. R. E. Crossley, "Coefficient of restitution interpreted as damping in vibroimpact", 1975.
- A. Chaigne, A. Askenfelt, "Numerical simulations of piano strings. I", JASA 95 (2), 1994.
- J. D. Morrison, J.-M. Adrien, "MOSAIC: a framework for modal synthesis", Computer Music Journal 17 (1), 1993.
- C. Cadoz, A. Luciani, J.-L. Florens, "CORDIS-ANIMA: a modeling and simulation system for sound and image synthesis",
  Computer Music Journal 17 (1), 1993.
- P. R. Cook, G. P. Scavone, "The Synthesis ToolKit (STK)", ICMC 1999.
- R. Rabenstein, S. Petrausch, A. Sarti, G. De Sanctis, C. Erkut, M. Karjalainen, "Block-based physical modeling for
  digital sound synthesis", IEEE Signal Processing Magazine 24 (2), 2007.
- R. Michon, J. O. Smith, C. Chafe, G. Wang, M. Wright, "The Faust physical modeling library: a modular playground for
  the digital luthier", International Faust Conference 2018.
- N. H. Fletcher, "Autonomous vibration of simple pressure-controlled valves in gas flows", JASA 93 (4), 1993.
- M.-P. Verge, B. Fabre, W. E. A. Mahu, A. Hirschberg and others, "Sound production in recorderlike instruments. I",
  JASA 101 (5), 1997.
- A. de Cheveigne, H. Kawahara, "YIN, a fundamental frequency estimator for speech and music", JASA 111 (4), 2002 (the
  test's pitch).
- J.-P. Dalmont, J. Gilbert, J. Kergomard, S. Ollivier, "An analytical prediction of the oscillation and extinction
  thresholds of a clarinet", JASA 118 (5), 2005.
