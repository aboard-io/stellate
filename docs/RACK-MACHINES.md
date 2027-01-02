# Rack machines: a modular, a trio, a crate and a fever

[Stellate](README.md) · [Racks](RACKS.md) · [The one-voice machines](CLONES.md) · [Displays](DISPLAYS.md)

A design note, written before the building and mended after it. Real names are here so that the study can be checked. They are in no name, panel or
text that people see. What each machine turned out to be goes in the manual and in the tables of `RACKS.md` and `CLONES.md`.

## The six

| Name | What it descends from | What it is here | Made as |
| --- | --- | --- | --- |
| **TELLTALE** | Mother-32 | One voice and a 32-step story, which it retells a little wrong | unit `telltale` |
| **TRIPHAMMER** | DFAM | Was a copy with a wheel of cams. Now the hammer bounces, and it strikes an anvil | unit, widened |
| **TAPROOT** | Subharmonicon | Was a copy with roots. Now every ring can pluck its own root | unit, widened |
| **MILK CRATE** | SP-12, SP-1200 | Eight pads, eight sliders, ten seconds, twelve bits | drum machine on a track |
| **FEVER** | Virus A to TI | A digital poly synth that runs hot | unit `fever` |
| **SWITCHBACK** | Serge, 1973 to STS | A modular whose slopes are everything else when patched | a cabinet of SPL modules |

And **TRIVET**, the rack where the three in the middle stand as one studio.

## The trio

What they share is new: a CLOCK and a RESET they can be given, and a CLOCK they give. With nothing in CLOCK a machine counts the
song's beats, as now. With a cord in it, a step is a rising edge and the song's beat is not looked at. So one can lead the others,
or a ring of TAPROOT can be TRIPHAMMER's clock.

**TELLTALE.** One oscillator (saw, pulse, a sub, noise), a ladder that is low-pass or high-pass, one envelope, one LFO, and 32 steps
of pitch, gate, tie, accent and ratchet. Two things are its own:

- *RETELL.* Each time round, some notes are misremembered: a neighbor in the scale, an octave, two notes swapped, a rest. How many is
  one knob. At nothing it is a sequencer. KEEP holds the story as it is now told. TRUTH goes back to the one that was written. The
  telling is drawn from a seed, so the same song is the same twice.
- *ECHO.* A pitch and a gate out which are what it said 1 to 16 steps ago. Patched into another voice, that is a canon.

**TRIPHAMMER, further.**

- *ANVIL.* The hammer strikes metal: eight ringing modes with a size, a hardness and a choke, beside the two oscillators and not in
  place of them. It is the part the original has no equal to.
- *BOUNCE.* A hammer let fall hits again, sooner and softer each time, before the next cam. One knob for how much it bounces.
- *Two wheels.* Pitch and force have lengths of their own, so eight notes over five blows come round after forty.
- Jacks: CLOCK and RESET in, CLOCK, PITCH and BLOW out.

**TAPROOT, further.**

- *RAIN.* Each of the four rings has its own short pluck on its own root. At nothing all four roots go through one envelope, as the
  original does; at the top they are four voices falling at four rates.
- *SPREAD* puts the recording in hand on the other row, a step of the song's scale a pad: four down, itself, three up. It takes its
  room once.

**TRIVET.** TELLTALE leads. Its CLOCK runs the other two, its ECHO PITCH plays TAPROOT, and its ROUND, once a telling, sends TRIPHAMMER back to its first blow.
A second rack has TAPROOT lead, so that nothing is in four.

## MILK CRATE

Sixteen pads in two rows of eight, a slider over each of the row in hand, and a screen. What makes the original sound so:

- It records at 26.04 kHz in 12 bits, linear.
- It plays lower by repeating samples and higher by leaving them out. Nothing smooths the steps, so a slowed record gets the ringing
  top that people slow records to get.
- Eight outputs, and the filter belongs to the output and not to the sound: two that follow the hit, four fixed, two open.
- Ten seconds in all. People played records at the wrong speed to fit them in, and slowed them down again.

Here: a drum machine on a track, like the other eight, whose pads are recordings. The word clock gets a fifth setting, 26K, and drop-sample
playing is in the engine already (`INTERP_NONE`, `Vintage.h`). Three things are its own:

