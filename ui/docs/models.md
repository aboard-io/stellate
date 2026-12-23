# Models of instruments

<!-- guide -->

A model is an operator that works out how an instrument makes its sound: a string that is struck, a column of air, a drum skin. It has no recording in it. Its controls are parts of the instrument, such as the hammer, the breath or the length of the ring.

## Purpose

Use a model when the tone has to change with the playing, or when you want an instrument that does not exist. A model takes more of the processor than a wave does, and its notes are never all alike.

This chapter covers three ways to get one: a preset, [a patch of units](#building-a-patch-of-units) and an instrument [built from parts](#building-an-instrument-from-parts) in a script. It also covers Neural 9, a sound of up to four models with one set of controls. For recordings of instruments, see [Samples](samples.md).

## The families of models

Table: The kinds of operator that are models

| Kind | Instruments |
| --- | --- |
| [PIANO](ref/ref-operators.md#piano) | Pianos with a hammer, strings and a soundboard. |
| [GUITAR](ref/ref-operators.md#guitar) | Guitars, basses and other plucked strings. |
| [WIND](ref/ref-operators.md#wind) | Flutes, clarinets, saxophones and other winds. |
| [BRASS](ref/ref-operators.md#brass) | Trumpet, horn, trombone and tuba. |
| [STRUCK](ref/ref-operators.md#struck) | Electric pianos, mallets, bells and the harpsichord. |
| [PHYS](ref/ref-operators.md#phys) | Bowed strings, drums played by hand, organs and free reeds. |
| [PLUCK](ref/ref-operators.md#pluck) | One plucked string with few controls. |
| [BUILT](ref/ref-operators.md#built) | Instruments made of parts, and those of Neural 9. |
| [WILD](ref/ref-operators.md#wild) | People who shout, birds, machines, insects, ice and bodies that change their shape. |
| [NET](ref/ref-operators.md#net) | A patch of units that push each other, such as a voice on a piano string. |

Each section of [Operators](ref/ref-operators.md) lists the instruments of a kind and its controls.

## Choosing a model as a preset

The name of a preset says after a comma how it is made. *Model* is a model that was matched to an instrument, *built* is an instrument made of parts, and *sampled* is a recording. The shouts, birds, machines and joined patches have plain names, such as Short yeah and Whale.

To put a model on a track:

1. Click **Sound & Mix** on the track.
2. Click the name of the sound.
   A menu shows the families of sounds, such as Keys and Mallets, with the number in each.
3. Point at a family.
4. Point at a group.
   A list of presets opens beside it.
5. Click a preset.
   The track plays one note of the model.

Table: Where the shouts, machines and patches are

| Family | Group | Presets |
| --- | --- | --- |
| Voice | Solo voice, Choir, Chant | Short yeah, High woo, Held yell, Old growler, Gang hey, Loose crowd, Chanting crowd |
| Texture | Nature | Small bird, Night bird, Crane call, Whale, Insect swarm, Agreeing crickets, Lake ice, Radio whistlers |
| Texture | Machines | Rising motor, Stamping press, Steam engine, Steam whistle, Brake squeal, Scraped rail |
| Several | | Patches: Shout into a piano, Two birds on one string, Gears in a growing bell, Drum under ice, Person into bird |

## Changing the controls of a model

Each model has controls of its own, such as the hammer, the breath or the length of the ring. [Operators](ref/ref-operators.md) says what each one does. Click **OPEN** over the picture of the instrument to see them as sliders. **LFO** beside a slider lets an LFO move it.

You can also set them in the script of the song:

1. Put a model on the track.
2. Open [the script of the open song](#/source/songs/this-song).
   The song appears as text, with one part for each track.
3. Find the line that has the name of the track after a `#`.
   Its sound is under it, as `patch`.
4. Find the list `ops` in the patch.
   The first operator has a `type`, such as `"GUITAR"`, and the values that differ from an empty one.
5. Change a value, or add one by its key, such as `damp: 80`.
6. Click **APPLY**.
   The song plays with the new value.

Table: The keys of the controls

| Kind | `pos`, `posY`, `posZ` (0 to 127) | Other keys (0 to 100) |
| --- | --- | --- |
| PIANO | HAMMER, STRIKE, STIFF | `damp` DECAY, `snap` BODY, `sub` LID, `detune` DETUNE |
| GUITAR | PICK, PLUCK, NECK | `damp` DECAY, `snap` BODY or PICKUP, `cons` SYMPATHY |
| WIND | BREATH, LIP, THROAT or PULSE | `damp` REED or JET, `cons` TONGUE, `breath` NOISE, `snap` GROWL or FLUTTER |
| BRASS | BREATH, LIP, VALVE or SLIDE | `damp` BRASS, `snap` MUTE or HAND, `cons` TONGUE, `breath` FLUTTER |
| STRUCK | HAMMER, PLECTRUM or MALLET, then PLACE, then PICKUP, STIFF or TUBE | `damp` DECAY, `snap` NOISE, `cons` MOTOR or TREMOLO |
| WILD, people | EFFORT, SIZE, ROUGH | `cons` WORD, `dens` PEOPLE or EARS, `detune` APART, `damp` FAR or HOLD, `breath` AGE, `sub` TAPE |
| WILD, a bird | PRESSURE, SHAPE, SWEEP | `dens` SPEED, `cons` PHRASE, `sub` SECOND, `snap` TONE, `damp` SIZE, `breath` BREATH |
| NET | X, Y, Z of the patch | |

In a cell or another script, [`op.value`](ref/cmd-op.md#op-value) sets the same keys.

## Seeing the instrument and placing the microphones

A track that plays a model shows the instrument under **Sound & Mix**, drawn to scale. The yellow or blue mark is what plays it: a bow, a pick, a hammer, a hand or the breath.

- Drag the mark to change where the instrument is played. The line under the picture gives the distance, such as *Bowed 3.4 cm from the bridge*.
- Drag **L** or **R** to place a microphone. The pair turns on when you move one. **MICS** turns it on and off.
- Click **OPEN** to see the instrument large. The view from the side sets how far off the microphones stand, from 12 cm to 1.02 m. **Omni**, **Cardioid** and **Figure 8** are how they pick up.

An electric instrument is heard through a speaker, so its microphones start in front of the speaker. Every handle also moves with the arrow keys. WILD, NET and instruments built from parts have no picture.

## Struck and plucked instruments

The next cells play bars, reeds, strings and bells that a hammer or a mallet strikes. Choose an instrument, the hardness of the hammer, and how hard the notes are played.

```spl
use "widgets"
let ringing = ["Tine piano, model", "Reed piano, model", "Pluck-reed piano, model", "Clav, model", "Harpsichord, model", "Celesta, model", "Marimba, model", "Vibraphone, model", "Vibraphone, model", "Xylophone, model", "Glockenspiel, model", "Kalimba, model", "Music box, model", "Steel pan, model", "Tubular bells, model", "Grand piano, model"]
let which = choice("which", "Instrument", ringing, 0)
let hammer = knob("hammer", "How hard the hammer is", 0, 127, 64)
let blow = knob("blow", "How hard you play", 10, 127, 90)
```

```spl
song.init
song.name value=ringing[which.value]
song.bpm value=84
preset.load for="fx" slot=2 name="Small hall"
track.select t=2
preset.load for="patch" name=ringing[which.value] t=2
op.value k=0 key="pos" value=hammer.value
track.send t=2 k=2 value=25
let tune = []
for n in [60, 64, 67, 71, 74, 71, 67, 64] as i
  push(tune, {s: i * 2, n: n, l: 2, v: blow.value})
end
pattern.clear
note.add notes=tune
```

Listen for the start of the note. A hard hammer adds high partials, and a hard blow makes some of the instruments bark.

The next cells play plucked strings from several places.

```spl
let plucked = ["Harp, model", "Ukulele, model", "Banjo, model", "Sitar, model", "Mandolin, model", "Oud, model", "Koto, model", "Dulcimer, model"]
let string_ = choice("string_", "String", plucked, 0)
```

```spl
song.init
song.name value=plucked[string_.value]
song.bpm value=96
preset.load for="fx" slot=2 name="Small hall"
track.select t=2
preset.load for="patch" name=plucked[string_.value] t=2
track.send t=2 k=2 value=22
phrase.put t=2 bar=1 bars=2 text="d3@2 a3@2 d4@2 e4@2 f4@2 e4@2 d4@2 a3@2 | c4@2 a3@2 g3@2 a3@2 d4@8"
```

## Winds, reeds and pipes

A flute makes its tone from a stream of air at an edge. A clarinet has one reed on a straight tube, and an oboe has two reeds on a cone. In an accordion the reeds are steel and have their own pitch.

```spl
let blown = ["Flute, model", "Piccolo, model", "Recorder, model", "Pan pipes, model", "Shakuhachi, model", "Ocarina, model", "Clarinet, model", "Oboe, model", "English horn, model", "Accordion, model", "Harmonica, model", "Harmonium, model", "Melodica, model"]
let wind_ = choice("wind_", "Wind", blown, 0)
```

```spl
song.init
song.name value=blown[wind_.value]
song.bpm value=88
preset.load for="fx" slot=2 name="Small hall"
track.select t=2
preset.load for="patch" name=blown[wind_.value] t=2
track.send t=2 k=2 value=25
phrase.put t=2 bar=1 bars=2 text="g4@3 a4@1 b4@2 d5@2 c5@4 a4@4 | b4@2 g4@2 a4@2 f#4@2 g4@8"
```

Listen for the breath at the start of the notes, and for the hollow low notes of the clarinet.

The next cells play the low winds, with a line of their own.

```spl
let deep = ["Bass clarinet, model", "Bassoon, model", "Contrabassoon, model"]
let low_ = choice("low_", "Low wind", deep, 1)
```

```spl
song.init
song.name value=deep[low_.value]
song.bpm value=104
track.select t=2
preset.load for="patch" name=deep[low_.value] t=2
phrase.put t=2 bar=1 bars=2 text="c2@2 g2@2 e2@2 g2@2 c3@2 g2@2 e2@2 c2@2 | d2@2 a2@2 f2@2 d2@2 g2@4 c2@4"
```

A pipe organ has ranks of pipes. **STOPS** adds ranks: 0 is one soft flute, and 127 is the full organ.

```spl
let stops = slider("stops", "STOPS", 0, 127, 72)
```

```spl
song.init
song.name value="Pipes"
song.bpm value=72
preset.load for="fx" slot=2 name="Small hall"
track.select t=2
preset.load for="patch" name="Pipe organ, model" t=2
op.value k=0 key="pos" value=stops.value
track.send t=2 k=2 value=40
phrase.put t=2 bar=1 bars=2 text="[c3,g3,e4]@4 [d3,g3,f4]@4 [e3,g3,g4]@8 | [f3,a3,f4]@4 [g3,b3,d4]@4 [c3,g3,e4]@8"
```

## Neural 9

Neural 9 is a sound of up to four models, A to D, that share a filter and an envelope each. It is in the Studio, on every melodic track.

![The controls of a Neural 9 sound: 1 the four voices, 2 the two cores, 3 the ready voices, 4 the controls of the voice, 5 the square that mixes the voices, 6 the links between voices](img/models-neural9.png)

A core is a kind of source. Each voice has two, **A:** and **B:**, and MORPH moves from the first to the second.

Table: The cores of Neural 9

| Letters | Source |
| --- | --- |
| DDSP | Models of instruments |
| VA, FM, PD | An analogue oscillator, frequency modulation and phase distortion |
| GRN, PCM | A cloud of grains, and recordings |
| PLK, MOD | A plucked string, and a resonator |
| VOX | A voice |
| WC | A wave folder |
| ADD | Organ pipes made of partials |
| CUBE | A wavetable in three directions |

Table: The controls of a Neural 9 voice

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **A**, **B**, **C**, **D** | | | Shows a voice, and turns it on if it is off. |
| Red cross | | | Turns off the voice that shows. It is there for B, C and D. |
| **A:**, **B:** | 12 cores | DDSP | Chooses the two cores of the voice. |
| Ready voices | | Grand Piano 3 | Loads a voice from a list by family. |
| **MORPH** | 0 to 127 | 0 | Moves from core A to core B. |
| **MATTER** | 0 to 127 | 64 | Changes the material, from dull to bright. |
| **DRIVE** | 0 to 127 | 64 | Adds distortion. |
| **UNI** | 0 to 100 | 50 | Spreads copies of the voice. |
| **STRIKE** | 0 to 100 | 50 | Adds a hit at the start of the note. |
| **BRIGHT** | 0 to 100 | 50 | Sets the brightness. |
| **SPACE** | 0 to 100 | 100 | Adds room around the voice. |
| **TUNE** | −24 to 24 semitones | 0 | Moves the pitch. |

The defaults are those of voice A. The other voices start with values of their own.

Table: The controls for the four voices together

| Control | Function |
| --- | --- |
| Square | Balances the voices. Each corner is one voice. |
| **XY** | Turns the balance by the square on or off. |
| **OFF** | Moves the point by itself: CIR in a circle, F8 in a figure of eight, RND at random. |
| X, Y | Lets an LFO move the point across, or up and down. |
| **X-MOD** | Links one voice to another. A row is the voice that acts, and a column the one that is changed. |
| **CLR** | Removes every link. |

To build a Neural 9 sound:

1. Click **Sound & Mix** on the track.
2. Click **N9 SYNTH**.
   Voice **A** replaces operator A, and plays a note.
3. Click **B** to add a second voice.
   The controls are now those of voice B.
4. Click the menu that starts with **A:** to choose a core.
5. Drag **MORPH**, **MATTER** and **BRIGHT** to change the tone.
6. Drag the point in the square toward a corner to hear more of that voice.

To go back to the sound that was there, press Undo.

To let one voice change another:

1. Turn on both voices.
2. Click a square under **X-MOD**, in the row of the first voice and the column of the second.
   A small panel opens.
3. Click a kind of link.
4. Drag DEPTH, from −100 to 100%.

Table: The kinds of link

| Link | What it does |
| --- | --- |
| OFF | Removes the link. |
| FM | Changes the pitch of the second voice at the speed of the first. |
| RNG | Multiplies the two, which adds sums and differences of their partials. |
| SUB | Takes the first from the second. |
| EXC | Excites the second voice, as a hammer or a breath does. |
| FLD | Folds the wave of the second voice. |
| MSK | Lets the second voice through where the first is loud. |

## Shouts, birds and machines

The operator WILD has thirteen models. None of them is a recording, and a key sets the pitch where there is one.

Table: The models of WILD

| Model | What it is | Controls to move first |
| --- | --- | --- |
| SHOUT | One to twelve people who shout one of twelve words. | EFFORT, ROUGH, WORD, PEOPLE |
| CROWD | Ten people whom you can tell apart, over thousands. | PEOPLE, TOGETHER, WORD |
| ANSWER | Eight people who sing back what they hear from another operator. | EARS, HOLD |
| SYRINX | A bird with two voices. | PRESSURE, SHAPE, SWEEP, PHRASE |
| GEARS | Teeth that meet at the pitch of the key, on a shaft that turns with the beat. | LOAD, WEAR, SPEED |
| PRESS | A press that stamps on metal. | SPEED, METAL, RING |
| STEAM | A steam engine and its whistle. | SPEED, WHISTLE, CHORD |
| BRAKE | A disc that squeals, and groans as it stops. | PRESS, MODE, STOP |
| SWARM | One to sixteen insects that listen to each other. | COUNT, WING, CHIRP, TOGETHER |
| SCRAPE | A point drawn over ridges, or a ball that rolls. | SPEED, ROUGH, ROLL |
| ICE | A crack that is heard through the ice of a lake. | FAR, HOPS, RING |
| WHISTLER | Lightning, heard far away as a fall in pitch. | FAR, HOPS |
| BODY | A string that turns into a bar, a drum, a plate or a bell while it rings. | SHAPE, MELT, STUFF |

[WILD](ref/ref-operators.md#wild) in the reference has every control. The modulation wheel moves the most useful control of each preset. The next cells play them.

```spl
let creatures = ["Short yeah", "Gang hey", "Held yell", "Loose crowd", "Small bird", "Repeating thrush", "Crane call", "Whale", "Gear train", "Stamping press", "Steam whistle", "Brake squeal", "Insect swarm", "Scraped rail", "Lake ice", "Radio whistlers"]
let creature = choice("creature", "Sound", creatures, 0)
let effort = slider("effort", "X, the first control", 0, 127, 90)
```

```spl
song.init
song.name value=creatures[creature.value]
song.bpm value=92
preset.load for="fx" slot=2 name="Long hall"
track.select t=2
preset.load for="patch" name=creatures[creature.value] t=2
op.value k=0 key="pos" value=effort.value
track.send t=2 k=2 value=25
phrase.put t=2 bar=1 bars=2 text="d4@4 ~@4 a3@4 ~@4 | f4@6 ~@2 d4@6 ~@2"
```

Listen for what the first control changes. On a shout it goes from a murmur to a yell, and on a machine it is the load.

[The birdsong library](ref/lib-birdsong.md) writes notes as the song of a bird: how each one rises, falls or trills.

A WILD operator can take a push from another one. In [the links between operators](sound.md), a push works the lungs of a shout, the breath of a bird or the load of a machine. ANSWER has something to sing back only when it is linked.

## Building a patch of units

A patch joins units, such as a bow, a string and a body. It is played by the operator NET. The Studio has no page that draws patches, so you write them in a script.

- A **unit** is one model or one block for a signal. It stands in a slot of the patch, and there are up to 16 slots.
- A **cable** carries a value one way, from an output to an input.
- A **joint** ties two units so that each feels the other: a string pushes back against the bow.

Table: The parts of a patch

| Field | Form | What it says |
| --- | --- | --- |
| `slots` | `[{unit: "string", level: 1, set: {decay: 3}}]` | The units. `set` gives inputs their values, `level` (0 to 4) and `pan` (−1 to 1) say how it is heard. |
| `name` in a slot | `{name: "left", unit: "fold"}` | A name for the slot. Two of one unit need names. |
| `cables` | `[["knob.x", "bow.force", 0.4]]` | From, to and amount. At 1 the cable moves the input over its whole range. |
| `joints` | `[["bow.hair", "string.contact"]]` | Two ports, then a kind and its settings. |
| `life` in a slot | `"note"`, `"player"`, `"instrument"` | How long the unit lasts. See [Units that outlive a note](#units-that-outlive-a-note). |

This cell makes a function that puts a patch on track 2. The patch is a voice that shouts into a string.

```spl
def patch_on(net)
  track.select t=2
  op.kind k=0 type="NET"
  let s = song
  s.tracks[2].patch.ops[0].net = net
  song.put value=s
end
let shove = slider("shove", "Effort of the shout", 0, 100, 80)
let hang = slider("hang", "Seconds that the string rings", 1, 12, 5)
```

```spl
song.init
song.bpm value=84
patch_on({v: 2, name: "SHOUTED STRING",
  slots: [{unit: "shout", level: 0.6, set: {effort: shove.value / 100, word: 1}}, {unit: "string", level: 2, set: {decay: hang.value}}],
  joints: [["shout.mouth", "string.contact", "turn"]]})
phrase.put t=2 bar=1 bars=2 text="c3@4 ~@4 g3@4 ~@4 | eb3@6 ~@2 c3@6 ~@2"
```

Listen for the string that goes on after each word. Set `level` of the shout to 0 in the script, and only the string is left.

[`design.net`](ref/cmd-design.md#design-net) puts a patch on an operator too. It asks the engine first, and says why a patch cannot be played.

To put a patch in a song of your own:

1. Put a preset that is a patch on the track, such as Shout into a piano.
2. Open [the script of the open song](#/source/songs/this-song).
3. Find `net:` in the part of that track.
   The patch is the map after it.
4. Change the units, the cables or the joints.
5. Click **APPLY**.
   The track plays the new patch. Undo brings back the old one.

To keep the song of a cell instead, press **OPEN IN THE TIMELINE** over it.

### The units

Table: Units that ring

| Unit | What it is | Ports | Inputs |
| --- | --- | --- | --- |
| `string` | A string that is played at a place along it. | `contact`, `bridge` | `tune`, `decay`, `bright`, `stiffness`, `place`, `weight`, `damp` |
| `body` | A string, tube, bar, skin, plate, bell or room, by `shape` 0 to 6. | `strike`, `mount` | `tune`, `follow`, `size`, `material`, `shape`, `place`, `decay`, `damp` |
| `tube` | A tube, closed where it is blown. | `mouth` | `blow`, `tune`, `size`, `cone`, `loss`, `bell` |
| `open_strings` | The strings of a piano with the pedal down. | `bridge` | `tune`, `pedal`, `decay`, `bright` |
| `cello` | A bowed string with its body. | `contact`, `bridge` | `tune`, `speed`, `bow`, `place`, `damp` |
| `doorstop` | A coil that sinks as it swings. | `end` | `tune`, `decay`, `sag` |

Table: Units that play

| Unit | What it is | Port | Inputs |
| --- | --- | --- | --- |
| `bow` | A bow with a hand that moves it. | `hair` | `speed`, `force`, `rosin`, `attack`, `release` |
| `hammer` | A mass on felt or wood, thrown once a note. | `head` | `speed`, `hardness`, `mass`, `felt` |
| `reed`, `lips`, `fold` | A reed, a pair of lips, and one fold of a throat. | `mouth` | `breath`, `tune`, `opening`, `grip`, `noise` |
| `jet` | A stream of air at an edge, as in a flute. | `mouth` | `breath`, `tune`, `travel`, `noise` |
| `press` | A mass thrown again and again. | `head` | `rate`, `speed`, `hardness`, `mass`, `rattle` |
| `gears` | Teeth that meet at the note. | `shaft` | `load`, `turn`, `wear`, `bearing`, `spin` |
| `scrape` | A point drawn over ridges. | `point` | `weight`, `speed`, `rough`, `depth` |

Units that play make no sound alone. Join them to a unit that rings.

Table: Units with a voice of their own

| Unit | What it is | Port | Inputs |
| --- | --- | --- | --- |
| `shout` | One person who yells a word, 0 to 11. | `mouth` | `effort`, `word`, `size`, `rough`, `scoop`, `fall`, `pace` |
| `crowd` | Up to 24 people, and thousands behind. | `air` | `people`, `say`, `together`, `roar`, `rough`, `heave` |
| `syrinx` | A bird with two voices on one breath. | `beak` | `breath`, `shape`, `sweep`, `rate`, `second`, `tone`, `size` |
| `swarm` | Insects that fall into step, and jump at what they hear. | | `hear`, `count`, `apart`, `wing`, `chirp`, `together`, `startle` |
| `ice` | Any sound, heard through a frozen lake. | | `in`, `far`, `depth`, `shore`, `ring`, `mix` |

Table: Units for signals

| Unit | What it is | Inputs |
| --- | --- | --- |
| `osc`, `noise` | Sources: a wave whose shape moves, and noise. | `shape`, `width`, `tune`; `colour`, `rate` |
| `envelope`, `lfo` | A curve that the key opens, and a slow wave. | `attack`, `decay`, `sustain`, `release`; `rate`, `shape`, `fade` |
| `filter`, `drive`, `delay`, `gain` | Changes to a sound that arrives at `in` by a cable. | `cutoff`, `resonance`, `mode`; `amount`; `time`, `feedback`, `mix`; `level` |
| `nest` | Another patch, whole, as its `config`. | `in`, `tune`, `x`, `y`, `z` |

Every instrument of the other kinds is a unit as well, with its kind and its name, such as `"WIND:ALTO"` or `"WILD:SHOUT"`. Most have no ports, so only cables reach them. The parts of BUILT are units with names such as `"part:bar"` and `"play:mallet"`.

### Joints

A joint goes between two units that ring, or between one that rings and one that plays. Two that play cannot be joined.

Table: The kinds of joint

| Kind | What it does | Use |
| --- | --- | --- |
| `hold` | Makes two ports move as one. This is the kind if you name none. | A bridge on a body, a hammer on a string. |
| `spring` | Does the same through something soft, with `stiff` and `loss` from 0 to 1. | A loose or padded mounting. |
| `turn` | Makes the movement of one the force on the other. | Air on something solid: a mouth on a string, lips on a gong. |

Each kind takes `{amount: 0.5}` for how firm it is and `{ratio: 0.3}` for a lever between a light thing and a heavy one. When a joint is silent, change `ratio` first.

### What moves a patch

A cable can start from the note, from X, Y and Z of the operator, or from another unit.

Table: The starts of a cable

| Name | What it is |
| --- | --- |
| `note.vel`, `note.lift` | How fast the key went down, and came up. |
| `note.press`, `note.slide`, `note.bend` | The pressure, the place and the bend of the finger, on [a controller that sends them for each key](midi.md). |
| `note.key`, `note.gate`, `note.age`, `note.random` | The key, whether it is down, its first four seconds, and one random value. |
| `knob.x`, `knob.y`, `knob.z` | The controls X, Y and Z of the operator, which are its keys `pos`, `posY` and `posZ`. |
| `in.audio` | The sound of the operators that modulate this one. |

This cell bows a string on a body. X is the force of the bow, and Y is the place where it touches.

```spl
let force = slider("force", "X: force of the bow", 0, 127, 40)
let spot = slider("spot", "Y: place of the bow", 0, 127, 30)
```

```spl
song.init
song.bpm value=66
patch_on({v: 2, name: "BOWED PLATE",
  slots: [{unit: "bow"}, {unit: "string", level: 4}, {unit: "body", level: 4, set: {shape: 4, decay: 4}}],
  cables: [["knob.x", "bow.force", 0.6], ["knob.y", "string.place", 0.5], ["note.press", "bow.force", 0.3]],
  joints: [["bow.hair", "string.contact"], ["string.bridge", "body.mount"]]})
op.value k=0 key="pos" value=force.value
op.value k=0 key="posY" value=spot.value
phrase.put t=2 bar=1 bars=2 text="d3@8 a3@8 | f3@8 e3@6 ~@2"
```

Listen for the plate, which rings under the string and goes on into the next note.

### Units that outlive a note

Table: The lives of a unit

| Life | What it means |
| --- | --- |
| `note` | Starts afresh with each note. |
| `player` | Goes on through notes that are tied, as a bow does. |
| `instrument` | Stands once for the track. Every note drives it and it rings on after them. |

Each unit has a life of its own: a string is `note`, a bow is `player`, and `open_strings` is `instrument`. A unit that plays cannot be `instrument`.

### A cube of patches

A cube has two, four or eight patches at its corners, and each note has a place among them. A unit with the same name in two corners is one unit, and its values move between them.

The next cell has two corners. One bows a string alone, and the other bows a string that is silent and shakes a skin. X goes from the first to the second.

```spl
let corner = slider("corner", "X: from the string to the skin", 0, 127, 64)
```

```spl
song.init
song.bpm value=72
patch_on({v: 2, name: "STRING TO SKIN",
  cube: [
    {slots: [{unit: "bow"}, {unit: "string", level: 4}], joints: [["bow.hair", "string.contact"]]},
    {slots: [{unit: "bow"}, {unit: "string", level: 0}, {unit: "body", level: 4, set: {shape: 3}}], joints: [["bow.hair", "string.contact"], ["string.bridge", "body.mount"]]}],
  place: [0, 0, 0],
  paths: [["knob.x", "x", 1], ["note.slide", "x", 1]]})
op.value k=0 key="pos" value=corner.value
phrase.put t=2 bar=1 bars=2 text="c3@6 ~@2 g3@6 ~@2 | bb2@8 c3@6 ~@2"
```

`place` is where a note starts. `paths` move it, here by X and by the slide of the finger.

## Sounds for one finger at a time

Some presets answer each finger separately on a controller that sends pressure and slide for every key. The Library gives them the tag *mpe*. On another keyboard they play as they are written, and pressure and the wheel move all the notes together.

Table: Presets made for such a controller

| Preset | Family | What the finger does |
| --- | --- | --- |
| Touch cube | Synth, Pad | Slide crosses the cube. Pressure goes into it and opens the filter. |
| Touch choir | Voice, Choir | Slide moves the vowel. Pressure brings the singers forward. |
| Touch matrix | Synth, Lead | Pressure adds high partials. Slide folds in a third wave. |
| Touch coupled | Texture, Atmosphere | Pressure links two waves. Slide moves their pitches apart. |

Many shouts, birds and patches have the tag as well: slide is effort or its like, and pressure is roughness. [MIDI](midi.md) says how to connect such a controller.

## Building an instrument from parts

The library [`instrument`](ref/lib-instrument.md) makes a model from a script. An instrument is a list of parts, and a list of how they touch. The first cell describes a plectrum that plucks a string, and a string that drives a wooden body. `control` makes a knob from one or more values of the parts.

```spl
use "instrument"
def porch(place, ring, bright)
  let i = instrument("PORCH STRING")
  part(i, "quill", "plectrum", {}, ["stiffness", "hold"])
  part(i, "string", "string.wave", {strike: 0.12, loss: 0.998}, [])
  part(i, "body", "body", {}, [])
  excite(i, "quill", "string")
  radiate(i, "string", "body")
  play(i, ["quill"], ["string"], 0.3, 1, 0.03)
  control(i, "PLACE", "Where it is plucked, near the bridge or toward the middle", place / 100, [move("string", "strike", 0.05, 0.4, "linear")])
  control(i, "DECAY", "How long the string rings", ring / 100, [move("string", "loss", 0.99, 0.9995, "linear")])
  control(i, "BRIGHT", "How much of the top the bridge lets through", bright / 100, [move("string", "bridge cutoff", 2000, 16000, "exp")])
  keys_for(i, 40, 88)
  i.gain = 50
  return i
end
```

```spl
let place = knob("place", "Where it is plucked", 0, 100, 25)
let ring = knob("ring", "How long it rings", 0, 100, 60)
let bright = knob("bright", "Brightness", 0, 100, 55)
```

```spl
song.init
song.name value="PORCH STRING"
song.bpm value=100
preset.load for="fx" slot=2 name="Small hall"
track.select t=2
design.instrument inst=porch(place.value, ring.value, bright.value)
track.send t=2 k=2 value=22
phrase.put t=2 bar=1 bars=2 text="e3@2 b3@2 e4@2 g4@2 f#4@2 e4@2 b3@2 g3@2 | c3@2 g3@2 e4@2 g4@2 d3@2 a3@2 f#4@2 d4@2"
```

Listen while you move the first knob. Near the bridge the string is thin and bright. Near the middle it loses half of its partials.

The next cell has the same form with other parts: a bow on a metal bar. The partials of the bar are not whole multiples of the note.

```spl
song.init
song.name value="BOWED METAL BAR"
song.bpm value=72
preset.load for="fx" slot=2 name="Long hall"
track.select t=3
let b = instrument("BOWED BAR")
part(b, "bow", "bow", {}, ["force", "speed"])
part(b, "bar", "bar", {}, ["t60"])
part(b, "air", "air", {}, [])
excite(b, "bow", "bar")
radiate(b, "bar", "air")
play(b, ["bow"], ["bar"], 0.4, 1, 0.1)
control(b, "BOW", "How hard the bow presses", 0.4, [move("bow", "force", 0.3, 4, "exp")])
control(b, "RING", "How long the bar rings after the bow lifts", 0.7, [move("bar", "t60", 0.5, 10, "exp")])
keys_for(b, 36, 84)
b.gain = 1300
design.instrument inst=b
track.send t=3 k=2 value=45
phrase.put t=3 bar=1 bars=4 text="d4@14 ~@2 | f4@6 ~@2 e4@6 ~@2 | a3@14 ~@2 | c4@6 ~@2 d4@8"
```

The next cell strikes a drum skin over a kettle of air with a mallet.

```spl
song.init
song.name value="KETTLES"
song.bpm value=88
preset.load for="fx" slot=2 name="Big hall"
track.select t=1
let k = instrument("KETTLE")
part(k, "mallet", "mallet", {}, ["mass", "K"])
part(k, "head", "drum", {strike: 0.6, principal: 1, harmonic: 1}, ["density", "kettle", "radiation"])
excite(k, "mallet", "head")
play(k, ["mallet"], [], 0.3, 1, 0)
control(k, "MALLET", "Soft felt to hard wood", 0.45, [move("mallet", "K", 10000000, 3000000000, "exp")])
control(k, "DECAY", "How long the head rings", 0.6, [move("head", "radiation", 20, 2, "exp")])
keys_for(k, 23, 71)
design.instrument inst=k
track.send t=1 k=2 value=30
phrase.put t=1 bar=1 bars=2 text="d2@4 ~@2 d2@1 d2@1 a1@4 a1@2 a1@2 | d2@2 d2@2 a1@2 a1@2 d2@8"
```

Table: The functions for an instrument

| Function | What it does |
| --- | --- |
| [`instrument`](ref/lib-instrument.md#instrument) | Starts an instrument with a name. |
| [`part`](ref/lib-instrument.md#part) | Adds a part, such as `"bow"`, `"string.wave"` or `"body"`. |
| [`excite`](ref/lib-instrument.md#excite) | Lets one part drive another, as a pick drives a string. |
| [`radiate`](ref/lib-instrument.md#radiate) | Sends the sound of a part through a body or the air. |
| [`play`](ref/lib-instrument.md#play) | Says which parts a note starts and which ring after it. |
| [`control`](ref/lib-instrument.md#control) | Makes a named knob that moves values of the parts. |
| [`keys_for`](ref/lib-instrument.md#keys-for) | Sets the keys that the instrument covers. |

`design.instrument` checks the instrument and puts it on the selected track. It then belongs to the song.

## In SPL

[`preset.load`](ref/cmd-sound.md#preset-load) puts a preset on a track by its name. The next cells load models, and instruments that were built from parts of others.

```spl
let shipped = ["Struck string, built", "Plucked string, built", "Tangent string, built", "Bowed bar, built", "Reed pipe, built", "Flute and strings, built", "Lip-blown pipe, built", "Reed flute, built", "Slap tubes, built", "Prepared piano, built", "Grand piano, model", "Nylon guitar, model", "Electric guitar, model", "Tenor sax, model", "Trumpet, model", "French horn, model"]
let pick = choice("pick", "Instrument", shipped, 7)
```

```spl
song.init
song.name value=shipped[pick.value]
song.bpm value=92
preset.load for="fx" slot=2 name="Small hall"
track.select t=2
preset.load for="patch" name=shipped[pick.value] t=2
track.send t=2 k=2 value=25
phrase.put t=2 bar=1 bars=2 text="c4@4 d4@2 e4@2 g4@6 e4@2 | f4@4 e4@2 d4@2 c4@8"
```

Flute and strings, built is a stream of air on a pipe, with three strings at its mouth. Lip-blown pipe, built is an organ pipe with the lips of a trombone player. The Library has the scripts of such instruments: [flutepiano](#/source/instruments/inst:flutepiano) and [tromborgan](#/source/instruments/inst:tromborgan).

## Notes

- A model costs from 2 to 12 voice slots a note, and a patch costs the sum of its units. If notes drop out, use fewer notes at once: see [Memory and the budget](memory.md).
- Several notes of CROWD, ANSWER or a SHOUT of twelve people take more of the processor than their slots say.
- The shouts and crowds were compared with recordings. The birds, machines, ice and insects follow published physics, and were compared with none.
- The mandolin, koto and dulcimer were matched to a few short recordings. The oud, pan pipes, shakuhachi, melodica and tonewheel organ were matched to none, so they are the least exact.

## Related topics

- [Operators](ref/ref-operators.md): every model, with its instruments and controls.
- [The instrument library](ref/lib-instrument.md): every function that joins parts.
- [Sources of modulation](ref/ref-sources.md): what can move a control of a model.
- [Voices and lyrics](voices.md): models of a singer and a speaker.
- [Drum kits](drum-kits.md): models of drums on pads.
- [The sound of a track](sound.md): algorithms, envelopes and layers.
