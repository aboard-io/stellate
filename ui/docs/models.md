# Models of instruments

<!-- guide -->

A model is an operator that works out how an instrument makes its sound: a string that is struck, a column of air, a drum skin. It has no recording in it. Its controls are parts of the instrument, such as the hammer, the breath or the length of the ring.

## Purpose

Use a model when the tone has to change with the playing, or when you want an instrument that does not exist. A model takes more of the processor than a wave does, and its notes are never all alike.

This chapter covers three ways to get one: a preset, an operator in the full machine, and an instrument that you build from parts in a script. It also covers Neural 9, a sound of up to four models with one set of controls. For recordings of instruments, see [Samples](samples.md).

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

Each section of [Operators](ref/ref-operators.md) lists the instruments of a kind and its controls.

## Choosing a model as a preset

To put a model on a track in the Studio:

1. Click **Sound & Mix** on the track.
2. Click the name of the sound.
3. Move the pointer to **Acoustic & Physical**.
   The groups appear, from **Keys & Piano** to **Bells & Mallets**.
4. Move the pointer to a group.
5. Click a preset.
   The track plays one note of the model.

## Changing a model in the full machine

![An operator that is a guitar, on the SOUND page: 1 the instrument, 2 its level, 3 ready sounds, 4 the shape of its controls, 5 its envelope](img/models-card.png)

To change the controls of a model in the full machine:

1. Click the tab **SOUND**.
2. Click the picture at the left of an operator card.
3. Click a kind from the table of families, for example **GUITAR**.
   The card shows a menu of instruments and a shape with a corner for each control.
4. Choose an instrument from the menu.
5. Drag a corner of the shape in or out.
   The value of that control changes, from 0 at the middle to 127 at the edge.

The names at the corners are the parts of the instrument. A guitar has PICK, PLUCK, NECK, DECAY, BODY and SYMPATHY.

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

![The row of a Neural 9 sound: 1 the four voices, 2 the two cores, 3 the preset of the voice, 4 its controls, 5 the vector pad, 6 the matrix](img/models-neural9.png)

A core is a kind of source. Each voice has two, **A:** and **B:**, and MORPH moves from the first to the second.

Table: The controls of a Neural 9 voice

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **A**, **B**, **C**, **D** | | | Shows a voice, and turns it on if it is off. |
| **A:**, **B:** | 12 cores | | Chooses the two cores of the voice. |
| Model menu | | | Loads a ready voice, such as a piano or a bass. |
| **MORPH** | 0 to 127 | 0 | Moves from core A to core B. |
| **MATTER** | 0 to 127 | 64 | Changes the material, from dull to bright. |
| **DRIVE** | 0 to 127 | 64 | Adds distortion. |
| **UNI** | 0 to 100 | 50 | Spreads copies of the voice. |
| **STRIKE** | 0 to 100 | 0 | Adds a hit at the start of the note. |
| **BRIGHT** | 0 to 100 | 58 | Sets the brightness. |
| **SPACE** | 0 to 100 | 45 | Adds room around the voice. |
| **TUNE** | −24 to 24 semitones | 0 | Moves the pitch. |
| Vector pad | | | Balances the four voices. Each corner is one voice. |
| **X-MOD** | −100 to 100 | | Lets one voice bend another. Each square is one pair of voices. |
| **CLR** | | | Clears the matrix. |

To build a Neural 9 sound:

1. Click **Sound & Mix** on the track.
2. Click **N9 SYNTH**.
   Voice **A** replaces operator A, and plays a note.
3. Click **B** to add a second voice.
   The controls are now those of voice B.
4. Click the menu that starts with **A:** to choose a core.
5. Drag **MORPH**, **MATTER** and **BRIGHT** to change the tone.
6. Drag the square in the vector pad toward a corner to hear more of that voice.

To go back to the sound that was there, press Undo.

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

The names that begin with MODEL are presets that one of these models plays. The next cells load some of them, with instruments made from the parts of two others.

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

FLUTEPIANO KEYS is a hammer on a column of air. TROMBORGAN PIPES is an organ whose pipes have the lips of a trombone player. The Library has their scripts: [flutepiano](#/source/instruments/inst:flutepiano) and [tromborgan](#/source/instruments/inst:tromborgan).

## Notes

- A model costs from 2 to 12 voice slots a note. If notes drop out, use fewer notes at once: see [Memory and the budget](memory.md).
- The mandolin, koto and dulcimer were matched to a few short recordings. The oud, pan pipes, shakuhachi, melodica and tonewheel organ were matched to none, so they are the least exact.

## Related topics

- [Operators](ref/ref-operators.md): every model, with its instruments and controls.
- [The instrument library](ref/lib-instrument.md): every function that joins parts.
- [Voices and lyrics](voices.md): models of a singer and a speaker.
- [Drum kits](drum-kits.md): models of drums on pads.
- [The sound of a track](sound.md): algorithms, envelopes and layers.
