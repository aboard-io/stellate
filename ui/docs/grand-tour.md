# The grand tour

<!-- start -->

The grand tour is one piece of music, made from an empty song on one page. It uses a sound made from a formula, an instrument made of parts, an effect written for the piece, a singer, drums, a moving picture and a set of controls. Each cell adds one thing.

## Reading this chapter

The piece is in D Dorian at 100 beats per minute, and its chords go round in four bars. Make [a first song](first-song.md) before this chapter if SPL is new to you. You do not need to understand every line here. Each section names the chapter that explains its subject.

To hear the piece grow:

1. Click **Hear** under the first cell, and listen.
2. Click **Hear** under each cell after it, in order.
   Each one plays the piece so far, with one part more.

To hear the finished piece at once, run the last cell. It first runs the cells that it needs.

## The plan

This cell makes the song, its key, its tempo and its three shared effects. It keeps the chords in a list that the later cells use, and prints them. It makes no sound yet.

```spl
use "songs"
use "theory"
use "euclid"
use "widgets"
song.init
song.name value="GRAND TOUR"
song.bpm value=100
song.key value=2
song.scale value="DORIAN"
song.swing value=54
preset.load for="fx" slot=0 name="Eighth ping-pong"
preset.load for="fx" slot=1 name="Ensemble chorus"
preset.load for="fx" slot=2 name="Big hall"
let chords_ = [[50, 57, 60, 65], [55, 59, 62, 65], [48, 55, 59, 64], [53, 57, 60, 64]]
sequence(0, [["I", "MIN"], ["IV", "MAJ"], ["VII", "MAJ"], ["III", "MAJ"]])
for c in chords_ as i
  say f"bar {i + 1}: {c}"
end
```

