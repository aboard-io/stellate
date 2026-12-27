# Make a studio or a room

A studio here is a small instrument or lesson written as one SPL file. Open one from LIBRARY, STUDIOS & LABS, or by its address: `#/open/room/acid-line`. **EDIT SPL** shows the file. **KEEP AS MY SONG** replaces the open song with what you made in the room, and Undo brings yours back.

There are four kinds, told apart by the library at the top of the file:

| Kind | Says | Is |
| --- | --- | --- |
| [Room](#make-a-room) | `use "room"` | A lesson in steps on one instrument, like [Acid Line](acid-line.spl) or [Fux](fux.spl) |
| [Desk](#make-a-desk) | `use "sdk"` | Panels, pads and pictures laid out as you like, like [Dub Cartridge](dub-cartridge.spl) |
| [Loop studio](#make-a-loop-studio) | `use "studio"` | A drum kit and up to two bass lines for a phone: [Acid](acid.spl) and [Pulse](pulse.spl) |
| [Study](#studies-and-tools) | `use "studios"` | A script that builds a small piece with the tape and grain tools, like [Tape Study](tape-study.spl) |

To start, copy the file nearest to your idea under a new name, change it, and check it:

```sh
node tools/spl_verify.mjs ui/spl/studios/fux.spl
```

[Adding a script](../CONTRIBUTING.md) says how to put it in the Library.

## Make a room

A room's file is data. It declares `let room = {...}` with the functions of the [room library](../libraries/room.spl). This one asks for two notes.

```spl
use "room"

let room = {
  title: "TWO NOTES",
  surface: "rack",
  setup: "racks/acid-pair",
  tempo: 100,
  track: 0,
  root: 36,
  keys: [0, 3, 7, 12],
  knobs: [knobrange("DIODE", "CUTOFF", "Cutoff", 0.5, 7)],
  lesson: [
    step("Play it", [], "Press any two keys.", played(2),
      "That is the sound as it comes. Now change it."),
    step("Brighter", [turn("DIODE", "CUTOFF", 5)], "Turn Cutoff up while you play.",
      turned("DIODE", "CUTOFF", "up", 4), "A higher cutoff lets more of the sound through.")
  ]
}
say room.title
```

| Field | Is |
| --- | --- |
| `title` | Up to a few words, in capitals |
| `surface` | What the player works on: the table below |
| `setup` | For a rack, the script in [racks](../racks) that builds it |
| `knobs` | The few controls drawn big: `knobrange` or `sliderrange(module, knob, label, lowest, highest)` |
| `steps` | `true` for a sixteen-step sequencer under the rack |
| `tempo`, `track`, `kit`, `root`, `keys` | Where it starts |
| `parts`, `drums` | `voicepart(track, label)` and `drumrow(pad, label)`, when there is more than one part |
| `tuning` | `"RAST"`, `"PELOG"`, `"JUST"`, `"19 EQUAL"` and [others](../../docs/tunings.md) |
| `lesson` | The steps |

A step is `step(goal, show, ask, check, recap)`. `show` is what the room does once while the player watches, such as `cable`, `turn`, `hold` or `setstep`. `check` is what it waits for, such as `patched`, `turned`, `played`, `hitson` or `both` of two. Check for a result the player can hear, not for one control: someone may get there another way, and that counts too.

| Surface | For | Its steps |
| --- | --- | --- |
| `rack` | A modular synth and its sequencer | `step`. See [East Coast](east-coast.spl), [Horns](horns.spl) |
| `counterpoint` | Two voices on a staff | [Fux](fux.spl) |
| `ear` | A question and two or three big buttons | `earstep`. See [Ear Training](ear.spl) |
| `mix` | A playing song with its faders down | `mixstep`. See [Mix](mix.spl) |
| `chords` | Four places for chords | `chordstep`. See [Chords](chords.spl) |
| `form` | The sections of a song as blocks | `formstep`. See [Form](form.spl) |
| `melody` | A tune over four chords | `tunestep`, `tunehear`. See [Melody](melody.spl) |
| `dj` | Two decks and a mixer | `djstep`. See [DJ](dj.spl) |
| `tape` | A tape machine | `tapestep`, `tapelisten`, `tapehear`. See [Tape](tape.spl) |
| `cube` | A space of sounds or chords | `cubestep`. See [Cubes](cubes.spl) |
| `dnb` | A break and a bass | `phasestep`. See [Drum and Bass](drum-and-bass.spl) |

The library has a comment over each function that says what it takes. A new surface is code: its rules go in `A.roomKinds`, as in [room-surfaces.js](../../os/app/room-surfaces.js), and its page in `S88LessonRoom.views`, as in [lesson-views.js](../../lesson-views.js).

### A room written from data

[Genres](genres.spl) is one file for every genre there is. The Studio has the band play the genre, then hands the file the genre's record as `genre` and the song's sections as `form`. [genre-room](../libraries/genre-room.spl) writes the steps from them: hear the band, then write its most important section one part at a time, each part checked against the genre's own rules. Change a sentence there and every genre's lesson changes.

### Rooms from other musics

STELLATE 88 has the tunings, and samples such as darbuka, koto, sitar and shakuhachi. Write a room in one of those traditions with someone who plays in it: their goals, their way of teaching and their words for what you hear.

## Make a desk

A desk declares the same `let room` with `surface: "sdk"` and a `layout` of panels from the [sdk library](../libraries/sdk.spl).

```spl
use "sdk"

let room = {
  title: "THREE CHORDS",
  surface: "sdk",
  keep_song: true,
  track: 1,
  layout: split_vw([
    jam_bar(),
    canvas_view("CHORDS", [
      pad_rect(0.04, 0.2, 0.28, 0.6, "Cm", "mB", act_chord(1, [48, 55, 60, 63], 100)),
      pad_rect(0.36, 0.2, 0.28, 0.6, "Fm", "mP", act_chord(1, [53, 60, 65, 68], 100)),
      pad_rect(0.68, 0.2, 0.28, 0.6, "Gm", "mG", act_chord(1, [55, 62, 67, 70], 100))
    ])
  ], [1, 8])
}
say room.title
```

| For | Use |
| --- | --- |
| Laying out | `split_h`, `split_v`, `split_hw` and `split_vw` with sizes, `panel`, `tabs` |
| Parts of the Studio | `note_editor`, `chord_lane`, `song_form`, `synth_face`, `rack_view`, `mixer_strip`, `play_keys`, `video_view` |
| Drawing your own | `canvas_view` with `pad_rect`, `pad_circle`, `drag_dot`, `step_grid`, `orbit_dot`, `draw_text`. Places run from 0 to 1 |
| What a tap does | `act_note`, `act_chord`, `act_param`, `act_cmd`, `act_set`, `act_all` |
| What the music does | `on_beat`, `on_chord`, `on_section`, `on_note`, in a `reactions` list |
| Changes over time | `auto_curve` with `pt(bar, value, curve)`, in an `automation` list |

`state` holds values of your own, and `{state.chord}` puts one in a label. `keep_song: true` works on the song that is open. Without it the desk starts from an empty one.

## Make a loop studio

[Acid](acid.spl) and [Pulse](pulse.spl) are made for a phone and work as well on a desk. Open one from the Library, or with `?studio=acid` after the site's address. Each keeps its own draft in the browser, and **Keep as my song** brings it into the open song. [On a phone](../../../docs/IPHONE.md) says how to play one.

The file declares `let studio = {...}` with the functions of the [studio library](../libraries/studio.spl). `kind` is `"loop"`. Lists set the order on screen.

| Field | Give it |
| --- | --- |
| `title` | Up to seven capitals and digits |
| `voice`, `kit` | The names of sounds. Leave out `voice` for drums only |
| `parts` | `part(0, "808")` for the kit, and tracks 1 and 2 for bass lines. `looppart(track, label, steps)` starts at another length, up to 256 |
| `pads` | One to eight `padbutton(pad, label)`, or `looppad(pad, label, steps)` for a drum with a loop of its own |
| `tools` | `stepbutton("hit", "Hit")`, and any of `accent` `velocity` `mute` `solo` `length` |
| `switches` | For bass lines, `stepbutton` with `slide`, `accent` or `tie` |
| `sliders` | One to four. `tone(key, label)` is one setting for the song. `takebar(key, label)` can be drawn or recorded, for each section |
| `sends` | `sendbar(slot, label)`: 0 is the echo, 1 the ensemble, 2 the hall |
| `envelopes` | `envpanel("filter", label)` and `envpanel("amp", label)` |
| `bassMangles`, `drumMangles` | One to four `manglebutton(name, label)` to show first |
| `timing` | `timebar("swing", "Swing")` |
| `sectionBars`, `stepLengths` | The lengths a player can tap |
| `start` | `startpart(track, notes)`: what is there on the first run |
| `guide` | A lesson: `variation()`, or your own |

A slider's keys are `cut` `res` `drive` `fenv` `age`, and with `tone` also `glide` `width` `level`.

### Teach a variation

Replace `guide: variation(),` in Acid with this, and the lesson has one step.

```spl part
guide: {
  title: "Find a sound",
  steps: [
    {goal: "hit", ask: "Choose a drum and tap a step.",
     done: "Press Play. Can you hear where the pattern starts again?",
     miss: "Tap an empty step to put a hit back."}
  ]
},
```

The goals are `hit`, then `copy` for a new section with patterns of its own, `vary` for a change between the two, and `compare` for hearing both. Use up to four, in that order. `ask` and `done` are needed, `miss` is for someone who undoes it. A message may be 160 letters and may use `{original}` and `{copy}` for section numbers, and `{drum}` and `{step}`.

## Studies and tools

The `tool-*.spl` files are effects made of wired parts, for tape, tone generators and grains. Each has four knobs. Studies use them to build small pieces.

### Set a knob by name

`tool(track, name, knobs)` puts one on a track.

```spl
use "studios"
let loop = tool(0, "TAPE LOOP", {length: 62, again: 68})
say here.tools["TAPE LOOP"].controls[0]
```

Knobs you leave out keep their usual setting. Write a two-word name with an underscore: `wow_rate`. Four numbers in a list set all four.

### Type what you hear

A knob takes 0 to 100, or what it reads in quotes.

```spl
use "studios"
tool(0, "TAPE LOOP", {length: "500ms", again: "57%", tone: "1.5kHz", mix: 50})
tool(1, "TAPE LOOP", {length: "1 bar", again: "38%"})
insert.duration track=1 slot=0 value="2 beats"
```

It goes to the nearest place the knob has. Tape Loop's length can be a time or a length of music: `"1 bar"`, `"2 beats"`, `"1/8"`, `"dotted 1/8"`. `"Free ms"` goes back to a time. With `"1 bar"` its four heads are a beat apart.

### Set capture lengths in Loss

A loop machine can be told how long to record before it starts.

```spl
loss.length loop=0 tracks=1 value="3 beats"
loss.length loop=1 tracks=1 value="1 bar"
```

It takes 1 to 64 steps, written as beats, bars or `"7 steps"`. For an outside input use `loop.length loop=2 value="dotted 1/8"`, or `"Free"` to stop it by hand.

### Wire a studio tool

A new tool is a [patch](../../docs/effects.md) with four `KNOB` nodes and four starting values. Copy [tool-tape-loop.spl](tool-tape-loop.spl). The three `Cx` nodes in it put the first three heads a quarter, a half and three quarters of the way round the tape. `units: {len: "ms", fb: "%"}` says how a knob reads. Then add its name to a card in `editorstudios()` in [the studios library](../libraries/studios.spl), with two settings to compare:

```spl part
{name: "TAPE LOOP", knob: "LENGTH", values: [20, 80], labels: ["Short gaps", "Long gaps"],
 hint: "Four tape heads play the same sound. Can you hear the echoes alternate left and right?"}
```