- *The crate is full or it is not.* A memory strip shows what each pad takes. A recording that does not fit is refused, and the
  machine offers the old trick as one press, **Take it at 45**: in at 45/33 speed, and played back that much slower.
- *The sliders are one thing at a time*: level, tune, decay or start, for all eight pads together, as they were.
- *The filters are the outputs'.* One and two share a filter that opens with the hit, three and four and five and six have a fixed
  one each, seven and eight have none. So a snare moved to another pad sounds of that pad.
- *SPREAD* puts the recording in hand on the other row, a step of the song's scale a pad: four down, itself, three up. It takes its
  room once.

**Sounds.** Nine crates of sixteen, ten seconds a crate, in the sample library under CRATE. All go through the machine's own converter,
and `tools/make_crates.mjs` is the recipe for every one.

| Crates | Played by |
| --- | --- |
| DUST, BRASS, BASS, LOFT, YARD | Stellate's own drum machines, modelled instruments and voices |
| STREET, SUNDAY | FluidR3 GM, by Frank Wen (MIT), through FluidSynth: kits as they have always been made |
| TWICE, BENT | the same bank, layered, turned round, gated and sampled a second time |

No commercial library and no sample CD is in any of them. One listener (a model, blind) gave the first set 6.2 of 10 and the last
redone ones 6.7. The weak ones were thin hats, lone notes and choirs by themselves. Hits with a body and short phrases did best.

Memory: ten seconds at 26.04 kHz in 16 bits is 0.5 MB a crate, 4.3 MB for the nine. A song reads only the recordings it plays.

## FEVER

Proudly digital: nothing imitates a capacitor. Twelve voices.

| Part | What it has |
| --- | --- |
| Oscillators 1 and 2 | Classic (saw to pulse, width), SWARM (1 to 9 saws, spread and mix), SPECTRAL (a wave drawn from 64 partials, with a scan across tables made here) |
| Between them | Hard sync, FM through zero, ring modulation |
| Oscillator 3, sub, noise | One shape or a copy of 2; square or triangle an octave below; noise with a color |
| Filters | Two, each low, high, band or notch, 12 dB or 24; in a row, side by side, split by oscillator, or one a side |
| Saturation | Between the filters: soft, hard, fold, rectify, crushed bits, crushed rate |
| Movement | Three LFOs, two envelopes and a third to spare, 16 routes of a source, a target and an amount |
| Arpeggiator | Up, down, both, as played, random, chord; 16 steps with a length and a force each; swing, octaves |
| Effects | Chorus, a phaser, a delay in time with the song, a room |

Its own: **TEMPERATURE**. One knob that runs all of it hotter: the swarm spreads, the saturation rises, the envelopes shorten and the
routes reach further, each by an amount the sound sets for itself. Every preset is therefore a cold sound and a hot one, and the way
between is played. And **SWEAT**: voices that are held warm up with time.

Built on ORRERY's pattern (`UnitOrrery.cpp`: a poly unit with a matrix) and the four-at-once oscillators of `OscLanes.h`. New shared
blocks: the swarm and the spectral tables, in a header of their own.

## SWITCHBACK

An old name for a roller coaster: a train let go at the top, which does the rest by falling. Cream enamel panels with large colored shapes, as
the originals had their triangles, circles and squares, in the paint of a fairground. Signals are told apart by the jack: round
for a voltage, square for a pulse, and colored by where they belong.

It is not the suitcase again. There one panel does one thing well. Here a panel does little until it is patched into itself. The
test of it is this list, each a patch in the book:

| Patch | The cords |
| --- | --- |
| A slope as an envelope | A gate into TRIG |
| As an LFO, and as an oscillator at 1 V an octave | END into its own TRIG; a pitch into TIME |
| As a divider | A clock into TRIG, and RISE longer than the clock: it hears nothing until it is over |
| As a lag, a portamento, an envelope follower, a crude low-pass | The signal into IN |
| Two slopes as an ADSR, and as a pulse delay | One's END into the other's TRIG |
| Smooth and stepped as a random voltage, a staircase, a shift register | Cords between its two halves |

### What the engine needs

