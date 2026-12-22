# The studio library

<!-- reference -->

The studio library describes a loop studio, a screen for a phone with a drum kit and up to two bass lines. A script sets `studio` to a map, and the lists in it hold the controls made here.

```text
use "studio"
```

Every function returns a map, and the order of a list is the order on the screen. A label has 1 to 12 characters. The studio itself has more fields, such as `title`, `kit`, `voice` and `stepLengths`: read the source of the studio "acid" for a whole one. The examples say the maps, because the screen draws them only when the script runs as a studio.

Table: Functions of studio

| Function | What it does |
| --- | --- |
| [`part`](#part) | Makes a part of the studio for the list `parts`. |
| [`looppart`](#looppart) | Makes a part for the list `parts` whose pattern starts at a length of its own in each new section. |
| [`padbutton`](#padbutton) | Makes a drum button for the list `pads`. |
| [`looppad`](#looppad) | Makes a drum button for the list `pads` whose drum loops at a length of its own in new sections, apart from the rest of the kit. |
| [`stepbutton`](#stepbutton) | Makes a button that says what a tap on a step does. |
| [`manglebutton`](#manglebutton) | Makes a shortcut to a mangle, for the list `bassMangles` or `drumMangles`. |
| [`envpanel`](#envpanel) | Makes an envelope editor for the list `envelopes`. |
| [`tone`](#tone) | Makes a slider for the list `sliders` that sets one setting of the bass sound for the whole song. |
| [`takebar`](#takebar) | Makes a slider for the list `sliders` that can also be drawn or recorded as it moves. |
| [`sendbar`](#sendbar) | Makes a slider for the list `sends` that sets how much of the part goes to a send effect. |
| [`timebar`](#timebar) | Makes the timing slider for the list `timing`. |
| [`startpart`](#startpart) | Says what a part plays when the studio opens for the first time on the full machine. |
| [`variation`](#variation) | Returns the lesson called "Make a variation", for the field `guide`. |

## part

```text
part(track, label)
```

Makes a part of the studio for the list `parts`. A studio has one to three parts, and one of them is the kit.

Table: Parameters of part

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. 0 is the drum kit, 1 and 2 are the bass lines. |
| `label` | string | The words on the control, 1 to 12 characters. |

```spl alone
use "studio"
let parts = [part(1, "BASS"), part(0, "DRUMS")]
say parts
```

```result
[{track: 1, label: "BASS"}, {track: 0, label: "DRUMS"}]
```

See also: [`looppart`](lib-studio.md#looppart), [`startpart`](lib-studio.md#startpart).

## looppart

```text
looppart(track, label, steps)
```

Makes a part for the list `parts` whose pattern starts at a length of its own in each new section.

Table: Parameters of looppart

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. 0 is the drum kit, 1 and 2 are the bass lines. |
| `label` | string | The words on the control, 1 to 12 characters. |
| `steps` | whole number | The length in steps, 1 to 256. |

```spl alone
use "studio"
say looppart(1, "BASS", 12)
```

```result
{track: 1, label: "BASS", steps: 12}
```

See also: [`part`](lib-studio.md#part), [`looppad`](lib-studio.md#looppad).

## padbutton

```text
padbutton(pad, label)
```

Makes a drum button for the list `pads`. A studio has one to eight.

Table: Parameters of padbutton

| Parameter | Type | Description |
| --- | --- | --- |
| `pad` | whole number | The pad of the kit, counted from 0 to 7. |
| `label` | string | The words on the control, 1 to 12 characters. |

```spl alone
use "studio"
let pads = [padbutton(0, "Kick"), padbutton(1, "Snare"), padbutton(3, "Hat")]
say pads
```

```result
[{pad: 0, label: "Kick"}, {pad: 1, label: "Snare"}, {pad: 3, label: "Hat"}]
```

See also: [`looppad`](lib-studio.md#looppad), [`stepbutton`](lib-studio.md#stepbutton).

## looppad

```text
looppad(pad, label, steps)
```

Makes a drum button for the list `pads` whose drum loops at a length of its own in new sections, apart from the rest of the kit.

Table: Parameters of looppad

| Parameter | Type | Description |
| --- | --- | --- |
| `pad` | whole number | The pad of the kit, counted from 0 to 7. |
| `label` | string | The words on the control, 1 to 12 characters. |
| `steps` | whole number | The length in steps, 1 to 256. |

```spl alone
use "studio"
say looppad(3, "Hat", 7)
```

```result
{pad: 3, label: "Hat", steps: 7}
```

See also: [`padbutton`](lib-studio.md#padbutton), [`looppart`](lib-studio.md#looppart).

## stepbutton

```text
stepbutton(action, label)
```

Makes a button that says what a tap on a step does.

Table: Parameters of stepbutton

| Parameter | Type | Description |
| --- | --- | --- |
| `action` | string | In the list `tools`, for the drums: "hit", "accent", "velocity", "mute", "solo" or "length". In the list `switches`, for the bass lines: "slide", "accent" or "tie". |
| `label` | string | The words on the control, 1 to 12 characters. |

> **Note:** The list `tools` must hold the action "hit".

```spl alone
use "studio"
let tools = [stepbutton("hit", "Hit"), stepbutton("accent", "Accent")]
say tools
```

```result
[{action: "hit", label: "Hit"}, {action: "accent", label: "Accent"}]
```

See also: [`manglebutton`](lib-studio.md#manglebutton), [`padbutton`](lib-studio.md#padbutton).

## manglebutton

```text
manglebutton(kind, label)
```

Makes a shortcut to a mangle, for the list `bassMangles` or `drumMangles`. Each list holds up to four, and the full list of mangles stays available on the screen.

Table: Parameters of manglebutton

| Parameter | Type | Description |
| --- | --- | --- |
| `kind` | string | The name of the mangle, such as "ECHO", "THIN" or "ROLL". |
| `label` | string | The words on the control, 1 to 12 characters. |

```spl alone
use "studio"
say manglebutton("THIN", "Leave gaps")
```

```result
{type: "THIN", label: "Leave gaps"}
```

See also: [`mangle.add`](cmd-mangle.md#mangle-add), [`stepbutton`](lib-studio.md#stepbutton).

## envpanel

```text
envpanel(target, label)
```

Makes an envelope editor for the list `envelopes`.

Table: Parameters of envpanel

| Parameter | Type | Description |
| --- | --- | --- |
| `target` | string | The envelope to edit: "filter" for the filter or "amp" for the volume. |
| `label` | string | The words on the control, 1 to 12 characters. |

```spl alone
use "studio"
say envpanel("filter", "Filter env")
```

```result
{target: "filter", label: "Filter env"}
```

See also: [`tone`](lib-studio.md#tone).

## tone

```text
tone(key, label)
```

Makes a slider for the list `sliders` that sets one setting of the bass sound for the whole song. The list holds up to four.

Table: Parameters of tone

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The setting: "cut", "res", "drive", "fenv", "glide", "age", "width" or "level". |
| `label` | string | The words on the control, 1 to 12 characters. |

```spl alone
use "studio"
say tone("glide", "Glide")
```

```result
{key: "glide", label: "Glide"}
```

See also: [`takebar`](lib-studio.md#takebar), [`envpanel`](lib-studio.md#envpanel).

## takebar

```text
takebar(key, label)
```

Makes a slider for the list `sliders` that can also be drawn or recorded as it moves. Each section keeps its own recording, and a copy of the section takes the recording with it.

Table: Parameters of takebar

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The setting: "cut", "res", "drive", "fenv" or "age". |
| `label` | string | The words on the control, 1 to 12 characters. |

```spl alone
use "studio"
say takebar("cut", "Cutoff")
```

```result
{key: "cut", label: "Cutoff", record: true}
```

See also: [`tone`](lib-studio.md#tone).

## sendbar

```text
sendbar(slot, label)
```

Makes a slider for the list `sends` that sets how much of the part goes to a send effect.

Table: Parameters of sendbar

| Parameter | Type | Description |
| --- | --- | --- |
| `slot` | whole number | The send, counted from 0. In a new song 0 is the echo, 1 the ensemble and 2 the hall. |
| `label` | string | The words on the control, 1 to 12 characters. |

```spl alone
use "studio"
say sendbar(2, "Reverb")
```

```result
{slot: 2, label: "Reverb"}
```

See also: [`track.send`](cmd-track.md#track-send).

## timebar

```text
timebar(key, label)
```

Makes the timing slider for the list `timing`. The list holds one.

Table: Parameters of timebar

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | "swing", the only one there is. |
| `label` | string | The words on the control, 1 to 12 characters. |

```spl alone
use "studio"
say timebar("swing", "Swing")
```

```result
{key: "swing", label: "Swing"}
```

See also: [`song.swing`](cmd-song.md#song-swing).

## startpart

```text
startpart(track, notes)
```

Says what a part plays when the studio opens for the first time on the full machine. It goes in the list `start`.

Table: Parameters of startpart

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0, one that `parts` has. |
| `notes` | list | The notes, each `[step, note]`. The step counts from 0. The note is a pad from 0 to 7 on track 0, and a key number from 24 to 84 on the others. A third entry, "accent" or "slide", marks the note. |

```spl alone
use "studio"
say startpart(1, [[0, 36], [3, 48, "slide"], [8, 36, "accent"]])
```

```result
{track: 1, notes: [[0, 36], [3, 48, "slide"], [8, 36, "accent"]]}
```

See also: [`part`](lib-studio.md#part).

## variation

```text
variation()
```

Returns the lesson called "Make a variation", for the field `guide`. Its four steps ask a player to place a hit, copy the section, change the copy and compare the two.

Returns: a map with `title` and `steps`.

```spl alone
use "studio"
let guide = variation()
say guide.title
for step in guide.steps
  say step.goal
end
```

```result
Make a variation
hit
copy
vary
compare
```

See also: [`part`](lib-studio.md#part).

## Related topics

- [Follow along: Acid house](../play-acid.md)
- [Drum kits and pads](../drum-kits.md)
