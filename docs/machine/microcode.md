# Programs: microcode, effects and mangles you write

A Stellate song can carry its own effects, playable voices and note transformations. The DSP-88 runs their instructions. Choose a starting point based on what you want to change.

- **Write a stereo effect.** Start with the [short echo](#74-the-effect-block) and adjust its delay time.
- **Build a patch.** Use [DESIGN commands](#the-design-commands) to connect nodes and expose knobs.
- **Change the notes.** Write a [mangle](#55-mangles-written-in-spl) to transform or generate notes.
- **Inspect a compiled effect.** Compare the [Machine Echo program](../../ui/micro/echo.json) with the [instruction reference](../../src/stellate88/Instructions.inc). The handbook shows the original SPL and the disassembly along with the reference. GitHub opens the underlying files.

## 49. The effects processor's microcode

A DSP-88 program runs from the first instruction to the last without jumps. It processes the input in chunks, then writes the output. Before playback, a verifier checks the operands and calculates the cost in cycles. It rejects programs that exceed the budget. The interpreter allocates its working memory before playback.

The native interpreter lives in [Micro.cpp](../../src/stellate88/Micro.cpp). See [Machine](../../src/stellate88/Micro.h) for loading and rendering, [MicroProg.h](../../src/stellate88/MicroProg.h) for the instruction format and verifier, [MicroFrame.cpp](../../src/stellate88/MicroFrame.cpp) for spectra and [MicroRest.cpp](../../src/stellate88/MicroRest.cpp) for [silence detection](#4913-at-rest). The JavaScript equivalents are [S88Micro](../../ui/os/core/micro.js) and [micro-frame.js](../../ui/os/core/micro-frame.js). [Tests](#how-it-is-tested) compare the two implementations.

### What a song keeps

Each entry in `song.micro` is a plain object. A song holds up to 64 designs.

| field | what |
|---|---|
| `mc` | the microcode version, 1 to 4. Missing means 4 |
| `name` | up to 24 letters |
| `code` | the instructions, each `[op, d, a, b, imm, f]`. `op` is a name or its number. `f` 1 rounds the result to a 32-bit float |
| `lines` | the delay lines' lengths, in seconds |
| `init` | starting values for the K registers |
| `timed` | which of those numbers are times, each `[place, kind, log]`. See below |
| `natives` | machine inserts used as blocks, by name. `"FILTER:2"` picks a mode |
| `tables` | tables to read, each a list of points or `{ frames, data }` |
| `frames`, `irs` | the spectra's sizes, and the impulses a convolution uses |
| `late` | the delay the program says it adds, for the other tracks to wait for |
| `automation` | how often a knob's movement is taken: `"step"`, 16 or 32 samples |

A design also carries what the editors need: `about`, `knobs`, `defaults`, `graph` (its nodes and cables), `tool`, `cost`, `error`, and `spl`, the script it was written as (up to 20,000 characters). A voice keeps its program in `wave` and a mangle in `nm`.

By default, a knob glides to its new value across the block. Choose `"step"` to apply changes at the start of the block. Set `automation` to 16 or 32 to run scalar instructions every 16 or 32 samples. This multiplies their cost by four or two, respectively.

A program holds its times in samples at 48 kHz. `timed` lists them, and a machine at another rate works each out again as it loads the program. The place is an instruction's number, or `-1 - K` for a starting value. The kinds are 1 for a step a sample, 2 for a step squared, 3 for a count of samples, and 4 for a smoother's coefficient, with the log2 of what it keeps each sample. The compiler writes the list. At 48 kHz nothing is worked out again. `tests/rack-rates.test.mjs` plays each timed module at 44.1, 48 and 96 kHz.

### Versions

| version | adds |
|---|---|
| 1 | the first set of instructions |
| 2 | KNOTE, the filters, oscillators and tables, the instructions the ported inserts need, the KEY, the clock, the bands, 128 K registers |
| 3 | spectra and convolution ([49.6](#496-spectra-and-convolution)) |
| 4 | SAMPLE regions, 16 knobs, 8 lines, larger programs ([section 72](#72-sample-regions-and-version-4)), and rates other than x2 ([section 75](#75-rates-steep-filters-the-sound-field-and-look-ahead)) |

The compiler writes the lowest version a program needs. An engine refuses a program of a version it does not know, and an instruction from a later version than the program names.

### Registers

| register | what |
|---|---|
| `B0` to `B15` | blocks of sound. `B0` and `B1` are left and right, in at the start and out at the end |
| `K0` to `K255` | scalar registers, normally updated once per chunk. Version 1 has 64, versions 2 and 3 have 128, and version 4 has 256 |
| `Q0` to `Q15` | biquad filters, each with two channels |
| `L0` to `L7` | delay lines. 4 before version 4 |
| `V0` to `V3` | banks of up to 32 bands |
| `F0` to `F7` | spectra |

The engine supplies these read-only inputs.

| register | what |
|---|---|
| `K0` to `K3` | knobs P1 to P4, 0 to 1 |
| `K4`, `K6` | the sample rate, and 1 over it |
| `K5` | the tempo |
| `K7` | the place in the song, in sixteenths |
| `K128` to `K139` | knobs P5 to P16 (version 4) |

### Limits

| limit | value |
|---|---|
| chunk | 64 samples, shorter in a program that uses BUP |
| instructions | 1024 (256 before version 4). 512 for a voice played LIVE |
| knobs | 16 (4 before version 4) |
| delay lines | 25.6 seconds in all (6.4 before version 4) |
| native blocks | 4 |
| tables | 4, with 262,144 points in all |
| impulses | 2, of 50 ms at most |
| price | 1536 cycles a sample |

The price is a sum:

- Eight K instructions cost one cycle together, because they run once a chunk.
- Every other instruction has its own price, listed below. The bank instructions are priced by the band, and the spectra by their size.
- The first 6.4 seconds of delay line are free. Each further 0.4 second costs one cycle.
- An instruction in a SAMPLE region costs 2 more, K instructions included.
- Instructions between BUP and BDOWN cost more, or less, with the rate ([section 75](#75-rates-steep-filters-the-sound-field-and-look-ahead)).
- A native block costs what its insert costs.

Where a song sets `limits.effects`, all its sends and inserts share those cycles. An insert that does not fit is bypassed (`dspLoad` in `src/stellate88/Model.cpp`).

### Where a program plays

| place | how |
|---|---|
| an insert | type `USER`, with `prog` the design's place in `song.micro`. A track, a group, a drum pad and a loop of the Loss Studio can each hold one |
| a voice | a TABLE operator plays the design's print, or the design itself LIVE ([section 52](#52-live-a-voice-design-run-as-the-note-sounds)) |
| a mangle | type `USER` in a pattern's or an operator's chain. It is a program of its own kind, for notes |

The three sends do not take a program. Put one on a group, or on a track of its own.

The insert's MIX sets how much of the program is heard. In the Studio, a USER insert shows the name and the knobs its design gives. P1 to P4 and MIX can be moved by routes and lanes, and so can P5 to P16 ([section 73](#73-moving-knobs-5-to-16-and-nodes-for-the-newer-instructions)).

A program that changes while it plays is made ready off the audio thread, then faded in. A value that stops being a number is set back to 0. An output that is not a number becomes silence, and the output is held within 12 dB over full scale.

### What the verifier refuses

[The native verifier](../../src/stellate88/MicroProg.h) and `S88Micro.verify` apply the same rules and report the same errors. A failed check prevents playback. Use the message to identify the failing constraint.

| subject | examples of the words |
|---|---|
| the whole | `TOO LONG`, `OVER BUDGET: n CYCLES`, `MICROCODE VERSION n NOT KNOWN` |
| memory | `TOO MANY LINES`, `A LINE'S LENGTH`, `TOO MUCH LINE MEMORY`, `TOO MANY TABLES` |
| times | `A TIME'S PLACE` |
| one step | `NO SUCH INSTRUCTION`, `AN OPERAND OUT OF RANGE`, `A CONSTANT OUT OF RANGE`, `AN INSTRUCTION OF A LATER MICROCODE` |
| native blocks | `NO SUCH NATIVE BLOCK`, `TOO MANY NATIVE BLOCKS` |
| regions and rates | `A SAMPLE WITHOUT AN END`, `A LINE IN AND OUT OF A SAMPLE REGION`, `AN UP WITHOUT A DOWN`, `A DOWN AT ANOTHER RATE THAN ITS UP` |
| bands | `A BANK HAS 1 TO 32 BANDS`, `A VECTOR NOT YET WRITTEN`, `VECTORS OF DIFFERENT LANES`, `NO SUCH LANE` |
| spectra | `A SPECTRUM READ BEFORE IT IS MADE`, `A SPECTRUM MADE TWICE`, `A SPECTRUM HEARD TWICE`, `SPECTRA OF TWO SIZES` |

An instruction's fault starts with `STEP n:`.

### The instructions

[Instructions.inc](../../src/stellate88/Instructions.inc) defines each opcode, its operand kinds, base cost, immediate range and minimum version. Its inline comments supply the handbook reference. C++ includes the table directly. The generator copies the numeric metadata into the `OPS` block in [micro.js](../../ui/os/core/micro.js).

```sh
node tools/instructions.mjs           # Compare the two tables
node tools/instructions.mjs --write   # Update the JavaScript copy
```

The comparison also runs during `npm run typecheck`. See [MicroProg.h](../../src/stellate88/MicroProg.h) for the layout of scalar registers that store state between chunks.

In the tables below, `d` usually holds the result, `a` and `b` supply input values and `imm` is a constant stored in the instruction.

**Scalar instructions.** Eight instructions per cycle at the default update rate.

| instruction | does |
|---|---|
| KSET, KMOV | sets `d` to the constant, or to `a` |
| KADD, KSUB, KMUL, KDIV | arithmetic. Dividing by 0 gives 0 |
| KMIN, KMAX | the smaller, the larger |
| KADDI, KMULI | `a` with the constant |
| KPOW, KSIN, KFLOOR | `a` to the power `b` (0 for a negative `a`), sin 2πa, the whole part |
| KFN | a function of `a`, below. 8 steps a random seed and 9 reads it as -1 to 1 |
| KIFNEG | `d` becomes `a` if `d` is below 0 |
| KCMP, KSEL | compares `a` and `b` (imm 0 `<`, 1 `<=`, 2 `==`, 3 `!=`), and takes `a` where `b` is over a half |
| KLEN, KLAST | a line's length in samples, a block's last sample |
| KNOTE | imm 0 the gate, 1 the velocity, 2 the track's newest note (-1 for none) |
| QLP, QHP, QAP, QBP | sets a biquad to a low-pass, high-pass, all-pass or band-pass at `a` Hz. The constant is its Q, 0.1 to 40 |
| QVAR | the same with the Q in `b`. imm 0 low, 1 high, 2 all, 3 band |

KFN and BFN share these functions: 0 log2, 1 2^a, 2 log10, 3 10^a, 4 sin 2πa, 5 cos 2πa, 6 square root, 7 tan πa.

**Blocks of sound.**

| instruction | cycles | does |
|---|---|---|
| BSET, BK, BMOV | 2 | fills with the constant or a number, copies |
| BADD, BSUB, BMUL, BMIN, BMAX | 2 | two blocks |
| BADDK, BMULK, BADDI, BMULI | 2 | a block with a number or the constant |
| BDIV | 4 | `a` over `b`, 0 where `b` is 0 |
| BCLIP, BABS | 2 | holds within the constant, drops the sign |
| BFLOOR, BROUND | 2 | whole numbers |
| BSEL, BCMP, BAND, BOR, BGT | 2 | picks by a gate, compares, logic |
| BFN | 12 | a function from the list above |
| BSAT, BTANH, BSIN, BFOLD | 6, 8, 12, 12 | soft clip, tanh, sine shaper, wave folder |
| BCLEAN | 24 | a hard curve with no false tones, 0.6 of a sample late. imm 0 is BTANH's, 1 BSAT's, 2 cut flat at the constant, 3 folded. 48 at most in a program |

**Sources and time.**

| instruction | cycles | does |
|---|---|---|
| BPHASE | 4 | a ramp from 0 to 1, stepped by `b` a sample |
| BNOISE | 4 | noise from a seed |
| BVCO | 20 | an oscillator all but free of aliasing: saw, pulse or triangle, with FM, sync and pulse width. 1.2 samples late |
| BCHASE | 24 | an oscillator that chases the pitch of `a`: a phase-locked loop. imm says what it compares: the waves, their edges, or a flip-flop the edges turn |
| BFUNC | 8 | a rise and a fall: fired once, going round, or held |
| BDRIFT | 8 | a slow random wander |
| BGLIDE, BSLIDE | 4 | goes toward a number, or crosses to it over the block |
| BCLOCK | 4 | a ramp over a number of beats, locked to the bar. imm 0 runs on when the song stops, 1 holds, 2 reads -1 |
| BSIDE | 2 | the KEY, the insert's second input. imm 1 reads whether there is one |

**Followers and steps.**

| instruction | cycles | does |
|---|---|---|
| BLAG | 4 | a one-pole smoother, by the constant |
| BENV | 4 | an envelope with a rise and a fall, or a falling peak |
| BSLEW | 6 | limits how fast a signal climbs and falls |
| BSH | 6 | sample and hold |
| BQUANT | 8 | to the nearest note of a scale |
| BSTEP | 10 | a sequencer of up to 16 stages: which stage it is on, and how far through it. A pulse moves it on, a reset sends it to the first, and a stage switched out is skipped |
| BPICK | 3 | a value for each stage of a BSTEP, stepped or gliding; or a gate on one stage; or a switch a stage; or a clock |

**Filters.**

| instruction | cycles | does |
|---|---|---|
| BQ | 10 | runs a biquad on one channel |
| BQGATE | 11 | the same, only where a gate is open |
| BSVF | 20 | a state-variable filter: low, band, high, notch or between; with its ring bit (4096) the resonance goes from a Q of 10 to one of 500 |
| BLADDER | 96 | a transistor ladder, 0.55 of a sample late |
| BDIODE | 64 | a diode ladder |
| BCOMB | 18 | a comb filter on lines 0 to 3 |
| BLPG | 36 | a low-pass gate |
| BPOLES | 104 | a four-pole ladder heard as a mixture of its stages: sixteen responses, and any place between two of them |
| BPHASER | 60 | 4, 6, 8 or 12 all-pass stages with feedback round them, and a spread between the stages |

**Delay lines and tables.**

| instruction | cycles | does |
|---|---|---|
| DTAP | 10 | reads a line between two samples |
| DCUBIC | 18 | reads a line between four |
| DWRITE | 2 | writes a line |
| DLOOP | 12 | a delay fed back on itself, down to a loop shorter than a chunk. Lines 0 to 3 |
| BRING | 40 | a short line of a voice's own, 85 ms at any sample rate (two in a program: 42 ms each), fed back through a tone, with six taps. The one delay a rack may have |
| TREAD | 14 | reads a table: as a wave, once, or looped |

**Bands.** Prices are for one band.

| instruction | cycles | does |
|---|---|---|
| VBANK | 10 | splits a block into 1 to 32 bands, even in octaves. imm + 64 makes each twice as steep and twice the price |
| VENV | 3 | each band's level |
| VMUL, VROT | 2, 1 | two banks multiplied, a bank turned round |
| VMIX | 1, or 2 in stereo | adds the bands back, each with its own pan in stereo |
| VLANE | 2 in all | takes one band |

**Regions, rates and native blocks.** SAMPLE and END are [section 72](#72-sample-regions-and-version-4). BUP and BDOWN are [section 75](#75-rates-steep-filters-the-sound-field-and-look-ahead). NATIVE runs one of the machine's own inserts as a block. The available blocks and their prices are in `S88Micro.NATIVES`.

### The DESIGN commands

Write a script in the Studio, or build a graph one node at a time. The resulting design appears on the insert card. Run `node tools/spl.js --commands design` to list the commands in [design.js](../../ui/os/app/design.js).

`design.tool` picks what is being made:

| value | tool | makes |
|---|---|---|
| 0 | GENRE DESIGN | genres, told in [GENRES.md](../GENRES.md) |
| 1 | VIDEO EFFECT DESIGN | pictures and picture effects, told in [PICTURES.md](../PICTURES.md) |
| 2 | MUSIC EFFECT DESIGN | insert effects |
| 3 | MANGLER DESIGN | mangles |
| 4 | WIPE DESIGN | video wipes |
| 5 | VOICE DESIGN | waves for a TABLE operator |
| 6 | SCRIPT | any SPL script |

A design is a graph of nodes and cables. `design.new` starts one and `design.open` opens one of the machine's own. `design.add`, `design.removeNode`, `design.move`, `design.param`, `design.wire` and `design.unwire` edit it, `design.knob` names its knobs, and `design.use` puts it where it plays. `design.text` makes the design again from the text.

`design.use` depends on the tool. An effect goes on the track shown, in its next free insert of three. A mangle goes on the end of the pattern's chain. A voice goes on the operator shown.

`design.dsp` builds a whole effect from lists of nodes and cables. This one lets a knob take a track from stereo to mono:

```spl
design.dsp name="NARROW" about="Stereo to mono by a knob" knobs=["MONO", "P2", "P3", "P4"] nodes=[
  ["in", "IN", 30, 150],
  ["mono", "KNOB", 30, 260, {knob: 0, lo: 0, hi: 1}],
  ["sum", "ADD", 180, 150],
  ["half", "GAIN", 300, 150, {amt: 0.5}],
  ["ml", "MIX", 440, 80],
  ["mr", "MIX", 440, 220],
  ["out", "OUT", 600, 150]
] wires=[
  ["in", "L", "sum", "a"], ["in", "R", "sum", "b"], ["sum", 0, "half", "in"],
  ["in", "L", "ml", "a"], ["half", 0, "ml", "b"], ["mono", 0, "ml", "x"],
  ["in", "R", "mr", "a"], ["half", 0, "mr", "b"], ["mono", 0, "mr", "x"],
  ["ml", 0, "out", "L"], ["mr", 0, "out", "R"]
]
say f"{song.micro[0].cost} cycles"
```

The nodes are `S88Micro.NODES` in `ui/os/core/micro.js`, each with its sockets, its settings and their ranges:

| group | nodes |
|---|---|
| IO | IN, OUT |
| CONTROL | KNOB, NUMBER, BEATS, C+, Cx, C/, CONTROL, ROW, GATE, VELOCITY, HERTZ |
| LEVEL | GAIN, ADD, MULT, MIX |
| FILTER | LOWPASS, HIGHPASS, ALLPASS, BANDPASS, BUTTER, ELLIPTIC, XOVER, LADDER, SVF, DIODE, COMB, LPG, POLES, PHASER |
| TIME | DELAY, Z1, TAPE, CLOCK, FEEDBACK, RING |
| SOURCE | LFO, NOISE, KEY, VCO, FUNC, STEPS, DRIFT, RAMP, CHASE |
| SHAPE | DRIVE, SATURATE, CLIP, SINE, RECTIFY, FLOOR, FOLLOW, SMOOTH, FOLD, SH, SLEW, QUANT, TABLE, ROUND, MIN, MAX, PICK |
| SPACE | ENCODE, ROTATE, DECODE |
| LOGIC | STAGE, GATES, AND, OR, GREATER |
| SPECTRAL | FFT, IFFT, FREEZE, BLUR, SHIFT, MORPH, KEEP, ROBOT, VOCODE, BINS, CURVE, CONV |
| RATE | UP, DOWN |
| BANK | BANK, ENVS, TIMES, TURN, SUM, SPREAD, BAND |
| MACHINE, BLOCK, FORMULA | NATIVE, BLOCK, EXPR |

A cable carries a signal, a control, a spectrum or a bank, and fits only a socket of its kind. A loop of cables must pass through a DELAY, a TAPE or a Z1.

- **EXPR** holds a formula of up to 200 characters in A, B and K1 to K4, such as `LOWPASS(A, 200 + K1 * 4000)`. It compiles to the nodes it spells.
- **BLOCK** holds another of your designs whole. `design.block.save` keeps one and `design.block.add` puts it in.

### Voices

A design made with VOICE DESIGN draws one cycle of a wave. IN gives the phase, from 0 to 1, and what comes out is the wave. KNOB 1 is SHAPE. If the design reads it, the design is printed as 16 frames of 256 points, one for each place of SHAPE. If not, it is printed as one. Knobs 2 to 4 are settings, moved with `design.setting`.

`design.use` prints the frames into one of the song's wavetable sets and makes the operator a TABLE that plays it. An edit prints it again. The machine's own voices are scripts in `ui/spl/voices/`.

### Mangles

A mangle design is a program for notes: `ui/os/core/micro-note.js` (`S88Note`) and `src/stellate88/Mangles.cpp`. It works on whole numbers of 32 bits, in 16 registers, with at most 48 instructions.

It is one of two kinds. One changes notes and runs once for each note. The other makes notes and runs once for each step of the bar. Either can ask for up to 32 copies, and runs again for each.

| result | range | starts as |
|---|---|---|
| NOTE | 0 to 127, else the note is dropped | the note, or -1 in a maker |
| VEL | 1 to 127. Below 1 the note is dropped | the velocity, or 100 |
| SHIFT | twelfths of a step later or earlier | 0 |
| LEN | 1 to 768 twelfths of a step | the length, or 12 |

It can read the note, its velocity, start and length, its place among the bar's notes and their count, the accent, the bar, the steps in a bar, the chord's root, the copy, and four settings from 0 to 127. Its dice give the same answers each time a bar plays. On notes played live only a changing mangle works, and it can move a note later but never earlier.

[Section 55](#55-mangles-written-in-spl) writes the same program as text.

### How it is tested

| test | what |
|---|---|
| `tests/s88micro.cpp` | prices, refusals, every instruction's sound, the ported inserts against the machine's own |
| `tests/microops.test.mjs` | the engine and the JavaScript on random programs, to the last bit where no maths function is called |
| `tests/micro.test.mjs` | the nodes, the compiler and the library's designs |
| `tests/voice.test.mjs` | voices, printed and LIVE |
| `tests/note.test.mjs` | mangle programs |
| `tests/commands/design.js` | the DESIGN commands |

### 49.1 The racks

A rack is a modular synth written as an SPL script. It is a VOICE design played LIVE, so it runs once for each voice, every sample, while the note sounds. Every knob and cable is heard as it moves.

A module is an SPL function. It adds its nodes, cables them inside, names its knobs and returns its jacks. `patch(a, b)` is a cable from one jack to another.

```spl
use "racks"

track.select track=1
let r = rack("BUZZ")
style(r, "east")
let osc = vco(r, "VCO")
let filt = vcf(r, "VCF")
let en = env(r, "ENV", 1, 300, 0.4)
let amp = vca(r, "VCA")

patch(r.keys, osc.key)
patch(osc.saw, filt.input)
patch(filt.out, amp.input)
patch(en.out, filt.cv)
patch(en.out, amp.cv)
patch(amp.out, r.out)
play(r, 400)
```

`rack(name)` makes an empty rack with KEYS and OUT. `play(r, hold)` puts it on operator A of the track shown, turns LIVE on and gives the operator a release of `hold` ms, so the rack's own envelope has time to end. The words are in [racks.spl](../../ui/spl/libraries/modular/racks.spl).

Pitch and time follow the voice:

- A pitch is a harmonic of the note. An oscillator at 1 plays the key, and a cutoff of 10 is the tenth harmonic. The HERTZ node turns a fixed frequency into a harmonic, for what must stay put.
- A time is real time, so an envelope lasts as long at any pitch.
- GATE is 1 while the key is held, and VELOCITY is 0 to 1.

A rack has the room of a LIVE voice: 512 instructions, 256 numbers and 16 two-channel filters. A module left without cables costs nothing. A voice has no delay lines, so springs and echoes go on the track as inserts.

The racks are scripts in `ui/spl/racks/`, and each runs from an empty machine. `op.modular` builds one on the operator you choose. The libraries are in `ui/spl/libraries/modular/`:

| library | what |
|---|---|
| `racks` | the rack's own words, and a first set of modules |
| `east` | East Coast modules: bright waves cut by filters |
| `west` | West Coast modules: folded waves and low-pass gates |
| `cabinet`, `cabinet-filters`, `cabinet-control` | the numbered East Coast panels ([49.7](#497-the-cabinet-modules)) |
| `cabinet-systems` | whole East Coast cabinets ([49.8](#498-the-cabinet-systems)) |
| `west200`, `west200-shapers`, `west200-control` | the numbered West Coast panels ([49.10](#4910-the-west-200-modules)) |
| `west200-cabinet` | a whole West Coast cabinet ([49.11](#4911-the-west-200-cabinet)) |
| `sideband` | the frequency shifter both schools share ([49.12](#4912-colours-drift-and-the-frequency-shifter)) |

A comment `# @module` over a function puts it on the ADD MODULE list, with its name and the settings it starts with. `design.module library="east" function="oscillator"` adds one to the rack that is open (`ui/os/app/modular.js`).

Tested by `tests/racks.test.mjs` and `tests/commands/racks.js`.

### 49.2 Knobs and jacks

A module's knob is a setting of one of its nodes, and a jack is a socket of one. `A.rackOf` in `ui/os/app/design.js` reads the graph this way, so turning a knob is `design.param` and plugging a cable is `design.wire`. A cable inside one module is hidden behind its panel.

A knob that drives several settings is a NUMBER node cabled to each of them. The rack's ENV has four knobs: ATTACK, DECAY, SUSTAIN and RELEASE. RELEASE starts at the value DECAY is given.

### 49.3 The machine's inserts as programs

Open an insert as a design to edit its script, faceplate and instruction listing. An insert without a script opens as a NATIVE block. Edits belong to the song and leave the factory insert unchanged.

Use `# @insert` to identify the insert a script implements. [make_micro_ports.mjs](../../tools/make_micro_ports.mjs) reads the [effect scripts](../../ui/spl/effects/) and writes the [current insert definitions](../../ui/os/core/micro-ported.js). A native effect defines its controls in SPL and renders the sound in C++.

The [compiled programs](../../ui/micro/) also serve as standalone examples. Compare [Machine Echo in SPL](../../tests/fixtures/spl-effects/machine-echo.spl) with its [compiled instructions](../../ui/micro/echo.json). To experiment, copy the block from `effect` through the last `end`. The metadata above it can refer to a different set of factory effects. A `patch-*.spl` example uses `design.dsp` to build a graph.

Some examples model part of an effect. FILTER covers the low-pass mode and RING MOD uses a fixed pitch. [The native tests](../../tests/s88micro.cpp) compare the output of the DSP-88 interpreter with the same program running as a USER insert.

### 49.4 A second input, the song's clock and a bank of bands

- **The KEY.** A USER insert's `key` is another track, heard whole and in mono as the program's second input. With no KEY the program hears silence there, and it can ask whether one is set. A track cannot be its own KEY.
- **The clock.** BCLOCK is worked out from the song's place, so "every 4 beats" always falls on the bar. A bar is four beats.
- **The bank.** VBANK splits a sound into bands, and the V instructions work on all of them at once. A vocoder is two banks, one's levels multiplied by the other's bands.

Chaos Vocoder and Band Shuffle illustrate how to combine the three inputs. For example, feed a key signal into a second bank, multiply its band envelopes by the first bank and rotate the bands on the beat.

### 49.5 The interpreter

When a program loads, `Machine::decode` resolves registers to pointers and caches results that depend on slow inputs. A scalar instruction that reads only knobs, sample rate, note data or constants runs again only when those inputs change. Voice programs also precompute constant blocks.

The interpreter periodically resets nonfinite register values to zero.

To keep results consistent across machines, the engine uses its own math functions and disables fused multiply-add optimizations.

`tests/s88microbench.cpp` times the instructions, and `tools/microbench_wasm.sh` does the same in the browser's build. The prices come from those timings.

### 49.6 Spectra and convolution

The frame instructions work on a spectrum, a picture of the sound's frequencies taken over a short stretch. A spectrum has 256, 512, 1024 or 2048 points. A program can hold eight, and any that meet must be of one size. The sound is taken with a Hann window every quarter of a frame.

| instruction | cycles | does |
|---|---|---|
| FFT | 80, 86, 96 or 108 by size | sound into a spectrum |
| IFFT | 104, 110, 118 or 132 | a spectrum back into sound |
| FBAND | 4 | keeps a range of bins |
| FCURVE | 26 | bends the levels by a curve |
| FFREEZE | 16 | holds the spectrum |
| FBLUR | 12 | smears it over time |
| FSHIFT | 8 | moves every bin up or down |
| FMORPH | 56 | goes from one spectrum to another |
| FKEEP | 62 | keeps the loudest bins |
| FROBOT | 24 | sets the phases to a fixed or random value |
| FVOCODE | 20 | gives one spectrum the shape of another |
| CONV | 40, and for more than 64 points 70 more and 3 a partition of 64 | the sound through an impulse, with no delay |

A sound that goes through an IFFT comes out one frame late. The engine counts that delay and holds the other tracks back to match ([section 69](mix.md#69-delay-compensation)).

CONV's impulse is a sample of the library by name, or one of the machine's own: `@HOLLOW ROOM`, `@SHEET`, `@COIL`, `@BOX 1X12` and `@BOX 4X12`. A program can use 50 ms of it.

For a longer impulse, use Verblab on the track.

The code is `src/stellate88/MicroFrame.cpp` and `ui/os/core/micro-frame.js`.

### 49.7 The cabinet modules

The `cabinet` library is a large East Coast modular, a function for each numbered panel, with the panel's own knobs and jacks. `use "cabinet"` brings its filters and controllers too. A voltage into a FREQ input counts in octaves from the note, so a sequencer's row plays a tune from the key. The fixed filter banks keep real frequencies and do not follow the note.

Tested by `tests/cabinet-racks.test.mjs`.

[RACKS.md](../RACKS.md) lists every panel of the East and West Coast cabinets, which are whole and which are in part.

### 49.8 The cabinet systems

`use "cabinet-systems"` gives a word for each cabinet, such as `cabinet15(r)`. It builds every panel in the order the cabinet had, and returns the modules by short names. The cabinet comes unpatched, except for the cables that ran behind the panels. Make one to a rack.

[cabinet-15.spl](../../ui/spl/racks/cabinet-15.spl) shows one patched and played.

### 49.9 The rack view

The Studio draws a sound design as a rack (`ui/rack-studio.js`). [RACKS.md](../RACKS.md) says how. A rack that says where its rows start, with `row(r)`, is drawn row by row. Any other wraps to the width. `design.rackLook` picks the colors ([49.12](#4912-colours-drift-and-the-frequency-shifter)), which the rack keeps.

### 49.10 The West 200 modules

The `west200` library is a large West Coast modular, again a function for each numbered panel. It keeps three kinds of signal apart, as the panels did: sound, control voltages from 0 to 1, and pulses. `use "west200"` brings its shapers and its controllers too.

Tested by `tests/west-racks.test.mjs`.

### 49.11 The West 200 cabinet

`use "west200-cabinet"` gives `cabinet200(r)`, which builds a full cabinet with no cables and returns its modules by short names. The racks named `west-cabinet-*.spl` in `ui/spl/racks/` are patches of it, and `west-suitcase.spl` is the suitcase instrument, a smaller set.

### 49.12 Colours, drift and the frequency shifter

**Colours.** `style(r, "east")`, `style(r, "west")` or `style(r, "cabinet")` gives a rack its panels, knobs and jacks, and a set of colourways to pick from. Each is declared with `design.look`: a name of up to 12 letters, its style, and a map of colours such as `{plate: "#141518", ink: "#f2f1ea", metal: "satin", case: "#5a3822"}`. `metal` is the finish of the plate: `brushed`, `satin` or `wrinkle`. A rack keeps the last eight.

**Drift.** The DRIFT node has a mode for an old oscillator. Each note starts a little off, by its own amount, and heads for a new place every two seconds.

**The frequency shifter.** `sideband` moves every part of a sound by the same number of Hz, so a tone turns into a bell or a clang. Both schools' shifters are made from it.

## 52. LIVE: a voice design run as the note sounds

A TABLE operator plays the wave a design was printed to. With LIVE on, it runs the design itself, once for each voice, every sample. At rest it sounds as the print does. It adds what a print cannot hold: a filter keeps its state from one cycle to the next, noise is new every cycle, and the settings move while the note sounds.

- **The rate.** One cycle of the note counts as one second, so an LFO at 3 Hz is the third harmonic and a filter's Hz is a harmonic, at any pitch and through any bend.
- **The knobs.** Knob 1 is the operator's table position, with its routes and lanes. Knobs 2 to 4 are the design's settings.
- **What it may hold.** At most 512 instructions, and no delay lines, native blocks, banks, spectra, SAMPLE regions or rates other than x2. A design with any of these plays its print.
- **One program per voice.** The first LIVE operator gets the program. Other operators play their printed waves.
- **Cost.** The voice uses processor time outside the effects processor’s cycle budget.

LIVE is `op.live` in `ui/os/app/sound.js`, and `live` on the operator in the song. The engine's side is in `src/stellate88/Synth.cpp` (`Op::liveProg`, `Machine::bindLive`), with `mc::liveOk` to say which programs qualify. Tested by `tests/voice.test.mjs` and `tests/commands/design.js`.

A held note takes an edit that changes only numbers, at the next block. `Machine::retune` puts the new values into the running program when the instructions and registers are the same, so each knob on a rack's panel keeps a register of its own. An edit that changes the program itself, such as a cable, is heard from the next note.

## 55. Mangles written in SPL

A `mangle` block writes a mangle design as a few formulas:

```spl
mangle "OFFBEAT SOFT"
  about "Quieter between the beats, an octave up now and then"
  knob SOFT = 40
  knob CHANCE = 20
  off = start % 48 != 0
  vel = max(1, vel - off * SOFT)
  note = note + 12 * min(off, dice(1) < CHANCE)
end

design.use
```

`design.use` puts it on the end of the pattern's chain, with its knobs where the block starts them.

A block is made of these lines:

| line | what |
|---|---|
| `mangle NAME` | changes each note. `mangle NAME makes` makes notes, once a step |
| `about "..."` | what it does |
| `knob NAME = 40` | a setting from 0 to 127, four at most |
| `name = formula` | a value to use further down |
| `note`, `vel`, `shift`, `len`, `copies` | set to a formula, these are the result |

A formula can read `note`, `vel`, `start`, `len`, `index`, `count`, `accent`, `bar`, `steps`, `root` and `copy`. `start`, `shift` and `len` are in twelfths of a step, so a beat is 48. `root` is the chord's root, 0 to 11.

It can use `+ - * / %`, the comparisons, which give 1 or 0, and these functions:

| function | gives |
|---|---|
| `min`, `max`, `abs`, `mod` | arithmetic |
| `less`, `same`, `and`, `or`, `xor`, `not`, `shift` | comparisons, and logic on bits |
| `pick(gate, a, b)` | `a` where the gate is not 0, else `b` |
| `dice(a)`, `dice(a, b)` | 0 to 99, the same each time for the same numbers |
| `snap(note)` | the nearest note of the key |
| `degrees(note, n)` | a note moved by steps of the scale |
| `tone`, `digit`, `fade` | a chord's tone, a digit of a number, a level that falls with each copy |

A formula is whole numbers throughout. A block may come to 64 nodes and 48 instructions.

This one makes notes:

```spl
mangle "PULSE" makes
  about "The chord's root every so many steps"
  knob EVERY = 4
  knob LEVEL = 90
  note = pick(index % max(1, EVERY) == 0, root + 36, -1)
  vel = LEVEL
  len = 12
end

design.use
```

The design keeps the script, comments included, until it is edited another way. The machine's own are in `ui/spl/mangles/`. CHORD, HARMONY, ROLL, ECHO and SPLIT are played by the engine from their scripts: `node tools/mangle_progs.mjs` writes them into `src/stellate88/MangleProgs.h`. Those in `ui/spl/mangles/patched/` build their graph node by node, with the words of `ui/spl/libraries/mangles.spl`.

The compiler is `ui/os/core/spl-mangle.js`. Tested by `tests/mangle.test.mjs` and `tests/commands/mangles.js`.

## 72. SAMPLE regions and version 4

In normal operation a feedback path waits a chunk, typically 64 samples. Wrap the path in SAMPLE and END for single-sample feedback. This shorter delay matters for filters and vibrating strings.

For each sample, the region takes in the blocks it only reads, runs its instructions, and puts out the blocks it writes. A block read before the region writes it gives its value from one sample earlier. That is the feedback. The values start at 0.

- SAMPLE costs 4 cycles, END nothing, and each instruction inside 2 more than its price.
- Inside there can be no other region, NATIVE, BUP or BDOWN, BSLIDE, KEY or clock, bank or spectrum.
- A line belongs to the region or to the rest of the program, never both.
- A program with a region does not play LIVE ([section 52](#52-live-a-voice-design-run-as-the-note-sounds)).

On DESIGN, the node Z1 is one sample late. A loop of cables through a Z1 compiles to a region holding the nodes of the loop, and the rest runs in chunks before and after it.

Version 4 also gives the larger limits in [section 49](#49-the-effects-processors-microcode): 16 knobs, 256 numbers, 8 lines, 25.6 seconds of delay and 1024 instructions. Knobs 5 to 16 start at 50 in a song that does not set them.

See [ZDF Filter](../../ui/micro/zdf-filter.json) for a compiled SPL region. Plucked String applies single-sample feedback to a vibrating string. The relevant tests are [s88micro.cpp](../../tests/s88micro.cpp) and [microops.test.mjs](../../tests/microops.test.mjs).

## 73. Moving knobs 5 to 16, and nodes for the newer instructions

Routes and lanes can move every knob of a USER insert. The destinations are `INSERT n P1` to `INSERT n P16`. The pickers list P5 to P16 only where the design has that knob, under the name the design gives it.

These nodes stand for one instruction each:

| node | instruction | what |
|---|---|---|
| CLOCK | BCLOCK | a ramp over BEATS, locked to the bar. HOLD stops it with the song |
| FEEDBACK | DLOOP | a delay fed back on itself and damped. TAP 1 gives the echo alone |
| UP, DOWN | BUP, BDOWN | the nodes between them run at another rate ([section 75](#75-rates-steep-filters-the-sound-field-and-look-ahead)) |
| TABLE | TREAD | MODE 0 a wave read by a phase, MODE 1 a curve to shape a signal |
| BANK | VBANK | a signal as bands. STEEP doubles the slope |
| ENVS | VENV | each band's level, with RISE and FALL in ms |
| TIMES | VMUL | two banks, band by band |
| TURN | VROT | the bands moved round |
| SUM, SPREAD, BAND | VMIX, VLANE | the bands added, spread left and right, or one alone |

At most four banks can be held at once. VOICE DESIGN leaves out FEEDBACK, NATIVE and the SPECTRAL, RATE and BANK nodes, which a voice cannot run.

For sample-by-sample processing, inspect [OTA Filter](../../ui/micro/ota-filter.json), [Diode WDF](../../ui/micro/diode-wdf.json) and [Smoother](../../ui/micro/smoother.json). Each program includes editable SPL in its `spl` field. Stiff String uses the same approach. Bank Vocoder uses a graph of nodes.

Tested by `tests/s88dests.cpp`, `tests/s88mixdesk.cpp` and `tests/micro.test.mjs`.

## 74. The `effect` block

Write an `effect` block to create a new insert. The compiler stores both the program and the original SPL in the song. The following example selects track 2, builds an echo with two delay lines and applies it with `design.use`.

```spl
track.select track=2

effect "PORCH ECHO"
  about "Two short echoes that answer each other"
  knob TIME = 40
  knob BACK = 45
  knob MIX = 35
  line a = 0.6
  line b = 0.6
  let secs = lag(0.06 + TIME * 0.5, 0.001)
  let x = tap(a, secs)
  let y = tap(b, secs)
  write(a, (left + right) / 2 + y * BACK)
  write(b, x * BACK)
  left = left + x * MIX
  right = right + y * MIX
end

design.use
```

The body runs once per sample. Read the current input from `left` and `right`, then assign their output values. Follow the [effects tutorial](../../ui/docs/effects.md) for a longer example and the [SPL guide](../../ui/spl/README.md) for preview instructions. The [compiler](../../ui/os/core/spl-effect.js) exposes `S88Effect`.

### Declarations

These come first, before any working line.

| line | what |
|---|---|
| `about "..."` | what it does, up to 160 letters |
| `knob NAME = 40` | a knob from 0 to 100, 50 if no value is given, 16 at most. The body reads it as 0 to 1 |
| `line NAME = 0.6` | a delay line, in seconds. 8 at most, 25.6 seconds in all |
| `state NAME = 0` | a value kept from one sample to the next |
| `automation 16` | how often knob moves are taken: 16, 32 or `step` |
| `lookahead NAME` | plays the track late by a knob's time, so the effect can hear ahead. The knob needs a linear `control` in ms, 1 to 50. `delayedLeft` and `delayedRight` are the late sound. It uses two lines |

### The faceplate

These lines draw the effect's panel. They cost no cycles.

| line | what |
|---|---|
| `faceplate "Title"` | the title, up to 24 letters |
| `meter level` | a level meter |
| `group "Name"` | the controls after it stand together |
| `control NAME "Label" exp 20 1000 "Hz" "Tip"` | shows a knob in real units. The scale is `linear`, `exp`, `steps`, `choice` or `powers`, then low, high and a unit |
| `switch NAME "Label" "Tip"` | a knob with two places |
| `mark NAME 50 "Centre"` | names a place on a knob |
| `signal hit`, `signal buzz` | what the preview plays through it, with `4 beats` and `from beat 2` if wanted |
| `scope 20 ms` | draws the sound. Also `scope wave 20 ms`, `scope stereo`, `scope bands`, `scope spectrum 4000 Hz` and `scope partials NAME` |
| `cube A step B time C lin` | three knobs as a cube, told in [CUBE.md](../CUBE.md) |
| `picture response`, `handle NAME across` | a picture with knobs to drag, told in [PICTURES.md](../PICTURES.md) |

`scaled(NAME)` in the body gives the number the panel shows, so a control marked in Hz can be used as Hz.

### What the body can read

| name | what |
|---|---|
| `left`, `right` | the sound |
| `sr`, `bpm`, `pos` | the sample rate, the tempo, the place in sixteenths |
| `inputB`, `hasInputB` | the KEY, and whether there is one |
| `trackGate`, `trackVelocity`, `trackNote` | the track's key, how hard, and its newest note |
| `delayedLeft`, `delayedRight` | the late sound, with `lookahead` |

### Statements

`let`, `=`, `if` and `else`, and `def`, as in any SPL. There are three loops:

- `repeat 8` or `repeat 8 as i` writes its body out that many times, up to 64.
- `for x in stereo` does the same work on the left and the right, each with its own state.
- `for i in bank` runs once for each band of a bank.

A `def` ends in `return`, and calls may go eight deep. A list of 1 to 32 fixed numbers can be read by a control, as in `[0.25, 0.5, 1][scaled(RATE)]`. There are no strings, maps, commands or `while` inside an effect, and it cannot read the song.

### Functions

| kind | functions |
|---|---|
| maths | `min max floor round ceil abs sign sqrt sin cos tan exp log log2 pow clamp float32` |
| turns and curves | `sinTurns cosTurns exp2 fastSinTurns roundAway` |
| drive | `saturate softLimit cubicSat` |
| units | `toDb fromDb scaled prewarp` |
| random | `noise(seed)`, `noiseHz(seed, hz)`, `noiseBlock(seed)`, `nextSeed`, `seedNoise` |
| lines | `tap(line, secs)`, `tapSamples`, `cubicTap`, `blockTap`, `write(line, x)`, `delaySamples(line, x, samples)`, `feedbackDelay(line, x, samples, feedback, damping)` |
| followers | `lag(x, amount)`, `follow(x, attackMs, releaseMs)`, `peakHold(x, releaseMs)`, `sampleHold(x, trigger)`, `glide(target, amount)`, `slideKnob(NAME)` |
| filters | `lowpass`, `highpass`, `bandpass`, `allpass`, each `(x, hz, q)`. Also `lowpassWhen(gate, x, hz, q)` and the like, and `svfLow`, `svfBand`, `svfHigh`, `svfNotch`, each `(x, hz, resonance)` |
| oscillators | `phaseHz(hz)`, `phaseFrom(hz, turns)`, `phaseStep(turnsPerSample)`, `blockPhaseHz(hz)`, `syncPhase(beats, freeHz)` |
| the song's clock | `beatPhase(beats)`, `beatCycle(beats)`, `songPhase(beats)` (-1 when stopped), `blockPhase(beats)`, `tickHz(rate)`, `stepMask("x..x", step)` |
| before the body | `mono()`, `softClip(gain, bias, rate)`, `waveFold(gain, bias, rate)` |
| bands | `bands(count, low, high, q, stages)`, `keyBands`, `bandLevels`, `multiplyBands`, `rotateBands`, `mixBands`, `levelled`, `sawPair` |

Rules worth knowing:

- A function that keeps something, such as a filter or `lag`, stands on a line of its own: `let x = lag(left, 0.01)`. A tap may also be part of a longer formula.
- Each line is written once a sample, outside any `if`.
- There are 16 filters at most, with a Q from 0.1 to 128.
- A clock counts at least a sixteenth of a beat. `delaySamples` and `feedbackDelay` use the first four lines.

An error names the line. The usual one for a large effect is `OVER BUDGET`, with the price.

The library `effects` turns knobs by name: `turn("TIME", 60)` sets a knob of an effect on the track shown, 0 to 100, and `turn_on` names the track and the insert. The machine's own effects, in `ui/spl/effects/`, are all blocks like these or graphs.

Tested by `tests/spl-lang.test.mjs`, `tests/micro.test.mjs` and `tests/commands/design.js`.

### 74.1 A part at a higher rate: `oversample`

Strong distortion can create frequencies above half the sample rate. Those frequencies fold back into the audible range as aliasing. Run the nonlinear section at two, four or eight times the sample rate to reduce it.

```spl
effect "BITE"
  knob DRIVE = 40
  oversample 4
    left = saturate(left * (1 + DRIVE * 12)) * 0.6
    right = saturate(right * (1 + DRIVE * 12)) * 0.6
  end
end
```

What is inside costs 2, 4 or 8 times as much, and the trip up and down has its own price ([section 75](#75-rates-steep-filters-the-sound-field-and-look-ahead)). A `state` for the part goes on its first lines. `sr` is the higher rate there.

Lines, the song's clocks, `glide`, `slideKnob`, `noiseHz` and `noiseBlock` stay outside. Filters, `lag`, `follow` and `phaseHz` work inside.

A signal that goes up and comes back is a few samples late: 3.16 at x2, 4.74 at x4 and 5.53 at x8. The block adds up the trips and tells the engine, so the other tracks wait. `softClip` and `waveFold` do not count theirs.

### 74.2 A function owns its state

Each call site gets its own `state` or delay `line`. Each iteration of `repeat` also gets independent storage. This lets you reuse a filter without mixing its history across channels.

```spl
effect "TWO STAGES"
  knob TONE = 40
  def stage(x, amount)
    state low = 0
    low = low + (x - low) * amount
    return low
  end
  let k = 0.02 + TONE * 0.5
  for x in stereo
    let y = x
    repeat 2
      y = stage(y, k)
    end
    x = y
  end
end
```

This has four one-pole filters: two for each side. The `state` and `line` lines come first in the function, and start at fixed numbers. The filters, `lag`, `follow`, `noise`, `phaseHz` and the delays work in a function the same way. In an `if`, a state moves only when its branch is taken.

### 74.3 The path, drawn

`S88Path` in `ui/os/core/spl-path.js` works out from an effect's script what feeds what: the sound in, the lines and filters it goes through, the knobs on them, and the sound out.

## 75. Rates, steep filters, the sound field and look-ahead

**Rates.** BUP and BDOWN take the instructions between them to another rate and back. The constant picks it, and both must name the same one:

| constant | rate | the pair costs | what is inside costs |
|---|---|---|---|
| 0 | x2 | 12 each | 2 times |
| 1 | x4 | 36 each | 4 times |
| 2 | x8 | 84 each | 8 times |
| 3 | /2 | 12 each | half |
| 4 | /4 | 18 each | a quarter |

Rates 1 to 4 need version 4. Between the pair there can be no line, native block, KEY, clock, bank, spectrum or second UP. A SAMPLE region may sit inside, and its loop is then one sample of the higher rate. Several signals can go up side by side and come down together. On DESIGN the UP node's RATE picks the rate and its DOWN follows.

**Nodes.** These compile to several instructions each:

| node | what |
|---|---|
| BUTTER | a Butterworth filter of order 1 to 8, 3 dB down at HZ. HIGH 1 makes it a high-pass |
| ELLIPTIC | a steeper filter of order 2 to 8, with RIPPLE dB in the pass band and STOP dB down beyond it. HIGH 1 makes it a high-pass |
| XOVER | splits into LOW and HIGH, which add back flat. SLOPE 0 is 12 dB an octave, 1 is 24, 2 is 48 |
| ENCODE | places a sound in a field around you, by AZ and EL |
| ROTATE | turns the field, by YAW and TILT |
| DECODE | makes stereo of it, as two microphones WIDTH apart. SHAPE 0 is a figure of eight, 1 hears all round |

An ELLIPTIC asked for too much says `TOO SHARP: LESS ORDER, RIPPLE OR STOP`.

Steep Band uses these filter nodes, Bass Split uses a crossover and Orbit uses the spatial nodes. For related designs, see the [effect labs](../EFFECT-LABS.md).

**Look-ahead.** A program that delays its track on purpose says so in `late`: a fixed number of samples, up to 256, or a knob's range in ms, up to 50. The engine then holds the other tracks back to match ([section 69](mix.md#69-delay-compensation)). [Look Comp](../../ui/micro/look-comp.json) hears the loud part before it arrives and has the gain down in time. In a block, `lookahead` writes this for you.

**Presets of the library's inserts.** Presets for the inserts told in [section 71](mix.md#71-the-effects-library) are in `ui/spl/presets/inserts/inserts.spl`. An insert's `gain`, -24 to 24 dB, trims these inserts so that each preset is as loud as the sound going in. `s88level inserts --write` measures the trims into `tools/levels.json`, and `--check` checks them (`tools/level_presets.cpp`).

Tested by `tests/s88micro.cpp`, `tests/microops.test.mjs`, `tests/micro.test.mjs` and, for the delay, `tests/s88pdc.cpp`.

### 49.13 At rest

A silent insert can skip work when it has no audible tail. [MicroRest.cpp](../../src/stellate88/MicroRest.cpp) answers two questions. Could this program ever sleep? Is it safe to sleep now? Both answers depend on its instructions.

**Whether it may.** Suppose silence goes in, and everything that remembers the sound (filters, delay lines, envelopes, spectra) is zero. Follow every value through the program. A sum is zero when both sides are. A product is zero when either side is. An oscillator, a noise, a clock and a constant never are. Go round until nothing changes. If both outputs are zero whatever the clocks do, the program may rest. So a tremolo may, since its LFO only multiplies the sound, and a generator may not. A KEY that only turns the sound down does not matter. One that could be heard has to be silent too.

Some programs have a constant in them that they take out again, as a fuzz with a bias does. Where only constants reach the output, and no clock, noise or KEY, the program may rest once everything in it stands still. That is checked one sample apart and a fiftieth of a second apart, with silence coming out.

**Whether it can now.** After a tenth of a second of silence going in (under -180 dB), the machine looks at the memory the rule supposed zero, fifty times a second. Everything has to be under -180 dB, each delay line from end to end, and what came out since the last look under -140 dB. An echo still turning or a string still ringing keeps its program awake for as long as it lasts.

**Asleep.** Only what goes on by itself runs: an LFO's phase, a drift, a smoothed knob. Of the 439 instructions of [Magnetic Tape](../../ui/micro/magnetic-tape.json), 29 do. When those stand still too, nothing runs until something the program is told changes: a knob, the tempo, the note.

**Waking.** The block that brings a sound in is run by the whole program, from its first sample. The registers are the same ones, asleep or awake, so nothing has to be brought up to date. What comes out is what would have come out had it never slept, to within the silence it was allowed to drop: under -130 dB for every factory effect.

These programs never rest:

- One with a noise or an oscillator of its own that is heard: [Tape](../../ui/micro/tape.json), [VHS](../../ui/micro/vhs.json), [Lo-Fi](../../ui/micro/lo-fi.json), [Vinyl](../../ui/micro/vinyl.json). The rule holds for any knobs, so a hiss turned down to 0 still counts.
- [Thick Bass](../../ui/micro/thick-bass.json), whose hiss follows a level the rule cannot show to be zero.
- One with a NATIVE block in it.
- One that is making a sound: a filter that rings by itself, a constant left in the output.
- One being watched for its gain reduction, for as long as it is watched.

A voice's program is not an insert's, and ends with its note. A rack used as an effect does not rest yet.

The command `microRest` says what the rule found for a program. Tested by `tests/spl-rest.test.mjs`.
