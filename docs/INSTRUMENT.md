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

(Section 10 decides it and builds the smallest real version; this section is the first sketch.)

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

Only native, only this machine, mostly doubles (the fast path's free strings are floats). Not in the wasm, not inside
the engine's voice loop, not against recordings, and nothing has been judged by ear: the renders (section 10.5) exist
for that and nobody has listened to them. The cost against PIANO compares this machine's figures, under the load each
run states (6 to 27 on 20 cores), with docs/PIANO.md's published figure, measured at another time. The fitted values
here (the board's modes, the bridge's dashpot, the tone holes' places, the jet's travel, the rank's tuning) are
chosen by sweeps against these tests' own measures, not fitted to any instrument. Section 9 and 10 below extend this
list item by item.

## 9. The join, extended (`src/stellate88/PortFast.h`, `PortNet.h`; `build/portnettest`)

`PortNet.h` generalises the one-port join to a network. A **part** has any number of ports and states, for each, the
line `f = f0 + Y e` (`begin`, `line(p)`, `put(p, e)`, `end`); a part whose ports are coupled (a board, a drum) also
gives the matrix `Y` among them. A **net** joins parts by: an exciter on a port (through a transformer); an exciter on
a junction (common effort, a chest: `f0 = sum f0_i`, `Y = sum Y_i`; or common flow, three strings held together by a
hammer: `Y = 1 / sum (1/Y_i)`); a valve between two ports (section 9.3); a lossless tie between two parts (`f_b = S
f_a`, `e_a = -S e_b`, solved as `e_b = (S a0 - b0) / (Y_b + S^2 Y_a)`); a bridge (several strings on one board, the
vector solve `(Y_board + diag Y_s) F = s0 - b0` with the inverse made at note-on by Gauss-Jordan). Every join does
the same bookkeeping as section 3: the work at each port is `e f dt`, and the test books every part's energy against
the players' work. `build/portnettest [1..7]` runs the sections below; it ran in 4 s.

### 9.1 The detached fast path

Once a struck exciter has left the string (it has touched, the force is zero, it is 1 mm below the string and moving
away), the join stops asking it anything and the string runs free: `Resonator::freeRun()`. `FastString` (PortFast.h)
then turns each mode's state (x, v) into a phasor: the trapezoidal step of a damped mode is a 2x2 map whose
eigenvalue `lambda` has `|lambda|^2 = det < 1`, so the free mode is exactly `z_n = C lambda^n`, one complex multiply
a sample, in floats, the modes in an inner loop with eight partial sums (it vectorises). Every 64 samples the modes
under -100 dB of the note's loudest are culled. If the hammer comes back (a repeated note) the phasors turn back into
(x, v) and the exact step resumes; the hammer is put back at the string's place (`reattach`).

| note | modes | exact path (old) | fast: per sample / in blocks | contact | fast against exact | modes left at 1 s / 2 s |
|---|---|---|---|---|---|---|
| C2 | 153 | 300 ns | 18 / 14 ns | 4.62 ms | 56 dB under | 53 / 43 |
| C4 | 58 | 90 ns | 10 / 9 ns | 2.00 ms | 52 dB under | 19 / 14 |
| C7 | 8 | 17 ns | 7 / 6 ns | 0.77 ms | 62 dB under | 3 / 2 |

The target was within 1.5 times PIANO's 41 ns a sample a voice (docs/PIANO.md 8.4): the hammer on the modal string
runs at 6 to 18 ns once the hammer has gone, under PIANO's figure, and at its exact cost (17 to 300 ns) only for the
contact's few milliseconds. The machine's load during the runs: 6.4 to 10.8 on 20 cores. The books through a blow,
the free run, a second blow at 0.7 s and the damper at 1.4 s: no energy made (0 of the scale, tolerance 1e-6); the
largest rise of the free string's energy from one sample to the next is 5.4e-8 of it, float rounding (a free mode
only loses).

### 9.2 Resonator to resonator: strings on a bridge

Three strings (`WString2`: a waveguide with a strike port and a bridge port; the string's two ends rings fitted to the
note) stand on one board (`Board`: eight modes, 105 to 1250 Hz, Q 20 to 40, 2 to 8 kg, some turned so the vertical
and horizontal ports see different mode sets). The board's admittance at a string's end is the vector port's matrix:
each string sees the modes at its own end and the others' through them, and a dashpot at the bridge point (Gv, Gh)
that all strings share; a per-string dashpot would let each decay alone, and there would be no two-stage decay. The
hammer strikes the three tied together while it touches (a common-flow junction owned by the hammer, gone when it
leaves). C4, a loud blow, held 10 s, the fundamental's level 20 times a second:

| strings | prompt dB/s | aftersound dB/s | dB at 1 s / 8 s | beats /s | ns a sample | energy made |
|---|---|---|---|---|---|---|
| one string | -4.1 | -4.1 | -4 / -32 | 0 | 80 | 0 |
| three in tune | -9.8 | -9.8 | -9 / -78 | 0 | 149 | 0 |
| three, -0.8 0 +1.1 cents | -13.2 | -3.5 | -12 / -31 | 0 | 150 | 0 |
| three, -2 0 +2.5 cents | -20.5 | -3.4 | -13 / -36 | 0.49 | 149 | 0 |
| three, -0.8 0 +1.1, two polarisations | -9.8 | -5.1 | -8 / -31 | 0.12 | 262 | 0 |

Three in tune decay three times as fast as one (they push the bridge in phase: the board's resistance seen three
times over) and in one stage. Mistuned by a cent or two, the in-phase mode spends the blow quickly (the prompt sound,
-13 to -20 dB/s) and what is left is the strings moving against each other, which hardly moves the bridge (the
aftersound, -3.4 dB/s, slower than one string alone): Weinreich's two-stage decay. At -2/0/+2.5 cents the strings
beat at 0.49 a second. The board's admittance at C4 is 2.98e-4 - 4.29e-4 i s/kg (a string's impedance 2.16 kg/s);
its reactive part can pull the coupled strings' frequencies together or apart (Weinreich); how much it does here is
not measured apart from the beat. The cost: one string 80 ns a sample, three 150, three in two polarisations 262 (doubles, waveguide strings;
the vector solve is a 3x3 or 6x6 multiply a sample).