A swing of 54 delays every second step a little. The numbers in the list are keys, where 60 is middle C. [sequence](ref/lib-songs.md#sequence) writes the chord names in the row of chords over the tracks.

## A sound from a formula

A wave cube holds many waves, and a point inside it chooses the one that you hear. This function gives the wave at each point. From side to side a sine turns into a square, from bottom to top the wave folds, and in depth it gains noise.

```spl
use "cube"
def breath_(x, y, z)
  return layer(noise_wave(z * 0.12, 11), fold(blend("sine", "square", x * 0.7), y * 2.2))
end
```

The next cell makes the cube and a track that plays it. Then it gives the point a path that takes two bars to come back to its start. Listen for a slow pad whose tone opens and closes.

```spl
setup(3, 0, "CUBE PAD", 58, [10, 35, 45])
sound.init
let air = cube_as("BREATH", "wave", [4, 4, 2], breath_)
play_on(air, "A")
mark(air, "rest", [0, 10, 20])
mark(air, "open", [110, 40, 30])
mark(air, "edge", [60, 120, 80])
drive(air, path(["rest", "1 bar", "open", "1/2", "edge", "1/2", {loop: "rest"}]))
patch.value key="cut" value=84
env.value where="amp" operator=0 key="a" value=300
pattern.length value=64
for c in chords_ as bar
  for n in c
    note.add notes=[{s: bar * 16, n: n, l: 16, v: 82}]
  end
end
```

[Wave cubes](cubes.md) explains the cube, its marks and its paths.

## An instrument made of parts

This instrument has a plectrum, a string and a body. Each is a model of a real part, and the lines after them connect the parts. The instrument plays the notes of the chords one at a time, on 9 of the 16 steps of a bar. Listen for a plucked string over the pad.

```spl
use "instrument"
setup(2, 0, "STRING", 62, [25, 0, 30])
let i = instrument("TOUR STRING")
part(i, "quill", "plectrum", {}, ["stiffness", "hold"])
part(i, "string", "string.wave", {strike: 0.12, loss: 0.998}, [])
part(i, "body", "body", {}, [])
excite(i, "quill", "string")
radiate(i, "string", "body")
play(i, ["quill"], ["string"], 0.3, 1, 0.03)
control(i, "PLACE", "Where it is plucked", 0.3, [move("string", "strike", 0.05, 0.4, "linear")])
control(i, "DECAY", "How long it rings", 0.7, [move("string", "loss", 0.99, 0.9995, "linear")])
keys_for(i, 40, 88)
i.gain = 50
design.instrument instrument=i
pattern.length value=64
let picked = []
for c in chords_ as bar
  for s in onsets(16, 9, 0) as j
    push(picked, {s: bar * 16 + s, n: c[[1, 3, 2, 3][j % 4]] + (j % 5 == 4 ? 12 : 0), l: 3, v: s % 4 == 0 ? 96 : 74})
  end
end
note.add notes=picked
```

`onsets` spreads the 9 notes as evenly as it can, by [the Euclidean rule](rhythm.md). [Models](models.md) explains the parts and the connections.

## An effect of your own

This block is an effect written in SPL. It delays the string by a time that wavers, as a worn tape does. **WOBBLE** and **BLEND** become its settings. Listen for a pitch that moves up and down behind each note.

```spl
effect "WORN TAPE"
  about "A short echo from a tape that does not run true."
  knob WOBBLE = 40
  knob BLEND = 45
  control WOBBLE "Wobble" linear 0 100 "%" "How far the tape speed wanders."
  control BLEND "Blend" linear 0 100 "%" "How much of the tape is heard."
  line tape = 0.4
  let slow = phaseStep(0.7 / sr)
  let late = (0.11 + WOBBLE * 0.004 * sinTurns(slow)) * sr
  let was = tap(tape, late)
  write(tape, (left + right) * 0.5 + was * 0.35)
  left = left + was * BLEND
  right = right + was * BLEND
end
track.select track=2
design.use
```

[Effects](effects.md) explains how to write one.

## Drums and bass

Two uses of `onsets` place the kick and the hats, and a list adds the snare on beats 2 and 4. The bass is written as text, four bars long. Listen for the hats: the ones between the beats are louder.

```spl
drums(0, "KIT", "Rhythm box kit", 66, [0, 0, 12])
let floor_ = []
for s in onsets(16, 4, 0)
  push(floor_, {s: s, n: 0, l: 1, v: 112})
end
for s in onsets(16, 11, 2)
  push(floor_, {s: s, n: 3, l: 1, v: s % 4 == 2 ? 78 : 52})
end
note.add notes=floor_ + [{s: 4, n: 1, l: 1, v: 104}, {s: 12, n: 1, l: 1, v: 108}, {s: 15, n: 6, l: 1, v: 62}]
setup(1, 1, "BASS", 70, [0, 0, 0])
preset.load for="patch" name="Sub bass" track=1
phrase.put track=1 bar=1 bars=4 text="d2@6 d2@2 a1@4 c2@4 | g1@6 g1@2 d2@4 b1@4 | c2@6 c2@2 g1@4 e2@4 | f1@6 f1@2 c2@4 a1@4"
```

## A singer

The tune is a list with three numbers for each note. They are the step, the degree of the scale and the length.

The function [degree](ref/lib-theory.md#degree) turns a degree into a key, so no note can leave the scale. `sing` puts one syllable on each note.

```spl
singer(6, "SINGER", 3, 92, 0, [18, 0, 40])
pattern.length value=64
let tune = [
  [0, 4, 3], [4, 4, 2], [6, 5, 2], [8, 7, 6],
  [16, 6, 3], [20, 5, 3], [24, 4, 6],
  [32, 5, 3], [36, 6, 2], [38, 5, 2], [40, 4, 6],
  [48, 2, 3], [52, 3, 3], [56, 4, 7]
]
let sung = []
for x in tune
  push(sung, {s: x[0], n: degree("D4", "DORIAN", x[1]), l: x[2], v: 100})
end
sing(sung, "turn the ma- chine a- round let the wheels come up from the ground")
```

[Voices](voices.md) explains the singers and how to write words.

## A picture of the notes

The picture uses the same list as the singer. Two wheels turn slowly for four bars, and a light moves to the height of each note as it is sung. Watch it while the piece plays.

```spl
use "neon"
motion.new bars=4 palette=[
  [1, 1, 1, 3],
  [2, 3, 3, 8],
  [3, 7, 3, 10],
  [4, 15, 6, 6],
  [5, 15, 12, 5],
  [6, 15, 15, 13]
]
motion.bg value=1
for k in 0..3
  motion.add kind="POLY" x=160 y=100 width=220-k*60 height=220-k*60 count=6 colour=2+k%2
  outline()
  pose(0, 160, 100, 100, 0)
  pose(32, 160, 100, 115, (k % 2 == 0 ? 60 : -60))
  pose(64, 160, 100, 100, (k % 2 == 0 ? 120 : -120))
end
for size in [44, 26, 12] as ring
  disc(20, 100, size, size, 4 + ring)
  outline()
  for x in tune
    pose(x[0], 24 + round(x[0] * 4.6), 170 - x[1] * 17, 100, 0)
  end
end
motion.at value=0
motion.air layer=0
```

[Pictures](pictures.md) explains frames, colours and motion.

## The controls

This cell places six controls on the page.

```spl
let pads = slider("pads", "Pad", 0, 100, 58)
let strings_ = slider("strings", "String", 0, 100, 62)
let voice_ = slider("voice", "Singer", 0, 100, 92)
let deep = knob("deep", "Worn tape", 0, 100, 45)
let rate = slider("rate", "Tempo", 70, 140, 100)
let drums_ = toggle("drums", "Drums", true)
```

The next cell connects them to the levels, the tempo and the effect. Run it, then move the controls while the piece plays. **Drums** takes the kit away, and **Worn tape** sets how much of the tape you hear.

```spl
use "effects"
song.bpm value=rate.value
track.level track=3 value=pads.value
track.level track=2 value=strings_.value
track.level track=6 value=voice_.value
track.level track=0 value=drums_.value ? 66 : 0
turn_on(2, 0, "BLEND", deep.value)
```

## The form of the piece

The last cell makes seven sections. Each list has one number for each track. The first four are the drums, the bass, the string and the pad, and the seventh is the singer. The other tracks are empty. `0` plays the first pattern of the track, and `-1` is silence. Two of the libraries have a function called `part`, so the cell names its library again.

```spl
use "songs"
section.bars section=0 bars=4
part(0, "PAD", 4, [-1, -1, -1, 0, -1, -1, -1, -1])
part(1, "STRING", 4, [-1, -1, 0, 0, -1, -1, -1, -1])
part(2, "FLOOR", 4, [0, 0, 0, 0, -1, -1, -1, -1])
part(3, "SONG", 8, [0, 0, 0, 0, -1, -1, 0, -1])
part(4, "ALONE", 4, [-1, -1, 0, -1, -1, -1, 0, -1])
part(5, "ALL", 8, [0, 0, 0, 0, -1, -1, 0, -1])
part(6, "OUT", 4, [-1, -1, -1, 0, -1, -1, -1, -1])
section.select section=0
say f"GRAND TOUR, {len(song.sections)} sections, {sum([4, 4, 4, 8, 4, 8, 4])} bars"
```

Listen for the pad alone at the start, and for the string and the singer alone in the section **ALONE**.

To work on the piece yourself:

1. Click **Use as the song** under the last cell.
   The piece is now the open song, with its seven parts. The cube, the instrument, the effect and the picture are in it.
2. Press Space to play it.
3. If you want your own song back, press Command-Z (Control-Z on Windows and Linux).

## Related topics

- [Arranging a song](timeline.md) describes how to change the sections by hand.
- [Mixing](mixing.md) describes levels, equalizers and the final mix.
- [SPL](spl.md) explains the language from the start.
- [SPL cookbook](spl-cookbook.md) holds short scripts for common tasks.
- [An acid line](acid.md) is the first of the tutorials.
