# Beside the Doepfer A-100

The whole A-100 line, and what does each module's job in [our Eurorack](EURORACK.md). Read from the maker's own overview and
module pages (doepfer.de) on 22 December 2026, and told in our words. Our modules have names, panels and circuits of their own;
none copies a Doepfer panel, and no other maker's port or its code was looked at.

Of 207 rows, 124 are done, 49 partly, 8 are missing, and 26 are not for a voice: supplies, MIDI boxes, samplers, things to touch.
A name in **bold** was made or widened for this list. **D** after a number: Doepfer no longer makes it.

- "Done" means that the job can be done, not that it sounds the same. It was judged from what the modules do, and nobody has
  compared them by ear.
- A module that has four of a thing so that a keyboard can play chords counts by one: each key held is a whole case here.
- The pages were read in extract, and no manual was opened, so a knob or a jack may be missing from a row. Nothing beyond its name
  is known of the A-144-4.
- Still missing for a reason: a rack is mono, so nothing pans or mixes in stereo; and ECHO and SPRINGS come after OUTPUT.

| Number | What it does | Ours | |
|---|---|---|---|
| A-101-1 | Steiner-type vactrol filter, 12 dB; low, band and high pass by separate audio inputs; resonance | STATE FILTER | partly: one input, not three mixed into one filter |
| A-101-2 | Vactrol low-pass gate: filter, amplifier or both; two CVs, resonance, two gates choose the mode | LOW PASS GATE, WEST 292 | partly: no resonance, no gate for the mode |
| A-101-3 D | Twelve-stage vactrol phaser; every stage has its own in and out; two polarisers for feedback | **PHASER** | partly: no jack a stage |
| A-101-6 | Six opto-FET stages, each low, high or all pass; CV, feedback | CABINET 904A, PHASER | partly: stages cannot be switched one by one |
| A-101-8 | Eight-stage photo phaser after a seventies pedal; offset, CV depth, feedback, mix, two outs | **PHASER** | have |
| A-101-9 D | Two bare vactrols, a CV and an offset each, for home-made circuits | LOW PASS GATE | not for a voice: a component |
| A-102 | Diode-ladder low pass; cutoff and resonance affect each other | DIODE FILTER | have |
| A-103 | 18 dB ladder low pass after the TB-303 | DIODE FILTER, ACID BOX | have |
| A-104 | Four parallel resonators, each low or band pass or off, with frequency, resonance and level; no CV | **THREE PEAKS** | partly: three, not four |
| A-105-1 D | 24 dB low pass on the SSM2044 | LADDER | have |
| A-105-2 | The same on the SSI2144, slim | LADDER | have |
| A-105-4 | Four SSM-type filters with shared controls and CVs, for chords | LADDER | have: every key has its own |
| A-106-1 | MS-20-like clipping filter; separate low and high pass inputs, the latter with polarity; insert in the resonance | STATE FILTER + DRIVE | partly: no hard-clipped feedback, one input |
| A-106-5 | SEM 12 dB filter; band out, and one out sweeping low, notch, high | **POLE MIXER** | have |
| A-106-6 | Xpander filter: fifteen responses from one ladder, eight out at once | **POLE MIXER** | partly: sixteen responses, one out at a time |
| A-107 D | Thirty-six responses, morphed or switched by CV, with stored chains | **POLE MIXER** | partly: sixteen, not thirty-six; no stored chains |
| A-108 | Eight-stage ladder, 6 to 48 dB; four slopes out and a band pass; external feedback | **POLE MIXER** | partly: 6 to 24 dB, not 48 |
| A-109 D | Low pass, VCA and panner on one panel, all with CV | LADDER + VCA | partly: no panner |
| A-110-1 | Standard VCO: saw, pulse, triangle, sine; hard sync, PWM, two pitch CVs | OSCILLATOR | have |
| A-110-2 | Smaller VCO with linear FM and soft sync | OSCILLATOR, OSCILLATOR (east) | partly: no soft sync |
| A-110-4 | Through-zero sine oscillator with a cosine beside it; linear and exponential FM | **QUARTERS** | partly: no FM through zero |
| A-110-6 | Through-zero quadrature oscillator whose core is a trapezoid; several waves, 90 degrees apart | none | missing |
| A-111-1 D | Precise VCO, twelve octaves; four waves, sync, linear and exponential FM | OSCILLATOR, CABINET 921 VCO | have |
| A-111-2 | Its successor: triangle core, four waves, sync, both FMs, PWM | OSCILLATOR, CABINET 921 VCO | have |
| A-111-3 | Precision VCO and LFO in 4 HP | OSCILLATOR | have |
| A-111-4 | Four precision VCOs with a master section and mixed outputs | OSCILLATOR | have: a key each |
| A-111-5 | Whole voice: VCO, filter, VCA, two LFOs, ADSR | MONO32, MATRIX 1045 | have |
| A-111-6 | Smaller whole voice: VCO, filter with drive, VCA, envelope | MONO32, MATRIX 1045 | have |
| A-112 | 8-bit sampler that also loops short waves as a wavetable oscillator | none | not for a voice: a sampler. Its wavetable half is missing |
| A-113 | Four sawtooth subharmonics, each the input divided by 1 to 24; four mixtures chosen by gates; presets | **MIXTURE** | have |
| A-114 | Two ring modulators | RING | have |
| A-115 | Audio divider: four sub-octaves, a level each, with the original | **SUB OCTAVES** | have |
| A-116 | Clips and tilts a wave: clip level and symmetry each with CV | **TOP AND BOTTOM** | have |
| A-117 D | Clocked digital noise, and the six squares behind 808 cymbals and cowbell | **DIGITAL NOISE** | have |
| A-117-2 | Clocked digital noise with a rate CV | **DIGITAL NOISE** | have |
| A-118-1 | White and coloured noise, and a slow random voltage | NOISE, RANDOM | have |
| A-118-2 | The same with a sample or track and hold | NOISE, RANDOM, SAMPLE HOLD | have (track mode: see A-148) |
| A-119 | Brings in an outside sound; envelope follower and gate | TRACK IN, FOLLOWER | have |
| A-119-2 | Two input amplifiers with overload lamps | TRACK IN | partly: one track, mono |
| A-120 | 24 dB transistor-ladder low pass | LADDER, CABINET 904A | have |
| A-121 D | 12 dB filter, low, band, high and notch at once; frequency and resonance CV | MATRIX 1047 | have |
| A-121-2 | Its successor | MATRIX 1047 | have |
| A-121-3 | Its slim version | MATRIX 1047 | have |
| A-121s | Stereo multimode filter with shared controls and a spread | WEST 291 PAIR | partly: no spread knob; a rack is mono |
| A-121d | Two filters with common frequency, difference control and CV, plus a small mixer | WEST 291 PAIR | partly: no common or difference control |
| A-122 D | 24 dB low pass on a Curtis chip, resonance CV | **POLE MIXER** | have |
| A-123 D | 24 dB high pass with resonance | **POLE MIXER** | have |
| A-123-2 | High pass, 6, 12, 18 and 24 dB outs, resonance CV | **POLE MIXER** | partly: one slope at a time |
| A-124 | Wasp filter: digital chips misused as amplifiers; band out, low-notch-high mix; dirty | STATE FILTER | partly: clean, no sweep |
| A-124-2 | Slim Wasp | STATE FILTER | partly: as A-124 |
| A-125 | Phaser with frequency CV, resonance and mix | **PHASER** | have |
| A-126 D | Frequency shifter: up, down and a mix; CV | CABINET 1630, WEST 285 | have |
| A-126-2 | Newer shifter with CV of the mix and a jack for an outside quadrature oscillator | CABINET 1630, WEST 285 | partly: no mix CV or outside carrier pair |
| A-127 | Three resonant filters on one input, each with its own LFO or CV, resonance, level and out | **THREE PEAKS** | have |
| A-127 breakout D | Separate audio inputs for the A-127 | none | missing: THREE PEAKS has one input |
| A-128 | Fifteen fixed bands, 50 Hz to 11 kHz, a level each | CABINET 914, WEST 296 | have |
| A-129-1, -2 D | Vocoder: fifteen-band analysis and synthesis with every band on a jack | WEST 296 twice (the West Cabinet Vocoder patch) | have |
| A-129-3, -4 D | Offset, attenuation and controllable slew or freeze for five band voltages | WEST 257, OFFSETS | partly: no slew CV, no freeze |
| A-129-5 D | Tells voiced from unvoiced speech and swaps the carrier | none | missing |
| A-130-1 | Linear VCA | VCA | have |
| A-130-2 | Two VCAs, linear or exponential | VCA, CABINET 902 | have |
| A-130-3 1U | The same in 1U | VCA, CABINET 902 | have |
| A-130-4 | Four linear VCAs under one control | **FOUR FADES** | have |
| A-130-8 | Eight linear VCAs with sums of four, four and eight | VCA (two and a sum) | partly: two at a time |
| A-131 | Exponential VCA | CABINET 902 | have |
| A-132-1 D | Two small linear VCAs, two CVs each | VCA | have |
| A-132-2 D | Four linear VCAs under one control | **FOUR FADES** | have |
| A-132-3 | Two VCAs, linear or exponential | VCA, CABINET 902 | have |
| A-132-4 | Four exponential VCAs, inputs chained | CABINET 902 | have: one each |
| A-132-8 | Four pairs of VCAs for chords | VCA | have |
| A-133 D | Two amplifiers that go below zero, so a CV can turn a signal upside down | RING, OFFSETS | have: RING multiplies steady voltages too |
| A-133-2 | The same with a CV for the CV | RING, OFFSETS | have: two joined |
| A-134-1 | Voltage-controlled panner or crossfader | CUBE MIX (its X alone) | partly: crossfades, does not pan |
| A-134-2 | Two voltage-controlled crossfaders | CUBE MIX (its X) | have |
| A-135-1 | Four-channel mixer, a level and CV each | **FOUR FADES** | have |
| A-135-2 | Slim version with single outs | **FOUR FADES** | partly: no single outs |
| A-135-3 | Four-channel stereo mixer, level and pan by CV | none | missing: a rack is mono |
| A-135-4 | Performance mixer with everything under CV, sends, solo | WEST 227 | partly: no CV, no sends |
| A-135-5 | Twelve VCAs, 4 by 3, with sub-octaves of one group | none | missing: the matrix; polyphony is ours already |
| A-136 | Splits a wave into top, bottom and original; each with its own clip level and signed gain; CV clip levels | **TOP AND BOTTOM** | have |
| A-137-1 | Wave multiplier with CV for multiples, harmonics, symmetry and level | FOLDER, WEST 261 | have |
| A-137-2 | Four phase-shifted copies of a wave, each with CV, added: five oscillators from one | **WAVE CLOUD** | have |
| A-138a | Four-channel mixer, linear | MIXER | have |
| A-138b | Four-channel mixer, logarithmic | MIXER | have |
| A-138c | Mixer whose knobs go from minus one to one | WEST 256, WEST 257 | have |
| A-138d | Crossfader, or a wet and dry insert for a pedal | CUBE MIX (its X) | partly: no insert; that needs a loop |
| A-138e D | Four small crossfade, mix or polarise units | OFFSETS, CUBE MIX | have |
| A-138f | Two crossfaders over three inputs | **FOUR FADES** | have |
| A-138i | Four-channel mixer with a mute each, single outs, two mixes | MIXER | partly: no mutes or single outs |
| A-138j | The same with a normal, off, inverted switch | MIXER, WEST 256 | partly: no switch |
| A-138m | Four by four matrix mixer, unipolar or bipolar | CABINET 984 | have |
| A-138n | Slim four-channel mixer | MIXER | have |
| A-138o, p | Hand-worked performance mixer: sends, pan, solo | WEST 227 | partly: buses, no sends; the Studio's mixer does this |
| A-138s | Four in, two out with pan | WEST 227 | have: bus A and bus B |
| A-138u D | Two three-input mixers with trimmers | MIXER | have |
| A-138x D | Five more inputs for a mixer | MIXER | have: two joined |
| A-138-6 1U | Six inputs, each to either or both of two outs | WEST 227, CABINET 984 | have: four at a time |
| A-139 D | Headphone amplifier | none | not for a voice |
| A-139-2 | Headphone amplifier | none | not for a voice |
| A-140-1 | ADSR with three ranges, retrigger, inverted out | **CV ENVELOPE** | have |
| A-140-2 | Two ADSRs with one CV for time | **CV ENVELOPE, twice** | have |
| A-140-3 | One of those | **CV ENVELOPE** | have |
| A-141 D | ADSR with a CV for each stage | **CV ENVELOPE** | have |
| A-141-2 | The same with loop, end pulses, common time CV and a level VCA | **CV ENVELOPE** | partly: no loop, one end pulse |
| A-141-4 | Four of them with shared controls | **CV ENVELOPE** | have: every key has its own |
| A-142-1 | Decay envelope with decay CV, and a gate that lasts as long | SLOPES + LOGIC | have |
| A-142-2 | Two envelopes, AD, AR or ADSR, each with a VCA | SLOPES + VCA | have |
| A-142-3 | AD or AR envelope, or LFO, with a VCA | SLOPES + VCA | have |
| A-142-4 | Four plain decay envelopes | WEST 281 | have |
| A-142-5 1U | Two decay envelopes that can loop | SLOPES | have |
| A-142-6 1U | Attack-decay envelope that can loop | SLOPES, FUNCTION | have |
| A-143-1 | Four AD envelopes, chained or looping, with a threshold that fires the next | WEST 281 | have |
| A-143-2 | Four ADSRs with pulses at the end of attack, decay and release | **CV ENVELOPE** | partly: a pulse after the attack alone |
| A-143-3 | Four plain LFOs | LFO | have: one each |
| A-143-4 | Four voltage-controlled LFO or VCOs with levels and a mix | OSCILLATOR with KEYS off | have: one each |
| A-143-9 | LFO and VCO with four sines, 90 degrees apart | **QUARTERS** | have |
| A-144 D | One CV becomes four staggered triangles, to fade through four channels; also a waveshaper | **FOUR FADES** | have |
| A-144-4 | Announced as morphing, quadrophonic and Shepard in one; still in planning, no page found. Details unconfirmed | none | missing |
| A-145-1 | LFO with five waves, three ranges, reset | LFO, CABINET 901 | have |
| A-145-2 | Slim version | LFO, CABINET 901 | have |
| A-145-4 | Four LFOs, triangle and square | LFO | have: one each |
| A-146 | LFO whose triangle leans from falling to rising saw, the pulse width with it | SLOPES cycling | have |
| A-147 D | Voltage-controlled LFO, four waves, sync | LFO, CABINET 901 | have |
| A-147-2 | The same with a delay ramp and a VCA, for late vibrato | **LATE LFO** | have |
| A-147-4 | Two LFOs with pulse width, its CV, and reset | OSCILLATOR with KEYS off | have |
| A-147-5 | Four triangle LFOs on one rate, three with a detune | none | missing |
| A-148 | Two sample and holds, each sample or track mode | SAMPLE HOLD | partly: no track mode |
| A-149-1 | Quantised and stored random voltages with a spread, after the Buchla 266 | WEST 266 | have |
| A-149-2 | Eight random gates that follow the A-149-1's register | RANDOM (COIN) | partly: one gate, not eight related ones |
| A-149-3 | Fluctuating random voltages, with its three noises and inner parts on jacks | WEST 266, RANDOM, NOISE | partly: no blue noise, no chaos knob |
| A-149-4 | Four triggered random pitches kept to octaves, fifths, chords or scales over a range | **CHORD FINDER** | partly: one random pitch, not four |
| A-150-1 | Two two-way switches worked by a gate; either direction | **GATE TOOLS + MANY TO ONE** | partly: switched by a voltage or a clock |
| A-150-8 | Eight of them with buttons and programs | none | missing |
| A-151 | Sequential switch: a trigger moves on, reset goes back; 2 to 4 steps; either direction | **MANY TO ONE, ONE TO MANY** | have |
| A-152 | Switch over eight addressed by CV or clock; eight track and holds; shift register; eight gates | **MANY TO ONE, ONE TO MANY, HAND DOWN** | partly: four held voltages, not eight |
| A-154 | Runs a sequencer forward, back, pendulum, random or by CV; first and last step set; one shot | **DIRECTOR** | have |
| A-155 | Eight steps: two rows of knobs, trigger rows, glide, sample and hold, a jack a step | CABINET 960 + TRIGGERS | have |
| A-155-2 | Small eight-step sequencer with directions, length, ratchets, presets | **DIRECTOR + RATCHET** | have |
| A-155-3 1U | The same in 1U | **DIRECTOR + RATCHET** | have |
| A-156 | Two quantisers, one with scales, chords, added sixth or seventh; trigger in and out | **CHORD FINDER** | partly: one, no added sixth or seventh |
| A-157 | Eight rows of sixteen triggers on lit buttons, a length and memory for each | BIG TRIGGERS | have: three rows a module |
| A-160-1 | Clock divider, 2 to 64, with reset | **DIVIDER** | have |
| A-160-2 | Divider with powers, primes or whole numbers, gate or trigger form, reset | **DIVIDER** | have |
| A-160-5 | Multiplies a clock by a CV; ratchets | **RATCHET** | partly: multiplies the song's beat, not any clock |
| A-161 | Eight outs taking turns with a divider's clock | CABINET 960 (STAGE 1 to 8) | have |
| A-162 | Two trigger delays, each with a delay and a length | **GATE TOOLS** | have |
| A-163 D | Audio divider, 1 to 32, chosen by CV; square out | **MIXTURE** | partly: 1 to 24, from the key and not from any sound |
| A-164 D | Three gate buttons | KEYS | not for a voice: buttons for a finger |
| A-165 D | Two trigger inverters, with a pulse at each edge | **GATE TOOLS + LOGIC** | have |
| A-165-2 | From two gates: inverses, a toggle, set and reset, pulses at both edges | **GATE TOOLS** | have |
| A-166 | Two three-input AND, OR and XOR, and two inverters | LOGIC | have: two inputs each |
| A-167 D | Comparator of two scaled inputs and an offset; hysteresis; inverse | **GATE TOOLS** | have |
| A-168-1 | Turns any sloping wave into a pulse with width and width CV, and its inverse | LOGIC (OVER, NOT A) | partly: no width CV |
| A-170 | Two slew limiters, one with rise and fall apart | GLIDE, LAG | have |
| A-171 D | Slew limiter with CV | **GLIDE** | have |
| A-171-2 | Serge-type slope: rise and fall CV, trigger, cycle, end pulse; envelope, LFO, filter or divider | SLOPES, FUNCTION | partly: does not follow an input, one CV for both |
| A-171-4 | Four slews with shared CV, polyphonic glide | **GLIDE** | have |
| A-172 D | The largest and the smallest of four inputs, always | **MOST AND LEAST** | have |
| A-173-1, -2 | Small keyboard and gate buttons | KEYS | not for a voice |
| A-174-1 D | Joystick, two voltages | CUBE | not for a voice (the cube's point does the job) |
| A-174-2 | Pitch and modulation wheels | TOUCH (WHEEL) | not for a voice |
| A-174-4 | Joystick with a turning knob and a button | CUBE | not for a voice (X, Y and Z) |
| A-175 D | Two inverters | OFFSETS | have |
| A-176 D | Three hand-set voltages | OFFSETS | have |
| A-177 D | Foot pedal and switch inputs | none | not for a voice |
| A-177-2 | The same, smaller | none | not for a voice |
| A-178 | Theremin aerial to voltage and gate | none | not for a voice |
| A-179 D | Light to voltage and gate | none | not for a voice |
| A-179-2 | The same, newer | none | not for a voice |
| A-180-1, -2 | Multiples | CABINET MULTIPLE, 994 | have (an out takes many cords) |
| A-180-3 | Buffered multiples | CABINET MULTIPLE | have |
| A-180-4 | Four buffers | CABINET MULTIPLE | have |
| A-180-6 | Three buffers with a level, or three voltages | OFFSETS | have |
| A-180-8 | MIDI sockets | none | not for a voice |
| A-180-9 | Fourteen signals between cases on network cable | none | not for a voice |
| A-181 D | Multiples with large sockets | none | not for a voice: plug adapters |
| A-182-1 | Multiple with a bus switch on each socket | CABINET 984 | have |
| A-182-2 | Four hand switches, two ways | CABINET 984 | partly: levels, not switches |
| A-182-4 | Two four-way rotary switches | CABINET 984 | partly: no single knob |
| A-183-1 D | Two attenuators | CABINET 995 | have |
| A-183-2 | Offset and polariser | OFFSETS | have |
| A-183-3 | Amplifier by 1, 2 or 4 | MIXER (MASTER to 200 %), WEST 208 DETECT | have |
| A-183-4 | Raises weak gates to full level | CABINET 961 | have |
| A-183-5 | Four attenuators | CABINET 995 | have |
| A-183-9 | USB charging sockets | none | not for a voice |
| A-184-1 | Ring modulator, sample or track and hold, slew on one panel | RING, SAMPLE HOLD, GLIDE | have (track mode: see A-148) |
| A-184-2 | Precise triangle-to-sine shaper, and a crossfader with CV | CUBE MIX; oscillators have a sine | partly: no shaper for an outside wave |
| A-185-1 D | Reaches the case's pitch and gate bus | KEYS | have |
| A-185-2 | Precise adder of four pitches, with octave switch, to the bus | WEST 256 | have |
| A-186-1 D | Joins up to seven gates | LOGIC (EITHER) | partly: two |
| A-187-1 D | Digital effects: reverbs, delays, pitch, equaliser; four CVs | ECHO, SPRINGS | partly: track inserts after OUTPUT, no CV |
| A-188-1 | Bucket-brigade delay: clock by CV, signed feedback, mix; flanger, chorus, plucked string | **BUCKETS** | have |
| A-188-2 D | Bucket brigade with six taps and two signed mixes | **BUCKETS** | partly: one mix of the taps, not two |
| A-188-9 | Oscillator at 32 times the pitch, to clock a bucket brigade in tune | none | not for a voice: a hardware clock |
| A-189-1 | Bits and sample rate: crush, AND, OR, XOR, shifts, sums, short delays, by CV | **CRUSHER** | partly: bits and rate; none of its logic |
| A-190-1 to -9 | MIDI and USB to voltages, gates and clock (D: -1, -2) | KEYS, TOUCH, CLOCK | not for a voice |
| A-191 D | MIDI to voltages; or eight triangles and saws, each an eighth of a cycle on, for Shepard effects | **ENDLESS** | have: the Shepard half |
| A-192-1 D | Sixteen voltages to MIDI | none | not for a voice |
| A-192-2 | Pitch and gate to MIDI | none | not for a voice |
| A-196 | Phase-locked loop: a square oscillator chasing another, with three comparators and a lag | **CHASER** | have |
| A-197-1 D | Needle meter | SCOPE | have |
| A-197-2 D | Panel for a bought LCD scope | SCOPE | have |
| A-197-3 | Colours an LED strip by CV | none | not for a voice |
| A-198 | Ribbon with position, pressure and gate | CABINET 956 (a panel knob) | not for a voice: a surface |
| A-198-2 | Ribbon with quantising, stored settings and MIDI | CABINET 956 | not for a voice: a surface |
| A-199 | Spring reverb with feedback and mix | SPRINGS, CABINET 905 | partly: an insert after OUTPUT, no feedback in the patch |
| A-100CGK | Small voltage keyboard | KEYS | not for a voice |