Also joined resonator to resonator, in other sections: string to tract (the tie, 9.5), pipe to strings (the chest,
9.6), tract to bore through a reed (9.3), the kettle's air to the drum's head (9.7). The mouthpiece cup is not a
separate part (the lips' valve sees the bore directly), and sympathetic strings are three strings on the board with
only one struck: the board passes the energy, but no test measures how much.

### 9.3 Two-sided exciters

A valve between two resonators: its flow `u` leaves one and enters the other, and the pressure across it is the
difference of the two lines. Seen from the valve the pair is one line, `f0' = (Z_b f0_b - Z_a f0_a) / (Z_a + Z_b)`,
`Y' = 1 / (Z_a + Z_b)`; the valve solves against it in closed form as before, and each side is then given its
pressure (`p_down = (u - f0_b) / Y_b`, `p_up = (-u - f0_a) / Y_a`). The player's mouth (blowing pressure) is still the
source; the upstream resonator only adds its impedance in series.

A reed between a duct (the player's mouth and tract: 1.2 cm^2, closed at the glottis, its first impedance peak at
c/2L) and a 147 Hz cylinder (resonances 147, 441, 735, 1029 Hz), blown at 0.7:

| upstream | its peak | plays | cents from 147 |
|---|---|---|---|
| none | - | 146 | -7 |
| 0.12, 0.15, 0.17, 0.21, 0.35 m | 1412, 1143, 1000, 828, 490 Hz | silent | - |
| 0.19 m | 923 Hz | 148 | +13 |
| 0.235 m | 727 Hz | 728 | the bore's 3rd resonance |
| 0.26, 0.30 m | 667, 571 Hz | 147 | +3 |
| 0.39 m | 444 Hz | 439 | the bore's 2nd (the twelfth) |
| 0.45 m | 381 Hz | 740 | the bore's 3rd |

So the upstream resonance does what Chen, Smith and Wolfe measured in players: tuned near a high resonance of the
bore (727 Hz against 735, 444 against 441) it takes the note there, with no register hole (the altissimo); tuned
between the bore's resonances it can stop the reed (the duct's impedance in series cancels the bore's peak); far from
them it pulls the pitch a few cents. Energy made 0 in every case.

The voice: two-mass vocal folds (`Fold2`, Ishizaka and Flanagan's model, the coupling and the pressure in the glottis
as Steinecke and Herzel's simplification) between the lungs and trachea (15 cm, 2.5 cm^2, an absorbing end) and the
vocal tract. The one-mass fold (a valve with a lips-like sign) does not oscillate on the tract; the two-mass does. With
the trachea below, the pitch at 110, 220, 330 Hz moves by -98 to +88 cents against the tract alone (AA at 330:
-41 c alone, -10 c with it; IY at 110: -12 c alone, +88 c with it): the subglottal resonance pulls the folds, both
ways. Energy made 0. In the instrument `sax-tract` (10.4), the reed between the vocal tract seen from the lips and a
bore plays C3 to C4 within -13 to -31 cents only when the tract's losses are raised (the glottis end absorbing, 0.99 a
section): with the speaking tract's losses its peaks are higher than the bore's and capture the reed at its formants
(+2100 to +2600 cents). A player's tract, measured, has peaks well under the bore's in the low register.

### 9.4 Three-way junctions: tone holes, a register hole, the nose

The tube is a power-normalised Kelly-Lochbaum ladder (`Duct`): each junction between sections of different area is
the rotation `[t, -r; r, t]` on the normalised waves, so whatever the areas do, the junction neither makes nor loses
energy (Gray and Markel's normalised lattice). A branch (a tone hole's chimney, the nose) meets the main bore at a
three-port junction, `S = 2 sqrt(Y_i Y_j) / sum Y - I` on the normalised waves: an orthogonal matrix, so lossless for
any areas, and a hole's opening can glide while the note sounds. A hole's far end is a fitted end (open or closed,
its loss and cutoff).

A 147 Hz cylinder with six 8 mm holes placed where the tube would end for each semitone and a 2.3 mm register hole a
quarter of the way down, the reed blown at 0.7:

| fingering | asked Hz | plays Hz | cents |
|---|---|---|---|
| all closed | 147.0 | 143 | -44 |
| 1 to 6 open | 155.7 to 207.9 | 147 to 192 | -97 to -140 |
| register open | 441 | 430 | -45 |

The holes do what holes do: each opened raises the note by about a semitone, and the register hole moves the note to
the twelfth. They are flat by a semitone because they are placed naively (a hole's open end is not the tube's end: it
has an end correction, and each closed hole below adds compliance, Keefe 1982): placement is a fit, not done. The
fingerings changed every 0.25 s while it sounds: no energy made (tolerance 1e-3).

The nose leaves the tract at 0.55 of its length (15 sections, the nasal areas from Dang, Honda and Suzuki's
measurements, simplified); the velum is the branch's first section's area. Opened (1.2 cm^2), it adds a pole and a
zero: AA's peaks 757 1122 2737 become 677 963 1385 2576 (F1 down 80 Hz, a nasal peak near 1 kHz); IY's F1 270 rises
to 370; UW gains peaks at 359 and 1055 Hz. The deepest dips move (AA 1890 to 1920 Hz, IY 960 to 1610 Hz).

### 9.5 Time-varying resonators

**A slide.** The tube's round trip read at a fractional place that moves (`SlideTube`). Lengthening re-reads waves
already passed, and that is energy the slide makes; the test counts it. The lips on a 233 Hz tube pulled out to 1.5
times and back at 0.3, 1.0 and 2.6 m/s: plays 242, 203, 242 Hz, and the slide makes 1.2e-2 of the scale (tolerance
5e-2; of the order of v/c of the stored energy, what a real slide's work on the air would be); the books otherwise
close to 5e-24.

**The vocal tract** (`VocalTract`). The area function is Tract.h's (Story's two-mode shape model: `areaFromQ(q1, q2)`,
44 points glottis to lips), resampled to the ladder's sections (17.5 cm, 24 sections at 48 kHz), with the nose of
9.4 and a velum. A shape lane names vowels (Tract.h's grid) or (q1, q2) points; the shape glides every 16 samples.
Because the ladder is normalised, a moving tract makes no energy: the glottis driving it through five vowels and
the velum opening, energy made 0 (tolerance 1e-9), 130 ns a sample. Its formants against Tract.h's own grid:

| vowel | F1 F2 F3 measured | Tract.h's grid |
|---|---|---|
| AA | 757 1122 2737 | 752 1119 2775 |
| IY | 270 2125 2733 | 276 2159 2905 |
| UW | 261 763 2684 | 305 923 2666 |
| EH | 520 1652 2623 | 528 1666 2673 |
| OW | 465 995 2530 | 516 1087 2504 |

(UW and OW are low by 40 to 160 Hz: the 24-section resampling of the lips' narrow end.)

**Hybrids on the tract.** The hammered voice (the hammer on a string whose bridge end pushes the tract's glottis end
through a piston, a lossless tie): energy made 0, the note at +1 cents at 0.2 s; in the instrument (10.4) it plays
the scale at +21 to +48 cents (the tract loads the string's end; not refitted). A reed on the tract (`reed-tract`,
no bore) plays the tract's resonances, not the note: the vowel is the pitch (+2200 to +2600 cents). The glottis
source on the tract, on a tube, on a bore, on a rank: the note exactly. Lips on a rank of pipes: 9.6 and 10.4. An air
jet on piano strings: 9.6.

### 9.6 The jet that finds the note

The jet (Verge and Fabre's model: a jet of travel time tau deflected by the acoustic flow, its drive the rate of the
flow it puts into the pipe) did not find a string's fundamental by its two knobs: a sweep of tau 0.3 to 1.2 periods,
the deflection's roll-off at 0.7 to 4 times the note, the jet's gain 15 and 40, its offset 0.1 and 0.5, on the
waveguide string and the modal string at C3, C4, C5, found at best 3 of the 6. A string offers the jet every partial
as an equally strong resonance (its impedance peaks do not fall with frequency as a pipe's do), and the jet's drive,
a derivative, favours the higher. It speaks the 3rd, 4th or 5th partial.

What finds the note is a pipe: the jet blows a pipe tuned to the note (the cavity), and the strings share the pipe's
mouth through a piston (a chest: one pressure, the flows added; the piston's area set so a string admits what the pipe
does). The pipe chooses the register; the strings are driven at it, pull its pitch and ring on after the breath
stops. The jet set for a pipe (`jet.flute`: travel 0.6 of a period, the roll-off at twice the note, blown at 0.3 of
its range; found by a sweep of 180 settings over C3 to C5 on the pipe alone and with strings) speaks:

| jet.flute on | C3 | G3 | C4 | G4 | C5 |
|---|---|---|---|---|---|
| a pipe | -3 | -4 | -1 | 0 | -5 |
| a pipe and a waveguide string | -1 | +3 | +4 | +2392 | +11 |
| a pipe and a bar | 0 | 0 | 0 | +2 | -2 |
| a pipe and a modal string | 0 | +1591 | +1594 | +1595 | +1607 |
| a waveguide string alone | +405 | +1589 | +1589 | +1590 | +1593 |

The flutepiano (10.4, three strings on the pipe's chest) plays 6 of its 8 notes within 7 cents and overblows two
(+1587, +1590); which two depends on the jet's `tilt` (a breath that rises with the note) and on the note before
(a held jet is a hysteretic oscillator): the register choice is fragile, as Section 7 feared. The plain jet's settings
are unchanged; `jet.tuned` is gone.

**The pairing table** (every exciter on every resonator, C3 / C4 / C5, cents from the note; * all three within
50 cents; struck ones read at 80 ms, the others held at 0.6 s; `p:` a pipe tuned to the note sharing the mouth):

| | string.modes | string.wave | bar | plate | drum | tube | bore | rank | tract | p:string.wave | p:bar |
|---|---|---|---|---|---|---|---|---|---|---|---|
| hammer | 12/14/13* | 0/0/0* | 103/95/56 | - | - | -1/0/-4* | -1/1/-4* | 0/0/-3* | 2356 | 0/0/0* | 1/9/25* |
| plectrum | 9/13/11* | 0/0/0* | 13/4/4* | -/-49/-33 | - | -1/0/-4* | 0/1/-3* | 0/0/-3* | 100/-1101/- | 0/0/0* | 1/3/-2* |
| bow | 6/1205/4 | 1/1/1203 | 0/0/0* | -17/-7/-28* | -/-1115/792 | 0/-4/-10* | - | - | - | 1/0/1* | 5/0/0* |
| reed | 0/0/0* | 0/20/- | 0/0/0* | -4/-8/-7* | - | -5/-14/-32* | -8/-16/-34* | 1811 | 1769/1769/569 | -699 | -1094 |
| lips | 1/0/0* | - | 0/0/0* | -8/-27/-20* | - | 49/46/41* | -/-/42 | 952/-/- | - | -386 | -542/692/2394 |
| folds | 0/0/0* | 1/19/- | 0/0/0* | -13/-8/-7* | - | 132/52/-85 | 129/52/-89 | -24/-189/-264 | 31/-158/16 | 175/-68/-262 | -61/-164/-286 |
| jet | 1601/2436/1603 | 1589/1588/1202 | 2592/-/2637 | 2438/2453/1584 | 1806/2538/- | 0/3/1197 | 998/2599/1199 | 2399/1198/1196 | 2370/2450/2637 | 2/5/1200 | 2594/2594/1883 |
| jet.flute | 10/1593/1603 | 405/1589/1593 | 2625/0/0 | 2614/1643/1643 | 2434/1643/1639 | -3/-1/-5* | 1794/7/2405 | 2394 | 2357/2389/2334 | -1/4/11* | 0/0/-2* |
| glottis | - | -/19/7 | - | - | - | 0/0/0* | 0/0/0* | 0/0/0* | 0/0/0* | -9/0/0* | 0/0/0* |

41 of 99 pairings speak the asked note at all three (31 of 81 before the pipe-shared columns and `jet.flute`). New
here: the jet on a pipe with a string or a bar; the hammer, plectrum and bow on a string or bar through a pipe's mouth.
Still not speaking: the hammer and the plectrum on the plate and the drum (no period: inharmonic, as they should
be); every jet on a bare string, bar, plate or drum (the high partials); the reed and lips through a pipe's mouth to a
string (the string's added admittance pulls them a semitone or more flat); the reed on the rank and the tract (their
resonances, not the note); the bow on the bore and the rank (no stick-slip on a pressure port: a bow is mechanical).
Energy made in all 99: 2.8e-15 of the scale.

### 9.7 More parts

- **Plectrum** (`Plectrum`: a quill on a spring of 900 N/m pressing the string until the force reaches its hold,
  0.24 to 0.72 N with the velocity, then slipping off; on the key's release the jack falls back past the string, a
  softer touch, 0.08 of the stiffness and 0.06 N): contact 1.9 ms, 0.57 N at release, the fall 6.3 ms at 0.036 N,
  the pitch exact at C3, C4, C5, energy made 1e-17. 18 ns a sample.
- **Tangent** (`Tangent`: a stiff contact, K 1e6, struck up 1.2 mm and held; the string is split at the tangent, the
  nut side felted, the bridge side speaking, so the tangent is the string's end): -9, -16, -19 cents at C3, C4, C5
  (it raises the string's tension as it pushes, flat here only because the speaking length is fitted to the whole
  trip); at C6 no pitch. Energy made 3e-9 at C3, so its tolerance is 1e-7: a stiff contact held all note adds its
  rounding up. 290 ns a sample (the stiff contact's Newton each sample).
- **Membrane with an air cavity** (`Drum`: the modes of a circular membrane, `besselJ` zeros for (m, k), struck at a
  radius; the kettle's air a compliance on the (0, k) modes, folded into the 2-port by a Schur complement). Without
  the kettle the partials are 140, 223, 299, 371, 442, 511, 644, 718 Hz (the ideal membrane's ratios to (1,1):
  0.63, 1, 1.34, 1.67, 1.98); with it the (0,1) rises 140 to 203 Hz, the others unmoved (the kettle stiffens the
  symmetric modes only, Rossing's account of the timpani's tuning). The (0,2) mode at 321 Hz is not among the peaks
  found (a strike at 0.6 of the radius is near its node). Energy 0. A mallet on it: 100 ns a sample.
- **Plate** (`Plate`: a thin plate's modes, simply supported, a few hundred under 10 kHz). A mallet on it: 310 ns.
- **Magnetic pickup radiator** (`Pickup`): the string read at a place (`FastString` listening there: a comb), through
  a pole's field `d0^2 / ((d0 - y)^2 + w^2)` (the flux, nonlinear in the string's displacement y), its time derivative
  (the coil's voltage), and the coil's inductance against the cable's capacitance (a resonant low-pass, 3.8 kHz, Q
  2.2) (Horton and Moore). At 0.22 of the length the harmonics near 4.5 and 9 are nulled; 2.5 mm from the pole the
  field's curvature adds harmonics (the 4th -14 dB to -6 dB, the 8th -55 to -26). 36 ns a sample with the struck string.
- **Bell radiator with a cutoff** (`Bell`: a second-order high-pass at the bell's cutoff plus a little direct, Benade's
  account of a horn's bell: low frequencies reflect, high ones radiate): -23.8 dB at 150 Hz, -3 dB at the cutoff
  (1200 Hz), +0.6 dB at 6 kHz.
- **Glottis, a one-way source by Rd** (`GlottisSource`: the LF pulse of Glottis.h's `pulseShape` / `pulseValue`,
  integrated to a flow table; Fant, Liljencrants and Lin's model, Fant's Rd): a flow source, booked as active.
  H1-H2 on the tract at AA: Rd 0.5 -3.4 dB, 1.0 +2.4, 1.7 +9.7, 2.5 +16.1; the pitch exact. 100 ns a sample on the tract.
- **A reacting fold** (`Fold2`, 9.3): the two-mass folds, a valve whose opening is two coupled masses: on the tract
  alone and with the trachea below. 120 to 180 ns a sample.

## 10. The script, decided

### 10.1 What a script says

An instrument is **data**: a description of parts, joins and the player's map, which the engine reads when the song
loads and builds into native parts. A script does not compute samples. It names:

- **parts**: an id, a kind (one the engine compiles in: `Instrument.h`'s `makePart`, `makeExciter`, `makeRadiator`),
  values for the kind's named parameters (`params()`: name, unit, physical range; out of range is refused), the
  parameters a fitter may move (`fit`), and how the part follows the note (`tune`: by default at the note; a number,
  at that multiple of it, a rank's pipes; 0, not at all, a tract or a board).
- **joins**: an exciter `on` a port; an exciter `between` two ports (a valve only); an exciter on a `junction` of ports
  (common `effort`, a chest, with an area per port when a mechanical port meets an acoustic chest; or common `flow`,
  strings held by one hammer); a `tie` between two ports with its area; a `bridge` of string ports on a board. A port
  is `id` (the part's first) or `id.N`.
- **radiate**: a radiator (body, bell, pickup) on a part's output.
- **play**: the exciters a note starts and stops, the parts damped on release and after how long, the drive at
  velocity 0 and 1.
- **controls**: a card's knobs: a name, a part's parameter, its range, linear or exponential.
- **lanes**: a shape lane on a tract: points of (time from the note's start, a vowel of Tract.h's grid or a (q1, q2)
  pair, the velum's opening).

The engine's form is JSON (the song already travels as JSON, `songFromJson`, and the engine has its own parser,
`s88::Json`). SPL writes it: `instruments/lib.spl` (since section 11, `ui/spl/libraries/instrument.spl`, the scripts in
`ui/spl/instruments`) defines `instrument`, `part`, `tuned`, `excite`, `between`,
`tie`, `chest`, `unison`, `bridge`, `radiate`, `play`, `control`, `lane` and `json`, each a few lines that build the
map. `tools/instrument_build.mjs` runs each `instruments/*.spl` through the app's own SPL (`tools/spl.js`) and keeps
what it says as `instruments/NAME.json`. Example (the whole of `instruments/unison.spl`):

```
let i = instrument("UNISON")
part(i, "hammer", "hammer", {}, ["mass", "K"])
part(i, "s1", "string.bridged", {detune: -0.8}, ["detune"])
part(i, "s2", "string.bridged", {detune: 0}, [])
part(i, "s3", "string.bridged", {detune: 1.1}, ["detune"])
tuned(i, "board", "board", {}, 0)
unison(i, "hammer", ["s1", "s2", "s3"])
bridge(i, "board", ["s1.1", "s2.1", "s3.1"])
play(i, ["hammer"], ["s1", "s2", "s3"], 0.2, 0.9, 0.05)
control(i, "BRIDGE", "board", "resistance V", 0.00005, 0.001, "exp")
say json(i)
```

### 10.2 How it reaches the parts

`Instrument::load(json, I, &err)` (src/stellate88/Instrument.h) checks everything once: every kind exists, every value
is a parameter of its part and inside its range, every port exists, a `between` is a valve, a lane moves a tract,
`play` names an exciter; each failure is refused with its reason (tests/instrument.cpp checks seven). `Voice(I, sr)`
builds the parts (all memory sized here), the net and its joins; `noteOn(hz, vel)` tunes the parts that follow the
note and starts the players; `tick()` steps the net a sample and sums the radiated outputs; `control(name, 0..1)` and
`lane(time)` move values while it sounds. No allocation in `tick`.

### 10.3 Why beside the microcode, not in it

As section 6 argued and the measures here confirm: the parts are native loops whose energy proof depends on exact
update forms, at 6 to 300 ns a sample; the microcode runs 64-sample chunks and its LIVE programs may hold no lines or
natives. The instrument sits beside it, like a kind: SPL describes, native runs.

### 10.4 The examples (`instruments/`, now `ui/spl/instruments/`; `build/instrumenttest`)

Thirteen descriptions, each loaded, played as eight notes up a scale from C3 (0.5 s held, 0.15 s after), its books
kept over every note, its pitch read at 0.25 s:

| file | what | cents, 8 notes | ns a sample | energy made |
|---|---|---|---|---|
| struck-string | hammer, modal string (fast path), body | +5 to +11 | 38 | 0 |
| unison | hammer, three strings on a board | -0 to +1 | 161 | 0 |
| pickup | hammer, modal string heard at 0.22, pickup | +7 to +16 | 36 | 0 |
| plectrum | plectrum, waveguide string, body | 0 | 29 | 1e-14 |
| tangent | tangent, split string, body | -9 to -19 | 231 | 3e-8 |
| drum | mallet, kettle drum (not tuned to the note's pitch) | the drum's own | 111 | 0 |
| reed-tube | reed between a mouth (a duct) and a bore, bell | -9 to -28 | 204 | 1e-15 |
| sax-tract | reed between the vocal tract (from the lips) and a bore, a tongue lane | -13 to -31 | 254 | 8e-16 |
| reed-tract | reed on the tract, a vowel lane | the tract's resonances | 140 | 4e-16 |
| folds | two-mass folds between trachea and tract, a vowel lane | -93 to +16 | 183 | 4e-16 |
| hammered-voice | hammer, string tied to the tract, five vowels | +21 to +48 | 125 | 0 |
| lips-pipes | lips on a chest of four pipes (the tromborgan) | +64 to +68 | 112 | 3e-16 |
| flutepiano | jet on a pipe and three strings sharing its mouth | 6 of 8 within 7 c | 162 | 2e-15 |

### 10.5 The renderer (`build/s88portrender`)

`tools/port_render.cpp`, its own target: `s88portrender OUT.wav instruments/X.json [--notes "48 50"] [--chord]
[--hold s] [--gap s] [--vel v] [--control NAME=v]`, or `s88portrender OUT.wav reed:bore` for any exciter on any
resonator, or `s88portrender --join OUT.wav A.wav B.wav ...`. 48 kHz, 16-bit mono, peak at -1 dBFS.

### 10.6 What wiring it in as a kind would take (done: section 11)

A new operator kind, MODEL, whose patch carries the description:

- the engine: `Model.h` (the OpType enum), `Model.cpp` (its name and defaults; `songFromJson` reading the
  description into the operator, as other kinds' fields are read), `Kinds.cpp` / `Kinds.h` (its DEFS, MODELS and
  FIELDS entries and its Model: `start` builds the Voice from the parsed description, `tick` calls `Voice::tick`),
  a `.cpp` in CMakeLists for the engine and the wasm;
- memory: a kind's state is 4096 floats and 2048 bytes (`Mem`); a Voice is larger (a 153-mode string, three strings
  and a board, a tract with a nose) and allocates. So the voices must be built when the song loads, a pool per
  operator, and `start` must take one, not build it. Two things allocate today at note-on and must move to load time:
  `Plate::tune` (a vector of modes) and `Net::finish` (the bridge's inverse, the junctions' lists); and `noteOn`'s
  tuning must not resize anything;
- floats: the parts run in doubles but the fast path; the engine runs floats; the books should stay in the tests, in
  doubles, with the same update forms;
- the UI: `ui/model.js` (OPTYPES, OP_COST, KINDS, defaults), `ui/os/core/defs.js` (D.OPTYPES), `ui/stellate.js`
  (B.OP_COST, B.KIND_UNI), `gfx.js` (a colour), `icons.js` and `tools/icons/src/p-kinds.mjs` (an icon),
  `tools/check_content.js` (OPTYPES);
- SPL: `instruments/lib.spl` becomes a library (`ui/spl/libraries/`), and its `json(i)` becomes a command that puts
  the map on an operator (`design.instrument` or a MODEL field), so a script on the DESIGN page makes a playable kind;
- presets: `ui/spl/presets/ops/kinds.spl` and `ui/presets/ops.json`;
- tests: `tests/s88kinds.cpp`, `tests/ui/kinds.js` (the kinds' list), and this test's descriptions as the kind's
  presets.

### 10.7 What is not done

- Wiring into the engine (10.6), the wasm, the UI, presets: done since, section 11.
- Fitting: nothing is fitted to a real instrument. The tone holes are a semitone flat; the tangent 9 to 19 cents
  flat; the hammered voice 20 to 50 cents sharp; the lips on the rank 65 cents sharp; the folds wander 90 cents.
- The jet on a bare string; the flutepiano's register choice is fragile (6 of 8).
- A mouthpiece cup as its own part; sympathetic strings measured; per-key tables of values as functions of the note.
- Several nonlinear exciters on one resonator (two hammers, a bow and a finger): the vector Newton.
- The free fast path only for the modal string; the waveguide strings, bars and plates still step exactly.

## 11. BUILT: the instrument as an operator kind

Section 10.6 done. The kind is called BUILT (MODEL is the SOUND card's row label and the name of the factory's "MODEL ..."
patches; JOIN is taken by the mangles and the notes). Its MODEL picks one of fifteen shipped instruments; its knobs are
that instrument's controls.

### 11.1 The scripts are the instruments

`ui/spl/instruments/NAME.spl` (the SPL folder INSTRUMENTS, beside the libraries) builds one with
`use "instrument"` (`ui/spl/libraries/instrument.spl`, which was `instruments/lib.spl`) and ends
`design.instrument inst=i`. `node tools/instrument_build.mjs [NAME ...]` runs each through the app's SPL
(`tools/spl.js`), keeps the description as `NAME.json`, tunes it (11.3), checks it, and writes the shipped ones into
`src/stellate88/BuiltLib.h`: the model names, the fields (54: a control is a field on the keys pos, posY, posZ, damp,
snap, cons, breath in order, its `models` mask the instruments that have it) and the descriptions' text. It also
rewrites `M.BUILT_SLOTS` (`ui/model.js`) and `B.BUILT_SLOTS` (`ui/stellate.js`). The rest of the folder
(folds, reed-tract, sax-tract, unison) are experiments, built and checked but not shipped.

A control is `control(i, NAME, TIP, VALUE, [move(part, param, lo, hi, curve), ...])` (a control may move several
values, and a lane by `shapes(i, name, part, points)`); `keys_for(i, lo, hi)` asks for a range.

### 11.2 How a description reaches the engine, and its voices

- An operator's `op.inst` holds a user's description (the song carries it, schema `inst`); `op.wave` picks a shipped
  one when `inst` is absent. `Model.cpp`'s `opFrom` keeps it as text and prices it (`check`, cached by text).
- `built::check(json)` (`BuiltKind.cpp`) loads it once into an `inst::Instrument` and estimates its cost
  (`inst::estimateNs`, by part kind, 11.4): about N slots of 10 ns. More than 40 a voice is refused, as is a
  description that does not load: "The instrument is too heavy: about 123 slots a voice, and a voice may take 40." and
  "The instrument cannot be built: no kind kazoo." `opCost` of BUILT is max(8, its slots).
- Voices are built off the audio thread. `Engine::setSnapshot` (the message thread, the wasm worklet between blocks)
  calls `built::Registry::provision`: a pool per distinct description and sample rate, 8 voices per track that uses it
  (16 with layers), at most 32, each an `inst::Voice` made with `new` there; the operator holds a `shared_ptr` to its
  pool. A pool no song holds is let go of two seconds after its last note, on the same thread.
- On the audio thread a note claims a slot (a free one, one idle for 4096 samples, else the oldest: stolen), calls
  `Voice::reset` (every part back to its described values and prepared again: nothing allocated) and `noteOn`. A
  stolen voice's old note sees its generation change and falls silent. `Net::build` sizes every list at construction,
  `Net::finish` (the bridge's inverse on the stack, at most 16 strings) and `Plate::tune` allocate nothing.
- A note is played at its key's own pitch (the engine's pitch within 20 cents of a key is snapped to it), what is
  left (a bend, a glide, vibrato, a tuning) as the voice's rate: it is run faster or slower and read between its
  samples. A slur past 0.84 to 1.19 of that pitch tunes it again.
- Each knob at its middle (64 of 127, 50 of 100) is the control at its description's `value`: the instrument as it was
  tuned. Down to 0 and up to the top sweep the control's own range.
- Guards: a sample not finite or past 64 resets that voice and silences it (the next note plays); past 2 it is clipped
  softly. The voice's output has a 10 Hz DC block (a bow's steady force bends a bar, heard as nothing).
- `tests/s88built.cpp` counts every `operator new` while the engine renders: none, for every instrument at three keys
  and three velocities, and for forty keys at once on a pool of eight.

### 11.3 The tuning pass (`build/s88instrumenttune`)

`s88instrumenttune FILE LO HI --write` plays each key (0.6 s at velocity 0.7, as the engine plays it: `reset`, the
controls at their values), reads its pitch over 0.25 to 0.35 s and its level, and adds the error to a per-key table
(`keys: {lo, cents, db}`), four passes. Each key is levelled to -20 dB rms (within 18 dB). A key counts only when it
speaks the note (a struck or plucked note's octave is folded, its fundamental weak where it was struck; a blown or
bowed one there has overblown and does not count) and keeps it at velocity 0.697 and 0.703 and a hair sharp and flat
(a jet at the edge of a register jumps). The range is the longest run of keys that count. `FILE --check` plays the
range through the table.

A description may say what to listen to: `hears: "fundamental"` (its lowest partial) or `"harmonics"` (its first six
together), for sounds whose partials are not harmonics, and `headroom`: how high a note's peak may stand at velocity 0.7,
so a sound that is all attack is not levelled by what is left of it (section 12.4).

### 11.4 The first eleven

(Four more were added in section 12.)

| model | instrument | range | keys | worst, through the table | slots | ns native, engine | ns wasm |
|---|---|---|---|---|---|---|---|
| STRUCK | STRUCK STRING | 36 to 95 | 60 | -0.4 c | 20 | 157 | 374 |
| PLUCKED | PLUCKED STRING | 40 to 88 | 49 | -1.0 c | 10 | 58 | 154 |
| CLAVI | CLAVI | 29 to 79 | 51 | +0.0 c | 32 | 318 | 464 |
| BOWED BAR | BOWED BAR | 36 to 76 | 41 | -0.0 c | 11 | 102 | 218 |
| REED PIPE | REED PIPE | 44 to 91 | 48 | -0.2 c | 26 | 193 | 252 |
| FLUTEPIANO | FLUTEPIANO | 60 to 81 | 22 | +0.9 c | 20 | 166 | 372 |
| HAMMER VOX | HAMMERED VOICE | 33 to 81 | 49 | -0.4 c | 22 | 159 | 274 |
| TROMBORGAN | TROMBORGAN | 36 to 84 | 49 | +0.1 c | 14 | 124 | 343 |
| SAXOFLUTE | SAXOFLUTE | 45 to 93 | 49 | -0.3 c | 28 | 217 | 291 |
| KETTLE | KETTLE | 44 to 68 | 25 | -0.4 c | 15 | 51 | 160 |
| PICKUP | PICKUP STRING | 28 to 76 | 49 | -0.1 c | 13 | 83 | 136 |

ns: a voice's cost in the whole engine, eight notes held against none, the quickest of three; native on an Apple
laptop under load from other work (so high), wasm in node. The slots are the estimate (10 ns a slot): the engine
measured is within twice it everywhere (`build/s88built --time` checks that, only when asked).

The radar shows each instrument's own controls as its spokes (three or more; fewer would be bars):

- STRUCK: HAMMER, STRIKE, DETUNE, DECAY, BRIDGE
- PLUCKED: QUILL, PLACE, DECAY, BRIGHT
- CLAVI: TANGENT, PRESS, DAMP, BRIGHT
- BOWED BAR: BOW, SPEED, PLACE, RING
- REED PIPE: BITE, REED, MOUTH, BORE
- FLUTEPIANO: AIR, RING, EDGE
- HAMMER VOX: VOWEL, HAMMER, DECAY, GLIDE
- TROMBORGAN: LIP, BUZZ (two: drawn as bars)
- SAXOFLUTE: REED, JET, BITE, EDGE
- KETTLE: MALLET, STRIKE, KETTLE, DECAY
- PICKUP: HAMMER, PLACE, STIFF, DECAY

### 11.5 Several exciters on one port

A port may be shared by any number of exciters whose effort is explicit (a jet: its pressure from its own past) and
at most one that solves (a reed, lips, a hammer). `Net::build` groups them; each sample the explicit efforts are
summed and the solver solves on the line shifted by them, then each is told the flow. Two solving exciters on one
port are refused ("only a jet can join another there"); the vector Newton for those is not done. The SAXOFLUTE is a
reed and a jet on one bore this way.

### 11.6 What is not done, and not met

- Four octaves within 5 cents was asked of each: FLUTEPIANO speaks its first register over 22 keys (60 to 81) only,
  KETTLE over 25 (44 to 68), BOWED BAR over 41 (36 to 76). The FLUTEPIANO the fork first tuned to four octaves was
  sounding the octave above on most keys (the tuner folded it); now it does not, and the range is what is left. A
  timpani's range is about this; the flute's jet wants more work (travel, the pipe's radius by key).
- Only the controls at their values were tuned. Away from them the pitch moves: the breath bends a blown pipe's pitch,
  a soft blow a drumhead's (within 50 cents at velocities 40 and 120, as `s88built` checks).
- Nobody has listened to them: levels and pitch are measured, the sound is not judged.
- Two solving exciters on one port; a user's description is priced by the estimate, never measured.
- LO-RES has no way to make one (design.instrument is run from a script); it picks the shipped ones on the card.

## 12. Instruments from parts, in a few lines (`ui/spl/libraries/parts.spl`)

Section 10's script names every part, join, radiation and player. The `parts` library says the same in the order the
sound goes: what plays it, what rings, what sends it out. It makes the same description, for the same engine; nothing in
section 10 changed.

    use "parts"
    let i = build("SLAP TUBE", [slap({speed: 3}), pipe({radius: 0.02}), room({decay: 0.9})])
    knob(i, "SLAP", "How fast the paddle lands", "slap.speed", 1, 5)
    keys_for(i, 36, 72)
    design.instrument inst=i

### 12.1 The words

Each takes a map of settings, `{}` for as it comes; `part_words()` in the library lists every setting, the engine's name
for it and where it starts.

| does | words |
| --- | --- |
| plays, something solid | `pluck` `hammer` `strike` `bow`, and `wind` (strings only) |
| plays, air | `reed` `slap`, and `breath` `lips` (in a flue) |
| rings | `string` `bar` `membrane` `plate`, and of air `pipe` `flue` `tube` |
| shares, between strings and what follows | `board` |
| is wedged on a string by `fix` | `bolt` `rubber` `rattle` |
| sends the sound out | `body` `bell` `air` `room` (last) |

- A list inside the list is parts side by side: `[string({detune: -1}), string({detune: 1})]` are two strings under one
  hammer, `[reed({}), breath({})]` a reed and a jet on one bore. A second part of a kind is `string2`.
- `fix(i, bolt({}), "string", 0.35)` wedges something that far along a string.
- `knob(i, NAME, TIP, "string.loss", lo, hi)` puts a setting (or a list of them) on the card, starting where it was set.
- `touch(i, soft, loud)`, `ring_on(i)`, `damp_after(i, ids, seconds)`: velocity, and what a key let go does.
- `tune_by_fundamental(i)`, `tune_by_harmonics(i)`: what the tuning pass listens to (11.3).
- `build` sets `i.gain` from a table of how loud each player makes each thing that rings (the parts are in newtons and
  pascals: a reed on a string is 50 dB under a hammer on one), so a new instrument is heard before it is tuned.
- The rest of `instrument` (`tie`, `chest`, `lane`, `zone`, `control`) works on what `build` gives back.

An instrument RUN from a script has no per-key table, so its pitch is its physics': strings, plates, bars and pipes that
are struck, plucked or slapped are within a few cents; bowed bars and plates, blown tubes and drumheads can be 10 to 60
cents off, and a bowed drumhead finds another of its tones. `node tools/instrument_build.mjs NAME` tunes a script kept
in `ui/spl/instruments`.

### 12.2 What cannot be joined

Refused by the library, before anything is built, in words that say what would work:

    X: a bow needs something solid, and a pipe is a column of air. Play it with reed or slap, or breath or lips in a flue
    X: a slap shuts the open end of a pipe. Play the string with strike
    X: nothing rings between pluck and body. Add a string, pipe, flue, tube, bar, membrane or plate
    string already holds something. One thing to a string: add another string beside it
    Knob K: string has no setting called colour. It takes place, loss, bright, detune

The engine refuses the same joins in a description written by hand (`cannotPlay` in `Instrument.h`), and now also two joins
that meet at one port, which used to overwrite each other.

### 12.3 The parts added (`src/stellate88/PartsMore.h`)

- `plate.free` (`plate`): a rectangular plate with free edges, its modes by Warburton's beam-function formula, held by
  fingers at its still lines so that the figures which move there die.
- `pipe`: an open cylinder; its walls' loss (Benade) and its ends' radiation (Levine and Schwinger's low-frequency form)
  set the round trip's loss at the note and at a high partial.
- `string.prepared`: a waveguide string with a third port, for what is wedged there. `string` becomes one under `fix`.
- `bolt`: a small mass on a spring. At its own ring it weighs nothing, so at ratio 1 the note stays and the partials move.
- `slap`: a foam pad that seals a pipe's end as it gives, leaks as it rises, and leaves the end open.
- `wind`: a wake oscillator (Facchinetti, de Langre, Biolley) at each of a string's first seven partials.
- `rattle`: a loose ring bouncing in its play on a string, a passive contact.
- `room`: a radiator, six early echoes and eight delays.
- `bow` gained `grain`, the hair's unevenness (0, as before, unless set).

All but `wind` and `breath` are inside the energy books of section 3 (`build/instrumenttest`).

### 12.4 The four instruments, measured

`build/s88instrumentmeasure FILE.json [KEY ...] [--partials] [--room]` prints these; keys 38, 60 and 77 here, dry, soft
to loud velocity 0.2 to 1.

| model | keys | worst | ns, slots | louder, dB | power's centre, Hz, soft to loud | t60, s | speaks, ms (0.7) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SLAP TUBE | 33 to 79 | 0.0 c | 43, 10 | 13, 12, 11 | 205 to 343, 482 to 534, 728 to 760 | 1.6, 0.5, 0.2 | 0 |
| BOWED PLATE | 36 to 84 | -1.0 c | 204, 23 | 8, 8, 8 | 411 to 380, 1333 to 1612, 1378 to 1524 | 11, 6, 3.7 | 22, 22, 45 |
| WIND HARP | 36 to 84 | -0.1 c | 78, 17 | 11, 10, 9 | 142 to 273, 379 to 627, 915 to 1167 | 1.6, 0.7, 0.6 | 398, 360, 155 |
| PREPARED | 33 to 84 | -1.2 c | 242, 35 | 11, 11, 14 | 422 to 482, 872 to 879, 815 to 908 | 13, 4.8, 0.7 | 0 |

What the measurements changed:

- SLAP TUBE. Keys above 44 were up to 5 cents out: the shared end filter's fit stops short when its low-pass is slow, so
  the pipe and the prepared string fit theirs by halving (`fitEnd`). The attack stood ten times over the tone, and the
  engine silenced loud high notes for it (11.2's guard at 64): first the pad opened the pipe in one step, now it leaks as
  it rises; then what was left was the hiss, which the end radiates as its slope, now a quarter of what it was.
- BOWED PLATE. It caught the plate's sixth tone; fingers at the still lines, a lighter plate and a gentler grip make it
  hold the lowest, the rest in step.
- WIND HARP. Its low notes took over a second and were a bare fundamental. A bass string now takes more wind and more
  drag, and stirs more partials; brightness doubles from soft to loud in the bass.
- PREPARED STRING. Tuned by its lowest partial, the bass came out 10 cents sharp: the board's own tone at 105 Hz bends that
  partial. Heard by six harmonics together, the string left alone is within 2 cents at every key with no correction.

### 12.5 Tests, and what is not done

`build/s88parts`: each of the four in tune at every key, louder and brighter with velocity, bounded at every corner of its
knobs and with each thrown end to end, the same twice to the bit, and playing at 44.1 and 96 kHz. `node
tests/parts.test.mjs`: every pairing builds from one line, 23 refusals say what they should, and the scripts match the
descriptions kept beside them.

- Nobody has listened to them. Decay, brightness, attack and pitch are measured; none is fitted to a recording.
- BOWED PLATE gets no brighter with velocity in its lowest octave, and PREPARED hardly does in the middle.
- WIND HARP takes about 0.4 s to speak below key 60. That is what wind does, but it is slow to play.
- `breath` holds its note only from about key 48 to 84 and goes 14 to 35 cents sharp untuned.
- One thing to a string; one player to several strings, or several players to one string, not both.

## Sources

- G. B. Warburton, "The vibration of rectangular plates", Proc. Institution of Mechanical Engineers 168, 1954.
- H. Levine, J. Schwinger, "On the radiation of sound from an unflanged circular pipe", Physical Review 73, 1948.
- A. H. Benade, "On the propagation of sound waves in a cylindrical conduit", JASA 44 (2), 1968.
- M. L. Facchinetti, E. de Langre, F. Biolley, "Coupling of structure and wake oscillators in vortex-induced
  vibrations", Journal of Fluids and Structures 19, 2004.
- J.-M. Jot, A. Chaigne, "Digital delay networks for designing artificial reverberators", AES 90th Convention, 1991.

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
- G. Weinreich, "Coupled piano strings", JASA 62 (6), 1977.
- C. E. Gough, "The theory of string resonances on musical instruments", Acustica 49, 1981.
- K. Ishizaka, J. L. Flanagan, "Synthesis of voiced sounds from a two-mass model of the vocal cords", Bell System
  Technical Journal 51 (6), 1972.
- I. Steinecke, H. Herzel, "Bifurcations in an asymmetric vocal-fold model", JASA 97 (3), 1995.
- J. L. Kelly, C. C. Lochbaum, "Speech synthesis", Proc. Fourth International Congress on Acoustics, 1962.
- A. H. Gray, J. D. Markel, "A normalized digital filter structure", IEEE Trans. Acoustics, Speech and Signal
  Processing 23 (3), 1975.
- B. H. Story, "A parametric model of the vocal tract area function for vowel and consonant simulation", JASA 117 (5),
  2005 (Tract.h's model).
- J. Dang, K. Honda, H. Suzuki, "Morphological and acoustical analysis of the nasal and the paranasal cavities", JASA
  96 (4), 1994.
- J.-M. Chen, J. Smith, J. Wolfe, "Experienced saxophonists learn to tune their vocal tracts", Science 319, 2008; and
  "Saxophonists tune vocal tract resonances in advanced performance techniques", JASA 129 (1), 2011.
- G. P. Scavone, A. Lefebvre, A. R. da Silva, "Measurement of vocal-tract influence during saxophone performance",
  JASA 123 (4), 2008.
- D. H. Keefe, "Theory of the single woodwind tone hole" and "Experiments on the single woodwind tone hole", JASA 72 (3),
  1982.
- A. H. Benade, *Fundamentals of Musical Acoustics*, Oxford 1976 (the bell's cutoff, the tone-hole lattice).
- N. G. Horton, T. R. Moore, "Modeling the magnetic pickup of an electric guitar", American Journal of Physics 77 (2),
  2009.
- N. H. Fletcher, T. D. Rossing, *The Physics of Musical Instruments*, Springer 1998 (membranes, the kettledrum's air,
  plates); T. D. Rossing, *Science of Percussion Instruments*, 2000.
- N. H. Fletcher, "Acoustical correlates of flute performance technique", JASA 57 (1), 1975 (blowing pressure against
  pitch).
- G. Fant, J. Liljencrants, Q. Lin, "A four-parameter model of glottal flow", STL-QPSR 4, 1985; G. Fant, "The LF-model
  revisited. Transformations and frequency domain analysis", STL-QPSR 36, 1995 (Rd).
- B. Fabre, A. Hirschberg, "Physical modeling of flue instruments: a review of lumped models", Acta Acustica united
  with Acustica 86, 2000.
