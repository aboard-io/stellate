# Design commands

<!-- reference -->

The `design` commands make instruments, sound effects, pictures, wipes and pattern changes from small parts joined by cables. A finished design belongs to the song.

A design is a board of **nodes**. Each node does one thing, such as a filter or a sum, and has inputs and outputs that are counted from 0. A **cable** carries a signal from an output to an input. There are five kinds of design, each made with its own design tool: 1 video effect, 2 music effect, 3 mangler, 4 wipe and 5 voice. Tool 0 designs genres, which [has its own page](cmd-design-genre.md), and tool 6 is the script editor. Make a design with `design.new`, or take a ready-made one with `design.open`; the other commands then change the design that is open. A song holds up to 64 designs, counted from 0.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`design.add`](#design-add) | Adds a node to the open design and selects it. |
| [`design.block.add`](#design-block-add) | Adds a saved block to the open design as one node. |
| [`design.block.remove`](#design-block-remove) | Deletes a block from this computer. |
| [`design.block.save`](#design-block-save) | Keeps the open sound design on this computer as a block, which other designs can use as one node. |
| [`design.case`](#design-case) | Puts the open rack in a Eurorack case. |
| [`design.control`](#design-control) | Describes a knob as the panel of the design shows it: its label, its group, its range and its unit. |
| [`design.cube`](#design-cube) | Gives the rack eight patches, one at each corner of a cube. |
| [`design.dial`](#design-dial) | Sets how a knob of a module looks and reads: its unit, its range and its cap. |
| [`design.dsp`](#design-dsp) | Makes a music effect from a list of nodes and a list of cables, all at once. |
| [`design.edit`](#design-edit) | Opens the design page on a design of the song, with the tool it was made with. |
| [`design.formula`](#design-formula) | Sets the sum that an EXPR node works out. |
| [`design.hear`](#design-hear) | Plays the open design. |
| [`design.hearOn`](#design-hearon) | Plays the open design again after each change to a knob or a cable, or stops doing so. |
| [`design.instrument`](#design-instrument) | Gives an operator an instrument that a script has built from parts: a bow and a plate, a reed and a tube. |
| [`design.juice`](#design-juice) | Sets how much of a real circuit's behavior a rack's sound has: parts that warm, sag and wander. |
| [`design.knob`](#design-knob) | Names a knob of the open design. |
| [`design.link`](#design-link) | Joins a line of one cabinet to the same line of the cabinet under it, or parts the two. |
| [`design.look`](#design-look) | Gives the rack of the open design a set of colors that it can wear. |
| [`design.matrix`](#design-matrix) | Gives the rack matrix lines: ten above each row of modules for sound, and ten below for control. |
| [`design.model`](#design-model) | Adds a module that is one of the models of the engine, such as a bow, a string or a whole NEURON sound. |
| [`design.module`](#design-module) | Adds a module from a library to the rack of the open voice design. |
| [`design.move`](#design-move) | Moves a node to another place on the board. |
| [`design.net`](#design-net) | Gives the selected operator a patch of units, cables and joints, and makes it a NET operator. |
| [`design.new`](#design-new) | Makes a design of the chosen tool and opens it. |
| [`design.open`](#design-open) | Copies a ready-made design into the song and opens it. |
| [`design.own`](#design-own) | Keeps the script of a module of your own with the rack, so that ADD MODULE offers it and the song carries it. |
| [`design.palette`](#design-palette) | Chooses the colors that a picture design draws in. |
| [`design.param`](#design-param) | Sets one of a node's own numbers. |
| [`design.pixel`](#design-pixel) | Makes a picture design from a list of nodes. |
| [`design.place`](#design-place) | Sets where a module stands in the case, and what it needs of room and current. |
| [`design.preview`](#design-preview) | Plays a test sound through a music effect that is written in SPL, before the effect goes on a track. |
| [`design.prog`](#design-prog) | Opens another design of the song, for the other commands to change. |
| [`design.program`](#design-program) | Adds a music effect that a script has already compiled to the instructions of the effect chip. |
| [`design.remove`](#design-remove) | Deletes the open design. |
| [`design.removeNode`](#design-removenode) | Deletes a node and its cables. |
| [`design.rename`](#design-rename) | Names the open design. |
| [`design.ride`](#design-ride) | Gives a knob one of the twelve places that lanes, LFOs and MIDI knobs can move, RACK 1 to RACK 12. |
| [`design.script`](#design-script) | Copies the open design as a script into the script editor and opens the editor. |
| [`design.select`](#design-select) | Selects a node, so that the design page shows its settings. |
| [`design.setting`](#design-setting) | Sets where a knob of a voice design stands. |
| [`design.side`](#design-side) | Sets where a jack has its slider in a rack of matrix lines. |
| [`design.signal`](#design-signal) | Repeats the test sound of an effect or a voice through the chip, or stops it. |
| [`design.slider`](#design-slider) | Moves the slider of a jack to a line. |
| [`design.source`](#design-source) | Stores a script with the open design, as its text. |
| [`design.studio`](#design-studio) | Adds a tool from one of the studios to the song as a music effect, and opens it. |
| [`design.studioPiece`](#design-studiopiece) | Loads a piece from one of the studios into the script editor. |
| [`design.text`](#design-text) | Makes the open design from its script. |
| [`design.textDraft`](#design-textdraft) | Changes the script of the open design without applying it. |
| [`design.textRevert`](#design-textrevert) | Throws away the changes to the script that were not applied. |
| [`design.tool`](#design-tool) | Chooses the design tool, and so the kind of design that `design.new` makes. |
| [`design.unwire`](#design-unwire) | Pulls the cable out of an input. |
| [`design.use`](#design-use) | Puts the open design to work in the song. |
| [`design.whole`](#design-whole) | Makes the open sound design one [whole instrument](../racks.md#whole-instruments): one module with its own face and a few jacks, whose parts are inside it. |
| [`design.wire`](#design-wire) | Joins an output of one node to an input of another with a cable. |

## design.add

```text
design.add type=TEXT [x=WHOLE] [y=WHOLE] [id=TEXT] [module=TEXT] [inputs=MAP|TEXT] [outputs=MAP|TEXT] [knobs=MAP|TEXT] [face=TEXT] [row=WHOLE] [unit=TEXT] [port=TEXT] [config=MAP]
```

Adds a node to the open design and selects it.

Table: Arguments of design.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `type` | string | Yes |  |  | The type of node, such as "LOWPASS", "DELAY", "LFO", "MIX" or "EXPR" in a sound design. Pictures and manglers have types of their own. |
| `x` | whole number | No | 0 to 2000 |  | The place from the left edge of the board. Left out, near the middle. |
| `y` | whole number | No | 0 to 2000 |  | The place from the top edge of the board. Left out, near the middle. |
| `id` | string | No |  |  | A name for the node, up to 24 letters, digits, dots and underscores. Left out, a name made from its type. |
| `module` | string | No |  |  | The module of the rack that the node belongs to. Up to 16 characters. Left out, a module of its own. |
| `inputs` | map or string | No |  |  | The inputs that show as jacks on the module, a map from each input to the name on its jack, such as `{in: "AUDIO"}`. Left out, none. |
| `outputs` | map or string | No |  |  | The outputs that show as jacks on the module, as a map of the same kind. Left out, none. |
| `knobs` | map or string | No |  |  | The settings that show as knobs on the module, as a map of the same kind. Left out, none. |
| `face` | string | No |  |  | The style in which the rack draws the module, such as "east". Left out, a plain face. |
| `row` | whole number | No |  |  | The row of the rack that the module stands in, up to 32. Left out, the first row. |
| `unit` | string | No |  |  | For a MODEL node: the model it is, such as "bow". |
| `port` | string | No |  |  | For a MODEL IN, MODEL OUT or joint node: which input, output or joint of the model it is, by its name. |
| `config` | map | No |  |  | For a MODEL node: the settings of the model that no knob holds, as a map. |

Needs: an open design with a board. A few ready-made effects are written as a script and have none.

Errors: Refused when the tool has no such type of node.

```spl alone
design.tool value=2
design.new
design.add type="LOWPASS" id="tone" x=130 y=150
```

```result
song.micro[0].graph.nodes length: was 2, now 3
```

See also: [`design.wire`](cmd-design.md#design-wire), [`design.param`](cmd-design.md#design-param), [`design.removeNode`](cmd-design.md#design-removenode), [`design.module`](cmd-design.md#design-module).

## design.block.add

```text
design.block.add name=TEXT [x=WHOLE] [y=WHOLE]
```

Adds a saved block to the open design as one node.

Table: Arguments of design.block.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the block. |
| `x` | whole number | No |  |  | The place from the left edge of the board. Left out, 200. |
| `y` | whole number | No |  |  | The place from the top edge of the board. Left out, below the others. |

Needs: an open voice or music effect with a board.

```spl alone
design.tool value=2
design.new
design.block.save value="PLAIN PATH"
design.block.add name="PLAIN PATH" x=140 y=60
```

```result
song.micro[0].graph.nodes length: was 2, now 3
```

See also: [`design.block.save`](cmd-design.md#design-block-save), [`design.add`](cmd-design.md#design-add).

## design.block.remove

```text
design.block.remove name=TEXT
```

Deletes a block from this computer. Designs that use it keep their copy.

Table: Arguments of design.block.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the block. |

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

```spl alone
design.tool value=2
design.new
design.block.save value="PLAIN PATH"
design.block.remove name="PLAIN PATH"
```

The song does not change.

See also: [`design.block.save`](cmd-design.md#design-block-save).

## design.block.save

```text
design.block.save value=TEXT
```

Keeps the open sound design on this computer as a block, which other designs can use as one node.

Table: Arguments of design.block.save

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name of the block, up to 24 characters. It turns into capitals. |

Needs: an open voice or music effect with a board and no error.

> **Note:** The block is not part of the song, but a design that uses it holds a copy.

```spl alone
design.tool value=2
design.new
design.block.save value="PLAIN PATH"
```

The song does not change.

See also: [`design.block.add`](cmd-design.md#design-block-add), [`design.block.remove`](cmd-design.md#design-block-remove).

## design.case

```text
design.case [rows=WHOLE] [width=WHOLE] [depth=WHOLE] [plus=WHOLE] [minus=WHOLE] [five=WHOLE]
```

Puts the open rack in a Eurorack case. The Studio then draws the case, and counts what its modules need of room and current.

Table: Arguments of design.case

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `rows` | whole number | No | 1 to 6 |  | How many rows the case has. Left out, 2. |
| `width` | whole number | No | 20 to 208 |  | How wide each row is, in HP. Left out, 84. |
| `depth` | whole number | No | 20 to 120 |  | How deep the case is, in millimeters. Left out, 45. |
| `plus` | whole number | No | 0 to 5000 |  | The current that +12 V gives, in milliamperes for each row. Left out, 600. |
| `minus` | whole number | No | 0 to 5000 |  | The current that -12 V gives, in milliamperes for each row. Left out, 600. |
| `five` | whole number | No | 0 to 5000 |  | The current that +5 V gives, in milliamperes for each row. Left out, 300. |

Needs: an open voice design.

```spl alone
design.tool value=5
design.new
design.case rows=1 width=104
```

```result
song.micro[0].graph.case: added a map
song.micro[0].wave.name: was "X", now "VOICE 1"
```

See also: [`design.place`](cmd-design.md#design-place), [`eurorack`](lib-euro.md#eurorack), [Modular racks](../racks.md).

## design.control

```text
design.control knob=WHOLE [start=WHOLE] label=TEXT [group=TEXT] [scale=TEXT] [low=NUMBER] [high=NUMBER] [unit=TEXT] [tip=TEXT]
```

Describes a knob as the panel of the design shows it: its label, its group, its range and its unit. The sound does not change.

Table: Arguments of design.control

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `knob` | whole number | Yes |  |  | The knob, counted from 0. |
| `start` | whole number | No | 0 to 255 |  | Where the knob of a picture design starts. Left out, it stays. Other designs refuse it. |
| `label` | string | Yes |  |  | The label, up to 16 characters. |
| `group` | string | No |  |  | The name of the group the knob stands in. Up to 16 characters. Left out, none. |
| `scale` | string | No |  |  | How the numbers run from `low` to `high`: "linear" evenly, "exp" on a curve for frequencies, "steps" in whole numbers, "powers" in doublings, "choice" or "switch". Left out, "linear". |
| `low` | number | No |  |  | The number shown at the bottom of the knob. Left out, 0. |
| `high` | number | No |  |  | The number shown at the top of the knob. Left out, 100. |
| `unit` | string | No |  |  | The unit shown after the number, such as "Hz", up to 5 characters. Left out, none. |
| `tip` | string | No |  |  | One sentence about what the knob does, up to 140 characters. Left out, none. |

Needs: an open voice, music effect or video effect with a board.

Errors: Refused when `high` is not above `low`, or when an "exp" range starts at 0 or below. A "switch" takes no range and no unit.

```spl alone
design.open tool=5 value=0
design.control knob=0 label="Bend" group="Shape" low=0 high=100 unit="%"
```

```result
song.micro[0].graph.controls: added a map
```

See also: [`design.knob`](cmd-design.md#design-knob), [`design.param`](cmd-design.md#design-param).

## design.cube

```text
design.cube value=MAP|TEXT
```

Gives the rack eight patches, one at each corner of a cube. A point in the cube plays what is between them.

Table: Arguments of design.cube

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map or string | Yes |  |  | A map. **corners** is a list of 8 maps, each with the knobs that differ there, such as `{"tone.amt": 0.5}`. **cords** is a list of 8 lists of cables, **at** is the point from 0 to 1 on each axis, and **path** moves the point. |

Needs: an open voice design.

> **Note:** Corners count from 0. Add 1 for the far end of X, 2 for Y and 4 for Z. A **path** is a map of `corners`, in the order to visit them, and `beats`, how long each step takes.

```spl alone
design.tool value=5
design.new
design.add type="GAIN" id="level" module="LEVEL" knobs={amt: "LEVEL"}
let low = {"level.amt": 0.2}
let high = {"level.amt": 1}
design.cube value={corners: [low, high, low, high, low, high, low, high], at: [0.5, 0, 0]}
```

```result
song.micro[0].graph.cube: added a map
```

See also: [Wave cubes](../cubes.md), [Modular racks](../racks.md), [`cubemix`](lib-euro-cube.md#cubemix).

## design.dial

```text
design.dial id=TEXT name=TEXT [unit=TEXT] [low=NUMBER] [high=NUMBER] [kind=TEXT] [whole=TRUE] [curve=TEXT] [size=TEXT] [cap=TEXT]
```

Sets how a knob of a module looks and reads: its unit, its range and its cap. The setting of the node keeps its value.

Table: Arguments of design.dial

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The node, by its name. |
| `name` | string | Yes |  |  | The setting of the node that the knob turns, such as "amt" or "hz". |
| `unit` | string | No |  |  | What the knob shows: "%", "st", "Hz", "ms", "s", "oct", "x", "beat", "switch" or an empty string. Names with a slash between them, as in "SAW/PULSE", make a switch with those places. |
| `low` | number | No |  |  | The lowest number that the knob shows. |
| `high` | number | No |  |  | The highest number that the knob shows. |
| `kind` | string | No |  |  | "knob" or "slider". |
| `whole` | true or false | No |  |  | Whether it turns in whole numbers. |
| `curve` | string | No |  |  | "lin" for even steps or "log" for a range such as a frequency. |
| `size` | string | No |  |  | "sm", "md" or "lg". |
| `cap` | string | No |  |  | The cap: "skirt", "bar", "dial", "mini", "black", "pale", "red", "orange", "yellow", "green", "navy" or "violet". |

Needs: an open voice design.

> **Note:** **size** and **cap** alone change the look of a knob and leave its range.

```spl alone
design.tool value=5
design.new
design.add type="GAIN" id="level" module="LEVEL" knobs={amt: "LEVEL"}
design.dial id="level" name="amt" unit="%" low=0 high=100 cap="black"
```

```result
song.micro[0].graph.nodes[3].dial: added {"amt":{"unit":"%","low":0,"high":100,"cap":"black"}}
```

See also: [`design.param`](cmd-design.md#design-param), [`dialed`](lib-euro.md#dialed), [`capped`](lib-euro.md#capped).

## design.dsp

```text
design.dsp name=TEXT [about=TEXT] knobs=LIST [defaults=LIST] nodes=LIST wires=LIST
```

Makes a music effect from a list of nodes and a list of cables, all at once.

Table: Arguments of design.dsp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the effect, up to 24 characters. |
| `about` | string | No |  |  | One sentence about what it does. Left out, none. |
| `knobs` | list | Yes |  |  | The names of its knobs, a list of 4 to 16 labels of up to 10 characters. |
| `defaults` | list | No | 0 to 100 |  | A list of where each knob starts. Left out, every knob starts at 50. |
| `nodes` | list | Yes |  |  | A list of nodes. Each is a list of the node's name, its type, its x and its y. A map of settings can follow. |
| `wires` | list | Yes |  |  | A list of cables. Each is a list of a node, its output, a node and its input, by name. |

```spl alone
design.dsp name="DARKER" knobs=["TONE", "K2", "K3", "K4"] nodes=[["in", "IN", 30, 150], ["low", "LOWPASS", 130, 150, {hz: 900}], ["out", "OUT", 240, 150]] wires=[["in", "L", "low", "in"], ["low", "out", "out", "L"], ["low", "out", "out", "R"]]
```

```result
song.micro: added a list of 1
```

See also: [`design.new`](cmd-design.md#design-new), [`design.add`](cmd-design.md#design-add), [`design.wire`](cmd-design.md#design-wire), [`design.use`](cmd-design.md#design-use).

## design.edit

```text
design.edit value=WHOLE
```

Opens the design page on a design of the song, with the tool it was made with.

Table: Arguments of design.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The design, counted from 0. |

```spl alone
design.open tool=2 value=16
design.edit value=0
```

The song does not change.

See also: [`design.prog`](cmd-design.md#design-prog).

## design.formula

```text
design.formula id=TEXT value=TEXT
```

Sets the sum that an EXPR node works out.

Table: Arguments of design.formula

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The node, by its name. |
| `value` | string | Yes |  |  | The formula, up to 200 characters. `A` and `B` are its inputs, and `K1` to `K4` are the knobs of the design. |

Needs: a node of the type "EXPR".

```spl alone
design.tool value=2
design.new
design.add type="EXPR" id="level"
design.formula id="level" value="A * K1"
```

```result
song.micro[0].graph.nodes[2].f: was "A", now "A * K1"
```

See also: [`design.add`](cmd-design.md#design-add), [`design.wire`](cmd-design.md#design-wire).

## design.hear

```text
design.hear [note=WHOLE]
```

Plays the open design. A voice plays one note, and an effect plays a test sound through itself.

Table: Arguments of design.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | No | 24 to 96 |  | The note of a voice, where 60 is middle C. Left out, the last note heard this way, or 48 the first time. |

Needs: an open voice or music effect without an error.

```spl alone
design.open tool=5 value=7
design.hear note=48
```

The song does not change.

See also: [`design.hearOn`](cmd-design.md#design-hearon), [`design.preview`](cmd-design.md#design-preview).

## design.hearOn

```text
design.hearOn
```

Plays the open design again after each change to a knob or a cable, or stops doing so.

```spl alone
design.hearOn
```

The song does not change.

See also: [`design.hear`](cmd-design.md#design-hear).

## design.instrument

```text
design.instrument instrument=MAP [voice=WHOLE]
```

Gives an operator an instrument that a script has built from parts: a bow and a plate, a reed and a tube. The operator then plays by the physics of those parts.

Table: Arguments of design.instrument

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `instrument` | map | Yes |  |  | The instrument, a map made with the `instrument` or the `parts` library. |
| `voice` | whole number | No | 0 to 3 |  | The operator, counted from 0. Left out, the selected operator. |

Needs: a selected synth track.

Errors: Refused with the reason when the parts cannot be built, for example when there are more than 32.

```spl alone
use "parts"
let i = build("BOWED PLATE", [bow({force: 1}), plate({}), air({})])
touch(i, 0.02, 1)
knob(i, "BOW", "How hard the bow presses", "bow.force", 0.6, 1.6)
track.select track=1
design.instrument instrument=i
```

```result
song.tracks[1].patch.ops[0].type: was "TABLE", now "BUILT"
song.tracks[1].patch.ops[0].pos: was 85, now 64
song.tracks[1].patch.ops[0].cons: was 100, now 50
song.tracks[1].patch.ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`design.use`](cmd-design.md#design-use), [`instrument`](lib-instrument.md#instrument), [`part`](lib-instrument.md#part).

## design.juice

```text
design.juice amount=NUMBER
```

Sets how much of a real circuit's behavior a rack's sound has: parts that warm, sag and wander.

Table: Arguments of design.juice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `amount` | number | Yes |  |  | From 0 to 100. A new rack has 50. At 0 the sound is exact. |

```spl alone
design.tool value=2
design.new
design.juice amount=70
```

```result
song.micro[0].graph.juice: added 70
```

See also: [`design.param`](cmd-design.md#design-param).

## design.knob

```text
design.knob knob=WHOLE [start=WHOLE] value=TEXT
```

Names a knob of the open design.

Table: Arguments of design.knob

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `knob` | whole number | Yes |  |  | The knob, counted from 0. |
| `start` | whole number | No | 0 to 127 |  | Where the knob starts in a mangler. Left out, it stays. Other designs leave it unused. |
| `value` | string | Yes |  |  | The name, up to 10 characters. It turns into capitals. |

Needs: an open design with a board.

```spl alone
design.open tool=5 value=0
design.knob knob=0 value="BEND"
```

```result
song.micro[0].knobs[0]: was "SHAPE", now "BEND"
song.micro[0].graph.knobs[0]: was "SHAPE", now "BEND"
song.micro[0].wave.name: was "X", now "SINE"
```

See also: [`design.control`](cmd-design.md#design-control), [`design.setting`](cmd-design.md#design-setting).

## design.link

```text
design.link row=WHOLE side=TEXT line=WHOLE [on=TRUE]
```

Joins a line of one cabinet to the same line of the cabinet under it, or parts the two.

Table: Arguments of design.link

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `row` | whole number | Yes |  |  | The row of the upper cabinet, counted from 0. |
| `side` | string | Yes |  |  | "above" or "below". |
| `line` | whole number | Yes |  |  | The line, counted from 1. |
| `on` | true or false | No |  |  | Whether the two are joined. Left out, they are. |

Needs: a rack with matrix lines.

```spl alone
design.tool value=5
design.new
design.matrix
design.link row=0 side="below" line=3
```

```result
song.micro[0].graph.matrix.links length: was 0, now 1
```

See also: [`design.matrix`](cmd-design.md#design-matrix), [`design.slider`](cmd-design.md#design-slider), [`linked`](lib-matrix.md#linked).

## design.look

```text
design.look name=TEXT style=TEXT value=MAP|TEXT [wear=TRUE]
```

Gives the rack of the open design a set of colors that it can wear.

Table: Arguments of design.look

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the set, up to 12 letters, digits and spaces. |
| `style` | string | Yes |  |  | The style of drawing, in up to 8 small letters, such as "east". |
| `value` | map or string | Yes |  |  | A map of colors, such as `{plate: "#223", ink: "#fff"}`. |
| `wear` | true or false | No |  |  | `true` puts the colors on at once. Left out, `design.rackLook` does it later. |

Needs: an open design with a board.

```spl alone
design.open tool=5 value=0
design.look name="NIGHT" style="east" value={plate: "#223", ink: "#fff"} wear=true
```

```result
song.micro[0].graph.looks: added a list of 1
song.micro[0].graph.look: added "NIGHT"
song.micro[0].wave.name: was "X", now "SINE"
```

## design.matrix

```text
design.matrix
```

Gives the rack matrix lines: ten above each row of modules for sound, and ten below for control. A jack is then joined by moving its slider to a line, and there are no cords.

Needs: an open voice design.

```spl alone
design.tool value=5
design.new
design.matrix
```

```result
song.micro[0].graph.matrix: added {"set":{},"sides":{},"links":[]}
song.micro[0].wave.name: was "X", now "VOICE 1"
```

See also: [`design.side`](cmd-design.md#design-side), [`design.slider`](cmd-design.md#design-slider), [`design.link`](cmd-design.md#design-link), [`matrixrack`](lib-matrix.md#matrixrack).

## design.model

```text
design.model unit=TEXT module=TEXT id=TEXT [patch=WHOLE] [config=MAP] [x=WHOLE] [y=WHOLE] [face=TEXT] [row=WHOLE]
```

Adds a module that is one of the models of the engine, such as a bow, a string or a whole NEURON sound. It gets a knob and a jack for each input of the model.

Table: Arguments of design.model

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `unit` | string | Yes |  |  | The model, by its name, such as "bow", "string" or "body". An effect is `fx:` and its name, as in "fx:HALL". |
| `module` | string | Yes |  |  | The name on the faceplate. |
| `id` | string | Yes |  |  | What the names of its nodes start with. Up to 16 letters, digits and underscores. |
| `patch` | whole number | No |  |  | For the unit "nest": which NEURON sound of the library it is, counted from 0. For an effect with modes: which mode. |
| `config` | map | No |  |  | The settings of the model that no knob holds, as a map. |
| `x` | whole number | No |  |  | The place from the left edge of the board, from 0 to 2000. |
| `y` | whole number | No |  |  | The place from the top edge of the board, from 0 to 2000. |
| `face` | string | No |  |  | The style in which the rack draws the module. |
| `row` | whole number | No |  |  | The row of the rack that the module stands in, counted from 0. |

Needs: an open voice design.

> **Note:** The name of a node is that of the module, a dot, and the part, as in `bow.i_force`. A part starts with `i_` for an input, `o_` for an output, and `j_` or `k_` for a joint.

```spl alone
design.tool value=5
design.new
design.case rows=1 width=84
design.model unit="bow" module="BOW" id="bow"
```

```result
song.micro[0].graph.nodes length: was 3, now 13
song.micro[0].juice: added 50
```

See also: [`model`](lib-euro-units.md#model), [Modular racks](../racks.md), [Models of instruments](../models.md).

## design.module

```text
design.module library=TEXT function=TEXT
```

Adds a module from a library to the rack of the open voice design. A second module of the same kind gets a number after its name.

Table: Arguments of design.module

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `library` | string | Yes |  |  | The library, such as "east". |
| `function` | string | Yes |  |  | The function of that library that makes the module, such as "oscillator". |

Needs: an open voice design.

```spl alone
design.open tool=5 value=0
design.module library="east" function="oscillator"
```

```result
song.micro[0].graph.nodes length: was 3, now 12
song.micro[0].graph.wires length: was 2, now 10
song.micro[0].wave.name: was "X", now "SINE"
song.micro[0].juice: added 50
```

See also: [`design.wire`](cmd-design.md#design-wire).

## design.move

```text
design.move id=TEXT x=WHOLE y=WHOLE
```

Moves a node to another place on the board. The sound stays the same.

Table: Arguments of design.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The node, by its name. |
| `x` | whole number | Yes |  |  | The place from the left edge of the board, from 0 to 2000. |
| `y` | whole number | Yes |  |  | The place from the top edge of the board, from 0 to 2000. |

```spl alone
design.tool value=2
design.new
design.add type="LOWPASS" id="tone"
design.move id="tone" x=140 y=60
```

```result
song.micro[0].graph.nodes[2].x: was 240, now 140
song.micro[0].graph.nodes[2].y: was 120, now 60
```

See also: [`design.add`](cmd-design.md#design-add), [`design.select`](cmd-design.md#design-select).

## design.net

```text
design.net net=MAP [voice=WHOLE]
```

Gives the selected operator a patch of units, cables and joints, and makes it a NET operator.

Table: Arguments of design.net

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `net` | map | Yes |  |  | The patch, a map with the lists `slots`, `cables` and `joints`. |
| `voice` | whole number | No |  |  | The operator, counted from 0. Without it, the selected operator. |

> **Note:** For a patch to start from, use `net={v: 2, slots: [{unit: "shout"}, {unit: "string"}], joints: [["shout.mouth", "string.contact", "turn"]]}`.

This command has no example here. The sound engine has to check the patch, so it runs only in the program.

See also: [`NET`](ref-operators.md#net), [`design.module`](cmd-design.md#design-module).

## design.new

```text
design.new [factory=WHOLE]
```

Makes a design of the chosen tool and opens it. A music effect starts with its input joined to its output, and a voice starts with a sine wave.

Table: Arguments of design.new

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `factory` | whole number | No |  |  | For the mangler, 0 makes a design that changes notes and 1 makes one that writes them. For any other tool, the number of a ready-made music effect to copy, from 0 to 16. Left out, a plain start. |

Needs: fewer than 64 designs in the song.

```spl alone
design.tool value=2
design.new
```

```result
song.micro: added a list of 1
```

See also: [`design.open`](cmd-design.md#design-open), [`design.tool`](cmd-design.md#design-tool), [`design.add`](cmd-design.md#design-add), [`design.wire`](cmd-design.md#design-wire).

## design.open

```text
design.open value=WHOLE [tool=WHOLE]
```

Copies a ready-made design into the song and opens it. The copy can be changed freely.

Table: Arguments of design.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The design, counted from 0 in the menu of the tool. Voices run from 0 SINE and 1 SAW to 7 ORGAN. Music effects begin with 0 TRANCE GATE, 1 CHOPPER and 2 FILTER. |
| `tool` | whole number | No |  |  | 1 video effect, 2 music effect, 3 mangler, 4 wipe or 5 voice. Left out, the chosen tool. |

Needs: fewer than 64 designs in the song.

Errors: A number past the last design opens the last one.

```spl alone
design.open tool=2 value=34
```

```result
song.micro: added a list of 1
```

See also: [`design.new`](cmd-design.md#design-new), [`design.use`](cmd-design.md#design-use), [`design.text`](cmd-design.md#design-text).

## design.own

```text
design.own value=TEXT
```

Keeps the script of a module of your own with the rack, so that ADD MODULE offers it and the song carries it.

Table: Arguments of design.own

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The script, up to 20000 characters. A line `# @module NAME` stands over `def name(r, name)`, the function that makes the module. |

Needs: a voice design with a case.

```spl alone
design.tool value=5
design.new
design.case rows=1 width=84
design.own value="# @module BUZZ\ndef buzz(r, name)\n  let m = module(r, name)\n  return m\nend"
```

```result
song.micro[0].graph.case.own: added a map
```

See also: [`design.case`](cmd-design.md#design-case), [`module`](lib-racks.md#module), [`unit`](lib-euro.md#unit).

## design.palette

```text
design.palette value=WHOLE
```

Chooses the colors that a picture design draws in.

Table: Arguments of design.palette

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 OWN, 1 FIRE, 2 ICE, 3 ACID, 4 MONO, 5 SUNSET, 6 RAINBOW, 7 MIAMI or 8 EARTH. |

Needs: an open design that draws a picture of its own. A design that changes a picture has no palette.

```spl alone
design.open tool=1 value=2
design.palette value=5
```

```result
song.micro[0].graph.pal: was 0, now 5
song.micro[0].pal: was 0, now 5
```

See also: [`design.pixel`](cmd-design.md#design-pixel), [`vid.prog`](cmd-video.md#vid-prog).

## design.param

```text
design.param id=TEXT name=TEXT value=NUMBER
```

Sets one of a node's own numbers.

Table: Arguments of design.param

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The node, by its name. |
| `name` | string | Yes |  |  | The setting, such as "hz" and "q" of a LOWPASS, "secs" of a DELAY or "depth" of an LFO. |
| `value` | number | Yes |  |  | The number. Its range depends on the setting: "hz" of a LOWPASS runs from 10 to 20000. |

Errors: Refused when the node has no such setting.

```spl alone
design.tool value=2
design.new
design.add type="LOWPASS" id="tone"
design.param id="tone" name="hz" value=900
```

```result
song.micro[0].graph.nodes[2].p.hz: added 900
```

See also: [`design.add`](cmd-design.md#design-add), [`design.select`](cmd-design.md#design-select), [`design.knob`](cmd-design.md#design-knob).

## design.pixel

```text
design.pixel name=TEXT nodes=LIST [palette=WHOLE|TEXT] [black=TRUE] [knobs=LIST] [wipe=TRUE]
```

Makes a picture design from a list of nodes. The program works out the color of each point of the picture.

Table: Arguments of design.pixel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the design. |
| `nodes` | list | Yes |  |  | A list of nodes. Each is a list of the node's name, its type, its x and its y, then a map of its inputs. An input names another node or holds a number. |
| `palette` | whole number or string | No |  |  | The palette by name or number, as in `design.palette`. Left out, OWN. |
| `black` | true or false | No |  |  | `true` keeps color 0 black. Left out, the palette decides. |
| `knobs` | list | No |  |  | The names of its knobs, a list of up to eight. |
| `wipe` | true or false | No |  |  | `true` makes a wipe and not a picture. Left out, a picture. |

```spl alone
design.pixel name="WEAVE" palette="ICE" nodes=[["x", "X", 30, 30], ["y", "Y", 30, 90], ["mix", "XOR", 95, 60, {a: "x", b: "y"}], ["out", "OUT", 160, 60, {v: "mix"}]]
```

```result
song.micro: added a list of 1
```

See also: [`design.palette`](cmd-design.md#design-palette), [`design.new`](cmd-design.md#design-new), [`vid.prog`](cmd-video.md#vid-prog).

## design.place

```text
design.place module=TEXT [row=WHOLE] [x=WHOLE] [depth=WHOLE] [plus=WHOLE] [minus=WHOLE] [five=WHOLE] [group=TEXT] [plate=TEXT]
```

Sets where a module stands in the case, and what it needs of room and current.

Table: Arguments of design.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `module` | string | Yes |  |  | The module, by the name on its faceplate. |
| `row` | whole number | No |  |  | The row, counted from 0 at the top. |
| `x` | whole number | No |  |  | How far it is from the left edge of the case, in HP. |
| `depth` | whole number | No |  |  | How deep the module is, in millimeters. |
| `plus` | whole number | No |  |  | The current it takes from +12 V, in milliamperes. |
| `minus` | whole number | No |  |  | The current it takes from -12 V, in milliamperes. |
| `five` | whole number | No |  |  | The current it takes from +5 V, in milliamperes. |
| `group` | string | No |  |  | The drawer that it is kept in, such as "FILTER". Up to 12 letters. |
| `plate` | string | No |  |  | The color of its panel, such as "#1d2126". |

Needs: a voice design with a case. Without one, the command changes nothing.

```spl alone
design.tool value=5
design.new
design.case rows=1 width=84
design.add type="NOISE" id="tone" module="TONE" outputs={out: "OUT"}
design.place module="TONE" row=0 x=12 depth=30
```

```result
song.micro[0].graph.case.mods.TONE: added {"row":0,"x":12,"depth":30}
```

See also: [`design.case`](cmd-design.md#design-case), [`unit`](lib-euro.md#unit).

## design.preview

```text
design.preview [note=WHOLE] [value=WHOLE] [hit=TRUE] [side=TRUE] [pitch=WHOLE] [hold=WHOLE] [velocity=WHOLE] [dry=TRUE] [band=WHOLE]
```

Plays a test sound through a music effect that is written in SPL, before the effect goes on a track. A knob that is turned at the same time changes the script of the design.

Table: Arguments of design.preview

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | No | 0 to 127 |  | The note of the test sound. Left out, as before. |
| `value` | whole number | No | 0 to 100 |  | Where to turn the knob. |
| `hit` | true or false | No |  |  | `true` sends one short hit. `false` sends a sound that lasts. Left out, the one that suits the effect. |
| `side` | true or false | No |  |  | `true` also feeds the side input of the effect. Left out, as before. |
| `pitch` | whole number | No | 0 to 127 |  | The note of the test sound. Left out, as before. |
| `hold` | whole number | No | 0 to 100 |  | How long the note is held, in percent of the test sound. Left out, as before. |
| `velocity` | whole number | No | 1 to 127 |  | How hard the note is struck. Left out, as before. |
| `dry` | true or false | No |  |  | `true` plays the test sound without the effect, to compare. |
| `band` | whole number | No |  |  | The band of a many-band effect to listen to, counted from 0. Left out, all of them. |

Needs: the test sound of the open effect on the design page.

This command has no example here. The test sound opens only when the design page is drawn, and the machine that made this page has no screen.

See also: [`design.hear`](cmd-design.md#design-hear), [`design.signal`](cmd-design.md#design-signal), [`design.use`](cmd-design.md#design-use).

## design.prog

```text
design.prog value=WHOLE
```

Opens another design of the song, for the other commands to change.

Table: Arguments of design.prog

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The design, counted from 0 in the order they were made. |

Needs: a design in the song.

```spl alone
design.open tool=2 value=16
design.open tool=2 value=32
design.prog value=0
```

The song does not change.

See also: [`design.edit`](cmd-design.md#design-edit), [`design.open`](cmd-design.md#design-open).

## design.program

```text
design.program progression=MAP
```

Adds a music effect that a script has already compiled to the instructions of the effect chip.

Table: Arguments of design.program

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | map | Yes |  |  | The program, a map with `name`, `knobs`, `defaults`, `lines`, `init` and `code`. |

Errors: Refused with the reason when the program does not pass the check of the chip.

> **Note:** An `effect` block in a script makes such a program. Few scripts write one by hand.

```spl alone
design.program progression={mc: 4, name: "HALF", knobs: ["LEVEL", "P2", "P3", "P4"], defaults: [50, 50, 50, 50], lines: [], init: [0, 0, 0, 0, 0, 0, 0, 0], code: []}
```

```result
song.micro: added a list of 1
```

See also: [`design.dsp`](cmd-design.md#design-dsp), [`design.open`](cmd-design.md#design-open).

## design.remove

```text
design.remove
```

Deletes the open design. Tracks, layers and patterns that used it let go of it.

Needs: an open design.

> **Note:** The designs after it move up by one, and what used them follows.

```spl alone
design.open tool=2 value=0
design.remove
```

```result
song.micro length: was 1, now 0
```

See also: [`design.prog`](cmd-design.md#design-prog), [`design.new`](cmd-design.md#design-new).

## design.removeNode

```text
design.removeNode id=TEXT
```

Deletes a node and its cables.

Table: Arguments of design.removeNode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The node, by its name. |

Errors: The input and the output of a design stay: "IN", "OUT" and "MAKE" nodes are refused.

```spl alone
design.tool value=2
design.new
design.add type="LOWPASS" id="tone"
design.removeNode id="tone"
```

```result
song.micro[0].graph.nodes length: was 3, now 2
```

See also: [`design.add`](cmd-design.md#design-add), [`design.unwire`](cmd-design.md#design-unwire).

## design.rename

```text
design.rename [about=TEXT] value=TEXT
```

Names the open design.

Table: Arguments of design.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `about` | string | No |  |  | One sentence about the design, up to 160 characters. It turns into capitals. Left out, the sentence stays. |
| `value` | string | Yes |  |  | The name, up to 24 characters. It turns into capitals. |

Needs: an open design.

```spl alone
design.open tool=5 value=0
design.rename value="NIGHT FLUTE" about="A soft sine for the verse"
```

```result
song.micro[0].name: was "SINE", now "NIGHT FLUTE"
song.micro[0].about: was "Hold a note and listen to a single steady pitch.", now "A SOFT SINE FOR THE VERSE"
```

See also: [`design.new`](cmd-design.md#design-new), [`design.knob`](cmd-design.md#design-knob).

## design.ride

```text
design.ride id=TEXT [name=TEXT]
```

Gives a knob one of the twelve places that lanes, LFOs and MIDI knobs can move, RACK 1 to RACK 12.

Table: Arguments of design.ride

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The node, by its name. |
| `name` | string | No |  |  | The setting of the node that the knob turns. Left out, "v". |

Needs: an open voice design.

Errors: Refused when all twelve are used.

```spl alone
design.tool value=5
design.new
design.add type="GAIN" id="level" module="LEVEL" knobs={amt: "LEVEL"}
design.ride id="level" name="amt"
```

```result
song.micro[0].graph.moves: added a list of 1
```

See also: [`lane.add`](cmd-automation.md#lane-add), [`mod.wire`](cmd-modulation.md#mod-wire), [`design.dial`](cmd-design.md#design-dial).

## design.script

```text
design.script
```

Copies the open design as a script into the script editor and opens the editor.

Needs: an open design that can be shown as SPL.

```spl alone
design.open tool=5 value=0
design.script
```

The song does not change.

See also: [`design.text`](cmd-design.md#design-text), [`design.tool`](cmd-design.md#design-tool).

## design.select

```text
design.select id=TEXT
```

Selects a node, so that the design page shows its settings.

Table: Arguments of design.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The node, by its name. An empty string selects none. |

```spl alone
design.open tool=5 value=0
design.select id="s"
```

The song does not change.

See also: [`design.param`](cmd-design.md#design-param), [`design.move`](cmd-design.md#design-move).

## design.setting

```text
design.setting setting=WHOLE value=WHOLE
```

Sets where a knob of a voice design stands. The first knob is the shape a note starts with, and the other three are built into the wave.

Table: Arguments of design.setting

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `setting` | whole number | Yes | 0 to 3 |  | The knob, counted from 0. |
| `value` | whole number | Yes |  |  | The place of the knob. |

Needs: an open voice design.

```spl alone
design.open tool=5 value=0
design.setting setting=0 value=70
```

```result
song.micro[0].graph.defaults[0]: was 0, now 70
song.micro[0].defaults[0]: was 0, now 70
song.micro[0].wave.name: was "X", now "SINE"
```

See also: [`design.knob`](cmd-design.md#design-knob), [`design.use`](cmd-design.md#design-use).

## design.side

```text
design.side id=TEXT way=TEXT port=WHOLE side=TEXT
```

Sets where a jack has its slider in a rack of matrix lines.

Table: Arguments of design.side

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The node, by its name. |
| `way` | string | Yes |  |  | "in" for an input or "out" for an output. |
| `port` | whole number | Yes |  |  | Which input or output of the node, counted from 0. |
| `side` | string | Yes |  |  | "above" for the lines that carry sound, "below" for the lines that carry control, or "both". |

Needs: an open voice design.

```spl alone
design.tool value=5
design.new
design.matrix
design.add type="NOISE" id="tone" module="TONE" outputs={out: "OUT"}
design.side id="tone" way="out" port=0 side="above"
```

```result
song.micro[0].graph.matrix.sides.out|tone|0: added "a"
```

See also: [`design.matrix`](cmd-design.md#design-matrix), [`design.slider`](cmd-design.md#design-slider), [`out`](lib-matrix.md#out).

## design.signal

```text
design.signal [signal=WHOLE] [sweep=TRUE]
```

Repeats the test sound of an effect or a voice through the chip, or stops it.

Table: Arguments of design.signal

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `signal` | whole number | No | 0 to 127 |  | The note to play. Left out, the test sound as it is. |
| `sweep` | true or false | No |  |  | `true` slides the pitch from low to high. Left out, one pitch. |

Needs: a test sound open on the design page.

This command has no example here. A test sound opens only when the design page is drawn, and the machine that made this page has no screen.

See also: [`design.preview`](cmd-design.md#design-preview), [`design.hear`](cmd-design.md#design-hear).

## design.slider

```text
design.slider id=TEXT way=TEXT port=WHOLE side=TEXT line=WHOLE
```

Moves the slider of a jack to a line. Jacks at the same line are joined.

Table: Arguments of design.slider

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The node, by its name. |
| `way` | string | Yes |  |  | "in" for an input or "out" for an output. |
| `port` | whole number | Yes |  |  | Which input or output of the node, counted from 0. |
| `side` | string | Yes |  |  | "above" or "below". |
| `line` | whole number | Yes |  |  | The line, counted from 1. 0 is off. |

Needs: a rack with matrix lines.

Errors: Refused when the jack has no slider on that side.

```spl alone
design.tool value=5
design.new
design.matrix
design.add type="NOISE" id="tone" module="TONE" outputs={out: "OUT"}
design.side id="tone" way="out" port=0 side="above"
design.slider id="tone" way="out" port=0 side="above" line=1
```

```result
song.micro[0].graph.matrix.set.a|out|tone|0: added 1
```

See also: [`design.side`](cmd-design.md#design-side), [`design.link`](cmd-design.md#design-link), [`sound`](lib-matrix.md#sound).

## design.source

```text
design.source value=TEXT
```

Stores a script with the open design, as its text. The design itself does not change; `design.text` changes both.

Table: Arguments of design.source

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The script, up to 20,000 characters. |

Needs: an open design.

```spl alone
design.open tool=2 value=0
design.source value="# The gate from the second verse"
```

```result
song.micro[0].spl: was "# @title Trance Gate\n# @insert TRANCE GATE\n# @icon..., now "# The gate from the second verse"
```

See also: [`design.text`](cmd-design.md#design-text), [`design.textDraft`](cmd-design.md#design-textdraft).

## design.studio

```text
design.studio [name=TEXT] [card=WHOLE] [tool=WHOLE]
```

Adds a tool from one of the studios to the song as a music effect, and opens it.

Table: Arguments of design.studio

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | No |  |  | The tool: "TAPE LOOP", "WOW AND FLUTTER", "GENERATION LOSS", "OSCILLATOR BANK", "WOBBULATOR", "RING MODULATOR", "OCTAVE FILTERS", "ECHO CHAMBER", "PLATE" or "GRAIN CLOUD". |
| `card` | whole number | No |  |  | The studio, counted from 0: 0 tape, 1 oscillators or 2 grains. It is used when there is no `name`. |
| `tool` | whole number | No |  |  | The tool of that studio, counted from 0. |

```spl alone
design.studio name="TAPE LOOP"
```

```result
song.micro: added a list of 1
```

See also: [`design.studioPiece`](cmd-design.md#design-studiopiece), [`design.use`](cmd-design.md#design-use).

## design.studioPiece

```text
design.studioPiece card=WHOLE piece=WHOLE
```

Loads a piece from one of the studios into the script editor. Running the script builds the piece on an empty song.

Table: Arguments of design.studioPiece

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `card` | whole number | Yes |  |  | The studio, counted from 0: 0 tape, 1 oscillators or 2 grains. |
| `piece` | whole number | Yes |  |  | The piece of that studio, counted from 0. |

```spl alone
design.studioPiece card=0 piece=0
```

The song does not change.

See also: [`design.studio`](cmd-design.md#design-studio), [`design.tool`](cmd-design.md#design-tool).

## design.text

```text
design.text [value=TEXT] [only=TRUE]
```

Makes the open design from its script. On an error the design stays as it was, and the page marks the line.

Table: Arguments of design.text

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The script. Left out, the text that `design.` commands stored. |
| `only` | true or false | No |  |  | `true` accepts only a script of one music effect. Left out, any script that makes a design is taken. |

Needs: an open design that can be shown as SPL.

```spl alone
design.open tool=2 value=0
design.text
```

```result
song.micro[0].ported: removed
```

See also: [`design.textDraft`](cmd-design.md#design-textdraft), [`design.textRevert`](cmd-design.md#design-textrevert), [`design.script`](cmd-design.md#design-script).

## design.textDraft

```text
design.textDraft value=TEXT
```

Changes the script of the open design without applying it. `design.text` makes the design from it.

Table: Arguments of design.textDraft

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The script, up to 20,000 characters. |

Needs: an open design that can be shown as SPL.

```spl alone
design.open tool=5 value=0
design.textDraft value="# A quieter reed"
```

The song does not change.

See also: [`design.text`](cmd-design.md#design-text), [`design.textRevert`](cmd-design.md#design-textrevert).

## design.textRevert

```text
design.textRevert
```

Throws away the changes to the script that were not applied.

Needs: a script with changes that are not applied.

```spl alone
design.open tool=5 value=0
design.textDraft value="# A quieter reed"
design.textRevert
```

The song does not change.

See also: [`design.textDraft`](cmd-design.md#design-textdraft), [`design.text`](cmd-design.md#design-text).

## design.tool

```text
design.tool value=WHOLE
```

Chooses the design tool, and so the kind of design that `design.new` makes.

Table: Arguments of design.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 genre, 1 video effect, 2 music effect, 3 mangler, 4 wipe, 5 voice or 6 script. |

```spl alone
design.tool value=5
```

The song does not change.

See also: [`design.new`](cmd-design.md#design-new), [`design.open`](cmd-design.md#design-open), [`design.genre.blank`](cmd-design-genre.md#design-genre-blank).

## design.unwire

```text
design.unwire to=TEXT in=WHOLE [from=TEXT] [out=WHOLE]
```

Pulls the cable out of an input.

Table: Arguments of design.unwire

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `to` | string | Yes |  |  | The node, by its name. |
| `in` | whole number | Yes |  |  | The input, counted from 0. |
| `from` | string | No |  |  | The node at the other end, by its name. It says which cable, when an input has several. |
| `out` | whole number | No |  |  | The output at the other end, counted from 0. |

Needs: a cable in that input.

```spl alone
design.tool value=2
design.new
design.unwire to="out" in=1
```

```result
song.micro[0].code length: was 0, now 2
song.micro[0].graph.wires length: was 2, now 1
song.micro[0].cost: was 0, now 4
```

See also: [`design.wire`](cmd-design.md#design-wire).

## design.use

```text
design.use
```

Puts the open design to work in the song. A music effect goes on the selected track, a voice on the selected operator, a mangler on the shown pattern, and a picture on the selected video layer.

Needs: an open design without an error, and room for it: a pattern holds 16 mangles.

```spl alone
design.open tool=2 value=16
track.select track=1
design.use
```

```result
song.tracks[1].inserts length: was 0, now 1
```

See also: [`design.open`](cmd-design.md#design-open), [`design.edit`](cmd-design.md#design-edit), [`vid.prog`](cmd-video.md#vid-prog).

## design.whole

```text
design.whole id=TEXT [fx=LIST]
```

Makes the open sound design one [whole instrument](../racks.md#whole-instruments): one module with its own face and a few jacks, whose parts are inside it. The rack files of the Synth Book's instruments end with it.

Table: Arguments of design.whole

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The instrument that the design is, such as `"dx7"` or `"juno60"`. The design has the parts that the face of that instrument turns. |
| `fx` | list | No |  |  | The effects that are its own, a list such as `["BBD", "SPRING"]`. They are on its way out, on nothing else, and go with it. |

Needs: an open sound design with those parts.

```spl alone
design.open tool=5 value=0
design.whole id="k5"
```

```result
song.micro[0].graph.nodes length: was 3, now 7
song.micro[0].graph.wires length: was 2, now 1
song.micro[0].graph.juice: added 0
song.micro[0].cost: was 18, now 6
and 3 more changes
```

See also: [`design.use`](cmd-design.md#design-use), [`design.edit`](cmd-design.md#design-edit).

## design.wire

```text
design.wire from=TEXT out=WHOLE to=TEXT in=WHOLE [add=WHOLE] [cord=WHOLE] [normal=WHOLE]
```

Joins an output of one node to an input of another with a cable.

Table: Arguments of design.wire

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | string | Yes |  |  | The node that the cable leaves, by its name. |
| `out` | whole number | Yes |  |  | The output, counted from 0. |
| `to` | string | Yes |  |  | The node that the cable reaches, by its name. |
| `in` | whole number | Yes |  |  | The input, counted from 0. |
| `add` | whole number | No |  |  | 1 leaves the cable that is in the input there, and the two are added. |
| `cord` | whole number | No |  |  | 1 allows a cable from a module to itself. |
| `normal` | whole number | No |  |  | 1 marks the cable of an instrument's own output. It is heard until that output is patched somewhere else. |

Errors: Refused when a node has no such output or input, or when both ends are the same node.

> **Note:** A cable that is in the input already is replaced.

```spl alone
design.tool value=2
design.new
design.add type="LOWPASS" id="tone"
design.wire from="in" out=0 to="tone" in=0
```

```result
song.micro[0].graph.wires length: was 2, now 3
```

See also: [`design.unwire`](cmd-design.md#design-unwire), [`design.add`](cmd-design.md#design-add), [`design.dsp`](cmd-design.md#design-dsp).

## Related topics

- [The effect block](../effects.md)
- [Voices and lyrics](../voices.md)
- [The mangle block](../spl-mangles.md)
- [Picture programs](../spl-pictures.md)