The function generator of today (`FUNC`) cannot do this. It starts again while it is still falling, so it divides nothing; it follows no
signal; its times are read once a chunk, so it cannot be an oscillator in tune; and it does not say when it is over. So there is a new
instruction, **SLOPE** (`BSLOPE`): a value that goes toward its input no faster than RISE and FALL, times that are signals, a trigger that is
deaf while it rises or falls, and an END. All the patches above are then one block and cords. A cord back to where it came from is
one sample late already (`RACKS.md`, Feedback), and at 1 kHz that is a fiftieth of the cycle, so the block takes it off its own time.

Three smaller things came with it:

- **RIDE** (`BRIDE`), the car on its track.
- **NOTE**, the key's pitch as a voltage, in octaves above middle C.
- A ring for the state-variable filter (`SVF`, RING 1). Its resonance stopped at a Q of 10, so a knock on it was a pop of a few
  milliseconds. It now goes to 500, and its soft clip leaves what is under 1 alone, or it would eat the ring.

All are blocks of the library, so every other cabinet and every voice design may use them. The core and the engine agree to the bit
(`tests/rack-modules.test.mjs`).

### The modules

*New*: made for this cabinet. *Shared*: the one that another cabinet has is truly the same, and is listed in this one's menu. *Part*: some of
it. *Out*: not made.

| The original | State | Here, and why |
| --- | --- | --- |
| Dual Universal Slope Generator; Dual Transient Generator; positive and negative slews; Quad Slope | new | TWO SLOPES. The older three are what it does with fewer jacks |
| VC Timegen, dual VC clock | new | the same panel, patched: END into TRIG |
| Smooth & Stepped Generator; Random Voltage Generator; rate-controlled S&H | new | SMOOTH STEPPED, with its comparator between them. The other two are patches of it |
| Noise source, S&H | new | NOISE, in three colors, with a held value |
| Extended ADSR | new | LONG ENVELOPE: a delay and four times, all moved by one voltage |
| NTO, and the first oscillator with its waveshaper | new | TIMBRE OSCILLATOR: a wave that bends by voltage, a glide, two kinds of FM |
| PCO | new | PITCH OSCILLATOR: the plain one, all its waves at once |
| Quadrature oscillator | part | the sine and its quarter, slow and fast, in one panel with the phase shifter that uses them |
| Triple Waveshaper | new | THREE SHAPERS |
| Wave Multipliers | new | MULTIPLIERS: three unlike ones on a panel |
| Ring Modulator, Balanced Modulator | new | BALANCE: from the signal, through both, to the ring alone, by voltage |
| Variable Q VCF, extended range | new | Q FILTER, with a PING that makes it a drum |
| Variable Slope VCF, Variable Bandwidth VCF | new | SLOPE FILTER: two edges that slide apart |
| Resonant Equalizer | new | TEN BANDS, set a little under an octave apart so that no key is favored |
| Phase shifter | new | PHASE |
| Wilson Analog Delay | part | BUCKETS: one short line, 85 ms. A voice keeps no long ones |
| Frequency Shifter | shared | the west-coast cabinet's |
| Reverb | shared | the SPRING insert, as the other cabinets |
| Quad VCA, Dual VCA, Gate | new | FOUR GATES, each with a linear and an exponential way in |
| Equal Power Panner | new | PAN: one in, four corners |
| Audio mixers, Dual Processor, Active Processor | new | MIX and PROCESSOR: sums, scales, turns over and fades between |
| Touch Keyboard Sequencer | new | TOUCH: 16 stages and 4 rows; the keys of the track pick the stage when its clock is still |
| Programmer, 4 to 8 step sequencers, Sequencer pulse | part | TOUCH with its COUNT turned down |
| Divide by N Comparator, Dual Comparator, Schmitt Trigger | new | COMPARE, with a stair out |
| Pulse Divider; Boolean Logic | new | DIVIDE; LOGIC |
| Peak & Trough | new | PEAK TROUGH |
| Analog Shift Register | new | HAND DOWN: a voltage passed along three places |
| Triple Bidirectional Router | part | SWITCHES, two, and one way only: a cord here has a direction |
| Quantizer | new | NEAREST NOTE: the song's own scale, or one of its chords |
| Pitch & Envelope Follower; preamp | shared | the west-coast detector, and CHASE for pitch |
| Send & Return, Balanced Output, MIDI CV, N-voice controller, Multiple | out | a track's inputs, outputs and keys do these, and a jack takes many cords |
| (none) | new | **THE RIDE**, below |

