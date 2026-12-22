# The studios library

<!-- reference -->

The studios library puts the tape, oscillator and grain tools on tracks, plays a recording from the keys, and writes the short pieces that use them. Its functions change the open song.

```text
use "studios"
```

A track counts from 0. A tool is an insert effect made of wired parts. Its four knobs go from 0 to 100. `sweep`, `glide` and `score` work on the pattern that is shown, so select the track first.

Table: Functions of studios

| Function | What it does |
| --- | --- |
| [`tool`](#tool) | Puts a studio tool on a track as an insert and sets its knobs. |
| [`recording`](#recording) | Makes a track play a recording of the library from the keys. |
| [`keyboard`](#keyboard) | Makes a recording the sound of a track, with one of the keyboards of the studios. |
| [`backwards`](#backwards) | Sets whether the recording on a track plays backwards. |
| [`score`](#score) | Names the pattern that is shown, sets its length and adds notes to it. |
| [`sweep`](#sweep) | Moves one knob of an insert along the pattern that is shown. |
| [`glide`](#glide) | Moves any automation destination along the pattern that is shown. |
| [`stage`](#stage) | Reduces the song to its first tracks and sets the length of the first section. |
| [`editorstudios`](#editorstudios) | Returns the four studio cards that the full machine shows, with the tools on each. |

## tool

```text
tool(t, name, knobs)
```

Puts a studio tool on a track as an insert and sets its knobs. A knob that is left out keeps its usual setting.

Table: Parameters of tool

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | whole number | The track, counted from 0. |
| `name` | string | The tool: "TAPE LOOP", "WOW AND FLUTTER", "GENERATION LOSS", "OSCILLATOR BANK", "WOBBULATOR", "RING MODULATOR", "OCTAVE FILTERS", "ECHO CHAMBER", "PLATE" or "GRAIN CLOUD". |
| `knobs` | map or list | The knobs by name, or up to four values in their order. A value is a whole number from 0 to 100, or what the knob reads in quotes, such as "500ms". A name of two words takes an underscore, as `wow_rate`. `{}` changes nothing. |

Returns: the slot of the insert, counted from 0.

Errors: `Unknown studio tool` for another name. `Remove an insert before adding` when the track has three inserts. A knob that the tool does not have is named with the ones it has.

> **Note:** The length of a "TAPE LOOP" also takes a length of music up to one bar, such as "1 bar" or "dotted 1/8". It then follows the tempo.

```spl alone
use "studios"
let slot = tool(0, "TAPE LOOP", {length: "1 bar", again: "38%"})
say "Slot " + slot
say here.tools["TAPE LOOP"].knobs
```

```result
Slot 0
["LENGTH", "AGAIN", "TONE", "MIX"]
```

See also: [`sweep`](lib-studios.md#sweep), [`design.studio`](cmd-design.md#design-studio), [`insert.duration`](cmd-insert.md#insert-duration), [`insert.param`](cmd-insert.md#insert-param).

## recording

```text
recording(t, name, group, level, ring)
```

Makes a track play a recording of the library from the keys. A key an octave down plays it at half the speed, as tape does. The track becomes a polyphonic track with its filter open.

Table: Parameters of recording

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | whole number | The track, counted from 0. |
| `name` | string | The new name of the track. |
| `group` | string | The name of the recording, such as "GRAND PIANO". |
| `level` | whole number | The fader of the track, 0 to 100. |
| `ring` | number | How long a note rings after its key is released, in milliseconds. |

Errors: `op.sample REFUSED` when the library has no recording of that name.

```spl alone
use "studios"
recording(2, "SLOW PIANO", "GRAND PIANO", 90, 600)
let track = song.tracks[2]
say track.name + " plays " + track.patch.ops[0].sample
```

```result
SLOW PIANO plays GRAND PIANO
```

See also: [`keyboard`](lib-studios.md#keyboard), [`backwards`](lib-studios.md#backwards), [`op.sample`](cmd-op.md#op-sample).

## keyboard

```text
keyboard(t, name, group)
```

Makes a recording the sound of a track, with one of the keyboards of the studios.

Table: Parameters of keyboard

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | whole number | The track, counted from 0. |
| `name` | string | "VARISPEED" plays the recording at a speed set by the key. "GRAINS" plays it as a cloud of grains at the pitch of the key. |
| `group` | string | The name of the recording, such as "GRAND PIANO". |

> **Note:** When the library has no recording of that name, the first recording of the library is used and no error is given.

```spl alone
use "studios"
keyboard(2, "GRAINS", "GRAND PIANO")
let op = song.tracks[2].patch.ops[0]
say op.type + " " + op.sample
```

```result
SPECTRA GRAND PIANO
```

See also: [`recording`](lib-studios.md#recording), [`studio.keys`](cmd-room.md#studio-keys).

## backwards

```text
backwards(t, on)
```

Sets whether the recording on a track plays backwards.

Table: Parameters of backwards

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | whole number | The track, counted from 0. |
| `on` | number | 1 for backwards, 0 for forwards. |

```spl alone
use "studios"
recording(2, "SWELL", "GRAND PIANO", 90, 600)
backwards(2, 1)
say song.tracks[2].patch.ops[0].rev
```

```result
1
```

See also: [`recording`](lib-studios.md#recording), [`op.value`](cmd-op.md#op-value).

## score

```text
score(name, steps, notes)
```

Names the pattern that is shown, sets its length and adds notes to it. Notes that are already there stay.

Table: Parameters of score

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of the pattern. |
| `steps` | whole number | The length in steps. |
| `notes` | list | The notes, each `[step, key, length, velocity]`. The step counts from 0 and the length is in steps. |

```spl alone
use "studios"
track.select t=2
score("TWO CHORDS", 32, [[0, 57, 14, 96], [0, 64, 14, 90], [16, 55, 14, 96], [16, 62, 14, 90]])
let pattern = song.tracks[2].patterns[here.pattern]
say pattern.name + ": " + len(pattern.notes) + " notes, " + pattern.len + " steps"
```

```result
TWO CHORDS: 4 notes, 32 steps
```

See also: [`note.add`](cmd-pattern.md#note-add), [`pattern.len`](cmd-pattern.md#pattern-len), [`pattern.name`](cmd-pattern.md#pattern-name).

## sweep

```text
sweep(slot, k, a, b)
```

Moves one knob of an insert along the pattern that is shown. It adds an automation lane that goes in a straight line from the first step to the last.

Table: Parameters of sweep

| Parameter | Type | Description |
| --- | --- | --- |
| `slot` | whole number | The slot of the insert, counted from 0. |
| `k` | whole number | The knob, counted from 0 to 3. |
| `a` | number | The value on the first step, 0 to 100. |
| `b` | number | The value on the last step, 0 to 100. |

> **Note:** The insert is the one on the selected track, and the lane is stored in values from 0 to 127.

```spl alone
use "studios"
track.select t=2
let slot = tool(2, "PLATE", {decay: 60})
sweep(slot, 0, 0, 100)
say song.tracks[2].patterns[here.pattern].lanes[0].dst
```

```result
INSERT 1 P1
```

See also: [`glide`](lib-studios.md#glide), [`lane.add`](cmd-automation.md#lane-add), [`lane.set`](cmd-automation.md#lane-set).

## glide

```text
glide(dst, a, b)
```

Moves any automation destination along the pattern that is shown. It adds a lane that goes in a straight line from the first step to the last.

Table: Parameters of glide

| Parameter | Type | Description |
| --- | --- | --- |
| `dst` | string | The destination of the lane, such as "CUTOFF" or "TABLE X". |
| `a` | number | The value on the first step, 0 to 100. |
| `b` | number | The value on the last step, 0 to 100. |

> **Note:** The lane is stored in values from 0 to 127.

```spl alone
use "studios"
track.select t=2
glide("CUTOFF", 10, 90)
say song.tracks[2].patterns[here.pattern].lanes[0].vals
```

```result
[13, 19, 26, 33, 40, 47, 53, 60, 67, 74, 80, 87, 94, 101, 108, 114]
```

See also: [`sweep`](lib-studios.md#sweep), [`lane.add`](cmd-automation.md#lane-add).

## stage

```text
stage(n, bars)
```

Reduces the song to its first tracks and sets the length of the first section.

Table: Parameters of stage

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | How many tracks to keep. The last tracks are removed first. |
| `bars` | whole number | The length of the first section, in bars. |

```spl alone
use "studios"
stage(3, 4)
say "" + len(song.tracks) + " tracks, " + song.sections[0].bars + " bars"
```

```result
3 tracks, 4 bars
```

See also: [`track.remove`](cmd-track.md#track-remove), [`section.bars`](cmd-arrange.md#section-bars).

## editorstudios

```text
editorstudios()
```

Returns the four studio cards that the full machine shows, with the tools on each. It changes nothing.

Returns: a list of maps with `id`, `title`, `about` and `tools`. Each tool has its `name`, the `units` of its knobs, one `knob` with two `values` to compare, and a `hint`.

```spl alone
use "studios"
for card in editorstudios()
  say card.title + ": " + card.about
end
```

```result
Tape: Change playback speed, pitch and tape wear.
Oscillator: Tune a bank of oscillators and shape the sound with filters.
Grains: Scatter tiny fragments of a recording.
Loss: Send tracks to four loops and listen as each copy changes.
```

See also: [`tool`](lib-studios.md#tool).

## Related topics

- [Samples and slices](../samples.md)
- [The effects rack, one by one](../effects-rack.md)
- [The effect block](../effects.md)
