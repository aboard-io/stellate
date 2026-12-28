# Effect labs · census

[Build plan](EFFECT-LABS.md) · [Filters](#filter-census) · [Native effects](#native-and-host-rows) · [SPL files](#spl-files)

Snapshot for conversion, 27 December 2026. These are the original probes and usage counts, before building the labs. Prices are accounting units. Timings are observations on one machine. Destinations describe the proposed move. Keep file identities even when two titles match.

## Filter census

| Count | Counting unit and source |
|---:|---|
| 40 | Non-empty `Filter.h` / `FilterLib.h` modes, rows 1–40 below. Count neither OFF nor a second copy for MULTIMODE, a second slot, a pad or a vector lane |
| 16 | Dedicated voice circuit settings tested as 41–56. Count the six chips, loaded transistor, State, two Pair sections, two Logic circuits, ordinary and Wild diode, two Built radiators. Count selectable taps within those circuits as settings |
| 17 | The note unit below plus the sixteen Design filter nodes below, shared by rack and SPL |
| 9 | Standalone SPL implementations in the second probe, including studies and ports. Count the wired Auto-wah, Steep Band and Isolator as node assemblies and the surgical face as a reference |
| 3 | Native FILTER, WAH and FORMANT. The three sweep outputs use one section |
| 11 | Surgical designs, two shelves, bell, notch, tilt and three slopes each way |
| 15 | Nine FURNACE stage choices, four CAMSHAFT and two SAWMILL directions, including their repeats of the voice designs |
| 9 | Five strip designs (`Eq.h`, two instances of Bell), master LED, Drone bank and two Remix sweeps |
| **120** | **Named entries before grouping.** Below, count embedded duties by job separately. No count of instantiated poles, arbitrary user graphs or physical body modes is implied |

### What the circuits did

Local arm64, optimised native build from the working headers, platform maths for the scalar transcendental calls. Test the core once per mono sample at 48 kHz, 1 kHz cutoff, Shape halfway, GRIT off, both 2,048-sample comb lines lent. Fresh state per reading. Sine peak 0.01, last half of 12,000 samples, mean removed. Numbers are dB unless marked.

- **Skirts** are signed changes in gain over 125→250 and 2,000→4,000 Hz at zero resonance. They are local slopes. A comb, shelf or elliptic stop band has no single useful asymptote here.
- **Centre** is 1 kHz gain at 0 and 90% resonance. **Hot / Drive** at 60% gives the change in gain on raising peak to 0.5 and then the extra change at that level from MULTIMODE's actual maximum drive (8× antialiased tanh divided by √8). On the instrument cores the latter is a common input test. Near a notch or a quantisation floor the ratio measures harmonics breaking through, not gain on the fundamental.
- **Tail** is the strongest AC RMS dBFS during seconds 1–2 after a 0.5 impulse at full resonance, Shape 0, 50 or 100%. Dash below −80. The probe repeated the free decay to ten seconds. The same 27 rows still exceeded −80 dBFS in the last second, including the non-tonal and quantised loops. Treat these as capable of self-oscillation or sustained limit cycles. The 4.3 feedback ladder crosses unity near 93%. Check for a stationary pitch separately before calling a tail a playable sine.
- **Cost** is approximate best of three ns per mono sample on a 262,144-sample repeating ramp at fixed settings, then current stereo MULTIMODE cycles (24 per slot, add 272 for drive). No insert price exists for isolated instrument circuits. For 41–47 use 4.6 × resonance, first low tap set, transistor lean .04, 12 Hz feedback cut, 47 kΩ and 68 nF load. Use State damping, Snapper and Logic control laws, Silver feedback 16.2 or 35.64 with stage frequency divided by √2, Built drive 1 and no contour. At the two ends of Shape, peak 0.01 and resonance 50%, Peak gave −18 and +18 dB at centre. Ladder fell 22.1 and 5.7 dB from 2 to 4 kHz. Elliptic at 4 kHz gave −46.5 and −83.7 dB. These are core comparisons. The complete instruments have different levels, clocks and costs.

| Stock | Skirts | Centre | Hot / Drive | Tail | Cost |
|---|---:|---:|---:|---:|---:|
| 1 LOW 12 | 0 / -11 | -6 → 11 | 0 / -1.2 | – | 8 / 24 |
| 2 LOW 24 | -1 / -22 | -12 → 22 | -4.6 / -0.3 | -14 | 32 / 24 |
| 3 BAND | 6 / -5 | -6 → 11 | 0 / -1.1 | – | 8 / 24 |
| 4 HIGH | 12 / 1 | -6 → 11 | 0 / -0.8 | – | 8 / 24 |
| 5 NOTCH | -1 / 3 | -147 → -131 | -0.2 / 128.8 | – | 8 / 24 |
| 6 ACID 24 | -1 / -22 | -12 → 20 | -6.4 / -0.3 | -15 | 59 / 144 |
| 7 LOW 6 | 0 / -5 | -3 → -3 | 0 / -1.1 | – | 7 / 24 |
| 8 HIGH 24 | 23 / 3 | -12 → 15 | -4.4 / 0.8 | -21 | 32 / 72 |
| 9 BAND 24 | 11 / -10 | 0 → 31 | -4.6 / -0.3 | -4 | 32 / 72 |
| 10 PEAK | 0 / 0 | 0 → 0 | 0 / -0.8 | – | 8 / 24 |
| 11 TILT | 0 / 0 | 0 → 0 | 0 / -0.8 | – | 7 / 24 |
| 12 LADDER 24 | -1 / -12 | -8 → 25 | -5.7 / -0.3 | -6 | 62 / 96 |
| 13 DIODE 24 | -5 / -19 | -25 → 2 | -3 / -0.5 | -19 | 27 / 72 |
| 14 OTA 24 | -1 / -22 | -12 → 24 | -9.4 / 0 | -14 | 32 / 72 |
| 15 POLE MIX | 11 / -10 | 0 → 31 | -4.6 / -0.3 | -4 | 32 / 72 |
| 16 SVF MORPH | -1 / 3 | -114 → -65 | 66.9 / 14.6 | – | 17 / 48 |
| 17 SVF 24 | 12 / -12 | 0 → 18 | -2.9 / -0.8 | – | 17 / 72 |
| 18 MULTI 12 | 6 / -5 | 0 → 22 | -2 / -0.8 | -9 | 17 / 24 |
| 19 CLIP 12 | 0 / -11 | -6 → 14 | -6.8 / -0.3 | -20 | 26 / 48 |
| 20 DUAL 12 | 10 / -11 | -8 → 16 | -4.2 / -0.5 | -23 | 26 / 72 |
| 21 LPG | 0 / -11 | -13 → -5 | 0 / -1.2 | – | 12 / 48 |
| 22 PHASER | -3 / -8 | 0 → 9 | -0.9 / -1 | – | 57 / 72 |
| 23 SLOPE | 0 / -11 | -6 → -6 | 0 / -1.1 | – | 17 / 72 |
| 24 VOWEL | 14 / -4 | -11 → -13 | 0 / 0.2 | – | 8 / 48 |
| 25 THROAT | 6 / -5 | -5 → -5 | 0 / 0.4 | – | 9 / 72 |
| 26 COMB + | 0 / 0 | 0 → 10 | -1.8 / -0.5 | – | 8 / 24 |
| 27 COMB - | 0 / 0 | 0 → 10 | -1.8 / -0.5 | – | 8 / 24 |
| 28 FLANGE | 0 / 0 | 0 → 0 | 0 / -0.8 | – | 5 / 24 |
| 29 RESONATOR | 6 / -3 | 17 → 33 | 0 / -1.2 | – | 9 / 48 |
| 30 FOLD 24 | -1 / -22 | -12 → 37 | -33.9 / 0 | -6 | 80 / 144 |
| 31 RING 24 | -1 / -22 | -12 → 39 | -0.6 / -2 | 1 | 35 / 72 |
| 32 CHAOS | 0 / -12 | -6 → 25 | -2 / -0.4 | -5 | 28 / 72 |
| 33 FM CUT | 0 / -11 | -6 → 12 | -1.4 / -1.6 | – | 17 / 24 |
| 34 CRUSH 24 | 0 / 0 | -97 → -90 | 89 / 0 | -14 | 37 / 72 |
| 35 CHIP 12 | 6 / 0 | 0 → 7 | -1.6 / -0.7 | – | 18 / 48 |
| 36 LED 12 | 0 / -6 | 0 → 0 | 0 / -1 | – | 8 / 24 |
| 37 BUTTER | 0 / -37 | -3 → 19 | 0 / -1.2 | – | 15 / 96 |
| 38 RIPPLE | 1 / -40 | -1 → 11 | 0 / -1.2 | – | 8 / 72 |
| 39 ELLIPTIC | 0 / -3 | 0 → 7 | 0 / -1.2 | – | 9 / 96 |
| 40 SCREAM 12 | 0 / -11 | -6 → 17 | -3.7 / -0.8 | -13 | 32 / 48 |
| 41 Clean chip | -1 / -22 | -12 → 30 | -1.6 / -0.9 | -7 | 41 / – |
| 42 Round chip | -1 / -22 | -12 → 27 | -2 / -0.7 | -12 | 41 / – |
| 43 Poles chip | -1 / -22 | -12 → 32 | -5.6 / -0.4 | -4 | 41 / – |
| 44 Basement chip | -1 / -22 | -12 → 29 | -3.1 / -0.7 | -6 | 41 / – |
| 45 Tandem chip | -1 / -22 | -12 → 28 | -1.3 / -0.9 | -7 | 41 / – |
| 46 Field Case chip | -1 / -22 | -12 → 29 | -1.1 / -0.9 | -6 | 40 / – |
| 47 Transistor | -1 / -22 | -12 → 19 | -6.2 / -0.3 | -20 | 40 / – |
| 48 State | -1 / -9 | -10 → 11 | -0.1 / -1.1 | – | 25 / – |
| 49 Pair low | 0 / -11 | -6 → 28 | -3.6 / -0.8 | -5 | 78 / – |
| 50 Pair high | 6 / 1 | -3 → 29 | -4.7 / -0.8 | -5 | 79 / – |
| 51 Tandem ring | 0 / -12 | -4 → 27 | -6.7 / -0.5 | -10 | 95 / – |
| 52 Silver | -5 / -19 | -25 → -10 | -3.6 / -0.5 | – | 82 / – |
| 53 Silver wild | -5 / -19 | -25 → 14 | -26.8 / 0 | -28 | 82 / – |
| 54 Cricket ring | 0 / -12 | -5 → 16 | -6.3 / -0.5 | – | 95 / – |
| 55 Built ladder | -1 / -22 | -12 → 11 | -3.7 / -0.4 | – | 35 / – |
| 56 Built state | 0 / -11 | -6 → 11 | 0 / -1.2 | – | 8 / – |

### The wired and hidden paths

For the second probe use the existing Wasm build, `fx-measure.js` clip bench, 44.1 kHz, 128 frames, both sides alike, full Mix. Measure the last 0.2 s of 0.4 s tones at the frequencies and levels above. For tail use seconds 1.2–2.2 after starting a clip with the impulse at sample 3,000. Dry measured 0 dB. Use the same 1 kHz target where available, low output, static sweep, manual wah, vowel halfway, zero internal drive then maximum. Prediction and Smoother use their own scales (Speed 50, Base 56.6, Sense 50). Cost for whole effects is in the stock tables.

| SPL file or matched native job | Skirts | Centre | What to keep |
|---|---:|---:|---|
| lowpass | −0.4 / −9.9 | −6 → 10.8 | Capped recurrence as a lesson. Prefer Low for moving cutoff |
| filter and native FILTER | −0.4 / −11 | −6 → 10.8 | Same low response here. Keep the native band and high taps |
| wah and native WAH | 3.4 / −7.5 | 7 → 10.3 | Same pedal response here. Use signed follower and band/low mix. Wired Auto-wah is a low-pass with Q 4 |
| formant and native FORMANT | 6.7 / 4.5 | −3.5 → −16.6 | Same three-peak trajectory at this position. Keep this table as a Vowel variant distinct from 24 |
| zdf-filter | −0.4 / −11 | −6 → 12.2 | Band at halfway instead of cancellation. Hot −0.5, Drive −0.6 |
| zdf-ladder | −0.8 / −22 | −12 → 17.5 | Two/four tap mix, 3.98 maximum feedback, tail −120. Hot −0.5, Drive −0.6. Best for a smooth slope change without singing |
| ota-filter | −3 / −23 | −28.9 → 31.3 | Delayed stages, tail −7.7. Hot −0.6, Drive +7.9. Keep separately from 14 for the whistle |
| line-enhancer | 0 / 0 | −0.2 | Predictable sines pass. Test the residual with noise |
| smoother | −0.2 / −12.2 | −14.2 | Hot +14.1. The attack opens the pair |

For these nine SPL paths and three inserts, all other tails were below −80. Matching at these points warrants one recipe subject to a swept null, never blind replacement. In the wired probe feed Left into one node and its first output to both sides. The numbers after names are verified cycles for this small patch.

| Design and rack stock | Measurement or contract | Carry across |
|---|---|---|
| LOWPASS, HIGHPASS, BANDPASS, ALLPASS (15 each) | Q .707, −12.2 above, +12 below, +6/−6 and flat respectively. No autonomous ring | Shared biquads. SPL `lowpass` etc., their `When` gates and variable Q use the same store. Phase remains audible in a parallel sum |
| BUTTER 46, ELLIPTIC 80, XOVER 25 | Eight-pole low −49.6, six-pole elliptic .5 dB ripple and 70 dB stop, +1.2 across two stop samples. Crossover low −24.3, −6 at centre | Prefer the monotonic cut for clean removal and compensated crossover for isolation. Fixed Design cascades differ from the swept voice variants |
| LADDER 105, POLES 115 | Both −21.3 above, −11.4 → +27 at centre, −14.9 tail at 1.2 feedback setting | Same twice-rate ladder, 16 tap sets on POLES. Use the cheaper path for its fixed low output |
| SVF 29, DIODE 73 | −11 and −19.1 above. Centre −6 → 10.7 and −25.3 → 14.9. Only Diode persists, −18.7 | Band clipping on wired SVF versus clean `svfLow/Band/High/Notch`. Keep Diode's Thin and input law |
| COMB 25, RING 49, PHASER 69 | At 90% positive control +13.4, +28.7 and −5.5 at 1 kHz. Only RING persists, −7.3 at 1.1 | Damped signed comb, six-tap pitched line and 4/6/8/12 all-pass chain. Preserve the difference between pure phase and a dry sum |
| LPG 42, BANK | Closed LPG measured silent. BANK uses `VBANK` per stage and lane, variable price | Timed light with gate, tone or both. Share bank with `bands` and `keyBands`. No flat reconstruction promise |

The rack catalogue adds **25 tagged module faces** for these jobs, counted separately from the underlying nodes. Four East modules, one West gate, four Cabinet filters, two Matrix modules, six West 200 modules and eight Euro modules (including Three Bands and Phaser). Trace `ui/spl/libraries/modular` by the node created, including wrappers. `vcf`, both `ladder` functions, `lowpass904a` and `filtamp1006` share LADDER. `polemixer` adds tap weights. `diode` and `diodefilter` share DIODE. `statefilter`, `filter1047`, `filter291`, `filters291`, `threepeaks` and `filterbank` arrange SVFs. `highpass` uses a biquad, `highpass904b` a steep cascade, `coupler904c` a pair. `fixedbank`, `filterbank914`, `fixedfilter907`, `comb295` and `spectral296` are fixed bands. The 295 has ten bands, no pitched delay. `threebands` uses XOVER. `buckets` uses RING. `lpg` and `gate` combine a gate with a ladder. `lowpassgate`, `gates292` and `gates208` use the timed gate. Keep `phaser`, `topbottom`, `dodeca212`, `voice1045`, `filtered` voices, drums, spring, sideband and noise shaping as arrangements. Preserve external CV, pitch ratios, feedback and mixed outputs. Today `fx:MULTIMODE` calls the insert. Convert it to `fx:lab` with Filterlab, including its mode, jacks and ranges.

**Other measured choices.** Surgical at Q 1, 0 dB on cuts and notch, +6 dB otherwise gave +12.0/24.1/47.2 below and −11.8/−24.1/−48.2 above, −3 dB at the corners, −132.6 at the notch, +6 on Bell, +3 on each shelf and zero at the tilt pivot. Prefer this matched set for balance near the top octave. FURNACE first Soft alone, drive control 0 (−12 dB) and amount 0, Even and clip off, gave −10.6 above for Low, +11.7 below for High, +5.6/−4.6 on Band and halfway Morph, −102 dB centre on Notch, +6 relative Bell, a toothed Comb, rate images on Resample and flat Smear. No sustained tails. The first six cost 45 each, Comb 105, Resample and Smear 130. Resample belongs with Wear. CAMSHAFT calls 1/2/3/4. SAWMILL cuts from either end per slice. The strip uses matched Bell and high shelf with bilinear low shelf and two 12 dB cuts. Master LED is the fixed 3.3 kHz pair alone. Mode 36 adds a 4.4 kHz pole. Drone has 18 band-passes under 13 gains. Remix Build and Filter Drop move one state-variable pair.

### Embedded filters

Count these **by function** once per row, separate from picker entries. Where there is no isolated port, prices in the inventory cover the whole path. A fixed loss or analysis filter has no independent resonance or drive test. Keep its placement, coefficients, rate and state even when it has no control.

| Function | Consumers and treatment |
|---|---|
| 1 Tone roll-off | DRIVE, CRUSHER, DOUBLER, ensemble, VHS, vinyl, tape, folder, fuzz and small SPL patches. Share one/two-pole sections, paired cuts, bump and wear curves |
| 2 Coupling and emphasis | FUZZ coupling, mid fill, EXCITER twice high-passed, FURNACE tilt, MORTAR split and damping, Oxide gap loss, Amp stack and cabinet, LO-FI passband. Keep interacting networks before or between nonlinear stages |
| 3 Detection | Key high-pass, compressor, gate, de-esser band and shelf, punch, pump, limiter and bus ear. Route the chosen cut to the detector only |
| 4 Division | MULTIBAND, master glue and mono bass, rotary, harmonic tremolo, Bass Split, Mid Side, WIDER and vinyl side cut. Preserve phase compensation |
| 5 Repeat loss | Echo, tape, bounce, mail, cloud, float, feedbackDelay and throws. FIR Echo has eight signed coefficients at 32 kHz. BBD has 24 dB cuts on both sides of the clock. Brigade keeps its tick-timed pairs with phase and gain compensation. Preserve phase in the loop |
| 6 Space and impulse | Spring input, dispersion and low mode, hall/plate/room networks, tank, diffusion, early walls, aquarium pipes, shoebox, convolver cuts and cabinet IR. Keep CONV as arbitrary measured filtering |
| 7 Phase and delay | Flanger, phase shifter, quadrature Hz shifter, rotary and sideband, Smear, all-pass tuning. Keep the phase reference |
| 8 Tuned loss | RESONATOR insert and string SPL loops use delay, distinct from 29's four band-passes. Include One Cell, Return, Spindrift's two interacting combs and MORTAR's excited low note |
| 9 Speech | Vespers’ two four-peak choirs and ten shutters, vocoder analysis and synthesis banks, consonant cuts, Band Shuffle, crowd vowels, Pitch Fix envelope and carrier shaping. Keep bank direction and spacing |
| 10 Adaptive spectrum | Moth, spectral patches, pitch detection, Advance Notice and smart analysis. Share bin and window machinery, preserve frame time |
| 11 Instrument colour | `Drums` and `DrumsMore` noise, hit and falling filters including Cascade, `Strange` snap and wind, Organ eddy, coloured noise, chip and converter output, console, Tape and Loss networks |
| 12 Physical voice | Pluck averaging, bow, string and bore losses, Jet tuning, reed, brass, tube, soundboard, body modes, glottis, tract, Shout and Syrinx mode banks, LPC and choir. Keep feedback inside the physical voice. FOF and VOSIM generate waves |
| 13 Placement | Room air, head shelf, pinna notch and speaker crossfeed. Keep tied to position |
| 14 Infrastructure | `dsp.spl` onepole and dcblock, lag, DC servos, input and output conversion, sample reconstruction, antialiasing, rate changes, peak interpolation, loudness weighting and codec prediction. Keep mandatory filters fixed |

### Calibration and conversion notes

- **Conversions.** 8 and 9 are exactly 15 at Shape 1 and 0.5, respectively (`MIX` rows 10 and 5). 15 at zero, 14 at zero and 2 share the four-pole input solve. With two seconds of seeded noise at 48 kHz, 70% resonance and 100 Hz to 10 kHz logarithmic sweep updated every 16 samples, 8 and 9 each nulled exactly against 15. The residual for 2 against either 15 or 14 at zero Shape was −51 dB relative to 2. Keep its coefficient glide as a distinct calibration. 12 is Ladder's saturated-stage variant with variable tap. 17 and 20 are Double in cascade and separated modes. 35 and 36 are Chip's register and fixed-output modes. 10 and 11 are Bell and Tilt shapes on the common frequency section. Edit them in Freqlab. Negative Comb uses half the delay and reversed feedback. A 1 kHz test alone cannot tell it from positive Comb. At half resonance and zero damping both gave +4.8 dB at 1 kHz. At 2 kHz they gave +4.8 and −4.6 dB.
- **Voices.** Keep `patch.filter` and `filter2`, independent envelopes' amounts, card variation, GRIT and pitch maps in `Synth.cpp` and `Neural9.cpp`. With one, drive then filter. With two, A → drive → B. Keep per-note state or the shared paraphonic state at its present point. `VoiceSimd.cpp` is an optimisation. Preserve the implicit Low on moving an unfiltered track. A voice cutoff spans 9.8 octaves from 20 Hz. `InsertProc::multimode` spans 9.97, with mode + 1. Convert via Hz. Its 40 entries are the same 40, including comb line loans. Do not install a track effect for each note.
- **Instruments.** Keep the chip calibrations and 15 tap sets of `Analog.h` as Poles variants. Orrery adds four State outputs for 19 shapes. Quintet chooses Clean, Round or the State mixes. Promenade uses Round, Basement its own chip, Field Case the loaded ladder or its later chip. Walnut, Taproot, Triphammer (including high tap), Tandem and the fast `OscLanes.h` versions in Chandelier and Turnstile share Transistor with their own loading. Tandem also takes a chip or a singing Logic. Cricket is the leaky Logic. Snapper puts Pair high before low. Silverfish takes Diode with five feedback networks and Wild. `SynthParts.h` Built variants retain their drive and envelope laws. Leave the voice, trigger and oversampling round each borrowed circuit intact.
- **Everywhere else.** `UnitsSignal.cpp` note unit `filter` uses a clean State mix with normalised band, key tracking and damping down to 0.02 versus 0.08 in the plain voice. At cutoff that is up to 34 versus 22 dB for Low. Keep this mapping. Racks keep their original jacks, pitch ratios and lifetimes. Every lab's small filter, including Hears, taps, damping and Fuzzlab's pre/post choice, is the same filter strip bound to a permitted subset. Show the full family picker only where the rate and stability contract allow it. Fixed banks are visible in Filterlab. Send stage Smear to Modlab for a moving sweep and Resample to Fuzzlab Wear. Fixed compensation, detection standards and feedback safety stay in place. Each call owns its state.

## What runs today

**Scope.** There are 73 rows in `M.INSERT_TYPES` including OFF, hence 72 non-empty kinds including USER and the idle external stub. The 80 SPL files are a second view, with duplicates. They are 26 ports, six native faces, 24 own factory programs, 17 wired patches and seven further studies. A native face declares controls for the same C++ sound. A port may have different gain, clock, channel, anti-alias or key behaviour. Use the actual sounding path as the migration reference. Of the 72, 64 go to labs. Keep five experiments and USER, drop EXT HW and print the generated crowd.

**Reading the tables.** The first price is budget cycles per stereo sample at the initial settings from `M.insertCost` or `S88Micro.verify`. The second is approximate extra **ns per stereo frame** through the local Wasm engine. For SPL a third number counts emitted instructions. A middle dot means below 15 ns or lost in subtraction noise. A dash means no separate measurement or use found in the stated scope. Dynamic prices change with mode, active stages, steps and impulse length. Use the verified price for the actual graph at admission.

- Reproduce from the root with `node build/effect-stock.cjs` for names (`FULL=1` for all genre names), `node build/effect-stock.cjs racks` for built rack scripts, `node build/effect-stock.cjs time` for costs and `node build/effect-stock.cjs parts` for the small compiler probes. The timing command prints name, price, extra ns, instruction count, declared delay excluding frame latency, baseline ns and any warnings. These commands read the tree and print to standard output. The script lives in the ignored build directory. Measurements here stand on their own.
- Node 24.22.1, arm64, `build/all/s88engine`, 67,108,864-byte starting heap, 48 kHz, 128 frames. One oscillator held at note 60, velocity 110, transport stopped, no external key. Reuse one engine, set song, settle eight blocks and play 110 before timing. Warm the list once. Median of five runs of 96 blocks minus a neighbouring no-insert run, typically about 205 ns/frame. Round to roughly 5 ns. This measures incremental processing including host overhead. Idle EQ, quiet triggers, transport-only events, missing keys, frozen tails, worst-case settings, automation and phone deadlines need separate tests. Timing differences of a few tens of ns are weak evidence.
- **S** counts distinct saved songs including Init (33 JSON files), **G** distinct generated genres (540 via `B.build` at seed 7 with patches and kits). Count configurations including silent or disabled slots, tracks, kit strips, buses, groups, master and old sends, once per document. These counts describe migration dependencies. Other seeds can produce different uses. **P** and **F** count the 138 insert and 34 send presets. **C** counts exact-name uses in 11 chains. **R** counts rack scripts whose built designs install the type or carry it in a whole rack. Examples of songs, genres, presets and racks follow the counts where available. A dash does not rule out a script constructing the type later.
- In the SPL table **Port** goes with the native row of the same declared name, **Face** shares its uses and price, **Own** is also on the rack shelf via `S88Micro.OWN`, **Patch** is a wired Design example. **L** names direct lesson imports. **p** counts inline presets in the file, separate from P and F. There are 109. The saved content scan found no named USER installation of these programs. The tables count native use independently of the editable port. Three untagged studies are also lesson dependencies.
- Destination words abbreviate the nine lab names. Each is the home of the recipe after the old entry is removed. An example lives inside the lab or a lesson. Retain its teaching value without a second factory sound.

### Native and host rows

Follow `src/stellate88/Insert.cpp` through `process`, `packed`, `lib` and `user`. The pack is in `FxPack.cpp`, the shared send sounds in `Fx.cpp` and `Reverb.cpp`, and the novelty programs in `Doomed.cpp`. Follow `FxLib.cpp::make` into `GrainFx.cpp`, `AmpFx.cpp`, `PostOffice.cpp` and the four larger processors. The other direct paths include `Bbd.cpp`, `FirEcho.cpp`, `SurgicalEq.cpp`, `Pitch.cpp::Fix` and the experiment files. The pitch of a played note and a pitch estimated from audio are two different inputs.

| Kind | Actual signal operation | Keep for | Price / ns | Uses and examples | Destination |
|---|---|---|---:|---|---|
| OFF | Empty slot, no transform | True empty path | 0 / · | P1 G121 · BALKAN BRASS · Off | Keep slot state |
| TRANCE GATE | 16-bit mask, swung odd steps, 72% open with smoothed edges | Silence becomes a groove | 20 / · | S3 P7 G3 · band-acid-house · EURODANCE · Sixteenth gate | Beat · gate row |
| CHOPPER | Seeded choice of earlier slice, reversed or slowed | Instant fills | 56 / 25 | P4 · Sixteenth chopper | Beat · repeat |
| FILTER | Tempo-swept state-variable low, band or high pass | Continuous sweep | 24 / · | S1 P4 G42 · band-acid-house · HOUSE · Bar filter sweep | Filterlab · sweep |
| DRIVE | Biased soft curve, rest subtracted, inverse-root trim, low-pass | Bite without a standing offset | 244 / 145 | S8 P3 F1 C1 G279 · acid-jam · HOUSE · Tape drive | Fuzz · Soft |
| CRUSHER | Soft drive, round, hold 1–32 samples, filter | Two independent kinds of dirt | 84 / 30 | S1 P2 F1 G58 · chant-beat · FOOTWORK · Twelve-bit crusher | Fuzz · Steps |
| AUTOPAN | Beat sine towards square, equal-power gains | Sharp or floating pulse | 72 / · | S1 P1 · fifty-hertz · Quick autopan | Mod · pan |
| COMPRESSOR | Linked peak and mean-square in dB, 6 dB knee, reference makeup unless keyed | Fast, useful ducking | 68 / 35 | S10 P5 C1 G497 · acid-line · HOUSE · Parallel drum squash | Limit · compress |
| TRANSIENT | Ratios of four followers shape attack and decay separately | Touch without a threshold | 104 / 40 | S2 P4 C2 G69 · band-river-road · FOOTWORK · More attack | Limit · punch |
| FUZZ | Quiet expander, two coupled diode stages, tone stack with mid fill | Sustained hollow guitar | 368 / 215 | P2 C1 · Thick fuzz | Fuzz · Twin |
| DOUBLER | Wandering filtered 10–45 ms mono copy opposed to panned original | Convincing second take | 100 / 35 | P1 C1 · Double track | Mod · double |
| NOISE GATE | Keyable peak threshold, 3 dB hysteresis, hold and range | No chatter on fades | 44 / 20 | G20 · DANCE-ROCK | Limit · gate |
| HARMONIZER | Two complementary sliding windows on mono sum | Quick harmony through a bend | 100 / · | P5 F4 G12 · BIGROOM · Octave up | Pitch · harmony |
| VOCODER | 16 key envelopes on track carrier bands, formant shift, fricative path | Intelligible consonants | 300 / 230 | P3 G23 · ELECTRO BODY · Robot vocoder | Pitch · speak |
| SPRING | One to three fed-back dispersive lines, soft strike and low ring | Drip at the attack | 416 / 130 | P3 F3 C1 G7 R32 · REGGAE · Dub spring · cabinet-35-brass | Verb · spring |
| ROTARY | 800 Hz split, horn and drum with different inertia, moving level, tone and delay | Acceleration and brake | 236 / 105 | S1 P3 F2 R1 · karaoke-mall · Slow rotary · sb-tonewheel | Mod · rotor |
| WAH | Pedal or signed envelope into resonant sweep | Downstroke responds to touch | 64 / 25 | P4 C1 · Auto-wah | Filterlab · wah |
| TREMOLO | Optical level, opposing low/high gains or swept delay vibrato | Bass and top trade places | 184 / 70 | P4 G1 · SURF · Deep tremolo | Mod · pulse |
| EXCITER | High-pass, odd/even saturation, high-pass again, add | Air without bass drive | 252 / 80 | P3 G105 · HOUSE · Air | Fuzz · Air |
| FORMANT | Three resonances move between five vowels in log Hz | Singable sweep | 60 / · | P3 · Aah filter | Filterlab · vowels |
| DE-ESSER | High-band detector commands a bounded high shelf | Leaves lows alone | 52 / 20 | S2 P1 G255 · band-afrobeat · BIGROOM · De-esser | Limit · sibilance |
| RING MOD | Multiply by drifting sine to square, fixed, note or key | Tuned metallic partials | 96 / · | P2 · Ring-mod bell | Mod · ring |
| SPACE | Opposed moving delay difference added to sides with opposite signs | Cancels cleanly in mono | 56 / 15 | P1 F1 G1 · OUTRUN · Space chorus | Mod · side chorus |
| TAPE | Biased record curve, head bump, speed variation, hiss and braking | Stop with natural pitch fall | 156 / 65 | S2 P3 G75 · band-bossa · ALT HIP-HOP · Tape warmth | Fuzz · Tape + transport |
| RESONATOR | Four damped combs per side following root, note or chord | Tuned sympathetic sustain | 100 / 55 | P3 F2 · Key resonator | Pitch · strings |
| LO-FI | Mono band limits, mid peak, clip, line noise | Recognisable small speakers | 60 / 15 | P3 · Telephone | Fuzz · Speaker |
| VINYL | Mono lows, wear on treble, seeded surface and rotating warp, spin down | Scratch repeats each turn | 188 / 95 | P4 G8 · BLOCKPARTY · Dusty record | Fuzz · record recipe |
| HALL | Modulated eight-line orthogonal feedback with diffusion and pre-delay | Spacious smooth decay | 196 / 90 | S23 P1 F3 C2 G386 · band-afrobeat · FOOTWORK · Track hall | Verb · hall |
| PLATE | Same network, shorter fixed size and denser input diffusion | Bright compact tail | 196 / 80 | S7 P1 F2 G159 · band-acid-house · HOUSE · Vocal plate | Verb · light plate |
| ROOM | Short network plus eight early wall taps per side | Distance before wash | 248 / 105 | S10 P1 F2 C1 G56 · acid-jam · FOOTWORK · Track room | Verb · walls |
| GATED | Hit opens a timed gate on a long network | Snare stops cleanly | 208 / 100 | S1 P1 F1 C1 G20 · quarterly-results · DANCE-ROCK · Gated snare room | Verb · gate |
| SHIMMER | Detuned octave grains fed into modulated tail | Rising halo | 348 / 160 | S3 P1 F1 G3 · band-river-road · DREAM POP · Track shimmer | Verb · octave |
| REVERSE | Increasing scattered taps between diffusers, no backwards input read | Swell without waiting | 312 / 115 | P1 F1 · Reverse swell | Verb · rise |
| ECHO | Filtered cubic feedback, wow, two heads on tempo change | Steady pitch through tempo edits | 92 / 45 | S17 P1 F2 C1 G113 · acid-jam · FOOTWORK · Slap echo | Delay · clean |
| PING-PONG | Mono feed, cross-coupled taps, equal-power spread | Clear alternating answers | 120 / 45 | S8 P1 F2 G251 · band-acid-house · HOUSE · Track ping-pong | Delay · bounce |
| TAPE ECHO | Motor glide, band-limited biased head, record saturation, drift | Progressively soft repeats | 128 / 60 | S3 P1 F2 C1 G21 · chant-beat · REGGAE · Track dub echo | Delay · tape |
| ENSEMBLE | Four moving taps per side with slow and fast motion | Dense moving strings | 192 / 35 | S18 P1 F2 C1 G259 R1 · band-afrobeat · COUPE-DECALE · Track ensemble · sb-ensemble | Mod · ensemble |
| FLANGER | Swept short feedback delay mixed with source | Moving comb teeth | 76 / 25 | S2 P1 F1 G31 · acid-jam · HOUSE · Track flanger | Mod · flange |
| PHASER | 2–10 swept all-pass sections, feedback and direct sum | Adjustable notch count | 164 / 50 | S1 P1 F1 C1 G7 · acid-line · REGGAE · Track phaser | Mod · phase |
| PING-PONG II | Contracting gaps or counted taps with ball and click colours | Accelerating roll | 120 / 170 | S2 P3 · channel-88 · Bouncing-ball echo | Delay · bounce pattern |
| MAIL ECHO | Six regular taps reshuffle generation gain and darkness | Surprise on the grid | 136 / 65 | S2 P2 · channel-88 · Shuffled echo | Delay · shuffle |
| WIDER | Move mid power into delayed high-passed side | Width from mono, large mono loss at full | 32 / · | P1 · Extra wide | Mod · width with warning |
| SPONSOR DUCK | Fade down the end of a chosen bar cycle | Predictable gaps | 32 / · | S1 P1 · channel-88 · Announcement duck | Beat · last beat |
| LAUGH TRACK | Trigger pitched pulse and breath crowds through vowel filters on bars or after gaps | Comic timing | 160 / · | S2 P2 · channel-88 · Audience laugh | Print two songs, keep source as a voice example, remove generator insert |
| VHS | Moving read, 29.97 Hz switching ticks and noisy dropouts | Unstable playback | 132 / 50 | S1 P2 G1 · channel-88 · VAPORWAVE · Video tape | Fuzz · cassette recipe |
| AUTO-TALENT | Quantise newest note to scale and glide the harmoniser | Works from played notes | 100 / 25 | S1 P2 · karaoke-mall · Hard pitch correction | Pitch · note snap |
| SHOEBOX | Large hall with note-triggered gain swell above input | Impossible room size | 280 / 125 | S1 P1 · channel-88 · Boxed cathedral | Verb · swell |
| USER | Runs song program or another hosted design | Authorship | program | — | Keep host, remove from effect choices |
| MULTIMODE | Library filter selected by mode with optional antialiased drive | Whole-track access to voice filters | 24 / · | — | Filterlab · filter family |
| CONVOLVER | Partitioned impulse, pre-delay, decay window, cuts, own sample | Real captured spaces | 496 / 240 | — | Verb · impulse, share cabinet reader |
| FIR ECHO | 16 ms steps with signed eight-tap 32 kHz feedback filter | Repeat colour in eight numbers | 76 / 30 | G5 · SKA PUNK | Delay · chip |
| BBD | Variable clock, compander, bucket stages, noise and filtering | Clock and bandwidth move together | 88 / 40 | S1 P4 G9 R9 · band-river-road · HOUSE · Dark repeats · eurorack-acid | Delay · bucket, Mod borrows short modes |
| HALL 16 | 16 modulated lines, orthogonal mix, three decay times | Bass can end before air | 364 / 165 | S2 P1 G53 · band-afrobeat · HEAVY SOUL · Grand hall | Verb · long hall |
| TANK | Mono pre-diffusion into two cross-fed plate halves with modulated all-passes | Dense stereo bloom | 180 / 70 | P2 G1 · ROCK OPERA · Bright plate | Verb · deep plate |
| CLOUD | Beat loop, four all-passes each side, damping and stereo rotation | Echo dissolves on the beat | 184 / 60 | P2 G3 · POST-ROCK · Cloud echo | Delay · diffuse |
| MULTIBAND | Three compensated fourth-order crossover bands with linked soft knees | Different speeds by range | 192 / 85 | P1 · Multiband glue | Limit · band glue |
| LIMITER | Oversampled peak estimate, sliding minimum and averaged look-ahead gain | Intersample control | 236 / 75 | P2 · Safety limiter | Limit · ceiling |
| FREQ SHIFT | Quadrature all-pass pair rotated by Hz, feedback and opposite spread | Barber-pole motion | 188 / 100 | P2 · Drifting shift | Mod · shift in Hz |
| DIODE CLIP | Wave digital resistor, capacitor and unequal diode pair at high rate | Dynamic knee changes with tone | 748 / 345 | S1 P1 G4 · band-acid-house · TECHNO · Warm diode clip | Fuzz · Circuit |
| GRANULAR | Windowed voices read four seconds of history at varying pitch, position and pan | Freeze a moving texture | 280 / 35 | P2 · Grain shimmer | Beat · grains |
| AMP | Mono triode pair, interactive tone network, sagging power stage and cabinet | Touch and speaker belong together | 568 / 300 | P5 C5 · Clean amp | Fuzz · amp recipe |
| POST OFFICE | Classify hits by pitch and weight, queue deliveries and errors, can send notes | Sound determines the story | 160 / 40 | P5 · Plain eighths by post | Keep experiment |
| EXT HW | Pass-through stub with no hardware trip | None yet | 0 / — | — | Drop until real routing exists |
| WEATHER | Wind bends and pans, rain replays grains, forecast schedules impacts | Player steers a forecast | 224 / 90 | — | Keep experiment |
| AQUARIUM | Panned filtered replay voices feed and consume one another over four scattering pipes | Population shapes the echoes | 336 / 140 | — | Keep experiment |
| MOTH | Stereo spectral energy steers moving, lingering filter bites | Frequency holes have a history | 336 / 65 | — | Keep experiment |
| PITCH FIX | Detect voiced pitch, select scale or other track target, smooth and resynthesise with formant control | Preserves vibrato | 420 / 105 | P6 · Gentle | Pitch · tune |
| ADVANCE NOTICE | Hit-centred long transform spreads coding error before an attack with tempo-related look-ahead | An audible shadow before a hit | 300 / 25 | — | Keep experiment, long scheduled analysis |
| SURGICAL EQ | Eight dynamic sections, external or local detector, channel selection, steep shapes | Precise selective cuts | 960 / · | S2 · band-river-road | Freqlab · nodes |
| FURNACE | Three filtered curves, seven joins, tuned return, follower, inverse tilt and compression | Level-aware routing | 480 / 300 | — | Fuzz · foundation |
| MORTAR | Drive, differential punch, top crunch and damping, kick-excited low tone, glue and clip | Adds weight on real hits | 400 / 135 | — | Fuzz · drum recipe sharing Limit and Pitch parts |
| SAWMILL | Capture grid positions around a bar, replay or resequence up to 32 cuts, align seams before attacks | First hit stays whole | 24 / 25 | — | Beat · slices |
| CAMSHAFT | Seven independently sized rows drive pitch, crush, filter, level, pan and two throws | Ties, glides and repeatable chance | 355 / 65 | — | Beat · rows |

### SPL files

Paths are relative to `ui/spl/effects/`. File identity matters. The two FOLDER programs have different maths. The ECHO port is `machine-echo`, the teaching echo is `echo`. The teaching tremolo, amp tremolo and wired tremolo also differ.

| Declared name and source | Actual signal operation or face | Keep for | Price / ns / instructions | Uses | Destination |
|---|---|---|---:|---|---|
| DOUBLER · `delay/doubler.spl` | Drifting mono tap with filtered, opposed pans | Tape-like separation | 124 / 65 / 74 | Port | Mod · double |
| SPL ECHO · `delay/echo.spl` | Sixteenth delay halved to fit two seconds, damped feedback and internal mix | Teaches feedback by ear | 114 / 65 / 60 | Study L echo | Delay · lesson |
| FLOAT DELAY · `delay/float-delay.spl` | Overlapping cubic variable-speed heads, swept resonant low-pass and bass removal | Pitch floats independently of time | 594 / 505 / 229 | Own | Delay · drift |
| ECHO · `delay/machine-echo.spl` | Free stereo block taps, wow and flutter into filtered cubic return | Compact loop | 140 / 65 / 57 | Port | Delay · clean |
| TAPE DELAY · `delay/patch-tape-delay.spl` | Two DELAY loops with low-pass, drive and gain | Feedback visible as wires | 114 / 145 / 32 | Patch | Delay · loop example |
| PING-PONG · `delay/ping-pong.spl` | Beat table, cross-write mono and first return, sine spread | Sync and width together | 168 / 65 / 144 | Port | Delay · bounce |
| TAPE · `delay/tape.spl` | Biased soft write, quantised reel, bump, drifting playback, brake and hiss | Speed fall follows beat | 607 / 525 / 242 | Port | Fuzz · transport |
| CRUSHER · `drive/crusher.spl` | Round driven samples, triggered hold, tone low-pass | Independent bit depth and rate | 107 / 70 / 59 | Port | Fuzz · Steps |
| DRIVE · `drive/drive.spl` | Base-rate biased soft limit, subtract rest and filter | Simple gain staging | 81 / 55 / 47 | Port p5 | Fuzz · Soft example |
| EXCITER · `drive/exciter.spl` | Re-filter high-band nonlinear blend and add | Small bright return | 118 / 45 / 51 | Port | Fuzz · Air |
| FOLDER · `drive/folder-2x.spl` | Twice-rate biased fold with final low-pass | Softer edges | 130 / 95 / 22 | Own | Fuzz · Fold |
| FOLDER · `drive/folder.spl` | Modulo triangle reflection and wet blend | Readable transfer function | 69 / 60 / 37 | Study | Fuzz · Fold example |
| FURNACE · `drive/furnace.spl` | Native face declares joins, three stages, loop, ear and end | Musical units and handles | 480 / 300 | Face p24 | Fuzz · translate recipes |
| FUZZ 2X · `drive/fuzz-2x.spl` | Biased twice-rate soft clip, 15 Hz DC cut, low-pass | Economical starting patch | 190 / 150 / 32 | Own | Fuzz · Soft |
| HALF SQUASH · `drive/half-squash.spl` | Above-threshold slope on one polarity, then DC servo | Asymmetry with a ratio | 101 / 55 / 58 | Own | Fuzz · Half |
| LO-FI · `drive/lo-fi.spl` | Cascade cuts around mono, peak, drive, seeded hiss and crackle | Three small speaker voices | 128 / 65 / 92 | Port | Fuzz · Speaker |
| MAGNETIC TAPE · `drive/magnetic-tape.spl` | Twice-rate field and moving magnetic state, spacing and gap loss, bump and cubic wow | Memory under repeated hits | 1117 / 845 / 439 | Own | Fuzz · Oxide |
| ONE CELL · `drive/one-cell.spl` | Twice-rate gated recurrent saturation plus modulated stereo comb | Sputter and pitched after-ring | 1026 / 820 / 570 | Own | Fuzz · Starve |
| BASS SPLIT · `drive/patch-bass-split.spl` | XOVER with high-only drive, separate gains | Clean fundamental | 151 / 150 / 38 | Patch | Fuzz · bass recipe |
| CAB SIM · `drive/patch-cab-sim.spl` | Drive into short factory cabinet impulse on each side | Quick speaker roll-off | 365 / 260 / 15 | Patch | Fuzz · Box |
| DIRT BOX · `drive/patch-dirt-box.spl` | Drive, low-pass and gain on each side | Readable minimum pedal | 82 / 110 / 20 | Patch | Fuzz · example |
| THICK BASS · `drive/thick-bass.spl` | Grow low residual, level-following noise, four selectable twice-rate curves and top cut | Small-speaker bass | 1021 / 840 / 543 | Own | Fuzz · Growl |
| COMPRESSOR · `dynamics/compressor.spl` | Peak and power detector with soft knee and smoothed makeup | Readable reference curve | 190 / 170 / 127 | Port p6 | Limit · compress |
| DE-ESSER · `dynamics/de-esser.spl` | Follow highs, subtract a bounded fraction or solo them | Detector audition | 109 / 60 / 69 | Port | Limit · sibilance, prefer native shelf |
| DUCK · `dynamics/duck.spl` | Input B peak with falling memory multiplies track down | Few lines explain a key | 50 / 50 / 26 | Study | Limit · duck |
| KEY SWELL · `dynamics/key-swell.spl` | Gate and velocity set an attack and release multiplier | Follows hands without detecting audio | 34 / 25 / 31 | Study | Limit · swell |
| LOOK COMP · `dynamics/look-comp.spl` | Peak reduction arrives ahead of delayed pair | Catches short peaks | 100 / 65 / 72 | Own | Limit · look-ahead |
| MORTAR · `dynamics/mortar.spl` | Native face groups drive, punch, top, low note and glue | A drum kit in one gesture | 400 / 135 | Face p16 | Fuzz · drum recipes |
| NOISE GATE · `dynamics/noise-gate.spl` | Threshold on held peak, held opening and smoothed range | Partial closure | 68 / 35 / 67 | Port | Limit · gate |
| PUMP · `dynamics/pump.spl` | Grid or key onset resets a shaped dip, look-ahead and low-only subtraction | Curve, hold and targeted duck | 662 / 435 / 338 | Own p7 | Limit · pump |
| SMOOTHER · `dynamics/smoother.spl` | Two cascaded lags accelerate with their difference | Dulls still sounds more than edges | 108 / 65 / 50 | Own | Freqlab · adaptive low-pass |
| SPONSOR DUCK · `dynamics/sponsor-duck.spl` | Bar phase controls a faded level dip | Repeatable rests | 42 / 30 / 92 | Port | Beat · last beat |
| TRANSIENT · `dynamics/transient.spl` | Fast/slow rise and fall ratios drive bounded gain | Separate attack and sustain | 156 / 55 / 120 | Port | Limit · punch |
| DIODE WDF · `filter/diode-wdf.spl` | Wave reflection at a capacitor and diode pair using approximate omega | Readable circuit state | 270 / 240 / 118 | Own | Fuzz · Circuit reference |
| FILTER · `filter/filter.spl` | Beat sine moves a resonant state-variable low-pass | One simple wobble | 80 / 50 / 21 | Port | Filterlab · sweep |
| FORMANT · `filter/formant.spl` | Log-interpolated vowel table drives three band-passes | Vowel and tract size independent | 140 / 100 / 129 | Port | Filterlab · vowels |
| LINE ENHANCER · `filter/line-enhancer.spl` | Four-weight adaptive mono prediction or residual | Isolates repeating tone from noise | 154 / 85 / 57 | Own | Freqlab · prediction |
| LOWPASS · `filter/lowpass.spl` | Two state updates, cutoff clamped at rate over six | Clear teaching example | 66 / 50 / 36 | Study | Filterlab · keep lesson, use stable filter |
| OTA FILTER · `filter/ota-filter.spl` | Four saturating feedback stages with bass compensation | Bass stays under resonance | 285 / 100 / 86 | Own | Filterlab · coloured poles |
| AUTO-WAH · `filter/patch-auto-wah.spl` | Envelope converted to cutoff on stereo low-pass | Wiring explains touch | 32 / 40 / 16 | Patch | Filterlab · example |
| ISOLATOR · `filter/patch-isolator.spl` | Three compensated crossover bands with independent gains | Shows the extra all-pass | 208 / 145 / 58 | Patch | Freqlab · isolator example |
| STEEP BAND · `filter/patch-steep-band.spl` | Eighth-order lower cut and sixth-order elliptic top cut | Narrow steep window | 237 / 155 / 76 | Patch | Freqlab · cuts |
| SURGICAL EQ · `filter/surgical-eq.spl` | Native face with eight sets of shape, detection and channel controls | Spectrum editing | 960 / · | Face p4 | Freqlab · nodes |
| WAH · `filter/wah.spl` | Signed level follower moves resonant band and low blend | Inverted picking response | 166 / 60 / 64 | Port | Filterlab · wah |
| ZDF FILTER · `filter/zdf-filter.spl` | Solve current state-variable feedback after soft drive, mix low/band/high | Smooth morph | 136 / 80 / 71 | Own | Filterlab · morph |
| ZDF LADDER · `filter/zdf-ladder.spl` | Solve four feedback poles with two/four pole blend | Continuous slope | 220 / 145 / 99 | Own | Filterlab · ladder |
| TREMOLO · `modulation/amp-tremolo.spl` | Shaped oscillator moves level, opposite spectral halves or read position | Harmonic motion | 124 / 60 / 99 | Port | Mod · pulse |
| AUTOPAN · `modulation/autopan.spl` | Sine squared off progressively into equal-power gains | Phase against beat | 78 / 35 / 31 | Port | Mod · pan |
| CAMSHAFT · `modulation/camshaft.spl` | Native face with seven editable step rows and lane controls | Chance and ties as data | 355 / 65 | Face p20 | Beat · grid |
| CHOPPER · `modulation/chopper.spl` | Sample random choices for reversal, earlier slice and half speed | Simple repeat variations | 136 / 45 / 86 | Port | Beat · repeat |
| ENSEMBLE · `modulation/ensemble.spl` | Four taps per channel, quadrature modulation, width and filtering | Two rates of drift | 267 / 105 / 104 | Port | Mod · ensemble |
| FLANGER · `modulation/flanger.spl` | Sine-driven short delay with feedback and direct sum | Obvious manual centre | 63 / 30 / 37 | Port | Mod · flange |
| ORBIT · `modulation/patch-orbit.spl` | Encode a sum in a field, clock its rotation, decode and blend | Movement with height | 82 / 25 / 67 | Patch | Mod · orbit |
| RING MOD · `modulation/patch-ring-mod.spl` | Multiply both channels by one oscillator and blend | Minimal sideband demo | 37 / · / 19 | Patch | Mod · example |
| TREMOLO · `modulation/patch-tremolo.spl` | Offset a sine and multiply each channel | Teaches modulation depth | 31 / 20 / 16 | Patch | Mod · example |
| PITCH RING · `modulation/pitch-ring.spl` | Gated zero-crossing tracker tunes a sine, crossfade envelope and ring carrier | Follows pitched audio | 249 / 200 / 125 | Own | Mod · tracked ring |
| RING MOD · `modulation/ring-mod.spl` | Drifting carrier with variable soft squaring | Sideband density | 57 / 15 / 52 | Port | Mod · ring |
| SAWMILL · `modulation/sawmill.spl` | Native face with repeat rules and 32 sets of four slice controls | Playable slice score | 24 / 25 | Face p23 | Beat · slice row |
| TRANCE GATE · `modulation/trance-gate.spl` | Step mask and swing drive a smoothed attenuation | Readable phase rule | 113 / 35 / 96 | Port | Beat · gate row |
| TREMOLO · `modulation/tremolo.spl` | Beat phase cosine scales both channels | Two-control lesson | 43 / 25 / 23 | Study L tremolo | Mod · lesson |
| VHS · `modulation/vhs.spl` | Seeded wander, switch ticks, dropout noise and variable bandwidth | Timing flaws belong together | 437 / 350 / 169 | Port | Fuzz · cassette |
| PITCH FIX · `pitch/pitch-fix.spl` | Native face for correction speed, strength, ease, voice and follow | States what the singer hears | 420 / 105 | Face p4 | Pitch · tune |
| DIFFUSER · `space/diffuser.spl` | Damped short feedback comb and three serial all-passes per side | Compact scatter | 337 / 155 / 124 | Own | Verb · scatter |
| MID SIDE · `space/mid-side.spl` | Independent cuts and gains in sum/difference then rebalance | Keep bass central | 175 / 170 / 128 | Own | Freqlab · Mid/Side cuts, Mod shares width |
| FDN 4 · `space/patch-fdn-4.spl` | Four damped delayed paths remixed with sums and differences | Small space with visible wiring | 148 / 55 / 65 | Patch | Verb · network example |
| WIDER · `space/wider.spl` | High-passed late mid to side with mid attenuation and mono check | Exposes mono trade-off | 51 / 40 / 34 | Port | Mod · width |
| BAND SHUFFLE · `spectral/band-shuffle.spl` | Rotate bank before extracting envelopes, alternating spread onto carrier | Beat-wise vowel changes | 832 / 205 / 91 | Own | Pitch · scramble |
| CHAOS VOCODER · `spectral/chaos-vocoder.spl` | 16 envelopes on keyed or saw carrier, independent chaotic band pans | Motion returns to grid | 887 / 285 / 339 | Own | Pitch · moving speech |
| BANK VOCODER · `spectral/patch-bank-vocoder.spl` | Track envelopes multiply key bank or self, then spread | Explicit carrier routing | 777 / 185 / 53 | Patch | Pitch · speak |
| ESCALATOR · `spectral/patch-escalator.spl` | Keep strong bins, ramp spectral shift, reset phases, synthesise | Endless climb | 320 / 120 / 19 | Patch | Pitch · climb |
| SPECTRAL BLUR · `spectral/patch-spectral-blur.spl` | Smear neighbouring bins per channel then invert transform | Soften a frozen texture | 509 / 205 / 10 | Patch | Verb · blur |
| SPECTRAL FREEZE · `spectral/patch-spectral-freeze.spl` | Hold stereo spectra across frames | Sustain without more input | 517 / 200 / 10 | Patch | Verb · freeze |
| SPECTRAL MORPH · `spectral/patch-spectral-morph.spl` | Cross magnitude and phase of L/R or mono and key, dual mono out | Independent timbre and phase | 429 / 175 / 24 | Patch | Pitch · morph |
| WHISPER/ROBOT · `spectral/patch-whisper-robot.spl` | Mix zeroed and random phase resyntheses | Voicing continuum | 777 / 255 / 20 | Patch | Pitch · whisper |
| EIGHT STRINGS · `string/eight-strings.spl` | Eight detuned damped cubic combs, stereo fan, shared 4× final saturation | Wide tuned shimmer | 1147 / 640 / 339 | Own | Pitch · strings |
| PLUCKED STRING · `string/plucked-string.spl` | Averaged feedback with compensated delay, optional note tracking and stereo detune | Pluck from any hit | 167 / 90 / 72 | Own | Pitch · pluck |
| STIFF STRING · `string/stiff-string.spl` | Fractional tuning and three dispersive all-passes in mono loop | Inharmonic upper notes | 145 / 90 / 77 | Own | Pitch · stiff string |
| SECOND STRING · `string/string.spl` | Half-sample corrected averaging loop follows note or fixed Hz | Teaches pitch by delay | 120 / 70 / 60 | Study L string | Pitch · lesson |
| THREE COMBS · `string/three-combs.spl` | Three intervals from one centre with loss compensation, noise and spread | Tuned chord from noise | 344 / 190 / 151 | Own | Pitch · chord |
| VINYL · `vinyl.spl` | Side bass cut, worn groove, warp, seeded clicks, rumble, scratch and braking | Detailed surface tied to rotation | 1202 / 1050 / 456 | Port | Fuzz · record |

### What the counts change

- Start with the sound the owner wants, then protect the common paths. Drive occurs in 279 genre builds, Compressor in 497, Hall in 386 and Ping-Pong in 251. A starting sound costing 1,100 cycles everywhere would punish everyday songs. The cheap recipes matter as much as the spectacular ones.
- Treat `ui/genre-spl.js` vocabulary and `ui/stellate.js` decisions separately. Warm, hard and fuzz requests can all become DRIVE. Chorus, phaser and flanger requests can raise a send. Style code then adds role compression, pad treatments, motion and bus choices, trims to a slot limit and remaps lanes. Migrate what the composer actually produced, then its rules. For example, preserve the acid sweep and the timed throw in dub.
- Five exact-name references in four chains miss the generated name lists. Guitar wall asks for Drifting echo and Long shimmer, Huge pad for Long shimmer, Swelled guitar and Soaring lead for Wide double. Record the current render including any fallback. Audition a gently wandering Delaylab, octave Verblab and wide Modlab double respectively as explicit repairs. Keep the repair comparison separate from conversion. C excludes the misses.
- The survey built all 483 rack scripts with `S88Racks.run`. 37 scripts have an explicit effect in the returned insert lists or graph nodes. Spring appears in 32, BBD in nine, Ensemble and Rotary in one each. The 35 and 55 cabinet builders add spring, the west cabinet can remove its delay again, and six `design.whole` calls carry effects. A rack named after a furnace can be a synth with no such insert. At the API level `S88RackFx.all()` offered 93 factory choices before song designs, so zero built uses still demands a migration decision.
- Three lesson imports are executable dependencies. Keep the tiny and readable versions of echo, tremolo and second string as lab examples. Replace `fx_echo()`, its counterparts, `design.use`, `turn_on` and numbered `@try` edits together. Preserve the beat then three-sixteenths answer, double-rate pulse and retuned loop exercises.