**Where this list comes from.** The names are from the encyclopedia's article on the Serge and the present maker's list of panels. Neither
gives jacks or the equalizer's frequencies. Those, and how the patches go, are from general knowledge and were not checked against
a manual.

**The look.** Each panel has one large flat shape on it, and the shape is a picture of what the panel does: a slope is a hill, the gates
are arches, the divider is squares in squares. Its color says what the panel moves: pitch yellow, tone coral, time green, level blue, and
pink for what moves nothing but other voltages. THE RIDE's shape is its own track and goes up and down with its sliders
(`ui/kit/switchback-art.js`). A square round a jack is a pulse and a circle a voltage or a sound, and an output is printed solid.

**The patches.** SWITCHBACK, ONE SLOPE (no oscillator in it), UNDERTOW (slopes as dividers, a chord under the note), BIG DIPPER (the
ride plays ringing filters), CROOKED STAIRS (the staircase and the coupler), THREE BLIND MICE (a canon), PENNY ARCADE (drums from knocked
filters, a rhythm from division), BARKER (a folded bass in ten bands), PALM READER (a key is a stage, not a note), GHOST TRAIN (a drone).

**THE RIDE** has no original. Eight posts of a height each are a track, and a car runs on it under gravity. It gives its HEIGHT, its SPEED and
a pulse at each POST, and FALLS is up while it goes down. A cord can push it, brake it or send it back to the start. The last stretch
has a chain that pulls it up to the top. Too little push and it rocks in a valley until it rests. It is a
sequencer whose timing comes from the notes themselves, which no other module here is.

## What it costs

Measured on 2 January 2027: a song of one track in the web engine, under node, on an M-series Mac with other work on it. Each figure has
the engine's own idling in it, so a second one costs less than the first.

| Preset | Share of one core |
| --- | --- |
| TELLTALE | 4.9 % |
| TRIPHAMMER | 3.6 % |
| TAPROOT WILLOW, with RAIN up | 3.8 % |
| TRIVET, all three | 7.1 % |
| SWITCHBACK | 5.1 % |
| PENNY ARCADE, the patch with the most panels at work | 5.4 % |
| FEVER LONG ROAD, an arpeggio | 13.6 % |
| FEVER SLOW THAW, held chords | 18.8 % |

FEVER was to stay under 12 %, and a held chord does not. Its swarms are the cost: nine saws in two oscillators of every voice.
A patch of SWITCHBACK has 94 to 294 of the 512 instructions that a voice may have; what is not cabled costs nothing. A crate is
0.5 MB and FEVER's tables are 1 MB.

## What the ears said

One listener, a model, blind, in both orders of the files. Presets that it marked under 6 of 10 were made again, up to four times.

- The first TRIPHAMMER ANVIL and GONG were marked 1. The blow was in the iron at ten times what it should have been, and clipped.
  It is now scaled by how long the iron rings (`Struck`, `Monos.h`).
- Presets that played one bar over and over were marked down for it, whatever their sound. Each now has a phrase of four bars.
- Still under 6 in one order or both: TRIPHAMMER SPARK and COAL, FEVER BROWNOUT and FATHOM, TELLTALE PSALM, SWITCHBACK UNDERTOW and
  GHOST TRAIN. They are drones, or rough on purpose, or wait for a person's ear.

LAST RIDE (`ui/spl/songs/last-ride.spl`) is a song for all of them in one rack: 92 beats a minute, in A minor, seven tracks. Music 7.5 to 8 of 10 and the
mix 6.5 to 7, by the same listener.

## In the Room

All of them stand there with their own faces. TRIVET is drawn as its three faces in one case, with its cords. SWITCHBACK's painted shapes
are not drawn there yet: its panels are plain cream.

## The order

1. The trio: clock jacks, TELLTALE, the widened two, TRIVET.
2. MILK CRATE: the 26K word, the crates, the machine, its panel.
3. FEVER: the blocks, the unit, the panel, the presets.
4. SWITCHBACK: SLOPE, the modules in groups, the look, the patches.
5. All sounds compared once more, the manual, and ears other than the builder's.
