# The song format
<!-- appendix -->

A song is one object of plain data: numbers, texts, lists and objects. This page names every field of a song, with its type, its range, its default and its meaning. The names, ranges and defaults are those of the schema that the program checks each song against.

## How a song is stored

A song file (`.json`) is this object as JSON. A song picture and a song link hold the same object. The SPL command [song.put](ref/cmd-song.md#song-put) takes it as an SPL value, where [SPL types](spl-types.md) gives the ways to write one. For the ways to save and open a song, see [Songs and files](files.md).

This cell makes a whole song out of the data. It has one track, one pattern of four notes, one scene and one section. A single bass line of two bars repeats four times.

```spl
song.put value={
  name: "FOUR NOTES", bpm: 100, key: 9, scale: "MINOR",
  tracks: [
    {name: "BASS", mode: "MONO", patterns: [
      {name: "A", len: 16, notes: [[0, "A1", 3], [4, "C2", 3], [8, "E2", 3, 90], [12, "G1", 4]]}
    ]}
  ],
  scenes: [{id: "a", name: "LOOP", pats: [0]}],
  sections: [{scene: "a", bars: 8}]
}
preset.load for="patch" name="Fat saw bass" track=0
```

### How to read the tables

- The type "0 or 1" is a switch: 0 is off and 1 is on.
- "Whole number" takes no fraction. "Number" takes one.
- "Required" is a field that must be present. When any other field is missing, the song has its default.
- Tracks, patterns, operators and the other lists count from 0 in the data. The screen and most commands count from 1.
- An open object also accepts fields that this page does not name.

The program refuses an edit with a value out of range, and says which field is wrong.

### Short forms in SPL

A song in a script can use shorter forms. The script turns them into the fields below.

| In a script | In the data |
| --- | --- |
| A note as a list: `[step, pitch, length, velocity, {more}]` | A note object with `s`, `n`, `l` and `v`. The length is 1 and the velocity is 100 when they are left out |
| A pitch as a name, such as `"A1"` | A key number, 0 to 127, where C4 is 60 |
| A pad as a name on a drum track: `KICK`, `SNARE`, `CLAP`, `HAT`, `OPEN HAT`, `TOM`, `RIM`, `BELL` | A pad number, 0 to 7 |
| A track's `mode` as `POLY`, `MONO`, `DRUMS` or `AUDIO` | 0, 1, 3 or 4 |

## How the objects fit together

A song holds a list of tracks. Each track holds its sound and a list of patterns, and each pattern holds notes, mangles, lanes and subs.

The arrangement does not hold notes. It joins these objects by their places and names:

- A scene names one pattern for each track, by its place in the track's list.
- A section names a scene by its `id`, and says how many bars it lasts.
- A scene also names a chord sequence by its `id`.
- A track chooses a bus with `out`. The buses count from 1, and 0 is the master.
- A recording stays outside the object. A clip, a loop or a cube names it by a number, in `media`.

Two sections can name one scene, and two scenes can name one pattern. A change to the pattern is then heard in all of them.

A sound is a patch. A patch holds up to four operators, one filter, the envelopes, and the routes that move them. A drum track has a kit, which is a list of patches with one for each pad.

## Song

The song object is the outermost one. It holds the tempo, the key, the tracks, the arrangement and the settings of the mixer.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `v` | whole number, 1 to 5 | 5 | The version of the format |
| `name` | text, up to 24 characters | `UNTITLED` | The name of the song |
| `note` | text, up to 2000 characters | empty | A note about the song, such as the credit for a score |
| `id` | text, up to 64 characters | empty | An identifier that the program gives the song |
| `bpm` | number, 1 to 1000 | 120 | The tempo, in beats per minute |
| `swing` | number, 50 to 75 | 50 | How late the off steps fall, in percent. 50 is straight |
| `swingDiv` | 8, 16 | 16 | The note that swings: 8 for eighths, 16 for sixteenths |
| `key` | whole number, 0 to 11 | 0 | The key note, where 0 is C and 11 is B |
| `scale` | one of 16 names: see [Scales](ref/ref-scales.md) | `MINOR` | The scale |
| `meter` | object, or `null` | none | The meter that rules the grid and the staff: see [Meter](#meter). A bar still has 16 sixteenths |
| `theory` | object, or `null` | none | The IDs of the rhythm, scale, tuning and guide chosen from [Music of the world](theory.md) |
| `tuning` | object, or `null` | none | The tuning of the whole song: see [Tuning](#tuning) |
| `ref` | object, or `null` | none | The note that the tuning is set by: `n`, its number, and `hz`, its frequency. `null` is A4 at 440 Hz |
| `master` | number, 0 to 100 | 85 | The main level |
| `tracks` | list, 1 to 32 objects | required | The tracks: see [Track](#track) |
| `tempo` | list, 0 to 256 objects | empty | The points of the tempo curve: see [Tempo point](#tempo-point) |
| `swell` | number, -50 to 50 | 0 | Leans the time inside every bar, in percent. The bar keeps its length |
| `play` | object, or `null` | none | How players bring a printed score to life: `amount` in percent, where the `phrases` end, which track has the `tune` from where on, and the swells written on held notes, in `loud`. Places are in sixteenths from the start |
| `scenes` | list, 1 to 64 objects | 1 | The scenes: see [Scene](#scene) |
| `sections` | list, 0 to 512 objects | empty | The arrangement, in order: see [Section](#section) |
| `markers` | list, 0 to 512 objects | empty | The markers on the song, each with a name and a time |
| `curScene` | whole number, 0 to 63 | 0 | The scene in hand |
| `progs` | list, 1 to 64 objects | 1 | The chord sequences: see [Chord sequence](#chord-sequence) |
| `perform` | object | none | See [Ramps and stutter](#ramps-and-stutter) |
| `seed` | whole number, 0 to 1,000,000,000 | 1 | The number that chance draws from. The same seed gives the same result |
| `tables` | list, 0 to 64 objects | empty | Wave cubes drawn in the song: see [Wave cube](#wave-cube) |
| `band` | any, or `null` | none | What the composer made the song from |
| `cubes` | list, 0 to 16 objects | empty | Wave cubes recorded in the song: see [Recorded cube](#recorded-cube) |
| `paths` | list, 0 to 32 objects | empty | The library of modulation paths: see [Library path](#library-path) |
| `micro` | list, 0 to 64 objects | empty | Designs made in the song: effects, mangles, oscillators and pictures. Each has a `name` and its program |
| `pron` | object, open | none | The pronunciations of the song: a word and its sounds |
| `sampleLoops` | object, open | none | Loop points moved for this song: a sample's name and its start and end |
| `importEra` | whole number, 0 to 4 | 0 | The conversion that a brought in sample takes: 0 none, then the list in [Samples](samples.md) |
| `labs` | object | none | What the labs of the Studio are set to, by the name of the lab: see [Lab commands](ref/cmd-labs.md). The engine does not read it |
| `midiKnobs` | object, open | none | The settings of the song that follow a MIDI controller: the number of the controller, and the place of the setting. See [MIDI](midi.md) |
| `machine` | object | none | The cards, the converter and the effects processor: see [Machine](#machine) |
| `limits` | object, or `null` | none | What the song may use, each a number and left out for no limit: see [Limits of the song](#limits-of-the-song) |
| `stage` | object, or `null` | none | The stage settings for the whole mix (`bus` 0) or a single bus (counted from 1). The settings include size, walls, listener position, mix and level |
| `mixWas` | object, open, or `null` | none | What the console set on the whole song, and what was there before it. The Studio writes it, and the engine does not read it |
| `console` | object, or `null` | none | The console the song is mixed through, by name, and how far, 0 to 100: the Mix page chooses it |
| `mix` | object | none | The master strip: see [Master strip](#master-strip) |
| `optics` | object, open, or `null` | none | The Table's dial movements. Each entry in `sways` gives the slot, dial, LFO and amount, in that order |
| `film` | any, or `null` | none | The film that the picture is made from. None is no film |
| `video` | object, or `null` | none | The picture: see [Video](#video). None is no picture |
| `zones` | list, 0 to 8 objects | empty | The key zones of the keyboard: see [Key zone](#key-zone) |
| `lossDry` | whole number, 0 to 100 | 100 | How loud the song is under the Loss loops, in percent |
| `loss` | list, 0 to 4 objects | empty | The four Loss loops: see [Loss loop](#loss-loop) |
| `loops` | list, 0 to 4 objects | empty | The loops of the looper: see [Loop](#loop) |
| `tapeTable` | object | none | The tape in the Room, its loop, its heads and what stands along the tape. See [Looper, tape and deck commands](ref/cmd-loop.md) |
| `buses` | list, 0 to 16 objects | empty | The buses, none in a new song: see [Bus](#bus) |
| `remix` | object | none | The transition that is played by hand: see [Hand transition](#hand-transition) |
| `automation` | list, 0 to 64 objects | empty | Curves as long as the arrangement: see [Automation curve](#automation-curve) |
| `io` | object, open | none | The inputs, outputs, headphone mixes and MIDI ports of the song, and its low latency mode |

### Meter

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `num` | whole number, 1 to 32 | 4 | How many beats a bar has |
| `den` | 1, 2, 4, 8, 16 | 4 | The note that is one beat |
| `groups` | list, 0 to 16 of 1 to 16 | empty | How the beats are grouped, such as 3, 2 and 2 for seven beats |
| `unmetered` | 0 or 1 | 0 | No meter: the beats are not counted |
| `cycleName` | text, up to 24 characters | empty | What the cycle is called, such as Rupak |
| `step` | whole number, 0 to 8 | 0 | The steps of the grid in one beat of the cycle. 0 when a bar is the usual sixteen |
| `turned` | 0 or 1 | 0 | The cycle ends on its heavy stroke, and that stroke is on the first beat of the bar |

### Tempo point

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `bar` | number, 0 to 9999 | 0 | Where the point is, in bars from 0 |
| `bpm` | number, 1 to 1000 | 120 | The tempo at the point |
| `to` | HOLD, LINE, LATE, EARLY | `HOLD` | How the tempo goes to the next point. HOLD stays and then jumps, LINE goes straight there, LATE moves most at the end, EARLY moves most at the start |

### Ramps and stutter

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `smooth` | JUMP, STEP, 1/4, 1 BAR, 2 BARS, 4 BARS, 1/2, 8 BARS | `STEP` | How a control moves to a new value. JUMP moves at once, STEP moves on the next sixteenth, and the others take that length |
| `stutter` | 0 or 1 | 0 | Repeats the main mix |
| `stutterLen` | whole number, 0 to 4 | 2 | The length of a repeat: 0 1/4, 1 1/8, 2 1/16, 3 1/32, 4 SHRINK |

### Machine

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `gm` | 0 or 1 | 0 | The card of General MIDI sounds |
| `archive` | 0 or 1 | 0 | The card of archive sounds |
| `dac` | LADDER, CLEAN, 8-BIT | `CLEAN` | The converter of the main output |
| `led` | 0 or 1 | 0 | The low-pass filter after the converter |

### Limits of the song

Each limit is a number. A limit that is left out, or is 0, is free. [Limits](limits.md#what-a-song-may-use) says what happens at each one.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `tracks` | whole number, 0 to 32 | 0 | How many tracks sound. Later tracks are silent and stay in the song |
| `voices` | whole number, 0 to 1024 | 0 | How many notes sound at once in the whole song |
| `operators` | whole number, 0 to 65535 | 0 | How many places for operators the sounding notes share |
| `slots` | whole number, 0 to 4 | 0 | How many operators of each patch sound |
| `effects` | whole number, 0 to 65535 | 0 | The cycles for the effects |
| `rate` | whole number, 0 to 192000 | 0 | The sample rate of the mix, in hertz |
| `bits` | whole number, 0 to 24 | 0 | The length of the words of the mix, in bits |
| `memory` | whole number, 0 to 1,048,576 | 0 | The room for samples, tables, takes and cubes together, in KB |
| `converter` | CLEAN, LADDER, 8-BIT | `CLEAN` | The converter of every track that has none of its own |

### Master strip

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `inserts` | list, 0 to 10,000,000 objects | empty | The effects on the whole mix, in series: see [Insert](#insert) |
| `consoleDrive` | number, 0 to 100 | 0 | How hard the mix drives the console stage |
| `consoleOn` | 0 or 1 | 1 | The console stage |
| `gain` | number, -24 to 24 | 0 | The gain before the master strip, in decibels |
| `monoBass` | 0 or 1 | 1 | Makes the bass mono |
| `monoHz` | number, 40 to 300 | 120 | The frequency under which the bass is mono, in hertz |
| `width` | number, 0 to 200 | 100 | How wide the mix is: 100 as it is mixed, 0 one channel, 200 the sides twice as loud |
| `comp` | 0 or 1 | 1 | The compressor |
| `bus` | 0 or 1 | 0 | The bus compressor |
| `busThr` | number, -40 to 0 | -12 | The level at which the bus compressor starts to work, in decibels |
| `busRatio` | number, 1.5 to 10 | 4 | How hard the bus compressor works. 2 is gentle, 4 is firm and 10 is hard |
| `busAtk` | number, 0.1 to 30 | 10 | How soon the bus compressor starts, in milliseconds. A slow one lets the hits through |
| `busRel` | number, 0 to 1200 | 0 | How soon the bus compressor lets go, in milliseconds. 0 follows the music |
| `busMake` | number, 0 to 15 | 0 | The level added after the bus compressor, in decibels |
| `busMix` | number, 0 to 100 | 100 | How much of the compressed sound you hear, in percent |
| `busHp` | number, 0 to 300 | 60 | The frequency under which the bus compressor does not listen, in hertz. 0 is off |
| `glue` | number, 0 to 100 | 0 | How much the compressor does |
| `tape` | number, 0 to 100 | 0 | How much tape saturation |
| `limiter` | 0 or 1 | 1 | The limiter |
| `ceiling` | number, -12 to 0 | -1 | The highest level that the limiter lets through, in decibels |
| `bits` | whole number, 4 to 16 | 16 | The word length of the output |
| `dither` | 0 or 1 | 1 | Adds noise that hides the steps of a short word |
| `eq` | object | none | The equalizer: see [Equalizer](#equalizer) |

### Key zone

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `t` | whole number, 0 to 31 | required | The track that the zone plays |
| `lo` | whole number, 0 to 127 | 0 | The lowest key |
| `hi` | whole number, 0 to 127 | 127 | The highest key |
| `ch` | whole number, 0 to 16 | 0 | The MIDI channel that the zone takes. 0 is every channel |
| `tr` | whole number, -48 to 48 | 0 | Transposes the keys, in semitones |
| `vlo` | whole number, 1 to 127 | 1 | The lowest velocity that the zone takes |
| `vhi` | whole number, 1 to 127 | 127 | The highest velocity that the zone takes |
| `pedal` | 0 or 1 | 1 | Lets the sustain pedal reach the zone |
| `thru` | whole number, 0 to 4 | 0 | The port that the keys also go out on: 0 off, 1 to 4 are A to D |

### Loop

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `k` | whole number, 0 to 3 | required | Which of the four loops it is |
| `media` | whole number, 1 to 2,147,483,647 | required | The recording, by its number |
| `steps` | number, 1 to 65536 | 16 | The length, in sixteenths |
| `at` | number, 0 to 65536 | 0 | Where the first frame falls, in sixteenths |
| `level` | number, 0 to 200 | 100 | The level, in percent |
| `fade` | number, 0 to 100 | 100 | How much of the loop is left after each pass, in percent |
| `track` | whole number, -1 to 31 | -1 | The track that the loop plays through. -1 is the main mix |
| `stop` | 0 or 1 | 0 | Holds the loop stopped |
| `firstMedia` | whole number, 1 to 2,147,483,647 | 1 | The recording of the first copy |
| `latestMedia` | whole number, 1 to 2,147,483,647 | 1 | The recording of the latest copy |
| `passCount` | whole number, 1 to 2,147,483,647 | 1 | How many copies there are |
| `passPhase` | number, 0 to 1 | 0 | Where in a pass the loop stands, from 0 to 1 |

### Hand transition

The names are in [Transitions](ref/ref-transitions.md).

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `mode` | one of 24 names, or its number | `STUTTER` | The transition |
| `length` | 1/4 BAR, 1/2 BAR, 1 BAR, 2 BARS, 4 BARS, 8 BARS, or its number, 0 to 5 | `1 BAR` | How long the transition lasts |
| `quant` | NOW, 1/16, BEAT, BAR, END | `END` | When the transition starts after the button |
| `mix` | number, 0 to 100 | 100 | How much of the transition you hear, in percent |
| `target` | whole number, -1 to 31 | -1 | The track that it works on. -1 is the whole mix |
| `seed` | whole number, 0 to 1,000,000,000 | 1 | The number that its chance draws from |
| `slice` | SHRINK, 1/4, 1/8, 1/16, 1/32 | `SHRINK` | The length of the pieces that the transition cuts |
| `curve` | LIN, EXP | `EXP` | How the change runs |
| `hold` | 0 or 1 | 0 | Keeps the transition on after the button is let go |
| `amount` | number, 0 to 100 | 50 | How much the transition does |
| `edit` | RANDOM, SWAP 2+4, KICK PUSH, LAST BEAT, HALF REVERSE, ONE TWICE | `RANDOM` | How SPLICER rearranges the bar |

### Automation curve

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `id` | text, up to 32 characters | required | The identifier of the curve |
| `name` | text, up to 32 characters | `AUTOMATION` | The name of the curve |
| `target` | object, open | required | What the curve moves: see the next table |
| `mode` | override, offset | `override` | `override` replaces the value. `offset` adds to it |
| `on` | 0 or 1 | 1 | Runs the curve |
| `points` | list, 0 to 256 objects | empty | The points of the curve: see the second table below |

The target of a curve is an open object with these fields.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `track` | whole number, 0 to 31 | 0 | The track |
| `param` | text, up to 32 characters | `cutoff` | The parameter |
| `label` | text, up to 24 characters | empty | The name on the screen |
| `k` | whole number, 0 to 15 | 0 | Which one, when the parameter has several, such as the sends. For a send, the bus, from 0 |
| `lo` | number, -1000 to 10000 | 0 | The value at the bottom of the curve |
| `hi` | number, -1000 to 10000 | 100 | The value at the top of the curve |
| `module` | text, up to 32 characters | empty | The rack module, when the target is a module |
| `knob` | text, up to 32 characters | empty | The knob of the module |

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `bar` | number, 0 to 9999 | required | Where the point is, in bars from 0 |
| `val` | number, 0 to 1 | required | The value, from the bottom to the top of the range |
| `curve` | linear, exp, log, smooth, step | `linear` | The shape of the line to the next point |

## Track

A track is one line of the song: its sounds, its patterns and its strip on the mixer. For what the fields do in use, see [Tracks](tracks.md).

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `lock` | object, or `null` | none | The lines that notes are drawn to: see [Lock](#lock) |
| `chalk` | object, or `null` | none | What is drawn on the track's sheet in the Handwriting room: see [Chalk](#chalk) |
| `stickies` | list, 0 to 256 objects | empty | The effects and movements on the track. Each entry has a recipe ID, a start in bars, a length in beats and an amount |
| `bounce` | object | none | The printed take number and the clips, comp choices or mixer state to restore with Unbounce. An added track points to the same take. |
| `freeze` | object | none | The rendered take. Its `media` is the take number. A `stale` value of 1 means the song has changed since it was made. |
| `name` | text, up to 24 characters | required | The name of the track |
| `color` | RED, ORANGE, YELLOW, GREEN, TEAL, SKY, PURPLE or PINK | `RED` | The color of the track |
| `mode` | 0, 1, 3, 4 | required | How the track plays: 0 POLY, 1 MONO, 3 DRUMS, 4 AUDIO |
| `patch` | object, or `null` | none | The sound of the track: see [Patch](#patch) |
| `kit` | list, 1 to 16 objects, or `null` | none | The pads of a drum track, one patch for each. Pads 0 to 7 play |
| `lyric` | text, up to 2000 characters | empty | The words that the track sings |
| `word` | whole number, 0 to 99999 | 0 | The word in hand |
| `level` | number, 0 to 100 | 80 | The level of the fader |
| `pan` | number, -100 to 100 | 0 | The place between left and right |
| `depth` | number, 0 to 100, or `null` | none | Distance from the front of the stage (0) to the back (100). A strip with no depth plays off the stage |
| `width` | number, 0 to 200 | 100 | The stereo width, in percent |
| `sends` | list, 0 to 16 of 0 to 100 | empty | The amounts to the buses, in their order |
| `mute` | 0 or 1 | 0 | Silences the track |
| `solo` | 0 or 1 | 0 | Plays only the soloed tracks |
| `padMute` | whole number, 0 to 65535 | 0 | The muted pads, one bit for each pad |
| `padSolo` | whole number, 0 to 65535 | 0 | The soloed pads, one bit for each pad |
| `patterns` | list, 1 to 64 objects | required | The patterns: see [Pattern](#pattern) |
| `cur` | whole number, 0 to 63 | 0 | The pattern in hand |
| `div` | whole number, 0 to 4 | 1 | The length of a step: 0 1/8, 1 1/16, 2 1/32, 3 1/8 T, 4 1/16 T |
| `groove` | number, -100 to 100 | 0 | Plays the track late or early. Under 0 is early |
| `human` | number, 0 to 100 | 0 | Loosens the timing of the notes |
| `shuffle` | number, 0 to 100 | 0 | Plays every second sixteenth late. 100 is half a sixteenth. The song's swing comes on top |
| `dynamics` | number, 0 to 200 | 100 | How far apart the loud and soft notes are: 100 as written, 0 all alike, 200 twice as far |
| `clock` | RESET, FREE | `RESET` | RESET starts the pattern again with each section. FREE runs on |
| `snap` | 0 or 1 | 1 | Keeps written notes in the scale |
| `midiCh` | whole number, 0 to 16 | 1 | The MIDI channel that plays the track. 0 is every channel |
| `midiPort` | whole number, 0 to 4 | 0 | The port that the notes go out on: 0 off, 1 to 4 are A to D |
| `midiOutCh` | whole number, 1 to 16 | 1 | The channel that the notes go out on |
| `midiLocal` | 0 or 1 | 1 | Plays the track here as well as by MIDI |
| `console` | 0 or 1 | 0 | The console stage of the track |
| `follow` | OFF, DEGREE, SEMITONE, CHORD TONES | `DEGREE` | How the notes follow the chords. A drum track does not follow |
| `still` | 0 or 1 | 0 | With follow OFF: 1 keeps the notes as they are written when a hand changes the chords. 0 lets the change move them |
| `inserts` | list, 0 to 10,000,000 objects | empty | The effects of the track, in series: see [Insert](#insert) |
| `decay` | number, 0 to 100 | 50 | One control over the decays of the sound. 50 leaves them as they are |
| `dac` | SONG, LADDER, CLEAN, 8-BIT | `SONG` | The converter of the track. SONG uses the song's |
| `tuning` | object, or `null` | none | The track's own tuning: see [Tuning](#tuning) |
| `para` | OFF, PARA, DIVIDE | `OFF` | Many oscillators into one filter, on a POLY track |
| `paraTrig` | ANY, FIRST | `ANY` | The notes that start the shared envelopes: any note or the first |
| `place` | object | none | The place of the track around the listener: see [Place](#place) |
| `role` | AUTO, DRUMS, BASS, LEAD, VOICE, PAD, KEYS, OTHER | `AUTO` | What the automatic mixer takes the track for |
| `sounds` | list, 0 to 15 objects | empty | More sounds that a section can choose: see [Track sound](#track-sound) |
| `lang` | EN, LA, JA, ES, KO, FR, DE, IT, PT, IPA | `EN` | The language of the words: English, Latin or Japanese |
| `wordsFrom` | whole number, -1 to 31 | -1 | The track whose words this track sings. -1 is its own |
| `manyVoices` | object, or `null` | none | What the track makes of more than one note at a time, when it sings: see [More than one voice](#more-than-one-voice) |
| `voiceOf` | whole number, -1 to 31 | -1 | The track whose echo or hum this one is. Its notes are made from the notes of that track. -1 is nobody's |
| `stands` | whole number, -1 to 63 | -1 | The number of the synth in the Room that plays this track's rack or drum machine. -1 means none |
| `playsInto` | whole number, -1 to 31 | -1 | The track whose instrument this track's notes play. -1 is its own. In a script, the name of the track works too |
| `eq` | object | none | The equalizer: see [Equalizer](#equalizer) |
| `lossSends` | list of 4 of 0 to 100 | 0, 0, 0, 0 | The amounts to the four Loss loops |
| `auxOut` | list of 4 of 0 to 16 | 0, 0, 0, 0 | Where each of a rack's aux outputs goes: 0 its main output, otherwise a bus, counted from 1 |
| `out` | whole number, 0 to 16 | 0 | Where the strip goes: 0 the master, otherwise a bus, counted from 1 |
| `vca` | whole number, 0 to 16 | 0 | The bus whose VCA fader turns this track up and down, counted from 1. 0 is none |
| `sendPre` | list, 0 to 16 of 0 or 1 | empty | Takes each send before the fader |
| `phase` | 0 or 1 | 0 | Turns the polarity over |
| `free` | 0 or 1 | 0 | A free track: its clips stand anywhere along the song |
| `freeKind` | MIDI, AUDIO | `MIDI` | What the clips of a free track hold |
| `timeBase` | SECONDS, BEATS, SMPTE | `SECONDS` | What the times of a free track are counted in |
| `fps` | number, 23.976 to 60 | 30 | The frames in a second, for SMPTE |
| `autoMode` | READ, TOUCH, LATCH, WRITE | `READ` | A word kept for how the fader would write automation. Nothing records from it yet |
| `freeClips` | list, 0 to 512 objects | empty | The clips of a free track |
| `vecOn` | 0 or 1 | 0 | The vector stick, which balances the four operators |
| `vecX` | number, 0 to 100 | 50 | The stick from left to right |
| `vecY` | number, 0 to 100 | 50 | The stick from bottom to top |
| `vecOrbit` | whole number, 0 to 3 | 0 | Moves the stick by itself: 0 off, 1 a circle, 2 a figure of eight, 3 from side to side |
| `host` | object, open, or `null` | none | The studio instrument that the track plays: its `id`, version, name and state. `notes` is KEYS, or OWN when it plays by itself |
| `preset` | object, or `null` | none | The preset that its instrument began from. A script does not need it |
| `units` | object: a machine's id to its own `mode`, `kit`, `patch` and other fields of a track | none | The drum machines in the track's rack that the keys of the track do not play. [Drum machines](racks.md#drum-machines) |
| `mic` | object, or `null` | none | The microphone chosen for it, and how far away it is, in meters. The engine does not read it |
| `mixWas` | object, open, or `null` | none | What the song's console set on this track, and what was there before it. The Studio writes it, and the engine does not read it |
| `kindWas` | object, open, or `null` | none | The last sound the track had of each other kind, by the name of the kind. The Studio writes it, and the engine does not read it |
| `midiKnobs` | object, open | none | The settings of the track that follow a MIDI controller: the number of the controller, and the place in the track |
| `vid` | whole number, 0 to 4 | 0 | The video layer that the notes play: 0 none |
| `clips` | list, 0 to 256 objects | empty | The recordings of an AUDIO track: see [Audio clip](#audio-clip) |
| `comps` | list, 0 to 64 objects | empty | The comps of an AUDIO track: see [Comp](#comp) |
| `arm` | 0 or 1 | 0 | An armed track, which low latency mode looks at |
| `monitor` | OFF, AUTO, IN | `AUTO` | When the track lets you hear its input. The song keeps it and nothing uses it yet |
| `inputBus` | whole number, -1 to 15 | 0 | The input that the track records, in the list of `io`. Kept, and not used yet |
| `outputBus` | whole number, 0 to 15 | 0 | The output that the track plays to, in the list of `io`. Kept, and not used yet |
| `cueSend` | list, 0 to 2 of 0 to 1 | empty | How much goes to each headphone mix. Kept, and not used yet |
| `extPlugins` | list, 0 to 4 objects | empty | The plug-ins on the track. Kept, and not heard yet |

### Track sound

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `name` | text, up to 24 characters | required | The name of the sound |
| `patch` | object, or `null` | none | The sound: see [Patch](#patch) |
| `kit` | list, 1 to 16 objects, or `null` | none | The pads, on a drum track |

### Place

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `render` | OFF, PHONES, SPEAKERS | `OFF` | How the place is made: for headphones, for loudspeakers, or off |
| `az` | number, -180 to 180 | 0 | The direction around the listener, in degrees. 0 is in front |
| `el` | number, -90 to 90 | 0 | The height, in degrees. 90 is overhead |
| `dist` | number, 0.5 to 50 | 2 | The distance, in meters |
| `doppler` | 0 or 1 | 0 | Bends the pitch as the track moves |
| `air` | 0 or 1 | 1 | Dulls the sound with distance |

### Lock

The lines that notes are drawn to in the note editor and on the sheet. The engine does not read it: the notes are written where they sound.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `to` | text, up to 80 characters | `key` | `key`, `chord`, `semi`, `free`, or the id of a scale or tuning |
| `pull` | number, 0 to 100 | 100 | How strongly pitch goes to the lines |
| `grid` | number, 0.25 to 16 | 1 | The grid for time, in sixteenths |
| `time` | number, 0 to 100 | 0 | How strongly the starts of marks go to the grid |
| `name` | text, up to 60 characters | empty | The name of the scale or tuning |
| `steps` | list, 0 to 128 of 0 to 12800 | empty | The steps of the scale or tuning, in cents above the key. They are kept here, so the song needs no list of scales |
| `period` | number, 1 to 12800 | 1200 | Where the steps begin again, in cents. 1200 is an octave |
| `names` | list, 0 to 128 of texts of up to 16 characters | empty | The names of the steps |
| `up` | list, 0 to 64 of -64 to 128 | empty | The steps used on the way up, from 1. Empty is all |
| `down` | list, 0 to 64 of -64 to 128 | empty | The steps used on the way down, from 1. Empty is all |

### Chalk

Each mark writes notes into clips using the track’s lock and the song’s chords. The engine plays those notes.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `how` | slide, keys | `slide` | `slide` bends one note along a line, `keys` strikes a note for each line of the paper |
| `hide` | 0 or 1 | 0 | 1 hides the sheet |
| `strokes` | list, 0 to 1200 objects | empty | The marks: see below |
| `put` | list, 0 to 512 of 0 to 8,388,608 | empty | Where it was saved: a bar, how many bars, and so on in pairs |

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `k` | whole number, 0 to 3 | required | What drew it: 0 line, 1 dots, 2 shade, 3 scribble |
| `m` | list, 3 to 1200 of 0 to 4,294,967,296 | required | Its points, three numbers for each: the time in 1/32 of a sixteenth from the start of the song, the pitch in cents (on drums 100 is a line of the kit), and how hard, 1 to 127 |
| `q` | number, 0 to 100 | 0 | How far it is straightened, 0 to 100 |

### More than one voice

The engine does not read these. The commands that set them write what they mean into the sound, the chance of the notes and the track of the second voice.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `how` | TOGETHER, DOUBLE, ECHO, THIRD, TOP, HUM | required | `TOGETHER`: all the notes of a chord sing the same syllable. `DOUBLE`: two singers on the one line. `ECHO`: the same words again, later, on a track that follows this one. `TOP`: the top note only. `HUM`: the notes under the top one hum, on a track that follows this one |
| `beats` | number, 0.25 to 32 | 2 | How much later the echo is, in beats |
| `apart` | SAME, OCTAVE | `SAME` | Where the second singer of `DOUBLE` is: on the `SAME` note or an `OCTAVE` away |
| `hum` | OO, AH | `OO` | The vowel of `HUM`: `OO` or `AH` |
| `third` | ABOVE, BELOW | `BELOW` | Where the voice of `THIRD` sings: `ABOVE` or `BELOW` the line |
| `was` | object, or `null` | none | The number of singers, their harmony and their mixture before the choice, to go back to |

### Audio clip

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `media` | whole number, 1 to 2,147,483,647 | required | The recording, by its number |
| `at` | number, 0 to 1,048,576 | 0 | Where the clip starts, in sixteenths |
| `from` | whole number, 0 to 2,147,483,647 | 0 | The first frame of the recording that plays |
| `len` | whole number, 0 to 2,147,483,647 | 0 | How many frames play. 0 is the whole recording |
| `loops` | whole number, 1 to 64 | 1 | How many times the clip plays |
| `fadeIn` | whole number, 0 to 2,147,483,647 | 0 | The length of the fade in, in frames |
| `fadeOut` | whole number, 0 to 2,147,483,647 | 0 | The length of the fade out, in frames |
| `gain` | number, -60 to 24 | 0 | The gain, in decibels |
| `lock` | 0 or 1 | 1 | Follows the tempo of the song and keeps the pitch |
| `bpm` | number, 1 to 1000 | 120 | The tempo that the clip was recorded at |
| `mute` | 0 or 1 | 0 | Silences the clip |
| `rev` | 0 or 1 | 0 | Plays the clip backwards |
| `pitch` | number, -48 to 48 | 0 | Transposes the clip, in semitones. Its length stays the same, except in the mode REPITCH |
| `formantKeep` | 0 or 1 | 0 | Keeps the tone of the voice as pitch moves in FULL |
| `formant` | number, -12 to 12 | 0 | Moves the spectral envelope in FULL, in semitones |
| `loopXfade` | whole number, 0 to 48000 | 0 | Length in frames of the fades at a loop join |
| `cuts` | list, 0 to 4096 of 1 to 1,000,000,000 | empty | Joins in an edited take, in frames. Playback softens these joins |
| `curve` | whole number, 0 to 2 | 0 | The shape of the fades: 0 smooth, 1 equal power, 2 straight |
| `mode` | BEATS, TONES, TEXTURE, FULL, REPITCH | `FULL` | How the clip follows the tempo: see [Recording audio](recording.md) |
| `grain` | number, 10 to 500 | 100 | The length of a grain in the mode TEXTURE, in milliseconds |
| `flux` | number, 0 to 100 | 25 | How far the grains scatter in the mode TEXTURE, in percent |
| `marks` | list, 0 to 4096 lists | empty | The markers. Each is a list of a frame of the take and the place it is tied to, in sixteenths from the start of the clip |
| `hits` | list, 0 to 20000 of 0 to 1,000,000,000 | empty | The attacks that were found in the take, in frames |
| `passes` | list, 0 to 256 of 0 to 1,000,000,000 | empty | In a recording round a loop, the frames where the later passes begin |
| `name` | text, up to 40 characters | empty | The name on the clip |
| `col` | whole number, 0 to 7 | 0 | The color of the clip: 0 blue, 1 green, 2 amber, 3 red, 4 violet, 5 cyan, 6 gray, 7 black. Left out, it is the color of the track |
| `comp` | text, up to 16 characters | empty | The comp that made the clip, by its `id`. Empty is none |
| `sung` | object | none | The notes that were found in the recording, and what was done to them: see [Putting a voice in tune](sung-notes.md) |

### Comp

A comp makes one performance out of parts of several takes. The program makes clips from it, and each of them carries the `id` of the comp.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `id` | text, up to 16 characters | required | The name that its clips refer to |
| `name` | text, up to 24 characters | `Comp` | The name on the screen |
| `at` | number, 0 to 1,048,576 | 0 | Where the comp starts, in sixteenths from the start of the song |
| `len` | number, 0.02 to 1,048,576 | 16 | Its length in sixteenths |
| `fade` | number, 0 to 500 | 10 | The length of the crossfade at each join, in milliseconds |
| `lock` | 0 or 1 | 1 | Keeps the comp on its bars when the tempo changes |
| `bpm` | number, 1 to 1000 | 120 | The tempo at which the takes were recorded |
| `lanes` | list, 1 to 64 objects | required | The takes to choose from |
| `parts` | list, 1 to 1024 objects | required | The parts that play, in order |

A lane is one take.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `media` | whole number, 1 to 2,147,483,647 | required | The take, by its number |
| `from` | whole number, 0 to 2,147,483,647 | 0 | The first frame of the take that belongs to the lane |
| `name` | text, up to 24 characters | `Take` | The name of the lane |
| `col` | whole number, 0 to 7 | 0 | The color of the lane |

A part plays one lane until the next part begins.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `lane` | whole number, 0 to 63 | 0 | The lane that plays, counted from 0 |
| `q` | number, 0 to 1,048,576 | 0 | Where the part begins, in sixteenths from the start of the comp |

### Tuning

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `name` | text, up to 24 characters | `EQUAL` | The name of the tuning |
| `scale` | list, 0 to 256 of 0 to 100000 | empty | The cents of each step above the root. The last is where the scale repeats |
| `map` | list, 0 to 256 of -1 to 255 | empty | The step that each key plays. -1 is no step |
| `size` | whole number, 0 to 256 | 0 | The length of the map |
| `octave` | whole number, 0 to 256 | 0 | The steps from one repeat of the map to the next. 0 is the whole scale |
| `first` | whole number, 0 to 127 | 0 | The lowest key that is tuned |
| `last` | whole number, 0 to 127 | 127 | The highest key that is tuned |
| `root` | whole number, 0 to 127 | 60 | The key of step 0 |
| `keyed` | 0 or 1 | 0 | Puts the root on the key of the song |
| `ref` | whole number, -1 to 127 | -1 | The key that has a set pitch. -1 is none |
| `hz` | number, 0 to 20000 | 0 | The pitch of that key, in hertz |

## Patch

A patch is a sound: up to four operators, an algorithm that joins them, a filter, envelopes, low-frequency oscillators and routes. The chapter [Sound](sound.md) describes them.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `name` | text, up to 24 characters | `INIT` | The name of the sound |
| `algo` | whole number, 0 to 11: see [Algorithms](ref/ref-algorithms.md) | 11 | How the operators are joined. 11 is LAYER, where all four are heard |
| `filter` | whole number, 0 to 40: see [Filters](ref/ref-filters.md) | 1 | The type of the filter |
| `fshape` | number, 0 to 127 | 64 | The extra control of the filter. What it does depends on the type |
| `rack` | list, 0 to 12 of 0 to 100 | empty | Where the twelve knobs of a rack or a studio instrument stand, in percent. An empty place is 50 |
| `rackCube` | 0 or 1 | 0 | Moves knobs 2 and 3 of the rack with the Y and Z of the operator, as its X moves knob 1 |
| `cut` | number, 0 to 127 | 110 | The cutoff |
| `res` | number, 0 to 127 | 10 | The resonance |
| `drive` | number, 0 to 127 | 0 | The drive into the filter |
| `grit` | number, 0 to 127 | 0 | The rough edge of the filter |
| `filter2` | whole number, 0 to 40: see [Filters](ref/ref-filters.md) | 0 | The type of the second filter, after the drive. 0 is off |
| `cut2` | number, 0 to 127 | 127 | The cutoff of the second filter |
| `res2` | number, 0 to 127 | 0 | The resonance of the second filter |
| `fenv2` | number, -127 to 127 | 0 | How far the envelope of the filter moves the second cutoff |
| `fshape2` | number, 0 to 127 | 64 | The extra control of the second filter. What it does depends on the type |
| `push` | number, -24 to 24 | 0 | The gain into the drive, in decibels, while the second filter is on |
| `keytrack` | number, 0 to 100 | 30 | How much the cutoff follows the key, in percent |
| `fenv` | number, -127 to 127 | 0 | How far the modulation envelope moves the cutoff |
| `menv` | object | none | The modulation envelope: see [Envelope](#envelope) |
| `glide` | number, 0 to 5000 | 0 | The time from one pitch to the next, in milliseconds |
| `glideMode` | whole number, 0 to 2 | 0 | When notes glide: 0 ALWAYS, 1 LEGATO, 2 SLIDE |
| `keep` | whole number, 0 to 1 | 0 | Keeps the voice as it stands when a new note starts, with what still rings in it |
| `priority` | whole number, 0 to 2 | 0 | The key that a MONO track plays when several are held: 0 the last, 1 the lowest, 2 the highest |
| `again` | whole number, 0 to 1 | 0 | Starts the envelopes again when a key is played while another is held |
| `voices` | whole number, 0 to 32 | 0 | How many notes a POLY track plays at once. 0 is as many as the engine has |
| `accent` | number, 0 to 100 | 50 | What an accented note adds |
| `panMode` | whole number, 0 to 3 | 0 | How the voices spread: 0 CENTER, 1 ALTERNATE, 2 RANDOM, 3 BY KEY |
| `width` | number, 0 to 200 | 30 | How far the voices spread |
| `bits` | whole number, 8 to 16 | 16 | The word length of the voice |
| `rate` | whole number, 0 to 3 | 0 | The sample rate of the voice: 0 FULL, 1 32K, 2 22K, 3 11K |
| `law` | whole number, 0 to 1 | 0 | How the word is coded: 0 LINEAR, 1 COMPAND |
| `crush` | number, 0 to 100 | 0 | Lowers the sample rate further |
| `age` | number, 0 to 127 | 0 | The wear of the machine |
| `level` | number, 0 to 127 | 90 | The level of the sound |
| `note` | whole number, 0 to 127 | 60 | The key that a pad plays at |
| `choke` | whole number, 0 to 16 | 0 | Pads with the same number cut each other off. 0 is none |
| `slop` | number, 0 to 100 | 15 | How far the voices drift apart |
| `micPair` | whole number, 0 to 1 | 0 | Uses a pair of microphones in place of one |
| `micLX` | whole number, 0 to 100 | 27 | The left microphone, from side to side |
| `micLY` | whole number, 0 to 100 | 62 | The left microphone, from back to front |
| `micRX` | whole number, 0 to 100 | 73 | The right microphone, from side to side |
| `micRY` | whole number, 0 to 100 | 62 | The right microphone, from back to front |
| `micHeight` | whole number, 0 to 100 | 32 | The height of the microphones |
| `micPattern` | whole number, 0 to 2 | 1 | The pattern of the microphones |
| `player` | number, 0 to 100 | 0 | How much a modeled instrument shapes a phrase as a player does, in percent |
| `handling` | number, 0 to 100 | 50 | The noise of the hands on the instrument, in percent |
| `board` | number, 0 to 100 | 0 | The body of a modeled instrument, in percent |
| `sympathy` | number, 0 to 100 | 0 | The open strings that ring with the played ones, in percent |
| `hammerNoise` | number, 0 to 100 | 0 | The noise of the hammers, in percent |
| `gain` | number, -24 to 24 | 0 | Levels the sound with others, in decibels |
| `speech` | object | none | The speaking voice: see [Speech](#speech) |
| `ops` | list, 1 to 4 objects | 1 | The operators, A to D: see [Operator](#operator) |
| `lfo` | list, 0 to 4 objects | empty | The low-frequency oscillators: see [LFO](#lfo) |
| `mod` | list, 0 to 32 objects | empty | The routes: see [Route](#route) |
| `drv` | object, or `null` | none | The tick tables of the music driver: see [Music driver](#music-driver) |
| `chip` | object, or `null` | none | The chip voices and their macros: see [Chip](#chip) |
| `paths` | list, 0 to 4 objects | empty | The paths of the sound: see [Path](#path) |
| `strip` | object, or `null` | none | The strip of a drum pad: see [Pad strip](#pad-strip) |
| `materialMode` | whole number, 0 to 5 | 0 | The kind of the shared body that the operators sound through |
| `materialOrigin` | list, 0 to 16 of 0 to 100 | empty | The resting place of each control of the body |
| `materialMix` | list, 0 to 16 of 0 to 1 | empty | The mix of the contacts, bodies and pickups |
| `materialCorners` | list, 0 to 4 lists | empty | The settings at the four corners of the body's square |
| `material` | list, 0 to 22 of 0 to 100 | empty | The controls of the shared body, in the order of `Material.h` |
| `n9Input` | list, 0 to 4 lists | empty | Inputs from other tracks: the track, the operator, the mode and the amount |
| `n9Mat` | list, 0 to 12 lists | empty | Links between the operators: from, to, the mode and the amount |

### Speech

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `rate` | number, 10 to 400 | 100 | The speed of the speech, in percent |
| `size` | number, 10 to 400 | 100 | The size of the speaker, in percent |
| `vib` | number, 0 to 100 | 30 | The depth of the vibrato |
| `glide` | number, 0 to 100 | 35 | How slowly the pitch moves between words |

### Envelope

An operator has an amplitude envelope in `env`, and a patch has a modulation envelope in `menv`. A new patch has a modulation envelope of 5, 300, 0 and 300.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `a` | number, 0 to 60000 | 2 | The attack, in milliseconds |
| `d` | number, 0 to 60000 | 400 | The decay, in milliseconds |
| `s` | number, 0 to 100 | 80 | The sustain level, in percent |
| `r` | number, 0 to 60000 | 300 | The release, in milliseconds |
| `pts` | list, 0 to 16 lists | empty | The points of a drawn envelope, which replaces the four stages. Each is a time in milliseconds, a level of 0 to 100 and a curve of -100 to 100 |
| `sus` | whole number, -1 to 15 | -1 | The point where a held note waits. -1 is none |
| `ls` | whole number, -1 to 15 | -1 | The first point of the loop. -1 is none |
| `le` | whole number, -1 to 15 | -1 | The last point of the loop. -1 is none |
| `loop` | NONE, REPEAT, ALTERNATE, HOLD | `NONE` | How the loop runs. REPEAT goes back at once, ALTERNATE goes back and forth, HOLD runs through and stays on the last point |
| `inv` | 0 or 1 | 0 | Turns the envelope upside down |
| `beats` | 0 or 1 | 0 | Makes the times of the points thousandths of a beat instead of milliseconds |
| `over` | 0 or 1 | 0 | Lays the envelope over an instrument that shapes its own notes, such as a piano. Without it and without points, that instrument plays as it does |
| `ring` | 0 or 1 | 0 | The instrument plays on under the release after the key goes up, and does not stop by itself |

### LFO

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `shape` | whole number, 0 to 13: see [LFO shapes](ref/ref-lfo.md) | 0 | The shape |
| `rate` | number, -64 to 127 | 50 | The speed when `div` is 0. Under 0 is slower than 50 seconds for a cycle |
| `phase` | number, 0 to 360 | 0 | Where in its cycle it starts, in degrees |
| `div` | whole number, 0 to 20: see [LFO shapes](ref/ref-lfo.md) | 0 | The length of a cycle in the tempo of the song. 0 is free |
| `delay` | number, 0 to 10000 | 0 | How long the LFO takes to fade in, in milliseconds |
| `retrig` | 0 or 1 | 1 | Starts again with each note |
| `uni` | 0 or 1 | 0 | Moves in one direction from the value and not both |
| `depth` | number, 0 to 100 | 100 | The amount before any route changes it |
| `glide` | number, 0 to 100 | 0 | How much of a step the drawn and the random shapes spend moving |
| `steps` | list, 0 to 32 of -100 to 100 | empty | The steps of the DRAWN shape, 16 or 32 |
| `table` | text, up to 32 characters | `LFO SHAPES` | The wave cube that the CUBE shape reads |
| `pos` | number, 0 to 127 | 0 | The place in the set, first axis |
| `posY` | number, 0 to 127 | 0 | The place in the set, second axis |
| `posZ` | number, 0 to 127 | 0 | The place in the set, third axis |
| `pts` | list, 0 to 16 lists | empty | The points of a DRAWN shape, in place of its steps. Each is a place in the cycle from 0 to 1000, a level, and how the line into it bends |
| `skew` | number, -100 to 100 | 0 | Where the middle of the cycle is. 0 is halfway |
| `wait` | number, 0 to 10000 | 0 | The time before it begins, in milliseconds |
| `once` | 0 or 1 | 0 | Goes round once for each note |
| `share` | 0 or 1 | 0 | One for all the notes, and not one for each |

### Route

A route sends a source to a destination by an amount.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `src` | whole number, 0 to 30: see [Sources](ref/ref-sources.md) | 0 | What moves the destination |
| `dst` | a name: see [Destinations](ref/ref-destinations.md) | `OFF` | What the route moves |
| `amt` | number, -100 to 100 | 0 | How far, and in which direction |
| `via` | whole number, 0 to 30 | 0 | A second source that scales the amount. 0 is none |

### Path

A path is a line through the three axes of a cube, which a sound walks in time.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `places` | list, 0 to 16 objects | empty | The places on the line: see the next table |
| `loop` | whole number, -1 to 15 | -1 | The place that the path returns to. -1 is none |
| `rel` | whole number, -1 to 15 | -1 | The place where a held note waits. -1 is none |
| `lib` | text, up to 16 characters | empty | The library path that this path is a copy of |
| `scale` | number, 0.001 to 1000 | 1 | The time of the path over the time of the library path |
| `free` | 0 or 1 | 0 | A note takes up the path where the last note left it |

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `x` | number, 0 to 127 | 0 | The first axis |
| `y` | number, 0 to 127 | 0 | The second axis |
| `z` | number, 0 to 127 | 0 | The third axis |
| `time` | number, 0 to 600000 | 400 | The time to reach the place, in milliseconds |
| `sync` | whole number, 0 to 12 | 0 | The time in the tempo of the song: 0 free, then 4 BARS, 2 BARS, 1 BAR, 1/2, 1/4, 1/8, 1/16, 1/32, 1/4 T, 1/8 T, 1/16 T, 1/8 DOT |
| `smooth` | 0 or 1 | 0 | Eases into and out of the leg |

### Library path

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `name` | text, up to 16 characters | `PATH` | The name of the path |
| `col` | whole number, 0 to 7 | 0 | The color of the path |
| `places` | list, 1 to 16 objects | 1 | The places, as in [Path](#path) |
| `loop` | whole number, -1 to 15 | 0 | The place that the path returns to |
| `rel` | whole number, -1 to 15 | -1 | The place where a held note waits. -1 is none |
| `bars` | number, 0 to 64 | 0 | The length of the whole path in bars. 0 keeps its own times |
| `ratio` | number, 0.125 to 8 | 1 | Scales the length |
| `free` | 0 or 1 | 0 | A note takes up the path where the last note left it |

### Pad strip

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `level` | number, 0 to 127 | 100 | The level of the pad. 100 leaves it as it is |
| `pan` | number, -100 to 100 | 0 | The place between left and right |
| `sends` | list, 0 to 16 of 0 to 100 | empty | The amounts to the buses, in their order |
| `sendPre` | list, 0 to 16 of 0 or 1 | empty | Takes each send before the pad's level |
| `inserts` | list, 0 to 10,000,000 objects | empty | The effects on the pad, in order. See [Insert](#insert) |
| `eq` | object, or `null` | none | The equalizer: see [Equalizer](#equalizer) |
| `depth` | number, 0 to 100, or `null` | none | Distance from the front of the stage (0) to the back (100). A strip with no depth plays off the stage |

### Music driver

The music driver changes a sound a fixed number of times each second, from tables. The chapter [Chips](chips.md) describes it.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `rate` | whole number, 0 to 4 | 0 | The ticks in a second: 0 50 HZ, 1 60 HZ, 2 2X (100), 3 4X (200), 4 SYNC |
| `sync` | whole number, 1 to 48 | 6 | The ticks in a sixteenth, with SYNC |
| `speed` | number, 10 to 1000 | 100 | Scales the ticks, in percent |
| `vib` | object | none | The vibrato: `depth` 0 to 1200 cents, `speed` 1 to 255 ticks for a cycle, `delay` 0 to 1000 ticks |
| `porta` | number, 0 to 2400 | 0 | The glide, in cents for each tick |
| `hr` | whole number, 0 to 8 | 0 | The silence before a new note, in ticks |
| `chord` | whole number, 0 to 16 | 0 | Plays a held chord on one voice, a note every so many ticks. 0 is off |
| `digi` | 0 or 1 | 0 | Plays a sample at 16 levels |
| `arp` | object | none | The table of pitches |
| `wave` | object | none | The table of waves |
| `pulse` | object | none | The table of pulse widths |
| `filter` | object | none | The table of cutoffs |

Each table has `ops`, the operators that it works on as one bit for each, and up to 32 `rows`.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `t` | whole number, 1 to 255 | 1 | How many ticks the row lasts |
| `c` | whole number, 0 to 2 | 0 | What the row does: 0 a value, 1 LOOP back to row `v`, 2 END |
| `m` | whole number, 0 to 1 | 0 | How the value counts. In the pitch table 0 is semitones and 1 is a fixed note. In the width and cutoff tables 0 sets and 1 adds at each tick |
| `v` | whole number, -4095 to 4095 | 0 | The value |
| `f` | whole number, 0 to 15 | 0 | The flags of the wave table, added together: 1 SYNC, 2 RING, 4 TEST, 8 MUTE |
| `r` | whole number, -1 to 127 | -1 | The resonance, in the cutoff table. -1 keeps it |

### Chip

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `rate` | whole number, 0 to 4 | 0 | The ticks in a second, as in the music driver |
| `sync` | whole number, 1 to 48 | 6 | The ticks in a sixteenth, with SYNC |
| `voice` | list, 0 to 4 of 0 to 5 | empty | The chip voice of each operator: 0 none, 1 PULSE, 2 TRI, 3 WAVE, 4 NOISE, 5 BUZZ |
| `clock` | whole number, 0 to 4 | 0 | The clock that rounds the pitch: 0 FREE, 1 CONSOLE, 2 BUZZER, 3 HANDHELD, 4 PSG |
| `mix` | whole number, 0 to 1 | 0 | How the voices add: 0 LINEAR, 1 CONSOLE |
| `buzz` | whole number, 0 to 7 | 0 | The shape of the buzzer |
| `ratio` | number, 0.125 to 8 | 1 | The period of the buzzer over the period of the note |
| `sq` | number, 0 to 100 | 0 | How much the square cuts the buzzer |
| `semi` | number, -24 to 24 | 0 | The pitch of that square, in semitones |
| `blep` | whole number, 0 to 1 | 0 | Smooths the edges of the waves |
| `wram` | list, 0 to 8 lists | empty | Up to eight waves of 32 steps, each step 0 to 15 |
| `arp` | object | none | The macro of pitches, in semitones or fixed notes |
| `pitch` | object | none | The macro of fine pitch, in cents |
| `vol` | object | none | The macro of volume |
| `duty` | object | none | The macro of pulse width |
| `noise` | object | none | The macro of noise kinds |
| `cube` | object | none | The macro of the first axis of a cube |
| `cubeY` | object | none | The macro of the second axis |
| `cubeZ` | object | none | The macro of the third axis |
| `step` | whole number, 0 to 1 | 0 | Moves between frames of a wave cube in steps |

A macro has these fields.

- `v` holds up to 64 values, one for each tick.
- `loop` is the value that it returns to. -1 is none.
- `rel` is the value that it goes to when the key is let go. -1 is none.
- `mode` is 0 to add to the note, and 1 to set the pitch.

## Operator

An operator is one source of sound in a patch. Its type decides which of the fields it reads. [Operators](ref/ref-operators.md) lists the types.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `type` | one of 25 names: see [Operators](ref/ref-operators.md) | `OFF` | The kind of sound that it makes |
| `wave` | whole number, 0 to 64: see [Waves](ref/ref-waves.md) | 0 | The wave, shape or model. The type decides the list |
| `pos` | number, 0 to 127 | 0 | The first main control of the type, or the place in a wave cube |
| `ratio` | number, 0 to 32 | 3 | The pitch over the note, as a place in this list: 0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16 |
| `fine` | number, -2400 to 2400 | 0 | The fine tuning, in cents |
| `fixed` | 0 or 1 | 0 | Plays at one pitch whatever the key |
| `hz` | number, 0 to 30000 | 440 | That pitch, in hertz |
| `level` | number, 0 to 127 | 100 | The level of the operator |
| `fb` | number, 0 to 127 | 0 | How much of its output returns to its own pitch |
| `unison` | whole number, 1 to 8 | 1 | The number of voices for a note |
| `detune` | number, 0 to 100 | 12 | How far apart those voices are, in cents |
| `chorus` | number, 0 to 8 | 0 | Tunes the voices by a ratio and not by cents. 0 is off |
| `pan` | number, -100 to 100 | 0 | The place between left and right |
| `pw` | number, 0 to 100 | 50 | The width of the pulse, in percent |
| `bend` | number, -100 to 100 | 0 | Bends the wave |
| `sample` | text, up to 64 characters, or whole number, -1 to 99999 | empty | The sample, by its name |
| `rrMode` | whole number, 0 to 3 | 1 | Which recording of a sample plays: 0 ONE SAMPLE, 1 ROUND ROBIN, 2 RANDOM, 3 VARY |
| `slice` | whole number, -2 to 999 | -1 | The slice of a sample. -1 is the whole and -2 chooses by the key |
| `start` | number, 0 to 100 | 0 | Where in the sample a note starts, in percent |
| `rev` | 0 or 1 | 0 | Plays the sample backwards |
| `keytrack` | number, 0 to 100 | 1 | Lets the pitch of a sample follow the key |
| `vel` | number, 0 to 127 | 50 | How much the velocity changes the level |
| `vowel` | number, -100 to 100 | 0 | Moves every vowel of a singer along the line from EE to OO |
| `cons` | number, 0 to 127 | 100 | The level of the consonants |
| `breath` | number, 0 to 100 | 0 | The breath in the tone |
| `env` | object | none | The amplitude envelope: see [Envelope](#envelope) |
| `table` | text, up to 32 characters: see [Wave cubes](ref/ref-wavetables.md) | `SAW` | The wave cube of a TABLE |
| `morph` | object, or `null` | none | Moves the operator through its wave cube: see [Morph](#morph) |
| `damp` | number, 0 to 100 | 40 | How fast a string or a body dies away |
| `snap` | number, 0 to 100 | 50 | The attack of a drum |
| `choir` | whole number, 1 to 8 | 1 | The number of singers |
| `harmony` | whole number, 0 to 4 | 0 | What the singers sing: 0 UNISON, 1 OCTAVES, 2 FIFTHS, 3 TRIAD, 4 SPREAD |
| `voiceType` | whole number, 0 to 38: see [Voices](ref/ref-voices.md) | 1 | The type of voice |
| `posY` | number, 0 to 127 | 0 | The second main control, or the second axis of a wave cube |
| `posZ` | number, 0 to 127 | 0 | The third main control, or the third axis of a wave cube |
| `live` | 0 or 1 | 0 | Works the wave cube out as it plays, from the design that made it |
| `voice` | object, or `null` | none | The singer's own voice, when it is not one of the types: see [Voice](#voice) |
| `engine` | whole number, 0 to 6 | 6 | How the singer is made: 0 RESON, 1 TUBE, 2 FOF, 3 CUBE, 4 VOX-ML, 5 SUNG, 6 SINGER |
| `seng` | list, 0 to 4 of -1 to 5 | empty | The engine of each singer. -1 uses `engine` |
| `glottis` | whole number, 0 to 1 | 0 | The source of the voice: 0 PULSE, 1 WAVE |
| `len` | 0, or 13 to 19 | 0 | The length of the throat, in centimeters. 0 is the length of the type |
| `rd` | number, 0.3 to 2.7 | 0.8 | The shape of the pulse, from pressed to loose |
| `effort` | number, 0 to 100 | 50 | How hard the singer sings |
| `singRing` | number, 0 to 100 | 15 | The ring near 3 kHz of a trained voice |
| `open` | number, -100 to 100 | 0 | How open the jaw is |
| `tongue` | number, -100 to 100 | 0 | The tongue, from back to front |
| `nasal` | number, 0 to 100 | 0 | How much goes through the nose |
| `growl` | number, 0 to 100 | 0 | Makes every other period longer and weaker |
| `fry` | number, 0 to 100 | 0 | The creak at the bottom of the voice |
| `vibRate` | number, 3 to 9 | 5.5 | The speed of the vibrato, in hertz |
| `vibDelay` | number, 0 to 2000 | 250 | The time before the vibrato, in milliseconds |
| `style` | number, 0 to 9 | 0 | The style of the singer |
| `vibReg` | number, 0 to 100 | 60 | How even the vibrato is |
| `scoop` | number, 0 to 100 | 15 | How far under the pitch a new note begins |
| `overshoot` | number, 0 to 100 | 40 | How far a slide runs past its note |
| `diction` | number, 0 to 100 | 50 | How clearly the consonants are said |
| `legato` | number, 0 to 100 | 50 | How slowly the pitch moves between notes |
| `just` | number, 0 to 100 | 0 | Tunes the singers to the chord and not to the keyboard |
| `scatter` | number, 0 to 100 | 40 | How far apart the singers start |
| `spread` | number, 0 to 100 | 20 | How far from the pitch each singer starts |
| `blend` | number, 0 to 100 | 50 | How alike the singers are |
| `stage` | number, 0 to 100 | 40 | How wide the singers stand |
| `inhale` | number, 0 to 100 | 0 | Adds a breath before a phrase |
| `whistle` | number, 0 to 100 | 0 | Lifts one harmonic, as a throat singer does |
| `wharm` | number, 2 to 16 | 8 | Which harmonic |
| `shape` | number, 0 to 100 | 50 | Effort and vibrato together |
| `vsq` | number, 0 to 100 | 0 | How far the vowels go to the place of `pos` and `posY` |
| `singCoarse` | whole number, -48 to 48 | 0 | Transposes the singer, in semitones |
| `singFine` | number, -50 to 50 | 0 | Tunes the singer, in cents |
| `phrasing` | number, 0 to 100 | 80 | How much SINGER phrases as a person does |
| `phraseAs` | whole number, 0 to 3 | 1 | As whom SINGER phrases: 0 a concert singer, 1 a folk singer, 2 patter, 3 a popular singer |
| `mixed` | 0 or 1 | 0 | Makes a group of singers men and women, half and half |
| `mangles` | list, 0 to 2 objects | empty | Mangles of the operator's own notes: see [Mangle](#mangle) |
| `sync` | whole number, 0 to 4 | 0 | The operator that restarts this one: 0 none, 1 to 4 are A to D |
| `ring` | whole number, 0 to 4 | 0 | The operator that rings this one: 0 none, 1 to 4 are A to D |
| `sub` | number, 0 to 100 | 0 | The level of a square one octave lower |
| `dens` | number, 0 to 100 | 50 | The number of clicks in the VELVET and CRACKLE noises |
| `pmod` | number, 0 to 200 | 100 | How far the routes to PITCH move this operator, in percent |
| `partials` | list, 0 to 16 of 0 to 100 | empty | The levels of 16 partials |
| `drive` | whole number, 0 to 4 | 0 | The path that moves the place in the wave cube: 0 none, 1 to 4 |
| `rule` | whole number, 0 to 1 | 0 | Between frames: 0 mixes them, 1 steps to the nearest |
| `wrapX` | 0 or 1 | 0 | Joins the ends of the first axis |
| `wrapY` | 0 or 1 | 0 | Joins the ends of the second axis |
| `wrapZ` | 0 or 1 | 0 | Joins the ends of the third axis |
| `originX` | number, -127 to 127 | 0 | Added to the first axis |
| `originY` | number, -127 to 127 | 0 | Added to the second axis |
| `originZ` | number, -127 to 127 | 0 | Added to the third axis |
| `fm` | list, 0 to 160 of 0 to 127 | empty | The numbers of an FM voice, for the types FM6 and FM4 |
| `coarse` | whole number, -48 to 48 | 0 | Transposes a sample, in semitones |
| `root` | whole number, -1 to 127 | -1 | The key at which a sample plays at its own pitch. -1 is the sample's own |
| `slices` | list, 0 to 33 of 0 to 100,000,000, or `null` | none | Where the slices of the sample start, in frames |
| `interp` | whole number, 0 to 4 | 2 | How a sample is read between frames: 0 NONE, 1 LINEAR, 2 CUBIC, 3 GAUSS, 4 SINC |
| `codec` | whole number, 0 to 4 | 0 | How a sample is coded: 0 NONE, 1 BLOCK 4, 2 ADPCM 4, 3 MU-LAW 8, 4 LINEAR 8 |
| `xfade` | number, 0 to 1000 | 0 | The crossfade over the end of the loop, in milliseconds |
| `rs` | object, or `null` | none | The analysis of a sample that ADD plays: see [Analysis](#analysis) |
| `inst` | object, open, or `null` | none | The description of the user's own instrument, for the type BUILT |
| `net` | object, open, or `null` | none | The patch of a NET operator, with its slots, cables and joints: see [Models](models.md) |
| `out` | whole number, 0 to 16 | 0 | Where the operator goes: 0 the track, otherwise a bus, counted from 1 |

### Morph

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `on` | 0 or 1 | 0 | Runs the morph |
| `from` | a frame, 0 to 63, or a point with `x`, `y` and `z` | 0 | Where the morph starts |
| `stages` | list, 0 to 16 objects | empty | Where it goes, in order: see the next table |
| `loop` | whole number, 0 to 3 | 0 | 0 ONCE, 1 LOOP, 2 BACK AND FORTH. |
| `mode` | AUTO, ENV | `AUTO` | AUTO follows the stages. ENV follows an envelope on one axis |
| `env` | object | none | The envelope: `a` 0 to 10000 ms, `d` 1 to 10000 ms, `s` 0 to 100, `r` 1 to 10000 ms |
| `depth` | number, -100 to 100 | 100 | How far the envelope moves the axis |
| `axis` | X, Y, Z | `Z` | The axis that the envelope moves |

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `to` | whole number, 0 to 63 | 2 | The frame to go to |
| `x` | number, 0 to 127 | 0 | The point to go to, first axis, when there is no `to` |
| `y` | number, 0 to 127 | 0 | The point to go to, second axis |
| `z` | number, 0 to 127 | 0 | The point to go to, third axis |
| `time` | number, 0 to 600000 | 400 | The time to get there, in milliseconds |
| `sync` | whole number, 0 to 64 | 0 | The time in the tempo of the song. 0 is free |

### Voice

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `name` | text, up to 24 characters | empty | The name of the voice |
| `len` | number, 8 to 30 | 17.5 | The length of the throat, in centimeters |
| `lo` | whole number, 0 to 127 | 48 | The lowest note of the range |
| `hi` | whole number, 0 to 127 | 72 | The highest note of the range |
| `keep` | 0 or 1 | 0 | Sings a note out of range an octave or more inside it |
| `breath` | number, 0 to 1 | 0.03 | The breath in the tone |
| `jitter` | number, 0 to 0.1 | 0.008 | How much the pitch shakes from period to period |
| `shimmer` | number, 0 to 0.5 | 0.06 | How much the level shakes from period to period |
| `vibDepth` | number, 0 to 4 | 1 | The depth of the vibrato, times the patch's |
| `vibRate` | number, 0.2 to 3 | 1 | The speed of the vibrato, times the operator's |
| `wobble` | number, 0 to 1 | 0 | How unsteady the voice is |
| `gain` | number, 0.1 to 2 | 1 | Levels the voice with others |
| `sharp` | number, -100 to 100 | 0 | Tunes the voice, in cents |
| `nasal` | number, 0 to 100 | 0 | How much goes through the nose |
| `round` | number, 0 to 1 | 0 | Rounds the vowels towards OO |
| `bounce` | number, 0 to 12 | 0 | The rise and fall of each note, in semitones |
| `swoop` | number, 0 to 12 | 0 | The slide up into each note, in semitones |
| `apart` | number, 0 to 100 | 0 | How fast the singers drift apart, in cents for each second |
| `cackle` | number, 0 to 1 | 0 | Breaks the voice into a laugh |
| `speed` | number, 0.25 to 4 | 1 | The speed of the words |
| `tail` | number, 0 to 4000 | 0 | The time that a vowel fades after the key, in milliseconds |
| `fewest` | whole number, 1 to 4 | 1 | The fewest singers that sing |
| `buzz` | 0 or 1 | 0 | A steady source with no vibrato and no drift |
| `unvoiced` | 0 or 1 | 0 | Breath and no pitch |
| `press` | number, 0 to 1 | 0 | How pressed the voice is |
| `growl` | number, 0 to 100 | 0 | How much it growls |
| `whistle` | number, 0 to 100 | 0 | How much it lifts one harmonic |
| `flip` | number, 0 to 7 | 0 | A quick turn at the start of each note, in semitones |
| `cubeReg` | number, -24 to 24 | 0 | Reads the vowels from a higher or a lower voice, in semitones |
| `snap` | 0 or 1 | 0 | Steps from pitch to pitch with no slide |
| `scat` | 0 or 1 | 0 | Sings scat syllables when a note has no word |

### Analysis

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `hop` | number, 1 to 10000 | 32 | The time between frames, in milliseconds |
| `g` | number, 0 to 10 | 1 | The gain of all partials |
| `n` | number, 0 to 100 | 0 | The level of the noise between the partials |
| `r` | list, 0 to 16 of 0 to 32 | empty | The frequency of each partial over the pitch |
| `a` | list, 0 to 32 lists | empty | The levels of the partials, a list for each frame |

### Wave cube

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `name` | text, up to 24 characters | `USER 1` | The name of the table |
| `frames` | list, 1 to 64 of texts of up to 400 characters |  | The frames, each packed as text |
| `dims` | list of 3 of 1 to 64 | 1, 1, 1 | How the frames lie on the three axes |
| `design` | whole number, -1 to 63 | -1 | The voice design that the table was printed from. -1 is none |

### Recorded cube

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `name` | text, up to 24 characters | `CUBE` | The name of the cube |
| `media` | whole number, 1 to 2,147,483,647 | required | The recording that holds its frames, by its number |
| `dims` | list of 3 of 1 to 8 | 1, 1, 1 | How the frames lie on the three axes |

## Pattern

A pattern is a stretch of notes that a track plays. The chapter [The note editor](notes.md) describes how to write one.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `padSteps` | list, 0 to 16 of 0 to 256 | empty | The length of each pad's own cycle, on a drum track. 0 is the length of the pattern |
| `name` | text, up to 24 characters | required | The name of the pattern |
| `len` | whole number, 1 to 256 | required | The length, in steps |
| `notes` | list, 0 to 4096 objects | required | The notes: see [Note](#note) |
| `mangles` | list, 0 to 16 objects | empty | The mangles, in order: see [Mangle](#mangle) |
| `lanes` | list, 0 to 32 objects | empty | The lanes: see [Lane](#lane) |
| `subs` | list, 0 to 8 objects | empty | The sub patterns: see [Sub](#sub) |
| `spans` | list, 0 to 256 objects | empty | The clips inside it, where a clip starts or stops part way through a part of the song. `s` and `len` say where each is, in steps, and `name` what it is called. `loop` is the length of its music, `at` the step of the music it starts on, and `src` the place of that music in `srcs`. `on` is 1 when it goes on from the part before, `more` when it goes on in the next. `of` is the `id` of the pattern it was cut from, `stop` the step of the music where its notes are cut, and `nat` and `rest` where it ended and was cut before that end was moved. `die` is where its chances fall: the seed, the track, the pattern and the step of the song its music began on. `mute` lists the pads left out of its notes, each time a step of the music and then a bit for each pad. `plays` is how often a LIFE SUB had played before |
| `srcs` | list, 0 to 256 objects | empty | The music of the clips inside it, where the notes here do not tell all of it. Each is a pattern without a name. Its `hand` has the steps that were changed on one time round only: `at`, a step of the music, and the `notes` and the values of `lanes` that are there instead |
| `drawn` | list, 0 to 16 objects, or `null` | none | What a hand drew before its chords were changed, for each sequence of chords the pattern plays over: its `notes` and `len`, and the `chords` they were drawn over. The notes return when those chords do. `sign` tells whether it still counts |
| `made` | 0 or 1 | 0 | 1 when a clip put this pattern here. It goes when no part plays it |
| `id` | whole number, 1 to 1,000,000,000 | 1 | A number for the clips cut from this pattern to name it by |
| `spare` | 0 or 1 | 0 | 1 for an empty pattern that only keeps the place of a deleted one, so that the chances of the patterns after it stay as they are |
| `wordsLeft` | text, up to 2000 characters | empty | Words that no note is left to sing. The lyrics editor shows them as left over. The engine does not read them |
| `shaped` | object, open, or `null` | none | What the page of shaped rhythms made the notes from, so that it can go on. The engine does not read it |
| `units` | object: a machine's id to its own `notes`, `lanes` and other fields of a pattern | none | What the drum machines in the track's rack play in this pattern. |

## Note

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `id` | whole number, 0 to 1024 | 0 | In a sub: the name that lines from this note use. 0 is none |
| `lines` | list, 0 to 48 objects | empty | In a sub: the lines that end on this note. Each has `from`, the `id` of the note that decides, `when` (PLAYS or RESTS) and `then` (PLAY or STOP) |
| `group` | whole number, 0 to 8 | 0 | In a sub: the group the note is in, from 1. 0 is none |
| `place` | whole number, 0 to 255 | 0 | In a sub: the note's place in the order of its group |
| `s` | whole number, 0 to 255 | required | The step where the note starts |
| `n` | whole number, 0 to 127 | required | The key, or the pad on a drum track |
| `l` | number, 0.01 to 256 | 1 | The length, in steps |
| `v` | whole number, 1 to 127 | 100 | The velocity |
| `p` | whole number, 0 to 100 | 100 | The chance that the note plays, in percent |
| `c` | whole number, 0 to 5 | 0 | When the note plays: 0 ALWAYS, 1 1 IN 2, 2 1 IN 3, 3 1 IN 4, 4 FILL, 5 NOT FILL |
| `r` | whole number, 1 to 8 | 1 | How many times the note repeats inside its length |
| `o` | number, -100 to 100 | 0 | Early or late, in percent of a step |
| `g` | 0 or 1 | 0 | Slides into the note from the last one, when `glideMode` is 2, SLIDE |
| `a` | 0 or 1 | 0 | Accents the note |
| `w` | text, up to 24 characters | empty | The syllable that the note sings. `hal-` goes on in the next note, `-` holds the vowel, `_` is a breath |
| `ph` | text, up to 64 characters | empty | The sounds of the syllable, in ARPAbet |
| `cl` | whole number, -1 to 400 | -1 | How long before the beat the consonants start, in milliseconds. -1 is as long as they are |
| `rv` | whole number, 0 to 127 | 64 | The release velocity |
| `f` | number, 0 to 60 | 0 | A flam: a light stroke on the step, and the note this many milliseconds after it. 0 is none |
| `j` | whole number, 0 to 15 | 0 | On bowed strings, how the bow joins the note to the last one: 0 as it lies, 1 under one slur, 2 a stroke of its own, 3 a lifted stroke, a dot. Add 4 to pluck the string, and 8 to play with the mute on |
| `fi` | whole number, 0 to 5 | 0 | The finger number printed in the score, from 1 to 5. 0 leaves it unspecified |
| `ink` | whole number, 0 to 1,000,000,000 | 0 | 1 when the note came from the track's sheet, so that saving the sheet again replaces it |
| `x` | object | none | What the finger did during the note, from an MPE keyboard. `b` is the bend in semitones, `p` the pressure and `y` the slide, 0 to 127. Each is a list of times in steps from the start of the note, with the value after each time |

This cell writes notes with these fields. A hat plays every second step, and one in the bar has a chance of 50 percent and three repeats.

```spl
song.put value={
  name: "NOTE FIELDS", bpm: 110,
  tracks: [
    {name: "DRUMS", mode: "DRUMS", patterns: [
      {name: "A", len: 16, notes: [
        [0, "KICK", 1, 118], [8, "KICK", 1, 110], [4, "SNARE", 1, 108], [12, "SNARE", 1, 108],
        [2, "HAT"], [6, "HAT"], [10, "HAT", 1, 90, {p: 50}], [14, "HAT", 1, 100, {r: 3}]
      ]}
    ]}
  ],
  scenes: [{id: "a", name: "LOOP", pats: [0]}],
  sections: [{scene: "a", bars: 4}]
}
preset.load for="kit" name="Club kit" track=0
```

## Mangle

A mangle writes notes or changes them. A pattern has a chain of them, and an operator has a chain of its own.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `type` | text, a name: see [Mangles](ref/ref-mangles.md) | required | Which mangle it is |
| `on` | 0 or 1 | 1 | Runs the mangle |
| `p` | object, open | none | The controls of the mangle, by name |
| `prog` | whole number, -1 to 63 | -1 | The design of a USER mangle, as a place in `micro`. -1 is none |

## Lane

A lane is a row of values, one for each step, that moves one control.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `handles` | list, 0 to 256 of 0 to 255 | empty | The steps that the screen shows a handle for |
| `steps` | whole number, 0 to 256 | 0 | The lane's own length. 0 is the length of the pattern |
| `tail` | list, 0 to 256 of -1 to 127 | empty | Values past the end of a lane that was made shorter, kept for when it grows again |
| `dst` | text, a name: see [Lanes](ref/ref-lanes.md) | required | What the lane moves |
| `vals` | list, 0 to 256 of -1 to 127 | required | A value for each step. -1 holds the last one |
| `play` | LOOP, ONCE, PINGPONG | `LOOP` | LOOP repeats, ONCE stays on the last value, PINGPONG goes back and forth |
| `on` | 0 or 1 | 1 | Runs the lane |
| `shape` | STEP, GLIDE, CURVE, RISE, FALL | `STEP` | How the value moves from one step to the next |
| `intensity` | whole number, 0 to 100 | 50 | How far the shape goes, in percent |

## Sub

A sub is a rectangle on the grid. Its type says what makes the notes inside it: up to 16 variants that play in turn, or cells that grow by a rule.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `type` | NOTES, LINKS, LIFE | `NOTES` | NOTES plays the variants in turn, LINKS lets some notes decide which others play, and LIFE grows the notes. Without it, the sub is NOTES |
| `life` | object | none | How a LIFE sub grows: see [`sub.life`](ref/cmd-select.md#sub-life). It has the arguments of the command except `k` and `shape` |
| `panel` | object | none | An SPL panel kept with the sub: its script, its controls and its input |
| `s` | whole number, 0 to 255 | required | The first step |
| `len` | whole number, 1 to 256 | required | The length, in steps |
| `lo` | whole number, 0 to 127 | required | The lowest key or pad |
| `hi` | whole number, 0 to 127 | required | The highest key or pad |
| `sel` | whole number, 0 to 15 | 0 | The variant that the grid shows |
| `vars` | list, 1 to 16 objects | required | The variants. Each has `rep`, how many times it plays (1 to 16), its `notes`, and its `groups`. A group has `how` it picks (RANDOM, IN TURN or SHUFFLE) and `n`, how many of its notes play each time |

## Scene

A scene says which pattern each track plays. The arrangement is a list of sections, and each section plays one scene.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `picture` | any, or `null` | none | The scene's part of the film. The engine does not read it |
| `id` | text, up to 16 characters | required | The identifier that sections use |
| `name` | text, up to 24 characters | `SCENE` | The name of the scene |
| `pats` | list, 0 to 32 of -1 to 63 | required | The pattern of each track. -1 rests |
| `padMute` | list, 0 to 32 of 0 to 65535 | empty | The muted pads of each track, one bit for each pad |
| `color` | text, up to 12 characters | empty | The color of the scene |
| `lanes` | list, 0 to 32 objects | empty | Lanes that belong to the scene: see [Lane](#lane) |
| `prog` | text, up to 16 characters | empty | The chord sequence of the scene, by its `id`. Empty is the first one |
| `made` | text, up to 16 characters | empty | The `id` of the scene this one was copied from, for a clip. `rest` is a scene where every track rests, after the old end of the song |

## Section

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `on` | whole number, 1 to 256 | 1 | The part was cut from the one before it, for a clip. This is how many bars that one had |
| `grown` | 0 or 1 | 0 | 1 when the part was put after the end of the song for a clip. It goes when the clip does |
| `picture` | any, or `null` | none | The section's part of the film. The engine does not read it |
| `entrance` | any, or `null` | none | How the section's picture comes in. The engine does not read it |
| `scene` | text, up to 16 characters | required | The scene that the section plays, by its `id` |
| `bars` | whole number, 1 to 256 | required | The length of one pass, in bars |
| `repeat` | whole number, 1 to 64 | 1 | How many times the section plays |
| `pc` | list, 0 to 32 of -1 to 15 | empty | The sound that each track changes to at the start. 0 is its own, 1 to 15 the others, -1 no change |
| `transition` | object, or `null` | none | What happens at the end: see [Transition](#transition) |

### Transition

The names are in [Transitions](ref/ref-transitions.md).

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `beat` | whole number, 0 to 65535 | 0 | Where a transition of steps starts, in beats |
| `beats` | whole number, 1 to 65536 | 4 | How long a transition of steps lasts, in beats |
| `mode` | one of 24 names, or SPL | required | The transition |
| `title` | text, up to 15 characters | `SPL` | The name of a transition written in SPL |
| `source` | text, up to 20000 characters | empty | The script of a transition written in SPL |
| `steps` | list, 1 to 16 objects | 1 | What each part of the transition does: `op`, one of 18 names, and `parts`, how long it lasts (1 to 16) |
| `length` | 1/4 BAR, 1/2 BAR, 1 BAR, 2 BARS, 4 BARS, 8 BARS | `1 BAR` | How long the transition lasts |
| `mix` | number, 0 to 100 | 100 | How much of it you hear, in percent |
| `seed` | whole number, 0 to 16,777,215 | 1 | The number that its chance draws from |
| `slice` | SHRINK, 1/4, 1/8, 1/16, 1/32 | `SHRINK` | The length of the pieces |
| `edit` | RANDOM, SWAP 2+4, KICK PUSH, LAST BEAT, HALF REVERSE, ONE TWICE | `RANDOM` | How SPLICER rearranges the bar |
| `amount` | number, 0 to 100 | 50 | How much the transition does |

## Bus

A bus is a strip of the mixer that takes other strips. A track plays into it with `out`, or gives it a part of its sound with `sends`. A bus can play into another bus and send to it, as long as the sound never comes round to where it was.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `name` | text, up to 24 characters | required | The name of the bus |
| `color` | text, up to 12 characters | `TEAL` | The color of its strip: RED, ORANGE, YELLOW, GREEN, TEAL, SKY, PURPLE or PINK |
| `level` | number, 0 to 100 | 100 | The level of the fader |
| `vca` | number, 0 to 200 | 100 | The VCA fader of the bus, in percent. 100 leaves the tracks that follow it as they are |
| `pan` | number, -100 to 100 | 0 | The place between left and right |
| `depth` | number, 0 to 100, or `null` | none | Distance from the front of the stage (0) to the back (100). A strip with no depth plays off the stage |
| `out` | whole number, 0 to 16 | 0 | Where the bus goes: 0 the master, otherwise another bus, counted from 1 |
| `fbLoop` | whole number, 0 to 100 | 0 | How much of the bus returns to its own input |
| `sends` | list, 0 to 16 of 0 to 100 | empty | The amounts to the buses, in their order |
| `sendPre` | list, 0 to 16 of 0 or 1 | empty | Takes each send before the fader |
| `mute` | 0 or 1 | 0 | Silences the bus |
| `solo` | 0 or 1 | 0 | Plays only the soloed strips |
| `inserts` | list, 0 to 10,000,000 objects | empty | The effects, in series: see [Insert](#insert) |
| `eq` | object | none | The equalizer: see [Equalizer](#equalizer) |

## Insert

An insert is one effect in the path of a track, a pad, a bus, the master or a Loss loop. [Inserts](ref/ref-inserts.md) lists the types and their controls.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `type` | a name: see [Inserts](ref/ref-inserts.md) | `OFF` | Which effect it is |
| `p` | list, 0 to 224 of 0 to 100 | empty | The controls of the effect, in order |
| `mix` | number, 0 to 100 | 100 | How much of the effect you hear, in percent |
| `mode` | whole number, 0 to 39 | 0 | The mode of the effect |
| `on` | 0 or 1 | 1 | Runs the effect |
| `gain` | number, -40 to 40 | 0 | More or less of what the effect adds, in decibels |
| `sync` | whole number, -1 to 1 | -1 | Sets the time or the speed by the tempo. -1 is as the effect does by itself |
| `div` | whole number, 0 to 12 | 0 | The length, when `sync` is 1. The list depends on the effect |
| `key` | whole number, -1 to 31 | -1 | The track that a compressor or a gate listens to. -1 is its own |
| `keyPad` | whole number, -1 to 15 | -1 | The pad of that track. -1 is the whole track |
| `keyHp` | number, 0 to 127 | 0 | The high-pass filter on what it listens to. 0 is off |
| `prog` | whole number, -1 to 63 | -1 | The design of a USER insert, as a place in `micro`. -1 is none |
| `rows` | list, 0 to 8 of texts of up to 480 characters | empty | The seven rhythm lanes and the order of the slices in [Beatlab](beatlab.md) |
| `extHwSend` | whole number, -1 to 15 | -1 | The output of an effect outside the computer. -1 is none |
| `extHwRet` | whole number, -1 to 15 | -1 | The input that the effect comes back at. -1 is none |
| `extHwLat` | whole number, 0 to 65535 | 0 | How late it comes back, in samples |

### Equalizer

A gain of 64 is flat, 0 is -15 dB and 127 is +15 dB.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `on` | 0 or 1 | 1 | Runs the equalizer |
| `low` | number, 0 to 127 | 64 | The gain of the low band |
| `lowF` | number, 0 to 127 | 64 | The frequency of the low band, 20 to 500 Hz. 64 is 100 Hz |
| `mid` | number, 0 to 127 | 64 | The gain of the middle band |
| `midF` | number, 0 to 127 | 55 | The frequency of the middle band, 200 Hz to 8 kHz. 55 is 1 kHz |
| `midQ` | number, 0 to 127 | 51 | The width of the middle band. A higher value is narrower |
| `high` | number, 0 to 127 | 64 | The gain of the high band |
| `highF` | number, 0 to 127 | 90 | The frequency of the high band, 1.5 to 16 kHz. 90 is 8 kHz |
| `cut` | number, 0 to 127 | 0 | The low cut. 0 is off |
| `mid2` | number, 0 to 127 | 64 | The level of the second middle band. 64 is no change |
| `mid2F` | number, 0 to 127 | 93 | The frequency of the second middle band |
| `mid2Q` | number, 0 to 127 | 51 | The width of the second middle band. A higher value is narrower |
| `top` | number, 0 to 127 | 0 | The high cut. 0 is off |

### Loss loop

A Loss loop records a sound and copies the copy. The fields after `medium` belong to one machine each.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `medium` | whole number, 0 to 4 | 0 | The machine: 0 Digital, 1 Tape, 2 Room, 3 Film, 4 Disc |
| `slit` | whole number, 0 to 160 | 60 | Film: how much of the track the reader sees, in microseconds |
| `contrast` | whole number, 0 to 100 | 20 | Film: rounds off loud peaks |
| `filmRate` | whole number, 16 to 30 | 24 | Film: the frames in a second |
| `weave` | whole number, 0 to 100 | 10 | Film: the drift from side to side |
| `grain` | whole number, 0 to 100 | 10 | Film: noise that is new on each copy |
| `dust` | whole number, 0 to 100 | 0 | Film: marks that stay in the same places |
| `rpm` | whole number, 333 to 780 | 333 | Disc: the speed in tenths of a turn a minute: 333, 450 or 780 |
| `groove` | whole number, 0 to 100 | 20 | Disc: the wear of the groove |
| `eccentric` | whole number, 0 to 100 | 10 | Disc: bends the pitch once in each turn |
| `bleed` | whole number, 0 to 100 | 0 | Disc: the next groove, heard one turn early |
| `scratch` | whole number, 0 to 100 | 0 | Disc: a click once in each turn |
| `crackle` | whole number, 0 to 100 | 10 | Disc: small clicks in new places |
| `depth` | whole number, 100 to 3000 | 600 | Room: the length, in centimeters |
| `width` | whole number, 100 to 3000 | 400 | Room: the width, in centimeters |
| `height` | whole number, 100 to 3000 | 300 | Room: the height, in centimeters |
| `target` | whole number, 0 to 6 | 0 | What the slow wave moves: 0 Off, 1 Feedback, 2 Head, 3 Drift, 4 Filter, 5 Color, 6 Playback |
| `amount` | whole number, 0 to 100 | 40 | How far the slow wave moves it |
| `period` | whole number, -800 to 64 | 4 | The cycle of the slow wave: over 0 in quarters of a beat, under 0 in hundredths of a hertz |
| `shape` | whole number, 0 to 3 | 0 | The shape of the slow wave: 0 Soft, 1 Triangle, 2 Ramp, 3 Square |
| `offset` | whole number, 0 to 360 | 0 | Where in its cycle the slow wave starts, in degrees |
| `reflections` | whole number, 0 to 100 | 40 | Room: the balance of the direct sound and the echoes |
| `damping` | whole number, 0 to 100 | 40 | Room: softens the high frequencies of the echoes |
| `axis` | whole number, 0 to 3 | 0 | Room: the walls that you hear: 0 all, 1 length, 2 width, 3 height |
| `stock` | whole number, 0 to 2 | 0 | Tape: 0 Ferric, 1 Chrome, 2 Metal |
| `playback` | whole number, 25 to 400 | 100 | Tape: the speed of the playback, in percent |
| `speed` | whole number, 188 to 3000 | 750 | Tape: the speed of the copy, in hundredths of an inch a second |
| `bias` | whole number, -100 to 100 | 0 | Tape: the bias. Over 0 dulls the high end |
| `wear` | whole number, 0 to 100 | 15 | Tape: the wear of the head |
| `drive` | whole number, 0 to 100 | 25 | Tape: how much the tape compresses peaks |
| `hiss` | whole number, 0 to 100 | 10 | Tape: noise that is new on each copy |
| `wow` | whole number, 0 to 100 | 10 | Tape: slow drift of the pitch |
| `flutter` | whole number, 0 to 100 | 10 | Tape: fast drift of the pitch |
| `dropout` | whole number, 0 to 100 | 0 | Tape: damaged places that stay the same |
| `seed` | whole number, 0 to 65535 | 88 | The number that the damage is drawn from |
| `copy` | whole number, 0 to 2 | 0 | 0 Freeze, 1 Once, 2 Recopy |
| `listen` | whole number, 0 to 4 | 0 | What you hear: 0 Latest, 1 Original, 2 First, 3 and 4 the matched levels |
| `hz` | whole number, 0 to 192000 | 0 | Digital: the sample rate of the copy. 0 is the machine's own |
| `bits` | whole number, 2 to 16 | 16 | Digital: the word length of the copy |
| `linear` | 0 or 1 | 1 | Digital: joins samples with a line. 0 holds each one |
| `on` | 0 or 1 | 0 | Runs the loop |
| `monitor` | 0 or 1 | 0 | Lets you hear the input |
| `solo` | 0 or 1 | 0 | Plays the loop alone |
| `bypass` | 0 or 1 | 0 | Passes the sound with no copy |
| `grid` | whole number, 4 to 16 | 16 | The number of steps that the loop's grid shows |
| `length` | whole number, 1 to 64 | 16 | The length of the loop, in steps |
| `inputSteps` | whole number, 0 to 64 | 0 | The length of the input, in steps. 0 is the length of the loop |
| `inserts` | list, 0 to 10,000,000 objects | empty | Effects that run over each copy: see [Insert](#insert) |

## Chord

A chord names a degree of the scale or a root, a quality and a length. The chapter [Chords](chords.md) describes how to write a sequence.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `deg` | text, up to 6 characters | `I` | The degree of the scale, as a numeral |
| `root` | text, up to 8 characters | empty | The root as a note, when the chord does not use a degree |
| `q` | one of 18 names: see [Chords](ref/ref-chords.md) | required | The quality |
| `inv` | whole number, 0 to 11 | 0 | The inversion |
| `bass` | text, up to 8 characters | empty | Another note in the bass |
| `beats` | number, 0.25 to 256 | required | The length, in beats |
| `tr` | whole number, -12 to 12 | 0 | Moves the chord, in semitones |
| `voicing` | list, 0 to 12 of -48 to 48 | empty | The notes of the chord as played, in semitones from the root at C4 |
| `addBass` | 0 or 1 | 0 | Doubles the root one octave lower |
| `pedal` | object, or `null` | none | A bass note held under this chord and the ones after it: `note`, and `span`, the number of chords |

### Chord sequence

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `id` | text, up to 16 characters | required | The identifier that scenes use |
| `name` | text, up to 24 characters | `CHORDS` | The name of the sequence |
| `chords` | list, 0 to 512 objects | required | The chords, in order |
| `home` | object, or `null` | none | The chord that the patterns were written against. None is the first one |

## Video

The video object holds the four layers of the picture and the events that cut them. The chapter [Video](video.md) describes it.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `v` | 2 | 2 | The order of the layers. In 2, layer 1 is on top |
| `fps` | 30, 25 | 30 | The frames in a second |
| `wide` | 0 or 1 | 0 | Makes the picture 384 x 216 in place of 320 x 200 |
| `channels` | list of 4 objects | 4 | The four layers: see [Layer](#layer) |
| `generators` | list, no fixed length objects | empty | Scenes saved from a source. Each has a `name`, the fields of the source and a [variation](#variation) |
| `master` | object, or `null` | none | The effects over the whole picture: see [Picture effects](#picture-effects) |
| `cues` | list, 0 to 8000 objects | empty | The events of the timeline: see [Cue](#cue) |
| `clips` | list, no fixed length objects | empty | Painted pictures and films: see [Clip](#clip) |
| `motion` | list, no fixed length objects | empty | Scenes of moving shapes: see [Motion scene](#motion-scene) |
| `kara` | object, or `null` | none | The lines of a song over the picture: `on`, `t` the track that sings (-1 finds it), and `bars` the bars of its pitch |

### Layer

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `gen` | one of 15 names | `BARS` | The source |
| `seed` | whole number, 1 to 9999 | 1 | The number that the source draws from |
| `speed` | whole number, 0 to 255 | 64 | The speed of the source |
| `text` | text, up to 49 characters | empty | What the WORDS source says. A `/` starts a second line |
| `font` | one of 20 names | `SANS` | The lettering of the words |
| `look` | CHROME, AIRBRUSH, NEON, SOLID | `CHROME` | The finish of the words |
| `k` | list, 0 to 8 of 0 to 255 | empty | The settings of the source, in order. 0 is the source's own |
| `prog` | whole number, -1 to 63 | -1 | The design of a USER source, as a place in `micro` |
| `fader` | whole number, 0 to 255 | 0 | How much of the layer shows |
| `blend` | ADD, MULTIPLY, SCREEN, DIFFERENCE, KEY | `ADD` | How the layer joins the picture under it |
| `mute` | 0 or 1 | 0 | Hides the layer |
| `solo` | 0 or 1 | 0 | Shows only the soloed layers |
| `env` | object | none | The envelope that notes start: `on`, `a`, `d` and `r` in frames, and `s` 0 to 255 |
| `x` | whole number, -320 to 320 | 0 | The place across, in pixels from the middle |
| `y` | whole number, -200 to 200 | 0 | The place down, in pixels from the middle |
| `zoom` | whole number, 32 to 1024 | 256 | The size. 256 is the size as made |
| `clip` | whole number, 0 to 2,147,483,647 | 0 | The clip or scene that the CLIP source plays |
| `loopA` | whole number, 0 to 63 | 0 | The first frame of the loop |
| `loopB` | whole number, 0 to 64 | 0 | The last frame of the loop. 0 is the end |
| `ping` | 0 or 1 | 0 | Plays the loop back and forth |
| `trig` | NOTES, SYLLABLES | `NOTES` | What starts the envelope: the notes of the track, or also its syllables |
| `level` | 0 or 1 | 0 | Lets the level of the track move the fader |
| `rotX` | whole number, -360 to 360 | 0 | Turns the layer about the horizontal axis, in degrees |
| `rotY` | whole number, -360 to 360 | 0 | Turns the layer about the vertical axis, in degrees |
| `rotZ` | whole number, -360 to 360 | 0 | Turns the layer in its own plane, in degrees |
| `eye` | whole number, 64 to 1024 | 256 | How near the viewer is, in pixels |
| `fx` | whole number, -1 to 63 | -1 | The design of an effect over the layer. -1 is none |
| `wprog` | whole number, -1 to 63 | -1 | The design of the layer's own wipe. -1 is none |

### Picture effects

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `trails` | whole number, 0 to 255 | 0 | SMEAR: how long the last picture stays |
| `echo` | whole number, 0 to 60 | 0 | STUTTER: catches a picture every so many frames. 0 is off |
| `echoMix` | whole number, 0 to 255 | 128 | STUTTER: how much of the caught picture shows |
| `pulse` | whole number, 0 to 3 | 0 | PULSE: light on the beat: 0 off, 1 every bar, 2 every two beats, 3 every beat |
| `depth` | whole number, 0 to 64 | 32 | PULSE: how bright |
| `scan` | whole number, 0 to 255 | 0 | SCANLINES: how dark the odd lines are |
| `screen` | SHARP, SOFT, TV | `SHARP` | The screen that the picture is shown on |
| `aa` | OFF, LOW, HIGH | `LOW` | ANTIALIAS: smooths the edges |

### Cue

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `join` | 0 or 1 | 0 | Joins the cue to the clip before it, so that a wipe goes from one to the other |
| `generator` | whole number, -1 to 2,147,483,647 | -1 | The saved source scene that the cue shows. -1 is none |
| `mangle` | object | none | How this appearance plays: see [Variation](#variation) |
| `slot` | whole number, -1 to 2,147,483,647 | -1 | The clip or the motion scene that the cue shows. -1 is none |
| `bar` | whole number, 0 to 999 | 0 | The bar, from 0 |
| `ch` | whole number, 0 to 3 | 0 | The layer, from 0 |
| `do` | CUT IN, CUT OUT, WIPE IN, WIPE OUT, WORDS | `CUT IN` | What happens |
| `wipe` | whole number, -2 to 371 | 0 | The pattern of a wipe |
| `beats` | whole number, 1 to 64 | 4 | The length of a wipe, in beats |
| `soft` | whole number, 0 to 64 | 0 | How soft the edge of the wipe is |
| `border` | whole number, 0 to 32 | 0 | The width of a border on the edge |
| `bcol` | whole number, 0 to 7 | 0 | The color of the border |
| `rev` | 0 or 1 | 0 | Runs the wipe backwards |
| `text` | text, up to 49 characters | empty | What the layer says from here, with `do` WORDS |

### Variation

A variation changes how one appearance of a clip plays.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `rate` | whole number, 25 to 400 | 100 | The speed, in percent |
| `offset` | whole number, 0 to 255 | 0 | Where in the clip it starts, in sixteenths |
| `repeat` | whole number, 0 to 256 | 0 | The length of a loop inside the clip, in sixteenths. 0 is none |
| `reverse` | 0 or 1 | 0 | Plays backwards |
| `stride` | whole number, -256 to 256 | 0 | How much later each pass starts, in sixteenths |
| `alternate` | 0 or 1 | 0 | Plays every second pass backwards |
| `flip` | 0 or 1 | 0 | Swaps left and right on every second pass |
| `hold` | 0 or 1 | 0 | Stays on the last picture |
| `mirror` | 0 or 1 | 0 | Swaps left and right |
| `crop` | whole number, 100 to 400 | 100 | How near the picture is, in percent |
| `cycle` | whole number, 0 to 64 | 0 | Turns the palette, in steps for each beat |
| `bypass` | 0 or 1 | 0 | Plays the clip with no variation |

### Clip

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `variation` | object | none | How the clip plays: see [Variation](#variation) |
| `name` | text, up to 24 characters | `CLIP` | The name of the clip |
| `n` | whole number, 1 to 64 | 1 | The number of frames |
| `pal` | list of 256 of 0 to 4095 | 0, 0, 0, 0 and so on | The palette. Each color is a 12-bit number |
| `data` | text, up to 4,000,000 characters | empty | The frames, packed as text |
| `note` | text, up to 200 characters | empty | What the clip is |
| `url` | text, up to 200 characters | empty | Where the clip came from |
| `title` | text, up to 60 characters | empty | The title of the source |
| `year` | text, up to 12 characters | empty | The year of the source |
| `cat` | text, up to 24 characters | empty | The category |
| `licence` | text, up to 40 characters | empty | The license |
| `beats` | whole number, 0 to 16 | 0 | The length in beats. 0 plays at the frame rate |
| `fd` | list, 0 to 64 of texts of up to 180000 characters | empty | The frames of a painting, each packed as text |
| `cycle` | list, 0 to 4 objects | empty | Ranges of the palette that turn: `lo`, `hi`, `rate`, `beat`, `rev` and `on` |

### Motion scene

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `variation` | object | none | How the scene plays: see [Variation](#variation) |
| `panel` | object | none | An SPL panel kept with the scene |
| `pal` | list of 256 of 0 to 4095 | 0, 0, 0, 0 and so on | The palette of the scene |
| `name` | text, up to 16 characters | `SCENE` | The name of the scene |
| `slot` | whole number, 0 to 2,147,483,647 | 7 | The address that a cue or a layer uses |
| `bars` | whole number, 1 to 16 | 2 | The length, in bars |
| `loop` | 0 or 1 | 1 | Repeats the scene |
| `bg` | whole number, 0 to 255 | 0 | The color of the background, as a place in the palette |
| `track` | whole number, -1 to 31 | -1 | The track whose notes move the shapes. -1 is none |
| `shapes` | list, 0 to 16 objects | required | The shapes: see the next table |
| `cam` | object | none | The camera: `yaw`, `pitch` and `eye`, the distance |
| `lights` | list of 2 objects | 2 | Two lights: `az`, `el` and `level` |
| `amb` | whole number, 0 to 100 | 20 | The light that comes from everywhere |
| `camKeys` | list, 0 to 32 objects | empty | Keys of the camera and the lights on the timeline |

A shape has these fields.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `kind` | one of 16 names | required | The kind: LINE, BOX, OVAL, POLY, TEXT, SPRITE, CUBE, BALL, TUBE, CONE, RING, LATHE, LETTER, TEAPOT, MODEL or CHART |
| `col` | whole number, 0 to 255 | 1 | The color, as a place in the palette |
| `fill` | 0 or 1 | 1 | Fills the shape |
| `w` | whole number, 1 to 640 | 80 | The width |
| `h` | whole number, 1 to 400 | 60 | The height |
| `n` | whole number, 3 to 24 | 5 | The number of sides or points |
| `pts` | list, 0 to 64 lists | empty | The points of a POLY or a LATHE, each an `x` and a `y` |
| `text` | text, up to 24 characters | empty | The words of a TEXT or a LETTER |
| `fit` | whole number, 0 to 320 | 0 | The width that the words are made to fit. 0 is their own |
| `clip` | whole number, 0 to 7 | 0 | The clip of a SPRITE |
| `path` | list, 0 to 128 lists | empty | The points of a line that the shape moves along |
| `follow` | 0 or 1 | 0 | Turns the shape to face along the path |
| `vel` | whole number, 0 to 100 | 0 | How much the velocity of a note changes the size |
| `pitch` | OFF, X, Y, PATH | `OFF` | What the pitch of a note moves |
| `shade` | FLAT, SMOOTH, WIRE | `FLAT` | How a solid is shaded |
| `dither` | 0 or 1 | 1 | Mixes two colors to shade between them |
| `keys` | list, 1 to 32 objects | required | The poses on the timeline: see the next table |
| `item` | text, up to 64 characters | empty | The model from the library, by its name |
| `mesh` | text, up to 16384 characters | empty | A model that was brought in, packed as text |
| `data` | text, up to 64 characters | empty | The numbers of a CHART, as text |
| `chart` | PIE, BARS, LINE, AREA | `PIE` | The kind of chart |
| `pull` | whole number, 0 to 8 | 1 | The slice of a pie that is pulled out. 0 is none |

A key of a shape is a whole pose at a time.

| Field | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| `t` | whole number, 0 to 256 | required | The time, in sixteenths |
| `x` | whole number, -999 to 999 | 160 | The place across |
| `y` | whole number, -999 to 999 | 100 | The place down |
| `z` | whole number, -999 to 999 | 0 | The place in depth |
| `s` | whole number, 1 to 1600 | 100 | The size, in percent |
| `r` | whole number, -3600 to 3600 | 0 | The turn in its own plane, in degrees |
| `rx` | whole number, -3600 to 3600 | 0 | The turn about the horizontal axis, in degrees |
| `ry` | whole number, -3600 to 3600 | 0 | The turn about the vertical axis, in degrees |
| `p` | whole number, 0 to 1000 | 0 | How far along the path, in thousandths |
| `g` | whole number, 0 to 1000 | 1000 | How much of the shape is drawn, in thousandths |
| `ease` | LINEAR, EASE IN, EASE OUT, BOTH, STEP, GLIDE, CURVE, RISE, FALL | `LINEAR` | How the shape moves to the next key |
| `wait` | 0 or 1 | 0 | Holds the pose until the scene's track plays a note |

## Related topics

- [Songs and files](files.md) for the ways to save and open a song
- [Limits](limits.md) for the numbers that a song cannot pass
- [Song commands](ref/cmd-song.md) for the commands that read and write the song
- [SPL types](spl-types.md) for values in a script

<!-- ui/os/doc/schema.js (S88Schema), read through tools/manual/machine.mjs; ui/model.js; src/stellate88/Model.h; ui/loss/*.json -->
