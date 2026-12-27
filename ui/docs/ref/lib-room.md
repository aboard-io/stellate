# The room library

<!-- reference -->

The room library describes a room: a screen with one instrument, a few large controls and a lesson in steps. A room script sets `room` to a map, and the machine draws the screen and runs the lesson from it.

```text
use "room"
```

Every function here returns a map or a list, and changes nothing in the song by itself. There are four sorts. Actions, such as [`turn`](#turn) and [`listen`](#listen), are what the room does when it demonstrates a step. Checks, such as [`turned`](#turned) and [`played`](#played), are what the room waits for. Step makers, such as [`step`](#step) and [`mixstep`](#mixstep), put a goal, a demonstration, a question and a check together. The rest describe controls.

In a lesson the music goes on. The screen shows what to do. **SHOW ME** performs the actions of the step once and then puts everything back. When the check is met the room says GOOD, shows the idea to keep, and goes on to the next step.

The map of a room has a `title`, a `surface` and a `lesson`, which is a list of steps. The surface is what the player works on: "rack", "band", "ear", "mix", "chords", "form", "melody", "dj", "tape", "cube", "dnb" or "counterpoint". Each step maker below belongs to one surface.

Steps of a pattern and tracks count from 0. The examples print the maps, because a map is all that a function makes.

Table: Functions of room

| Function | What it does |
| --- | --- |
| [`cable`](#cable) | Makes the action that plugs a cable from an output into an input. |
| [`uncable`](#uncable) | Makes the action that pulls the cable out of an input. |
| [`turn`](#turn) | Makes the action that sets a knob of a module. |
| [`tune`](#tune) | Makes the action that sets the tuning of the song. |
| [`hold`](#hold) | Makes the action that holds a key on the track of the room. |
| [`listen`](#listen) | Makes the action that lets the music of the room be heard for a time. |
| [`passage`](#passage) | Makes the action that plays from a measure of a score. |
| [`note`](#note) | Makes the action that shows a sentence while the demonstration runs. |
| [`setstep`](#setstep) | Makes the action that puts a note on a step of the pattern. |
| [`hit`](#hit) | Makes the action that puts a drum on a step of the drum track. |
| [`slideon`](#slideon) | Makes the action that slides into a step from the note before it. |
| [`accenton`](#accenton) | Makes the action that accents a step. |
| [`line`](#line) | A whole line in the place of the one there: [step, note, length, 1 to slide into it, 2 to accent it, 3 for both]. |
| [`voices`](#voices) | The room's track plays several notes at once, each ringing to its end: a piano, not a bass. |
| [`slides`](#slides) | Makes the check that the pattern has enough slides. |
| [`accents`](#accents) | Makes the check that the pattern has enough accents. |
| [`changed`](#changed) | Makes the check that the player has changed the pattern. |
| [`hear`](#hear) | Makes the action that mutes the band except for some parts. |
| [`tempo`](#tempo) | Makes the action that sets the tempo of the song. |
| [`swing`](#swing) | Makes the action that sets the swing of the song. |
| [`another`](#another) | Makes the action in which the band writes another song in the same genre and plays it for 8 seconds. |
| [`example`](#example) | Makes the action that plays the song of the band, with every part. |
| [`write`](#write) | Makes the action that puts the part the band wrote into the song of the player and plays that section. |
| [`patched`](#patched) | Makes the check that a cable goes from an output to an input. |
| [`unpatched`](#unpatched) | Makes the check that no cable is in an input. |
| [`turned`](#turned) | Makes the check that a knob is past a value. |
| [`played`](#played) | Makes the check that the player has played. |
| [`listened`](#listened) | Makes the check that the music has been heard for long enough. |
| [`tuned`](#tuned) | Makes the check that the song is in a tuning. |
| [`hearing`](#hearing) | Makes the check that these parts of the band play and that the others are muted. |
| [`faster`](#faster) | Makes the check that the tempo is above a value. |
| [`slower`](#slower) | Makes the check that the tempo is below a value. |
| [`swung`](#swung) | Makes the check that the swing is past a value. |
| [`fits`](#fits) | Makes the check that a part the player wrote keeps the rules of the genre. |
| [`ran`](#ran) | Makes the check that a command has been used since the step began. |
| [`passes`](#passes) | Makes the check that the music keeps the rules of the current phase of a counterpoint course. |
| [`both`](#both) | Makes one check from two. |
| [`together`](#together) | Makes an answer that is heard as a chord, for a listening question. |
| [`oneafter`](#oneafter) | Makes an answer that is heard as a line, one tone after another. |
| [`drumhit`](#drumhit) | Makes an answer that is heard as one drum. |
| [`hearchoices`](#hearchoices) | Makes the action that plays each answer of a listening step once and names it. |
| [`heard`](#heard) | Makes the check that enough questions have been answered right. |
| [`earstep`](#earstep) | Makes a listening step for the "ear" surface. |
| [`fader`](#fader) | Makes the action that sets the fader of a track. |
| [`panto`](#panto) | Makes the action that pans a track. |
| [`spacing`](#spacing) | Makes the action that sets how much of a track goes to the reverb. |
| [`slowly`](#slowly) | Makes the action that moves the control of a mixing step slowly to a value while the song plays. |
| [`between`](#between) | Makes the check that the fader of a track is between two levels. |
| [`under`](#under) | Makes the check that one track sits below another. |
| [`panned`](#panned) | Makes the check that a track is panned far enough, to the left or to the right. |
| [`spaced`](#spaced) | Makes the check that the amount of a track in the reverb is between two values. |
| [`mixstep`](#mixstep) | Makes a mixing step for the "mix" surface. |
| [`spin`](#spin) | Makes the setting in which a deck plays. |
| [`cued`](#cued) | Makes the setting in which a deck stands still at the first beat of its record. |
| [`pitched`](#pitched) | Makes the setting that gives a record another speed. |
| [`tempomatched`](#tempomatched) | Makes the setting that gives a record the tempo of the other deck. |
| [`offbeat`](#offbeat) | Makes the setting that puts a record a distance away from the beat of the other deck. |
| [`lowcut`](#lowcut) | Makes the setting for the LOW control of a deck. |
| [`crossfader`](#crossfader) | Makes the setting for the crossfader. |
| [`djshow`](#djshow) | Makes the action in which the room performs one move of a DJ. |
| [`spinning`](#spinning) | Makes the check that a deck plays. |
| [`ontheone`](#ontheone) | Makes the check that both decks play and that their bars start together. |
| [`locked`](#locked) | Makes the check that the beats of the two decks fall together. |
| [`sametempo`](#sametempo) | Makes the check that both decks have the same tempo. |
| [`lowat`](#lowat) | Makes the check that the LOW control of a deck is between two levels. |
| [`crossed`](#crossed) | Makes the check that the crossfader has gone slowly from A to B. |
| [`djstep`](#djstep) | Makes a step for the "dj" surface, where record B comes in over record A. |
| [`tapeshow`](#tapeshow) | Makes the action in which the room performs one tape technique. |
| [`atspeed`](#atspeed) | Makes the check that the tape runs at a speed. |
| [`backwards`](#backwards) | Makes the check that the tape runs backwards. |
| [`cutout`](#cutout) | Makes the check that a piece has been cut out of the tape. |
| [`spliced`](#spliced) | Makes the check that a piece has been put in at another place of the tape. |
| [`looped`](#looped) | Makes the check that the tape goes round a loop of a certain length. |
| [`drifting`](#drifting) | Makes the check that a second loop of another length has run against the first, so that the two move apart. |
| [`headmoved`](#headmoved) | Makes the check that the record head has been moved. |
| [`feedingback`](#feedingback) | Makes the check that FEEDBACK is high enough. |
| [`worn`](#worn) | Makes the check that the tape has been heard with a little wear and then with a lot. |
| [`overdubbed`](#overdubbed) | Makes the check that new passes have been recorded over the tape at another speed or backwards. |
| [`tapestep`](#tapestep) | Makes a step for the "tape" surface, a phrase on a strip of tape that goes round. |
| [`tapelisten`](#tapelisten) | Makes a tape step that asks for listening alone. |
| [`tapehear`](#tapehear) | Makes a tape step that lets the result be heard. |
| [`progression`](#progression) | Makes the action that puts four chords in place and plays them once. |
| [`chordstep`](#chordstep) | Makes a step for the "chords" surface, where the player fills four places with chords. |
| [`cubeshow`](#cubeshow) | Makes the action in which the room moves the cube once. |
| [`point_moved`](#point-moved) | Makes the check that the point has moved far enough. |
| [`path_drawn`](#path-drawn) | Makes the check that the point follows a path. |
| [`axis_wrapped`](#axis-wrapped) | Makes the check that one of the axes is a circle. |
| [`read_stepped`](#read-stepped) | Makes the check that the cube plays the nearest frame alone. |
| [`lfo_bent`](#lfo-bent) | Makes the check that LFO 1 of the keys has moved along its cube of shapes. |
| [`chords_walked`](#chords-walked) | Makes the check that the last chords of the song are each one move away from the one before. |
| [`density_swept`](#density-swept) | Makes the check that the player has added or removed drum hits. |
| [`chip_ticked`](#chip-ticked) | Makes the check that the chip sets the point, with values that are not all the same. |
| [`cubestep`](#cubestep) | Makes a step for the "cube" surface, which draws one cube large. |
| [`arrange`](#arrange) | Makes the action that shows an order of sections for 3.5 seconds and then brings back the order of the player. |
| [`starts`](#starts) | Makes the rule that a section comes first. |
| [`opens`](#opens) | Makes the rule that the song begins with these sections, in this order. |
| [`twice`](#twice) | Makes the rule that a section comes two times or more. |
| [`before`](#before) | Makes the rule that one section comes before another. |
| [`ends`](#ends) | Makes the rule that a section comes last. |
| [`blocks`](#blocks) | Makes the rule that the song has enough sections. |
| [`formstep`](#formstep) | Makes a step for the "form" surface, where the player puts the sections of a song in order. |
| [`tuneshow`](#tuneshow) | Makes the action in which the room writes a good answer and plays it. |
| [`tuned_as`](#tuned-as) | Makes the check that the tune does what the step asks. |
| [`tunestep`](#tunestep) | Makes a step for the "melody" surface, where the player writes a tune over four chords. |
| [`tunehear`](#tunehear) | Makes a melody step that lets the tune be heard. |
| [`step`](#step) | Makes one step of a lesson. |
| [`because`](#because) | Why you are asked, before you do it, in terms of what is heard: because("Low notes blur.", step(...)). |
| [`writestep`](#writestep) | Makes a step in which the player writes one part of one section of a song. |
| [`phasestep`](#phasestep) | Makes a step from a phase of a course. |
| [`bigknob`](#bigknob) | Makes a large knob beside the instrument, for one knob of a module. |
| [`knobrange`](#knobrange) | Makes a large knob that covers a part of the range of a module knob. |
| [`sliderrange`](#sliderrange) | Makes a slider that covers a part of the range of a module knob. |
| [`voicepart`](#voicepart) | Names one part of a room that has several, such as a drum machine and a bass. |
| [`drumrow`](#drumrow) | Makes a row of the drum machine that a room shows. |
| [`onpart`](#onpart) | Puts a step on one of the parts of a room. |
| [`hitson`](#hitson) | Makes the check that a drum plays on certain steps. |
| [`hasnotes`](#hasnotes) | Makes the check that the pattern has enough notes. |
| [`haspitches`](#haspitches) | Makes the check that the pattern uses enough different pitches. |

## cable

```text
cable(from, to)
```

Makes the action that plugs a cable from an output into an input.

Table: Parameters of cable

| Parameter | Type | Description |
| --- | --- | --- |
| `from` | string | The output, by the name on the module, such as "OSC 1 SAW". |
| `to` | string | The input, by the name on the module, such as "LADDER IN". |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say cable("OSC 1 SAW", "LADDER IN")
```

```result
{do: "patch", from: "OSC 1 SAW", to: "LADDER IN"}
```

See also: [`uncable`](lib-room.md#uncable), [`patched`](lib-room.md#patched), [`step`](lib-room.md#step).

## uncable

```text
uncable(to)
```

Makes the action that pulls the cable out of an input.

Table: Parameters of uncable

| Parameter | Type | Description |
| --- | --- | --- |
| `to` | string | The input, by the name on the module, such as "LADDER IN". |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say uncable("LADDER IN")
```

```result
{do: "unpatch", to: "LADDER IN"}
```

See also: [`cable`](lib-room.md#cable), [`unpatched`](lib-room.md#unpatched).

## turn

```text
turn(module, knob, value)
```

Makes the action that sets a knob of a module.

Table: Parameters of turn

| Parameter | Type | Description |
| --- | --- | --- |
| `module` | string | The module, by the name on its panel, in capitals or small letters. |
| `knob` | string | The knob, by the name on the panel. |
| `value` | number | The new value, in the unit of the knob. A value past the end of the knob stops at the end. |

Returns: an action for the `show` list of a step, or for the `start` list of a room.

```spl alone
use "room"
say turn("LADDER", "CUTOFF", 3)
```

```result
{do: "knob", module: "LADDER", knob: "CUTOFF", value: 3}
```

See also: [`turned`](lib-room.md#turned), [`bigknob`](lib-room.md#bigknob).

## tune

```text
tune(name)
```

Makes the action that sets the tuning of the song.

Table: Parameters of tune

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The tuning: "EQUAL", "PYTHAGOREAN", "MEANTONE", "RAST", "PELOG", "19 EQUAL" or another built-in one. The room ignores a name it does not know. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say tune("RAST")
```

```result
{do: "tune", text: "RAST"}
```

See also: [`tuned`](lib-room.md#tuned), [`song.tuning`](cmd-song.md#song-tuning).

## hold

```text
hold(note, ms)
```

Makes the action that holds a key on the track of the room.

Table: Parameters of hold

| Parameter | Type | Description |
| --- | --- | --- |
| `note` | whole number | The key, as a MIDI note number. 60 is middle C. |
| `ms` | number | How long, in milliseconds. The room keeps it between 100 and 8000. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say hold(48, 1500)
```

```result
{do: "note", n: 48, ms: 1500}
```

See also: [`listen`](lib-room.md#listen), [`played`](lib-room.md#played).

## listen

```text
listen(ms)
```

Makes the action that lets the music of the room be heard for a time.

Table: Parameters of listen

| Parameter | Type | Description |
| --- | --- | --- |
| `ms` | number | How long, in milliseconds. The room keeps it between 100 and 8000, and waits 2500 at most while the music of the lesson goes round. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
let demo = [turn("DIODE", "CUTOFF", 5), listen(2000)]
say demo
```

```result
[{do: "knob", module: "DIODE", knob: "CUTOFF", value: 5}, {do: "play", ms: 2000}]
```

See also: [`hold`](lib-room.md#hold), [`passage`](lib-room.md#passage), [`listened`](lib-room.md#listened).

## passage

```text
passage(measure, steps, ms)
```

Makes the action that plays from a measure of a score.

Table: Parameters of passage

| Parameter | Type | Description |
| --- | --- | --- |
| `measure` | whole number | The measure, counted from 1 as musicians do, with repeats counted. |
| `steps` | whole number | The steps in one measure: 16 in 4/4 and 12 in 3/4. |
| `ms` | number | How long, in milliseconds. |

Returns: an action whose `bar` is one bar before the measure.

```spl alone
use "room"
say passage(9, 12, 8000)
```

```result
{do: "play", bar: 5, ms: 8000}
```

See also: [`listen`](lib-room.md#listen), [`study_room`](lib-genre-room.md#study-room).

## note

```text
note(text)
```

Makes the action that shows a sentence while the demonstration runs.

Table: Parameters of note

| Parameter | Type | Description |
| --- | --- | --- |
| `text` | string | The sentence. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say [note("Now the filter opens."), turn("LADDER", "CUTOFF", 6)]
```

```result
[{do: "say", text: "Now the filter opens."}, {do: "knob", module: "LADDER", knob: "CUTOFF", value: 6}]
```

See also: [`step`](lib-room.md#step), [`listen`](lib-room.md#listen).

## setstep

```text
setstep(s, n)
```

Makes the action that puts a note on a step of the pattern.

Table: Parameters of setstep

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | whole number | The step of the pattern, counted from 0. |
| `n` | whole number | The note, as a MIDI note number. 0 makes a rest. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say [setstep(0, 36), setstep(1, 48), setstep(2, 0)]
```

```result
[{do: "step", s: 0, n: 36}, {do: "step", s: 1, n: 48}, {do: "step", s: 2, n: 0}]
```

See also: [`slideon`](lib-room.md#slideon), [`accenton`](lib-room.md#accenton), [`changed`](lib-room.md#changed).

## hit

```text
hit(n, s)
```

Makes the action that puts a drum on a step of the drum track. Doing it again takes the drum off.

Table: Parameters of hit

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | The pad of the kit, counted from 0. 0 is the kick. |
| `s` | whole number | The step of the pattern, counted from 0. |

Returns: an action for the `start` list of a room, or the `show` list of a step.

```spl alone
use "room"
say [hit(0, 0), hit(1, 4)]
```

```result
[{do: "hit", n: 0, s: 0}, {do: "hit", n: 1, s: 4}]
```

See also: [`setstep`](lib-room.md#setstep), [`hitson`](lib-room.md#hitson).

## slideon

```text
slideon(s)
```

Makes the action that slides into a step from the note before it.

Table: Parameters of slideon

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | whole number | The step of the pattern, counted from 0. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say slideon(3)
```

```result
{do: "slide", s: 3}
```

See also: [`setstep`](lib-room.md#setstep), [`slides`](lib-room.md#slides).

## accenton

```text
accenton(s)
```

Makes the action that accents a step. The note then plays at velocity 127.

Table: Parameters of accenton

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | whole number | The step of the pattern, counted from 0. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say accenton(4)
```

```result
{do: "accent", s: 4}
```

See also: [`setstep`](lib-room.md#setstep), [`accents`](lib-room.md#accents).

## line

```text
line(notes)
```

A whole line in the place of the one there: [step, note, length, 1 to slide into it, 2 to accent it, 3 for both].

Table: Parameters of line

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |

## voices

```text
voices()
```

The room's track plays several notes at once, each ringing to its end: a piano, not a bass.

## slides

```text
slides(n)
```

Makes the check that the pattern has enough slides.

Table: Parameters of slides

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | The smallest number of slides. |

Returns: a check for a step.

```spl alone
use "room"
say slides(2)
```

```result
{slides: 2}
```

See also: [`slideon`](lib-room.md#slideon), [`accents`](lib-room.md#accents), [`both`](lib-room.md#both).

## accents

```text
accents(n)
```

Makes the check that the pattern has enough accents.

Table: Parameters of accents

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | The smallest number of accents. |

Returns: a check for a step.

```spl alone
use "room"
say accents(3)
```

```result
{accents: 3}
```

See also: [`accenton`](lib-room.md#accenton), [`slides`](lib-room.md#slides).

## changed

```text
changed(n)
```

Makes the check that the player has changed the pattern. A new note, a rest, a slide or an accent counts as a change of its step.

Table: Parameters of changed

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | How many steps have to differ from the pattern the step began with. |

Returns: a check for a step.

```spl alone
use "room"
say changed(4)
```

```result
{changed: 4}
```

See also: [`setstep`](lib-room.md#setstep), [`hasnotes`](lib-room.md#hasnotes).

## hear

```text
hear(members)
```

Makes the action that mutes the band except for some parts.

Table: Parameters of hear

| Parameter | Type | Description |
| --- | --- | --- |
| `members` | list | The parts that play: 0 drums, 1 bass, 2 keys, 3 lead. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say hear([0, 1])
```

```result
{do: "hear", members: [0, 1]}
```

See also: [`hearing`](lib-room.md#hearing), [`example`](lib-room.md#example).

## tempo

```text
tempo(bpm)
```

Makes the action that sets the tempo of the song.

Table: Parameters of tempo

| Parameter | Type | Description |
| --- | --- | --- |
| `bpm` | number | The tempo, in beats a minute. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say tempo(96)
```

```result
{do: "bpm", value: 96}
```

See also: [`faster`](lib-room.md#faster), [`slower`](lib-room.md#slower), [`swing`](lib-room.md#swing).

## swing

```text
swing(percent)
```

Makes the action that sets the swing of the song.

Table: Parameters of swing

| Parameter | Type | Description |
| --- | --- | --- |
| `percent` | number | The swing: 50 is straight and 66 is a triplet shuffle. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say swing(58)
```

```result
{do: "swing", value: 58}
```

See also: [`swung`](lib-room.md#swung), [`tempo`](lib-room.md#tempo).

## another

```text
another()
```

Makes the action in which the band writes another song in the same genre and plays it for 8 seconds. The song of the player stays as it is.

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say [another(), listen(5000)]
```

```result
[{do: "another"}, {do: "play", ms: 5000}]
```

See also: [`example`](lib-room.md#example), [`ran`](lib-room.md#ran).

## example

```text
example(ms)
```

Makes the action that plays the song of the band, with every part. The song of the player then comes back.

Table: Parameters of example

| Parameter | Type | Description |
| --- | --- | --- |
| `ms` | number | How long, in milliseconds. The room keeps it between 500 and 12000. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say example(8000)
```

```result
{do: "example", ms: 8000}
```

See also: [`another`](lib-room.md#another), [`write`](lib-room.md#write).

## write

```text
write(section, part)
```

Makes the action that puts the part the band wrote into the song of the player and plays that section.

Table: Parameters of write

| Parameter | Type | Description |
| --- | --- | --- |
| `section` | string | The section, by name, such as "CHORUS". |
| `part` | whole number | The part of the band: 0 drums, 1 bass, 2 keys, 3 lead. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say write("CHORUS", 1)
```

```result
{do: "write", section: "CHORUS", part: 1}
```

See also: [`writestep`](lib-room.md#writestep), [`fits`](lib-room.md#fits).

## patched

```text
patched(from, to)
```

Makes the check that a cable goes from an output to an input.

Table: Parameters of patched

| Parameter | Type | Description |
| --- | --- | --- |
| `from` | string | The output, by the name on the module, such as "OSC 1 SAW". |
| `to` | string | The input, by the name on the module, such as "LADDER IN". |

Returns: a check for a step.

```spl alone
use "room"
say patched("OSC 1 SAW", "LADDER IN")
```

```result
{cable: ["OSC 1 SAW", "LADDER IN"]}
```

See also: [`cable`](lib-room.md#cable), [`unpatched`](lib-room.md#unpatched), [`both`](lib-room.md#both).

## unpatched

```text
unpatched(to)
```

Makes the check that no cable is in an input.

Table: Parameters of unpatched

| Parameter | Type | Description |
| --- | --- | --- |
| `to` | string | The input, by the name on the module, such as "LADDER IN". |

Returns: a check for a step.

```spl alone
use "room"
say unpatched("LADDER IN")
```

```result
{free: "LADDER IN"}
```

See also: [`uncable`](lib-room.md#uncable), [`patched`](lib-room.md#patched).

## turned

```text
turned(module, knob, way, value)
```

Makes the check that a knob is past a value.

Table: Parameters of turned

| Parameter | Type | Description |
| --- | --- | --- |
| `module` | string | The module, by the name on its panel, in capitals or small letters. |
| `knob` | string | The knob, by the name on the panel. |
| `way` | string | "below" for under the value. Any other word, such as "above", means over it. |
| `value` | number | The value to pass, in the unit of the knob. |

Returns: a check for a step.

```spl alone
use "room"
say turned("LADDER", "CUTOFF", "above", 4)
```

```result
{knob: ["LADDER", "CUTOFF"], way: "above", value: 4}
```

See also: [`turn`](lib-room.md#turn), [`both`](lib-room.md#both), [`step`](lib-room.md#step).

## played

```text
played(n)
```

Makes the check that the player has played. Each key counts, and so does each start of the pattern.

Table: Parameters of played

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | How many times, counted from the start of the step. |

Returns: a check for a step.

```spl alone
use "room"
say step("Play it", [], "Press any two keys.", played(2), "That is the sound as it comes.")
```

```result
{goal: "Play it", show: [], ask: "Press any two keys.", check: {played: 2}, recap: "That is the sound as it comes."}
```

See also: [`listened`](lib-room.md#listened), [`hold`](lib-room.md#hold).

## listened

```text
listened(secs)
```

Makes the check that the music has been heard for long enough. It suits a step that asks for listening alone.

Table: Parameters of listened

| Parameter | Type | Description |
| --- | --- | --- |
| `secs` | number | How long, in seconds, counted from the start of the step. |

Returns: a check for a step.

```spl alone
use "room"
say listened(12)
```

```result
{listened: 12}
```

See also: [`listen`](lib-room.md#listen), [`played`](lib-room.md#played).

## tuned

```text
tuned(name)
```

Makes the check that the song is in a tuning.

Table: Parameters of tuned

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of the tuning. "EQUAL" means that the song has no other tuning. |

Returns: a check for a step.

```spl alone
use "room"
say tuned("RAST")
```

```result
{tuning: "RAST"}
```

See also: [`tune`](lib-room.md#tune).

## hearing

```text
hearing(members)
```

Makes the check that these parts of the band play and that the others are muted.

Table: Parameters of hearing

| Parameter | Type | Description |
| --- | --- | --- |
| `members` | list | The parts that play: 0 drums, 1 bass, 2 keys, 3 lead. |

Returns: a check for a step.

```spl alone
use "room"
say hearing([0])
```

```result
{hearing: [0]}
```

See also: [`hear`](lib-room.md#hear).

## faster

```text
faster(bpm)
```

Makes the check that the tempo is above a value.

Table: Parameters of faster

| Parameter | Type | Description |
| --- | --- | --- |
| `bpm` | number | The tempo to pass, in beats a minute. |

Returns: a check for a step.

```spl alone
use "room"
say faster(130)
```

```result
{bpm: ["above", 130]}
```

See also: [`slower`](lib-room.md#slower), [`tempo`](lib-room.md#tempo).

## slower

```text
slower(bpm)
```

Makes the check that the tempo is below a value.

Table: Parameters of slower

| Parameter | Type | Description |
| --- | --- | --- |
| `bpm` | number | The tempo to pass, in beats a minute. |

Returns: a check for a step.

```spl alone
use "room"
say slower(90)
```

```result
{bpm: ["below", 90]}
```

See also: [`faster`](lib-room.md#faster), [`tempo`](lib-room.md#tempo).

## swung

```text
swung(way, percent)
```

Makes the check that the swing is past a value.

Table: Parameters of swung

| Parameter | Type | Description |
| --- | --- | --- |
| `way` | string | "below" for under the value. Any other word, such as "above", means over it. |
| `percent` | number | The value to pass. 50 is straight. |

Returns: a check for a step.

```spl alone
use "room"
say swung("below", 53)
```

```result
{swing: ["below", 53]}
```

See also: [`swing`](lib-room.md#swing).

## fits

```text
fits(section, part)
```

Makes the check that a part the player wrote keeps the rules of the genre. For drums the rules look at the kicks and the backbeat. For the other parts they look at the scale, the number of notes and the range.

Table: Parameters of fits

| Parameter | Type | Description |
| --- | --- | --- |
| `section` | string | The section, by name, such as "CHORUS". |
| `part` | whole number | The part of the band: 0 drums, 1 bass, 2 keys, 3 lead. |

Returns: a check for a step.

```spl alone
use "room"
say fits("CHORUS", 0)
```

```result
{fits: ["CHORUS", 0]}
```

See also: [`writestep`](lib-room.md#writestep), [`write`](lib-room.md#write).

## ran

```text
ran(command)
```

Makes the check that a command has been used since the step began.

Table: Parameters of ran

| Parameter | Type | Description |
| --- | --- | --- |
| `command` | string | The name of the command. |

Returns: a check for a step.

```spl alone
use "room"
say ran("room.another")
```

```result
{ran: "room.another"}
```

See also: [`another`](lib-room.md#another), [`played`](lib-room.md#played).

## passes

```text
passes()
```

Makes the check that the music keeps the rules of the current phase of a counterpoint course.

Returns: a check for a step.

```spl alone
use "room"
say passes()
```

```result
{passes: true}
```

See also: [`phasestep`](lib-room.md#phasestep), [`fits`](lib-room.md#fits).

## both

```text
both(a, b)
```

Makes one check from two. The step is done when both are met at the same time.

Table: Parameters of both

| Parameter | Type | Description |
| --- | --- | --- |
| `a` | map | The first check. |
| `b` | map | The second check, which can itself come from `both`. |

Returns: a check for a step.

```spl alone
use "room"
say both(patched("OSC 1 SAW", "LADDER IN"), turned("LADDER", "CUTOFF", "above", 4))
```

```result
{all: [{cable: ["OSC 1 SAW", "LADDER IN"]}, {knob: ["LADDER", "CUTOFF"], way: "above", value: 4}]}
```

See also: [`patched`](lib-room.md#patched), [`turned`](lib-room.md#turned), [`step`](lib-room.md#step).

## together

```text
together(label, tones)
```

Makes an answer that is heard as a chord, for a listening question.

Table: Parameters of together

| Parameter | Type | Description |
| --- | --- | --- |
| `label` | string | The name of the answer, on its button. |
| `tones` | list | The tones of the chord, in semitones above a root. The room picks another root for each question. |

Returns: an answer for `earstep`.

```spl alone
use "room"
say together("MAJOR", [0, 4, 7])
```

```result
{label: "MAJOR", alts: [[0, 4, 7]], together: true}
```

See also: [`oneafter`](lib-room.md#oneafter), [`earstep`](lib-room.md#earstep).

## oneafter

```text
oneafter(label, alts)
```

Makes an answer that is heard as a line, one tone after another.

Table: Parameters of oneafter

| Parameter | Type | Description |
| --- | --- | --- |
| `label` | string | The name of the answer, on its button. |
| `alts` | list | One or more lines, each a list of semitones above a root. The room picks one of them for each question. |

Returns: an answer for `earstep`.

```spl alone
use "room"
say oneafter("STEP", [[0, 2], [2, 0]])
```

```result
{label: "STEP", alts: [[0, 2], [2, 0]], together: false}
```

See also: [`together`](lib-room.md#together), [`earstep`](lib-room.md#earstep).

## drumhit

```text
drumhit(label, pad)
```

Makes an answer that is heard as one drum.

Table: Parameters of drumhit

| Parameter | Type | Description |
| --- | --- | --- |
| `label` | string | The name of the answer, on its button. |
| `pad` | whole number | The pad of the kit: 0 kick, 1 snare, 2 clap, 3 hat, 4 open hat, 5 tom, 6 rim, 7 bell. |

Returns: an answer for `earstep`.

```spl alone
use "room"
say [drumhit("KICK", 0), drumhit("SNARE", 1)]
```

```result
[{label: "KICK", pad: 0}, {label: "SNARE", pad: 1}]
```

See also: [`earstep`](lib-room.md#earstep), [`together`](lib-room.md#together).

## hearchoices

```text
hearchoices()
```

Makes the action that plays each answer of a listening step once and names it. `earstep` puts it in by itself.

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say hearchoices()
```

```result
{do: "choices"}
```

See also: [`earstep`](lib-room.md#earstep).

## heard

```text
heard(n)
```

Makes the check that enough questions have been answered right. A wrong answer does not take one away.

Table: Parameters of heard

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | How many right answers. |

Returns: a check for a step.

```spl alone
use "room"
say heard(4)
```

```result
{heard: 4}
```

See also: [`earstep`](lib-room.md#earstep).

## earstep

```text
earstep(goal, ask, choices, need, recap)
```

Makes a listening step for the "ear" surface. The room plays the answers once, and then asks questions until enough are right.

Table: Parameters of earstep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | A short line that says what the step is for. |
| `ask` | string | What the player has to do. |
| `choices` | list | The answers, from `together`, `oneafter` or `drumhit`. |
| `need` | whole number | How many right answers finish the step. |
| `recap` | string | The idea to keep, shown when the step is done. |

Returns: a step for the `lesson` list of a room.

```spl alone
use "room"
let triads = [together("MAJOR", [0, 4, 7]), together("MINOR", [0, 3, 7])]
let s = earstep("Major or minor", "Press what you hear.", triads, 4, "One note makes the difference.")
for choice in s.choices
  say choice
end
say s.check
```

```result
{label: "MAJOR", alts: [[0, 4, 7]], together: true}
{label: "MINOR", alts: [[0, 3, 7]], together: true}
{heard: 4}
```

See also: [`together`](lib-room.md#together), [`oneafter`](lib-room.md#oneafter), [`drumhit`](lib-room.md#drumhit), [`heard`](lib-room.md#heard).

## fader

```text
fader(t, value)
```

Makes the action that sets the fader of a track.

Table: Parameters of fader

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | whole number | The track: 0 is DRUMS, 1 BASS, 2 KEYS and 3 LEAD. |
| `value` | number | The level, 0 to 100. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say fader(1, 70)
```

```result
{do: "level", t: 1, value: 70}
```

See also: [`between`](lib-room.md#between), [`under`](lib-room.md#under), [`mixstep`](lib-room.md#mixstep).

## panto

```text
panto(t, value)
```

Makes the action that pans a track.

Table: Parameters of panto

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | whole number | The track: 0 is DRUMS, 1 BASS, 2 KEYS and 3 LEAD. |
| `value` | number | The place: -100 is left, 0 the middle and 100 right. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say panto(2, -40)
```

```result
{do: "pan", t: 2, value: -40}
```

See also: [`panned`](lib-room.md#panned), [`mixstep`](lib-room.md#mixstep).

## spacing

```text
spacing(t, value)
```

Makes the action that sets how much of a track goes to the reverb.

Table: Parameters of spacing

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | whole number | The track: 0 is DRUMS, 1 BASS, 2 KEYS and 3 LEAD. |
| `value` | number | The amount, 0 to 100. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say spacing(3, 35)
```

```result
{do: "space", t: 3, value: 35}
```

See also: [`spaced`](lib-room.md#spaced), [`mixstep`](lib-room.md#mixstep).

## slowly

```text
slowly(value)
```

Makes the action that moves the control of a mixing step slowly to a value while the song plays.

Table: Parameters of slowly

| Parameter | Type | Description |
| --- | --- | --- |
| `value` | number | Where the control stops, on its own scale. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say slowly(60)
```

```result
{do: "glide", value: 60}
```

See also: [`mixstep`](lib-room.md#mixstep).

## between

```text
between(t, lo, hi)
```

Makes the check that the fader of a track is between two levels.

Table: Parameters of between

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | whole number | The track: 0 is DRUMS, 1 BASS, 2 KEYS and 3 LEAD. |
| `lo` | number | The lowest value that counts. |
| `hi` | number | The highest value that counts. |

Returns: a check for a step.

```spl alone
use "room"
say between(1, 60, 80)
```

```result
{level: [1, 60, 80]}
```

See also: [`under`](lib-room.md#under), [`fader`](lib-room.md#fader).

## under

```text
under(t, ref, lo, hi)
```

Makes the check that one track sits below another. The fader has to be above 0.

Table: Parameters of under

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | whole number | The track: 0 is DRUMS, 1 BASS, 2 KEYS and 3 LEAD. |
| `ref` | whole number | The track to compare with. |
| `lo` | number | How far below it at least, in points of the fader. |
| `hi` | number | How far below it at most, in points of the fader. |

Returns: a check for a step.

```spl alone
use "room"
say under(2, 0, 10, 30)
```

```result
{under: [2, 0, 10, 30]}
```

See also: [`between`](lib-room.md#between), [`fader`](lib-room.md#fader).

## panned

```text
panned(t, amount)
```

Makes the check that a track is panned far enough, to the left or to the right.

Table: Parameters of panned

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | whole number | The track: 0 is DRUMS, 1 BASS, 2 KEYS and 3 LEAD. |
| `amount` | number | The least distance from the middle, 0 to 100. |

Returns: a check for a step.

```spl alone
use "room"
say panned(2, 30)
```

```result
{panned: [2, 30]}
```

See also: [`panto`](lib-room.md#panto).

## spaced

```text
spaced(t, lo, hi)
```

Makes the check that the amount of a track in the reverb is between two values.

Table: Parameters of spaced

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | whole number | The track: 0 is DRUMS, 1 BASS, 2 KEYS and 3 LEAD. |
| `lo` | number | The lowest value that counts. |
| `hi` | number | The highest value that counts. |

Returns: a check for a step.

```spl alone
use "room"
say spaced(3, 20, 45)
```

```result
{spaced: [3, 20, 45]}
```

See also: [`spacing`](lib-room.md#spacing).

## mixstep

```text
mixstep(goal, t, control, to, ask, check, recap)
```

Makes a mixing step for the "mix" surface. The step shows one control of one track, moves it once, and then leaves it to the player.

Table: Parameters of mixstep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | A short line that says what the step is for. |
| `t` | whole number | The track whose control is shown: 0 DRUMS, 1 BASS, 2 KEYS, 3 LEAD. |
| `control` | string | "level" for the fader, "pan" or "send". |
| `to` | number | Where the demonstration moves the control. |
| `ask` | string | What the player has to do. |
| `check` | map | What finishes the step: a check from this library. |
| `recap` | string | The idea to keep, shown when the step is done. |

Returns: a step for the `lesson` list of a room.

```spl alone
use "room"
let s = mixstep("Seat the bass", 1, "level", 70, "Bring the bass up until you feel it.", between(1, 60, 80), "The bass holds up the kick.")
say s.show
say s.check
```

```result
[{do: "glide", value: 70}, {do: "play", ms: 2500}]
{level: [1, 60, 80]}
```

See also: [`between`](lib-room.md#between), [`panned`](lib-room.md#panned), [`spaced`](lib-room.md#spaced), [`slowly`](lib-room.md#slowly).

## spin

```text
spin(k)
```

Makes the setting in which a deck plays.

Table: Parameters of spin

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | whole number | The deck: 0 is A and 1 is B. |

Returns: an action for the `set` list of `djstep`.

```spl alone
use "room"
say spin(0)
```

```result
{do: "deck", deck: 0, playing: true}
```

See also: [`cued`](lib-room.md#cued), [`djstep`](lib-room.md#djstep), [`spinning`](lib-room.md#spinning).

## cued

```text
cued(k)
```

Makes the setting in which a deck stands still at the first beat of its record.

Table: Parameters of cued

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | whole number | The deck: 0 is A and 1 is B. |

Returns: an action for the `set` list of `djstep`.

```spl alone
use "room"
say [spin(0), cued(1)]
```

```result
[{do: "deck", deck: 0, playing: true}, {do: "deck", deck: 1, playing: false, at: 0}]
```

See also: [`spin`](lib-room.md#spin), [`djstep`](lib-room.md#djstep).

## pitched

```text
pitched(k, pct)
```

Makes the setting that gives a record another speed.

Table: Parameters of pitched

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | whole number | The deck: 0 is A and 1 is B. |
| `pct` | number | The change of speed in percent, -8 to 8. |

Returns: an action for the `set` list of `djstep`.

```spl alone
use "room"
say pitched(1, 3)
```

```result
{do: "deck", deck: 1, pitch: 3}
```

See also: [`tempomatched`](lib-room.md#tempomatched), [`sametempo`](lib-room.md#sametempo).

## tempomatched

```text
tempomatched(k)
```

Makes the setting that gives a record the tempo of the other deck.

Table: Parameters of tempomatched

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | whole number | The deck: 0 is A and 1 is B. |

Returns: an action for the `set` list of `djstep`.

```spl alone
use "room"
say tempomatched(1)
```

```result
{do: "deck", deck: 1, match: true}
```

See also: [`pitched`](lib-room.md#pitched), [`offbeat`](lib-room.md#offbeat).

## offbeat

```text
offbeat(k, beats)
```

Makes the setting that puts a record a distance away from the beat of the other deck.

Table: Parameters of offbeat

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | whole number | The deck: 0 is A and 1 is B. |
| `beats` | number | The distance in beats. 0 is on the beat and -0.25 is a quarter of a beat late. |

Returns: an action for the `set` list of `djstep`.

```spl alone
use "room"
say offbeat(1, -0.25)
```

```result
{do: "deck", deck: 1, with: -0.25}
```

See also: [`locked`](lib-room.md#locked), [`tempomatched`](lib-room.md#tempomatched).

## lowcut

```text
lowcut(k, db)
```

Makes the setting for the LOW control of a deck.

Table: Parameters of lowcut

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | whole number | The deck: 0 is A and 1 is B. |
| `db` | number | The level of the low sounds in decibels. 0 is full and -26 takes them away. |

Returns: an action for the `set` list of `djstep`.

```spl alone
use "room"
say lowcut(1, -26)
```

```result
{do: "deck", deck: 1, eq: {low: -26}}
```

See also: [`lowat`](lib-room.md#lowat), [`djstep`](lib-room.md#djstep).

## crossfader

```text
crossfader(x)
```

Makes the setting for the crossfader.

Table: Parameters of crossfader

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | 0 is all A and 100 is all B. |

Returns: an action for the `set` list of `djstep`.

```spl alone
use "room"
say crossfader(0)
```

```result
{do: "xf", value: 0}
```

See also: [`crossed`](lib-room.md#crossed), [`djstep`](lib-room.md#djstep).

## djshow

```text
djshow(what)
```

Makes the action in which the room performs one move of a DJ. `djstep` puts it in by itself.

Table: Parameters of djshow

| Parameter | Type | Description |
| --- | --- | --- |
| `what` | string | "play", "drop", "nudge", "tempo", "match", "bass", "cross" or "mix". |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say djshow("nudge")
```

```result
{do: "djshow", what: "nudge"}
```

See also: [`djstep`](lib-room.md#djstep).

## spinning

```text
spinning(k)
```

Makes the check that a deck plays.

Table: Parameters of spinning

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | whole number | The deck: 0 is A and 1 is B. |

Returns: a check for the `checks` list of `djstep`.

```spl alone
use "room"
say spinning(1)
```

```result
["playing", 1]
```

See also: [`spin`](lib-room.md#spin), [`ontheone`](lib-room.md#ontheone).

## ontheone

```text
ontheone(tol)
```

Makes the check that both decks play and that their bars start together.

Table: Parameters of ontheone

| Parameter | Type | Description |
| --- | --- | --- |
| `tol` | number | How far apart the bars can be, in beats. |

Returns: a check for the `checks` list of `djstep`.

```spl alone
use "room"
say ontheone(0.25)
```

```result
["one", 0.25]
```

See also: [`locked`](lib-room.md#locked), [`spinning`](lib-room.md#spinning).

## locked

```text
locked(tol)
```

Makes the check that the beats of the two decks fall together.

Table: Parameters of locked

| Parameter | Type | Description |
| --- | --- | --- |
| `tol` | number | How far apart the beats can be, as a part of a beat. |

Returns: a check for the `checks` list of `djstep`.

```spl alone
use "room"
say locked(0.06)
```

```result
["beat", 0.06]
```

See also: [`ontheone`](lib-room.md#ontheone), [`sametempo`](lib-room.md#sametempo), [`offbeat`](lib-room.md#offbeat).

## sametempo

```text
sametempo(tol)
```

Makes the check that both decks have the same tempo.

Table: Parameters of sametempo

| Parameter | Type | Description |
| --- | --- | --- |
| `tol` | number | How far apart the tempos can be, in beats a minute. |

Returns: a check for the `checks` list of `djstep`.

```spl alone
use "room"
say sametempo(0.5)
```

```result
["tempo", 0.5]
```

See also: [`locked`](lib-room.md#locked), [`tempomatched`](lib-room.md#tempomatched).

## lowat

```text
lowat(k, lo, hi)
```

Makes the check that the LOW control of a deck is between two levels.

Table: Parameters of lowat

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | whole number | The deck: 0 is A and 1 is B. |
| `lo` | number | The lowest level that counts, in decibels. |
| `hi` | number | The highest level that counts, in decibels. |

Returns: a check for the `checks` list of `djstep`.

```spl alone
use "room"
say lowat(0, -26, -20)
```

```result
["low", 0, -26, -20]
```

See also: [`lowcut`](lib-room.md#lowcut), [`crossed`](lib-room.md#crossed).

## crossed

```text
crossed(beats)
```

Makes the check that the crossfader has gone slowly from A to B.

Table: Parameters of crossed

| Parameter | Type | Description |
| --- | --- | --- |
| `beats` | number | The least number of beats that the move takes. |

Returns: a check for the `checks` list of `djstep`.

```spl alone
use "room"
say crossed(16)
```

```result
["xf", 16]
```

See also: [`crossfader`](lib-room.md#crossfader), [`djstep`](lib-room.md#djstep).

## djstep

```text
djstep(goal, controls, set, show, ask, checks, recap)
```

Makes a step for the "dj" surface, where record B comes in over record A.

Table: Parameters of djstep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | A short line that says what the step is for. |
| `controls` | list | The controls the step shows, such as "play0", "play1", "nudge1", "pitch1", "low0", "low1" and "xf". 0 is deck A and 1 is deck B. |
| `set` | list | How the decks stand when the step begins, from `spin`, `cued`, `pitched` and the others. |
| `show` | string | The move that **SHOW ME** performs, as for `djshow`. |
| `ask` | string | What the player has to do. |
| `checks` | list | The checks. The step is done when all of them are met. |
| `recap` | string | The idea to keep, shown when the step is done. |

Returns: a step for the `lesson` list of a room.

```spl alone
use "room"
let s = djstep("Bring in B", ["play1"], [spin(0), cued(1), tempomatched(1)], "drop", "Press play on B on the first beat.", [spinning(1), ontheone(0.25)], "Count four, then drop.")
say s.show
say s.set
say s.check
```

```result
[{do: "djshow", what: "drop"}]
[{do: "deck", deck: 0, playing: true}, {do: "deck", deck: 1, playing: false, at: 0}, {do: "deck", deck: 1, match: true}]
{dj: [["playing", 1], ["one", 0.25]]}
```

See also: [`djshow`](lib-room.md#djshow), [`spin`](lib-room.md#spin), [`ontheone`](lib-room.md#ontheone), [`locked`](lib-room.md#locked).

## tapeshow

```text
tapeshow(what)
```

Makes the action in which the room performs one tape technique. The three tape step makers put it in by themselves.

Table: Parameters of tapeshow

| Parameter | Type | Description |
| --- | --- | --- |
| `what` | string | "hear", "half", "double", "reverse", "cut", "splice", "loop", "drift", "echo", "wear", "sos" or "piece". |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say tapeshow("reverse")
```

```result
{do: "tapeshow", what: "reverse"}
```

See also: [`tapestep`](lib-room.md#tapestep).

## atspeed

```text
atspeed(lo, hi)
```

Makes the check that the tape runs at a speed. The speed has to stay there for a moment.

Table: Parameters of atspeed

| Parameter | Type | Description |
| --- | --- | --- |
| `lo` | number | The lowest speed that counts. 1 is the speed of the recording and 0.5 is half. |
| `hi` | number | The highest speed that counts. 2 is double. |

Returns: a check for the `checks` list of `tapestep`.

```spl alone
use "room"
say atspeed(0.45, 0.55)
```

```result
["speed", 0.45, 0.55]
```

See also: [`backwards`](lib-room.md#backwards), [`tapestep`](lib-room.md#tapestep).

## backwards

```text
backwards()
```

Makes the check that the tape runs backwards. It has to go on for a moment.

Returns: a check for the `checks` list of `tapestep`.

```spl alone
use "room"
say backwards()
```

```result
["reverse"]
```

See also: [`atspeed`](lib-room.md#atspeed), [`tapestep`](lib-room.md#tapestep).

## cutout

```text
cutout()
```

Makes the check that a piece has been cut out of the tape.

Returns: a check for the `checks` list of `tapestep`.

```spl alone
use "room"
say cutout()
```

```result
["out", 1]
```

See also: [`spliced`](lib-room.md#spliced), [`tapestep`](lib-room.md#tapestep).

## spliced

```text
spliced()
```

Makes the check that a piece has been put in at another place of the tape.

Returns: a check for the `checks` list of `tapestep`.

```spl alone
use "room"
say spliced()
```

```result
["moved", 1]
```

See also: [`cutout`](lib-room.md#cutout), [`looped`](lib-room.md#looped).

## looped

```text
looped(lo, hi)
```

Makes the check that the tape goes round a loop of a certain length.

Table: Parameters of looped

| Parameter | Type | Description |
| --- | --- | --- |
| `lo` | number | The shortest loop that counts, in seconds. |
| `hi` | number | The longest loop that counts, in seconds. |

Returns: a check for the `checks` list of `tapestep`.

```spl alone
use "room"
say looped(0.4, 1.2)
```

```result
["loop", 0.4, 1.2]
```

See also: [`drifting`](lib-room.md#drifting), [`tapestep`](lib-room.md#tapestep).

## drifting

```text
drifting(secs)
```

Makes the check that a second loop of another length has run against the first, so that the two move apart.

Table: Parameters of drifting

| Parameter | Type | Description |
| --- | --- | --- |
| `secs` | number | How long, in seconds. |

Returns: a check for the `checks` list of `tapestep`.

```spl alone
use "room"
say drifting(10)
```

```result
["drift", 10]
```

See also: [`looped`](lib-room.md#looped), [`tapestep`](lib-room.md#tapestep).

## headmoved

```text
headmoved()
```

Makes the check that the record head has been moved. Its distance from the play head is the time of the echo.

Returns: a check for the `checks` list of `tapestep`.

```spl alone
use "room"
say headmoved()
```

```result
["gap"]
```

See also: [`feedingback`](lib-room.md#feedingback), [`tapestep`](lib-room.md#tapestep).

## feedingback

```text
feedingback(amount)
```

Makes the check that FEEDBACK is high enough. It has to stay there for a moment.

Table: Parameters of feedingback

| Parameter | Type | Description |
| --- | --- | --- |
| `amount` | number | The least amount. At 1 the echo no longer dies away. |

Returns: a check for the `checks` list of `tapestep`.

```spl alone
use "room"
say feedingback(0.6)
```

```result
["feedback", 0.6]
```

See also: [`headmoved`](lib-room.md#headmoved), [`tapestep`](lib-room.md#tapestep).

## worn

```text
worn()
```

Makes the check that the tape has been heard with a little wear and then with a lot.

Returns: a check for the `checks` list of `tapestep`.

```spl alone
use "room"
say worn()
```

```result
["wear"]
```

See also: [`tapestep`](lib-room.md#tapestep).

## overdubbed

```text
overdubbed(n)
```

Makes the check that new passes have been recorded over the tape at another speed or backwards.

Table: Parameters of overdubbed

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | How many passes. |

Returns: a check for the `checks` list of `tapestep`.

```spl alone
use "room"
say overdubbed(2)
```

```result
["sos", 2]
```

See also: [`atspeed`](lib-room.md#atspeed), [`backwards`](lib-room.md#backwards).

## tapestep

```text
tapestep(goal, controls, set, show, ask, checks, recap)
```

Makes a step for the "tape" surface, a phrase on a strip of tape that goes round.

Table: Parameters of tapestep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | A short line that says what the step is for. |
| `controls` | list | The controls the step lights: "speed", "reverse", "feedback", "gap", "wear", "record" and "tools". |
| `set` | map | How the tape stands when the step begins, with any of `fresh`, `speed`, `reverse`, `feedback`, `gap`, `wear`, `tool`, `cuts`, `loop` and `second`. |
| `show` | string | The technique that **SHOW ME** performs, as for `tapeshow`. |
| `ask` | string | What the player has to do. |
| `checks` | list | The checks. The step is done when all of them are met. |
| `recap` | string | The idea to keep, shown when the step is done. |

Returns: a step for the `lesson` list of a room.

```spl alone
use "room"
let s = tapestep("Half speed", ["speed"], {fresh: true, speed: 1}, "half", "Bring the speed down to half.", [atspeed(0.45, 0.55)], "Half the speed is an octave down.")
say s.show
say s.check
```

```result
[{do: "tapeshow", what: "half"}]
{tape: [["speed", 0.45, 0.55]]}
```

See also: [`tapelisten`](lib-room.md#tapelisten), [`tapehear`](lib-room.md#tapehear), [`atspeed`](lib-room.md#atspeed).

## tapelisten

```text
tapelisten(goal, controls, set, show, ask, secs, recap)
```

Makes a tape step that asks for listening alone. When the tape has gone round for long enough, the player goes on with a large **NEXT**.

Table: Parameters of tapelisten

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | A short line that says what the step is for. |
| `controls` | list | The controls the step lights, as for `tapestep`. |
| `set` | map | How the tape stands when the step begins, as for `tapestep`. |
| `show` | string | The technique that **SHOW ME** performs, as for `tapeshow`. |
| `ask` | string | What the player has to do. |
| `secs` | number | How long to listen, in seconds. |
| `recap` | string | The idea to keep, shown when the step is done. |

Returns: a step for the `lesson` list of a room.

```spl alone
use "room"
let s = tapelisten("Hear the tape", [], {fresh: true}, "hear", "Listen to the phrase go round.", 10, "The tape repeats, but the ear changes.")
say s.check
```

```result
{listened: 10}
```

See also: [`tapestep`](lib-room.md#tapestep), [`tapehear`](lib-room.md#tapehear).

## tapehear

```text
tapehear(goal, controls, set, show, ask, checks, recap)
```

Makes a tape step that lets the result be heard. When the checks are met the room says GOOD and waits for a large **NEXT**.

Table: Parameters of tapehear

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | A short line that says what the step is for. |
| `controls` | list | The controls the step lights, as for `tapestep`. |
| `set` | map | How the tape stands when the step begins, as for `tapestep`. |
| `show` | string | The technique that **SHOW ME** performs, as for `tapeshow`. |
| `ask` | string | What the player has to do. |
| `checks` | list | The checks. The step is done when all of them are met. |
| `recap` | string | The idea to keep, shown when the step is done. |

Returns: a step for the `lesson` list of a room.

```spl alone
use "room"
let s = tapehear("Turn it round", ["reverse"], {fresh: true}, "reverse", "Play the tape backwards.", [backwards()], "The attack comes last.")
say s.check
```

```result
{tape: [["reverse"]], waits: true}
```

See also: [`tapestep`](lib-room.md#tapestep), [`tapelisten`](lib-room.md#tapelisten).

## progression

```text
progression(chords)
```

Makes the action that puts four chords in place and plays them once.

Table: Parameters of progression

| Parameter | Type | Description |
| --- | --- | --- |
| `chords` | list | Four numerals, such as "I", "vi", "IV" and "V". |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say progression(["I", "vi", "IV", "V"])
```

```result
{do: "progression", chords: ["I", "vi", "IV", "V"]}
```

See also: [`chordstep`](lib-room.md#chordstep).

## chordstep

```text
chordstep(goal, ask, want, ends, recap)
```

Makes a step for the "chords" surface, where the player fills four places with chords.

Table: Parameters of chordstep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | A short line that says what the step is for. |
| `ask` | string | What the player has to do. |
| `want` | list | The four numerals to find. An empty string lets any chord in, and **SHOW ME** then plays "I" there. |
| `ends` | list | Numerals that are also right in the fourth place. An empty list adds none. |
| `recap` | string | The idea to keep, shown when the step is done. |

Returns: a step for the `lesson` list of a room.

```spl alone
use "room"
let s = chordstep("Come home", "Choose a last chord that sounds finished.", ["I", "IV", "V", ""], ["I", "vi"], "Home ends a phrase.")
say s.show
say s.check
```

```result
[{do: "progression", chords: ["I", "IV", "V", "I"]}]
{chords: ["I", "IV", "V", ""], ends: ["I", "vi"]}
```

See also: [`progression`](lib-room.md#progression), [`step`](lib-room.md#step).

## cubeshow

```text
cubeshow(what)
```

Makes the action in which the room moves the cube once. `cubestep` puts it in by itself.

Table: Parameters of cubeshow

| Parameter | Type | Description |
| --- | --- | --- |
| `what` | string | "glide" moves the point from corner to corner and "wander" draws a path. "wrap" makes X a circle and "step" plays the nearest wave alone. "lfo" sweeps the shape of an LFO, "walk" adds chords one move apart, "sweep" adds hits and "ticks" lets the chip set the point. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say cubeshow("glide")
```

```result
{do: "cube", what: "glide"}
```

See also: [`cubestep`](lib-room.md#cubestep).

## point_moved

```text
point_moved(n)
```

Makes the check that the point has moved far enough.

Table: Parameters of point_moved

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | number | The least distance: the changes on X, Y and Z added up, each axis from 0 to 127. |

Returns: a check for a step.

```spl alone
use "room"
say point_moved(60)
```

```result
{cube: "moved", n: 60}
```

See also: [`cubestep`](lib-room.md#cubestep), [`path_drawn`](lib-room.md#path-drawn).

## path_drawn

```text
path_drawn(n)
```

Makes the check that the point follows a path.

Table: Parameters of path_drawn

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | The least number of places in the path. |

Returns: a check for a step.

```spl alone
use "room"
say path_drawn(4)
```

```result
{cube: "path", n: 4}
```

See also: [`point_moved`](lib-room.md#point-moved), [`path`](lib-cube-paths.md#path).

## axis_wrapped

```text
axis_wrapped()
```

Makes the check that one of the axes is a circle.

Returns: a check for a step.

```spl alone
use "room"
say axis_wrapped()
```

```result
{cube: "wrap"}
```

See also: [`cubestep`](lib-room.md#cubestep), [`wrap`](lib-cube.md#wrap).

## read_stepped

```text
read_stepped()
```

Makes the check that the cube plays the nearest frame alone.

Returns: a check for a step.

```spl alone
use "room"
say read_stepped()
```

```result
{cube: "rule"}
```

See also: [`cubestep`](lib-room.md#cubestep), [`rule`](lib-cube.md#rule).

## lfo_bent

```text
lfo_bent(n)
```

Makes the check that LFO 1 of the keys has moved along its cube of shapes.

Table: Parameters of lfo_bent

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | number | The least distance, 0 to 127. |

Returns: a check for a step.

```spl alone
use "room"
say lfo_bent(40)
```

```result
{cube: "lfo", n: 40}
```

See also: [`cubestep`](lib-room.md#cubestep).

## chords_walked

```text
chords_walked(n)
```

Makes the check that the last chords of the song are each one move away from the one before.

Table: Parameters of chords_walked

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | How many chords. |

Returns: a check for a step.

```spl alone
use "room"
say chords_walked(4)
```

```result
{cube: "walk", n: 4}
```

See also: [`cubestep`](lib-room.md#cubestep), [`harmony_move`](lib-cube-harmony.md#harmony-move).

## density_swept

```text
density_swept(n)
```

Makes the check that the player has added or removed drum hits.

Table: Parameters of density_swept

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | How many hits the row has to go up or down by. |

Returns: a check for a step.

```spl alone
use "room"
say density_swept(4)
```

```result
{cube: "sweep", n: 4}
```

See also: [`cubestep`](lib-room.md#cubestep), [`sweep_density`](lib-cube-rhythm.md#sweep-density).

## chip_ticked

```text
chip_ticked(n)
```

Makes the check that the chip sets the point, with values that are not all the same.

Table: Parameters of chip_ticked

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | The least number of ticks. |

Returns: a check for a step.

```spl alone
use "room"
say chip_ticked(4)
```

```result
{cube: "chip", n: 4}
```

See also: [`cubestep`](lib-room.md#cubestep), [`chip_ticks`](lib-cube.md#chip-ticks).

## cubestep

```text
cubestep(goal, cube, view, ask, show, check, recap)
```

Makes a step for the "cube" surface, which draws one cube large.

Table: Parameters of cubestep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | A short line that says what the step is for. |
| `cube` | string | The cube: "wave", "lfo", "harmony", "rhythm" or "chip". |
| `view` | string | How it is drawn: "slices", "wire", "frames", "ribbon" or "torus". |
| `ask` | string | What the player has to do. |
| `show` | string | The move that **SHOW ME** performs, as for `cubeshow`. |
| `check` | map | What finishes the step: a check from this library. |
| `recap` | string | The idea to keep, shown when the step is done. |

Returns: a step for the `lesson` list of a room.

```spl alone
use "room"
let s = cubestep("Move the point", "wave", "wire", "Drag the point to another corner.", "glide", point_moved(60), "Each place is a wave.")
say s.show
say s.check
say s.cube + ", " + s.view
```

```result
[{do: "cube", what: "glide"}]
{cube: "moved", n: 60}
wave, wire
```

See also: [`cubeshow`](lib-room.md#cubeshow), [`point_moved`](lib-room.md#point-moved), [`path_drawn`](lib-room.md#path-drawn).

## arrange

```text
arrange(order)
```

Makes the action that shows an order of sections for 3.5 seconds and then brings back the order of the player.

Table: Parameters of arrange

| Parameter | Type | Description |
| --- | --- | --- |
| `order` | list | The names of the sections. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say arrange(["INTRO", "VERSE", "CHORUS"])
```

```result
{do: "arrange", order: ["INTRO", "VERSE", "CHORUS"], ms: 3500}
```

See also: [`formstep`](lib-room.md#formstep).

## starts

```text
starts(name)
```

Makes the rule that a section comes first.

Table: Parameters of starts

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The section. |

Returns: a rule for `formstep`.

```spl alone
use "room"
say starts("INTRO")
```

```result
{first: "INTRO"}
```

See also: [`opens`](lib-room.md#opens), [`ends`](lib-room.md#ends), [`formstep`](lib-room.md#formstep).

## opens

```text
opens(names)
```

Makes the rule that the song begins with these sections, in this order.

Table: Parameters of opens

| Parameter | Type | Description |
| --- | --- | --- |
| `names` | list | The names of the sections. |

Returns: a rule for `formstep`.

```spl alone
use "room"
say opens(["INTRO", "VERSE"])
```

```result
{prefix: ["INTRO", "VERSE"]}
```

See also: [`starts`](lib-room.md#starts), [`before`](lib-room.md#before).

## twice

```text
twice(name)
```

Makes the rule that a section comes two times or more.

Table: Parameters of twice

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The section. |

Returns: a rule for `formstep`.

```spl alone
use "room"
say twice("CHORUS")
```

```result
{twice: "CHORUS"}
```

See also: [`formstep`](lib-room.md#formstep), [`blocks`](lib-room.md#blocks).

## before

```text
before(first, then)
```

Makes the rule that one section comes before another.

Table: Parameters of before

| Parameter | Type | Description |
| --- | --- | --- |
| `first` | string | The section that comes first. |
| `then` | string | The section that comes somewhere after it. |

Returns: a rule for `formstep`.

```spl alone
use "room"
say before("VERSE", "CHORUS")
```

```result
{before: ["VERSE", "CHORUS"]}
```

See also: [`opens`](lib-room.md#opens), [`formstep`](lib-room.md#formstep).

## ends

```text
ends(name)
```

Makes the rule that a section comes last.

Table: Parameters of ends

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The section. |

Returns: a rule for `formstep`.

```spl alone
use "room"
say ends("OUTRO")
```

```result
{last: "OUTRO"}
```

See also: [`starts`](lib-room.md#starts), [`formstep`](lib-room.md#formstep).

## blocks

```text
blocks(n)
```

Makes the rule that the song has enough sections.

Table: Parameters of blocks

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | The least number of sections. |

Returns: a rule for `formstep`.

```spl alone
use "room"
say blocks(5)
```

```result
{min: 5}
```

See also: [`twice`](lib-room.md#twice), [`formstep`](lib-room.md#formstep).

## formstep

```text
formstep(goal, ask, example, rules, recap)
```

Makes a step for the "form" surface, where the player puts the sections of a song in order.

Table: Parameters of formstep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | A short line that says what the step is for. |
| `ask` | string | What the player has to do. |
| `example` | list | An order that keeps the rules, for **SHOW ME**. |
| `rules` | list | The rules, such as `starts` and `twice` make. The step is done when the order keeps all of them. |
| `recap` | string | The idea to keep, shown when the step is done. |

Returns: a step for the `lesson` list of a room.

```spl alone
use "room"
let s = formstep("Frame the song", "Put the sections in order.", ["INTRO", "VERSE", "CHORUS", "OUTRO"], [starts("INTRO"), ends("OUTRO"), blocks(4)], "A frame tells the listener where they are.")
say s.check
```

```result
{form: [{first: "INTRO"}, {last: "OUTRO"}, {min: 4}]}
```

See also: [`starts`](lib-room.md#starts), [`twice`](lib-room.md#twice), [`before`](lib-room.md#before), [`arrange`](lib-room.md#arrange).

## tuneshow

```text
tuneshow(what)
```

Makes the action in which the room writes a good answer and plays it. The tune of the player then comes back.

Table: Parameters of tuneshow

| Parameter | Type | Description |
| --- | --- | --- |
| `what` | string | What the answer shows, one of the words that `tuned_as` takes. |

Returns: an action for the `show` list of a step.

```spl alone
use "room"
say tuneshow("motif")
```

```result
{do: "melody", what: "motif"}
```

See also: [`tunestep`](lib-room.md#tunestep), [`tuned_as`](lib-room.md#tuned-as).

## tuned_as

```text
tuned_as(what)
```

Makes the check that the tune does what the step asks. The room judges the notes as the player writes them.

Table: Parameters of tuned_as

| Parameter | Type | Description |
| --- | --- | --- |
| `what` | string | "motif" wants two to four notes in bar 1, and "land" the strong beats on notes of the chord. "repeat" wants the motif again in bar 2, "vary" its rhythm or its notes in bar 3, and "answer" a long home note at the end of bar 4. "leap", "shape", "breathe", "eight", "bed" and "minor" are the others. |

Returns: a check for a step.

```spl alone
use "room"
say tuned_as("answer")
```

```result
{melody: "answer"}
```

See also: [`tunestep`](lib-room.md#tunestep), [`tunehear`](lib-room.md#tunehear).

## tunestep

```text
tunestep(goal, ask, what, recap)
```

Makes a step for the "melody" surface, where the player writes a tune over four chords.

Table: Parameters of tunestep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | A short line that says what the step is for. |
| `ask` | string | What the player has to do. |
| `what` | string | What the notes have to do, one of the words that `tuned_as` takes. |
| `recap` | string | The idea to keep, shown when the step is done. |

Returns: a step for the `lesson` list of a room.

```spl alone
use "room"
let s = tunestep("Find a motif", "Write two to four notes in bar 1.", "motif", "A short idea is easy to remember.")
say s.show
say s.check
```

```result
[{do: "melody", what: "motif"}]
{melody: "motif"}
```

See also: [`tuned_as`](lib-room.md#tuned-as), [`tunehear`](lib-room.md#tunehear).

## tunehear

```text
tunehear(goal, ask, what, recap)
```

Makes a melody step that lets the tune be heard. When the tune does what is asked, the room says GOOD and the tune goes round until **NEXT**.

Table: Parameters of tunehear

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | A short line that says what the step is for. |
| `ask` | string | What the player has to do. |
| `what` | string | What the notes have to do, one of the words that `tuned_as` takes. |
| `recap` | string | The idea to keep, shown when the step is done. |

Returns: a step for the `lesson` list of a room.

```spl alone
use "room"
let s = tunehear("Hear the answer", "End bar 4 on a long home note.", "answer", "Home closes the phrase.")
say s.check
```

```result
{melody: "answer", waits: true}
```

See also: [`tunestep`](lib-room.md#tunestep), [`tuned_as`](lib-room.md#tuned-as).

## step

```text
step(goal, show, ask, check, recap)
```

Makes one step of a lesson.

Table: Parameters of step

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | A short line that says what the step is for. |
| `show` | list | The actions that **SHOW ME** performs, in order. An empty list shows nothing. |
| `ask` | string | What the player has to do. |
| `check` | map | What finishes the step: a check from this library. |
| `recap` | string | The idea to keep, shown when the step is done. |

Returns: a step for the `lesson` list of a room.

```spl alone
use "room"
let lesson = [step("Play it", [], "Press any two keys.", played(2), "That is the sound as it comes."),
  step("Brighter", [turn("DIODE", "CUTOFF", 5), listen(2000)], "Turn Cutoff up while you play.", turned("DIODE", "CUTOFF", "above", 4), "A higher cutoff lets more of the sound through.")]
for s in lesson
  say s.goal + ": " + s.ask
end
```

```result
Play it: Press any two keys.
Brighter: Turn Cutoff up while you play.
```

See also: [`writestep`](lib-room.md#writestep), [`both`](lib-room.md#both), [`turned`](lib-room.md#turned), [`played`](lib-room.md#played).

## because

```text
because(why, s)
```

Why you are asked, before you do it, in terms of what is heard: because("Low notes blur.", step(...)).

Table: Parameters of because

| Parameter | Type | Description |
| --- | --- | --- |
| `why` |  |  |
| `s` |  |  |

## writestep

```text
writestep(section, part, goal, ask, recap)
```

Makes a step in which the player writes one part of one section of a song. **SHOW ME** plays the part that the band wrote, and the check is `fits`.

Table: Parameters of writestep

| Parameter | Type | Description |
| --- | --- | --- |
| `section` | string | The section, by name, such as "CHORUS". |
| `part` | whole number | The part of the band: 0 drums, 1 bass, 2 keys, 3 lead. |
| `goal` | string | A short line that says what the step is for. |
| `ask` | string | What the player has to do. |
| `recap` | string | The idea to keep, shown when the step is done. |

Returns: a step for the `lesson` list of a room.

```spl alone
use "room"
let s = writestep("VERSE", 1, "Write the bass", "Four notes, low down.", "The bass follows the kick.")
say s.show
say s.check
```

```result
[{do: "write", section: "VERSE", part: 1}, {do: "play", ms: 4000}]
{fits: ["VERSE", 1]}
```

See also: [`write`](lib-room.md#write), [`fits`](lib-room.md#fits), [`step`](lib-room.md#step).

## phasestep

```text
phasestep(phase, goal, recap)
```

Makes a step from a phase of a course. The words, the example and the check come from the course.

Table: Parameters of phasestep

| Parameter | Type | Description |
| --- | --- | --- |
| `phase` | whole number | The phase of the course, counted from 1. |
| `goal` | string | A short line that says what the step is for. |
| `recap` | string | The idea to keep, shown when the step is done. |

Returns: a step for the `lesson` list of a room.

```spl alone
use "room"
say phasestep(2, "Write note against note", "Two lines, one note each.")
```

```result
{phase: 2, goal: "Write note against note", recap: "Two lines, one note each."}
```

See also: [`passes`](lib-room.md#passes), [`step`](lib-room.md#step).

## bigknob

```text
bigknob(module, knob, label)
```

Makes a large knob beside the instrument, for one knob of a module. It has the whole range of that knob.

Table: Parameters of bigknob

| Parameter | Type | Description |
| --- | --- | --- |
| `module` | string | The module, by the name on its panel, in capitals or small letters. |
| `knob` | string | The knob, by the name on the panel. |
| `label` | string | The words to show. |

Returns: a control for the `knobs` list of a room.

```spl alone
use "room"
say bigknob("LADDER", "CUTOFF", "Brightness")
```

```result
{module: "LADDER", knob: "CUTOFF", label: "Brightness"}
```

See also: [`knobrange`](lib-room.md#knobrange), [`sliderrange`](lib-room.md#sliderrange), [`turned`](lib-room.md#turned).

## knobrange

```text
knobrange(module, knob, label, lo, hi)
```

Makes a large knob that covers a part of the range of a module knob. It reads in percent.

Table: Parameters of knobrange

| Parameter | Type | Description |
| --- | --- | --- |
| `module` | string | The module, by the name on its panel, in capitals or small letters. |
| `knob` | string | The knob, by the name on the panel. |
| `label` | string | The words to show. |
| `lo` | number | The value at the left end, in the unit of the module knob. |
| `hi` | number | The value at the right end. If it is 20 times `lo` or more, the knob moves by ratio and not by equal amounts. |

Returns: a control for the `knobs` list of a room.

```spl alone
use "room"
say knobrange("DIODE", "CUTOFF", "Cutoff", 0.5, 7)
```

```result
{module: "DIODE", knob: "CUTOFF", label: "Cutoff", lo: 0.5, hi: 7}
```

See also: [`bigknob`](lib-room.md#bigknob), [`sliderrange`](lib-room.md#sliderrange).

## sliderrange

```text
sliderrange(module, knob, label, lo, hi)
```

Makes a slider that covers a part of the range of a module knob. Sliders suit settings that are read next to each other, such as the times of an envelope.

Table: Parameters of sliderrange

| Parameter | Type | Description |
| --- | --- | --- |
| `module` | string | The module, by the name on its panel, in capitals or small letters. |
| `knob` | string | The knob, by the name on the panel. |
| `label` | string | The words to show. |
| `lo` | number | The value at the low end, in the unit of the module knob. |
| `hi` | number | The value at the high end. If it is 20 times `lo` or more, the slider moves by ratio and not by equal amounts. |

Returns: a control for the `knobs` list of a room.

```spl alone
use "room"
say [sliderrange("281 FUNCTIONS 1", "ATTACK 1", "Rise", 0.01, 1), sliderrange("281 FUNCTIONS 1", "DECAY 1", "Fall", 0.01, 2)]
```

```result
[{module: "281 FUNCTIONS 1", knob: "ATTACK 1", label: "Rise", lo: 0.01, hi: 1, slider: true}, {module: "281 FUNCTIONS 1", knob: "DECAY 1", label: "Fall", lo: 0.01, hi: 2, slider: true}]
```

See also: [`knobrange`](lib-room.md#knobrange), [`bigknob`](lib-room.md#bigknob).

## voicepart

```text
voicepart(track, label)
```

Names one part of a room that has several, such as a drum machine and a bass.

Table: Parameters of voicepart

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |
| `label` | string | The words to show. |

Returns: an entry for the `parts` list of a room.

```spl alone
use "room"
say [voicepart(0, "808"), voicepart(1, "303 A")]
```

```result
[{track: 0, label: "808"}, {track: 1, label: "303 A"}]
```

See also: [`onpart`](lib-room.md#onpart), [`drumrow`](lib-room.md#drumrow).

## drumrow

```text
drumrow(pad, label)
```

Makes a row of the drum machine that a room shows.

Table: Parameters of drumrow

| Parameter | Type | Description |
| --- | --- | --- |
| `pad` | whole number | The pad of the kit: 0 kick, 1 snare, 2 clap, 3 hat, 4 open hat, 5 tom, 6 rim, 7 bell. |
| `label` | string | The words to show. |

Returns: an entry for the `drums` list of a room.

```spl alone
use "room"
say [drumrow(0, "KICK"), drumrow(3, "HAT")]
```

```result
[{pad: 0, label: "KICK"}, {pad: 3, label: "HAT"}]
```

See also: [`hitson`](lib-room.md#hitson), [`voicepart`](lib-room.md#voicepart).

## onpart

```text
onpart(track, s)
```

Puts a step on one of the parts of a room. The room selects that part when the step begins.

Table: Parameters of onpart

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track of the part, counted from 0. |
| `s` | map | The step. |

Returns: the same step, with the `track` added.

```spl alone
use "room"
let s = onpart(0, step("Four on the floor", [], "Put a kick on every beat.", hitson(0, [0, 4, 8, 12]), "The kick is the pulse."))
say s.track
say s.check
```

```result
0
{hits: [0, [0, 4, 8, 12]]}
```

See also: [`voicepart`](lib-room.md#voicepart), [`step`](lib-room.md#step).

## hitson

```text
hitson(pad, steps)
```

Makes the check that a drum plays on certain steps. Other hits do no harm.

Table: Parameters of hitson

| Parameter | Type | Description |
| --- | --- | --- |
| `pad` | whole number | The pad of the kit, 0 to 7. 0 is the kick. |
| `steps` | list | The steps that need a hit, counted from 0. |

Returns: a check for a step.

```spl alone
use "room"
say hitson(0, [0, 4, 8, 12])
```

```result
{hits: [0, [0, 4, 8, 12]]}
```

See also: [`drumrow`](lib-room.md#drumrow), [`onpart`](lib-room.md#onpart).

## hasnotes

```text
hasnotes(n)
```

Makes the check that the pattern has enough notes.

Table: Parameters of hasnotes

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | The least number of notes. |

Returns: a check for a step.

```spl alone
use "room"
say hasnotes(5)
```

```result
{notes: 5}
```

See also: [`haspitches`](lib-room.md#haspitches), [`changed`](lib-room.md#changed).

## haspitches

```text
haspitches(n)
```

Makes the check that the pattern uses enough different pitches.

Table: Parameters of haspitches

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | The least number of pitches. |

Returns: a check for a step.

```spl alone
use "room"
say haspitches(3)
```

```result
{pitches: 3}
```

See also: [`hasnotes`](lib-room.md#hasnotes).

## Related topics

- [SPL, a tour](../spl.md)
- [Modulation](../modulation.md)
- [Mixing](../mixing.md)
