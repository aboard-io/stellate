# The racks library

<!-- reference -->

THE RACKS (roadmap 6): a modular synth as an SPL program. A rack is a VOICE design (spec 49), played LIVE (spec 52):.

```text
use "racks"
```

Table: Functions of racks

| Function | What it does |
| --- | --- |
| [`rack`](#rack) | A new rack: a VOICE design called NAME, empty but for KEYS and OUT. |
| [`row`](#row) | The modules made after this go on the next row of the cabinet. |
| [`style`](#style) | The faceplates' look. |
| [`colourways`](#colourways) | The colourways a style may wear, as data: each a name and its colours (#rgb or #rrggbb). |
| [`patch`](#patch) | A cable, from an output jack to an input jack. |
| [`play`](#play) | The rack on the shown track: printed into a wavetable set, operator A a TABLE playing it LIVE, the operator's own envelope held open (HOLD ms after the key lifts) so the rack's envelopes are what is heard. |
| [`module`](#module) | A module begun: its name on the faceplate, the start of its nodes' names, its column on the board. |
| [`role`](#role) | The next module's role, for its faceplate (see style). |
| [`node`](#node) | A node of module M: PART its name inside (the node is "vco1.saw"), TYPE its kind; INS and OUTS its sockets that are jacks, KNOBS its settings that are knobs ({hz: "FM", depth: "LEVEL"}: a socket and its name on the faceplate). |
| [`formula`](#formula) | A formula node (EXPR): F over A and B. |
| [`set`](#set) |  |
| [`wire`](#wire) |  |
| [`jack`](#jack) |  |
| [`panel`](#panel) | ---- the panel: the voice's four knobs as jacks. |
| [`vco`](#vco) | VCO: an oscillator locked to the key: its own band-limited saw, pulse and triangle at the note (HZ 1), hard-synced to the key's phase (each cycle started where KEYS' PHASE starts one, so the operator's phase modulation and feedback move it too). |
| [`vco_free`](#vco-free) | VCO, free: an oscillator of its own, TUNE times the key (1.005 beats against a locked one; 2 an octave up; 0.5 one down), wandering a few cents as an old one does (a DRIFT on its pitch, its own in each voice). |
| [`vcf`](#vcf) | VCF: the ladder, four poles, its cutoff a harmonic's number. |
| [`env`](#env) | ENV: the key's envelope. |
| [`vca`](#vca) | VCA: the signal times its cv. |
| [`mixer`](#mixer) | MIXER: three signals, a level each. |
| [`noise`](#noise) | NOISE: white noise. |
| [`lfo`](#lfo) | LFO: a slow sine, RATE cycles each cycle of the note (0.02: two a second at A2, faster up the keyboard). |
| [`random`](#random) | RANDOM: sample and hold: noise caught eight times a second (a function generator cycling, its clock), each step smoothed over SLEW ms. |
| [`complex`](#complex) | COMPLEX: the complex oscillator: a sine whose phase a second oscillator pushes (a band-limited triangle at RATIO times the key, INDEX deep). |
| [`folder`](#folder) | FOLDER: the wavefolder: past FOLD 0.25 the signal's peaks fold back on themselves, new harmonics each turn (averaged over each sample's travel, so it does not alias). |
| [`lpg`](#lpg) | LPG: the low-pass gate: one cv opens a filter and a VCA together, through the lamp and its cell (an LPG block on the level alone: up in LAG ms, down slowly, slower near the bottom), the level opening a ladder. |
| [`func`](#func) | FUNCTION: a function generator fired by the key: up over RISE ms, down over FALL ms, then at rest; as high as the key was struck (VELOCITY). |

## rack

```text
rack(name)
```

A new rack: a VOICE design called NAME, empty but for KEYS and OUT. Its map carries where the next module goes.

Table: Parameters of rack

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## row

```text
row(r)
```

The modules made after this go on the next row of the cabinet. A rack that never says a row has its modules wrapped to the width of the view; one that does is drawn row by row, as the cabinet is built, and scrolls sideways.

Table: Parameters of row

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |

## style

```text
style(r, name)
```

The faceplates' look. STYLE "east" draws black panels with white legends, silver-capped knobs on black skirts and silver quarter-inch jacks; "west" cream panels with dark blue legends, knob caps coloured by their job and banana jacks coloured by what they carry; "" the plain grey of the first racks. Each module names its ROLE (osc, filter, env, vca, mix, mod, noise, util), and the rack view puts a stripe of its colour under the module's name, so a cable can be followed from a source to what it shapes. The style's colourways (below) go with the rack: the first is worn, and the rack view's bar picks another.

Table: Parameters of style

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## colourways

```text
colourways(name)
```

The colourways a style may wear, as data: each a name and its colours (#rgb or #rrggbb). PLATE the panel, INK its lettering, HEAD the band its name is on, RAIL the rails, OUT the plate behind the outputs (OUTINK their names). KNOB silver (a silver cap, CAP, on a black SKIRT with a POINTER line; a switch a chicken-head) or caps (a cap coloured by the knob's job: PITCH and frequency, TIMBRE and modulation depth, TIME, LEVEL). JACK ring (a quarter-inch jack, its RING silver) or banana (CV, PULSE coloured; AUDIO a small black jack).

Table: Parameters of colourways

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## patch

```text
patch(a, b)
```

A cable, from an output jack to an input jack.

Table: Parameters of patch

| Parameter | Type | Description |
| --- | --- | --- |
| `a` |  |  |
| `b` |  |  |

## play

```text
play(r, hold)
```

The rack on the shown track: printed into a wavetable set, operator A a TABLE playing it LIVE, the operator's own envelope held open (HOLD ms after the key lifts) so the rack's envelopes are what is heard.

Table: Parameters of play

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `hold` |  |  |

## module

```text
module(r, name)
```

A module begun: its name on the faceplate, the start of its nodes' names, its column on the board.

Table: Parameters of module

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## role

```text
role(r, name)
```

The next module's role, for its faceplate (see style).

Table: Parameters of role

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## node

```text
node(m, part, kind, ins, outs, knobs)
```

A node of module M: PART its name inside (the node is "vco1.saw"), TYPE its kind; INS and OUTS its sockets that are jacks, KNOBS its settings that are knobs ({hz: "FM", depth: "LEVEL"}: a socket and its name on the faceplate).

Table: Parameters of node

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `kind` |  |  |
| `ins` |  |  |
| `outs` |  |  |
| `knobs` |  |  |

## formula

```text
formula(m, part, f, outs)
```

A formula node (EXPR): F over A and B.

Table: Parameters of formula

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `f` |  |  |
| `outs` |  |  |

## set

```text
set(id, name, value)
```

Table: Parameters of set

| Parameter | Type | Description |
| --- | --- | --- |
| `id` |  |  |
| `name` |  |  |
| `value` |  |  |

## wire

```text
wire(from, to, port)
```

Table: Parameters of wire

| Parameter | Type | Description |
| --- | --- | --- |
| `from` |  |  |
| `to` |  |  |
| `port` |  |  |

## jack

```text
jack(id, port)
```

Table: Parameters of jack

| Parameter | Type | Description |
| --- | --- | --- |
| `id` |  |  |
| `port` |  |  |

## panel

```text
panel(r, names, start)
```

---- the panel: the voice's four knobs as jacks. SHAPE is the operator's (its table position: its modulation and its lanes move it while the note sounds); the other three are the design's settings. NAMES: up to four names, START: where knobs 2 to 4 sit (0 to 100). Jacks: k1 k2 k3 k4, each 0 to 1.

Table: Parameters of panel

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `names` |  |  |
| `start` |  |  |

## vco

```text
vco(r, name)
```

VCO: an oscillator locked to the key: its own band-limited saw, pulse and triangle at the note (HZ 1), hard-synced to the key's phase (each cycle started where KEYS' PHASE starts one, so the operator's phase modulation and feedback move it too). Jacks: key (in), pwm (in: the pulse's width moved); saw, pulse, tri, sine (the key's phase as a sine). Knobs: WIDTH.

Table: Parameters of vco

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## vco_free

```text
vco_free(r, name, tune)
```

VCO, free: an oscillator of its own, TUNE times the key (1.005 beats against a locked one; 2 an octave up; 0.5 one down), wandering a few cents as an old one does (a DRIFT on its pitch, its own in each voice). Its pulse is its triangle driven square, EDGE how hard. Jacks: saw, pulse, sine. Knobs: TUNE, EDGE.

Table: Parameters of vco_free

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `tune` |  |  |

## vcf

```text
vcf(r, name)
```

VCF: the ladder, four poles, its cutoff a harmonic's number. Jacks: input, cv (the envelope's), mod (a second control); out. Knobs: CUTOFF, ENV (harmonics a unit of cv), MOD, RES (1 it sings).

Table: Parameters of vcf

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## env

```text
env(r, name, attack, decay, sustain)
```

ENV: the key's envelope. While the key is held: up over ATTACK ms, down over DECAY ms to SUSTAIN (0 to 1), held there; let go, down to 0 over RELEASE ms. RELEASE starts as long as DECAY (as some old ones had it, one knob for both) and is a knob of its own (spec 49.2). Two function generators on the GATE: one held while the key is (up over ATTACK, let go down over RELEASE), one fired as it goes down (the fall over DECAY to SUSTAIN). Jacks: out. Knobs: ATTACK, DECAY, SUSTAIN, RELEASE.

Table: Parameters of env

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `attack` |  |  |
| `decay` |  |  |
| `sustain` |  |  |

## vca

```text
vca(r, name)
```

VCA: the signal times its cv. Jacks: input, cv; out. Knobs: LEVEL.

Table: Parameters of vca

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## mixer

```text
mixer(r, name)
```

MIXER: three signals, a level each. Jacks: in1, in2, in3; out. Knobs: LEVEL 1, LEVEL 2, LEVEL 3.

Table: Parameters of mixer

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## noise

```text
noise(r, name)
```

NOISE: white noise. Jacks: out. Knobs: LEVEL.

Table: Parameters of noise

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## lfo

```text
lfo(r, name, rate, depth)
```

LFO: a slow sine, RATE cycles each cycle of the note (0.02: two a second at A2, faster up the keyboard). Jacks: out. Knobs: RATE, DEPTH.

Table: Parameters of lfo

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `rate` |  |  |
| `depth` |  |  |

## random

```text
random(r, name, slew, depth)
```

RANDOM: sample and hold: noise caught eight times a second (a function generator cycling, its clock), each step smoothed over SLEW ms. Jacks: out. Knobs: SLEW, DEPTH.

Table: Parameters of random

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `slew` |  |  |
| `depth` |  |  |

## complex

```text
complex(r, name)
```

COMPLEX: the complex oscillator: a sine whose phase a second oscillator pushes (a band-limited triangle at RATIO times the key, INDEX deep). Jacks: key (in), fm (in: the index moved); out, mod (the triangle alone). Knobs: RATIO, INDEX.

Table: Parameters of complex

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## folder

```text
folder(r, name)
```

FOLDER: the wavefolder: past FOLD 0.25 the signal's peaks fold back on themselves, new harmonics each turn (averaged over each sample's travel, so it does not alias). Jacks: input, cv (more fold); out. Knobs: FOLD, DEPTH (fold a unit of cv).

Table: Parameters of folder

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## lpg

```text
lpg(r, name)
```

LPG: the low-pass gate: one cv opens a filter and a VCA together, through the lamp and its cell (an LPG block on the level alone: up in LAG ms, down slowly, slower near the bottom), the level opening a ladder. Jacks: input, cv; out. Knobs: LAG (ms), RANGE (harmonics a unit of level), OFFSET, RES.

Table: Parameters of lpg

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## func

```text
func(r, name, rise, fall)
```

FUNCTION: a function generator fired by the key: up over RISE ms, down over FALL ms, then at rest; as high as the key was struck (VELOCITY). Jacks: out. Knobs: RISE, FALL.

Table: Parameters of func

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `rise` |  |  |
| `fall` |  |  |
