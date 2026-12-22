# Drum kits

<!-- guide -->

A drum kit is a set of 8 pads on one drum track. Each pad is a whole sound, with its own operators, filter, level and effect. A row of the drum pattern plays one pad.

## Purpose

This chapter covers the choice of a kit, the sound and the mix of one pad, and pads with a length of their own. For what the pads play, see [Rhythm](rhythm.md). To draw hits by hand, see [Notes and the note editor](notes.md).

## The row of a drum kit

![The sound row of a drum track: 1 the kit, 2 hearing the pad, 3 a new source for the pad, 4 the eight pads, 5 the values of the chosen pad, 6 the envelope of its filter, 7 the effects and the mix of the whole kit](img/drum-kits-row.png)

The part over the line **MIX** belongs to the pad that you choose, and the part under it to the whole kit. Under them, each pad has a row of its own.

Table: The values of a pad

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TUNE** | −24 to 24 semitones | 0 | Moves the pitch of the pad. |
| **DECAY** | 10 to 4000 ms | 220 ms | Sets how long the pad rings. |
| **CUT** | 0 to 127 | 110 | Sets the cutoff of the filter of the pad. |
| **RES** | 0 to 127 | 15 | Sets the resonance of the filter. |
| **DRV** | 0 to 100% | 0% | Adds drive. |
| **LVL** | 0 to 100% | 100% | Sets the level of the sound. |
| **AMT** | −127 to 127 | 0 | Sets how far the envelope moves the cutoff. |
| **KEY** | 0 to 100% | 30% | Makes the cutoff follow the pitch. |

The row of a pad has the values of the first table again, where **LVL** has the name **GAIN**. It also has these controls:

Table: The row of one pad

| Control | Range | Function |
| --- | --- | --- |
| The arrow at the left | | Plays the pad. |
| **M**, **S** | On, off | Mutes or solos the pad. |
| Zoom button | | Makes the row fill the window. |
| **VOL**, **LEVEL** | 0 to 127 | Sets the level of the pad in the kit. Both are the same value. |
| **PAN** | Left to right | Sets the place of the pad. |
| Filter menu | | Chooses the [filter](filters.md) of the pad. |
| **INSERT** | | Adds one effect to this pad alone. |
| **EQ ON**, **FLAT** | | Turns the EQ of the pad on, and sets it flat. |
| Three sends | 0 to 100 | Sends the pad to the three shared effects of the song. |

The pads of a kit usually have this order. Scripts give each pad a letter.

Table: The pads

| Pad | Letter | Usual sound |
| --- | --- | --- |
| 1 | K | Kick |
| 2 | S | Snare |
| 3 | C | Clap |
| 4 | H | Closed hat |
| 5 | O | Open hat |
| 6 | T | Tom |
| 7 | R | Rim |
| 8 | B | Bell or ride |

## Choosing a kit

To give a drum track another kit:

1. Click **Sound & Mix** on the drum track.
2. Click the name of the kit, at the left of the row.
   The families of kits appear.
3. Point at a family, for example **Electronic kit**.
4. Click a name, for example Electro kit.
   The pads show the names of the new drums. The pattern stays as it was.

The next cells play one bar on the kit that you choose. Click a square of the grid to add or remove a hit.

```spl
use "songs"
use "widgets"
let kit_ = choice("kit_", "Kit", ["Boom kit", "Club kit", "Rhythm box kit", "Electro kit", "Twelve-bit kit, sampled", "Hand drum kit, sampled", "Lo-fi kit, sampled", "Acoustic kit, sampled", "Loud room kit, sampled", "World kit, sampled", "Chip noise kit", "Chip kit", "Standard kit, sampled", "Room kit, sampled", "Power kit, sampled", "Electronic kit, sampled", "Jazz kit, sampled", "Brush kit, sampled", "Orchestral kit, sampled", "Jazz kit, model", "Room kit, model", "Hand drum kit, model", "World kit, model"], 0)
let grid = stepgrid("grid", "A bar", ["KICK", "SNARE", "CLAP", "HAT", "OPEN HAT"], ["x.....x...x.....", "....x.......x..x", "............x...", "x.x.x.x.x.x.x.x.", "......x.......x."])
```

```spl
song.init
song.name value="PADS"
song.bpm value=98
drums(0, "DRUMS", ["Boom kit", "Club kit", "Rhythm box kit", "Electro kit", "Twelve-bit kit, sampled", "Hand drum kit, sampled", "Lo-fi kit, sampled", "Acoustic kit, sampled", "Loud room kit, sampled", "World kit, sampled", "Chip noise kit", "Chip kit", "Standard kit, sampled", "Room kit, sampled", "Power kit, sampled", "Electronic kit, sampled", "Jazz kit, sampled", "Brush kit, sampled", "Orchestral kit, sampled", "Jazz kit, model", "Room kit, model", "Hand drum kit, model", "World kit, model"][kit_.value], 80, [0, 0, 12])
beat("BAR", {K: grid.value[0], S: grid.value[1], C: grid.value[2], H: grid.value[3], O: grid.value[4]}, 106, 74, 118, 0)
for p in song.tracks[0].kit as i
  say str(i + 1) + ". " + p.name
end
```

The list under the cell gives the names of the pads. Some kits are recordings, some are drum synthesizers, and some are models of drums. They all have the same controls.

## Changing one pad

To change the sound of one pad:

1. Click the pad in the row of the kit.
   The pad plays, and its values appear at the right.
2. Drag **TUNE** to the pitch that you want.
3. Drag **DECAY** to the left for a shorter sound.
4. Click **HIT PAD** to hear the pad again.

## Making a pad from a recording or a model

**MAKE IT WITH** gives the chosen pad a new source. The pad keeps its name, its filter, its level and its place in the mix, and the other pads stay as they are.

Table: The sources of MAKE IT WITH

| Choice | What it does |
| --- | --- |
| **A recorded drum** | Puts a recording in the pad. The name of the pad chooses it: a pad named SNARE takes a recorded snare. A name that the program does not know takes a kick. |
| **A Neural 9 model** | Puts a voice of [Neural 9](models.md#neural-9) in the pad, set as a drum that fits the name of the pad. |

To change the source of a pad:

1. Click the pad in the row of the kit.
2. Click **MAKE IT WITH**.
3. Click **A recorded drum** or **A Neural 9 model**.
   The pad plays its new sound.
4. Drag **DECAY** to set its length. It starts at 350 ms for a recording, and at 280 ms for a model.

Undo brings the old sound back. The recorded drums are among [the samples](samples.md) of the program. To put a recording of your own on a pad, see the same chapter.

## The sound of one pad in a script

In a script, `pad.select` chooses a pad, and the sound commands then work on it. The next cells change the kick of the kit **Boom kit**. Its sound is a DRUM operator, which is a wave that falls in pitch with some noise.

```spl
let pitch_ = choice("pitch_", "Pitch", ["1/2", "3/4", "1", "3/2", "2"], 2)
let length_ = slider("length_", "Length, ms", 40, 2500, 900)
let bite_ = slider("bite_", "Snap", 0, 100, 40)
let push_ = slider("push_", "Drive", 0, 100, 30)
```

```spl
song.init
song.name value="ONE PAD"
song.bpm value=98
drums(0, "DRUMS", "Boom kit", 80, [0, 0, 12])
beat("BAR", {K: "x.....x...x.....", S: "....x.......x..x", H: "x.x.x.x.x.x.x.x."}, 106, 74, 118, 0)
pad.select t=0 pad=0
op.value k=0 key="ratio" value=pitch_.value + 1
env.value where="op" k=0 key="d" value=length_.value
op.value k=0 key="snap" value=bite_.value
patch.value key="drive" value=push_.value
say song.tracks[0].kit[0].name + ", " + length_.value + " ms"
```

Listen to the click at the start with **Snap**, and to the length of the low note after it.

## Mixing the pads

To mix one pad in the Studio:

1. Click **Sound & Mix** on the drum track.
2. Scroll down to the row of the pad.
3. Drag **LEVEL** and **PAN** to place it.
4. Drag a send to add a shared effect to this pad alone.
5. Click **INSERT** to choose an effect for the pad.
   The effect appears in the row, with its controls.

The next cells do the same in a script. They work on the kit of the last cell. The snare goes to the hall and through a gated room, and the hats move to one side.

```spl
let snare_room = slider("snare_room", "Snare to the hall", 0, 100, 60)
let hats = slider("hats", "Hats to the left or right", -100, 100, 45)
let hats_level = slider("hats_level", "Level of the hats", 0, 100, 60)
```

```spl
pad.send t=0 pad=1 k=2 value=snare_room.value
pad.pan t=0 pad=3 value=hats.value
pad.level t=0 pad=3 value=hats_level.value
insert.add t=0 pad=1 type="GATED"
say song.tracks[0].kit[1].strip
```

## Pads with lengths of their own

Every pad normally repeats with the pattern. `drum.length` gives one pad its own number of steps, so it comes round at another time than the others. The next cells give three pads one hit each and a length.

```spl
let l1 = slider("l1", "Rim", 2, 16, 7)
let l2 = slider("l2", "Bell", 2, 16, 5)
let l3 = slider("l3", "Tom", 2, 16, 11)
```

```spl
song.init
song.name value="WHEELS"
song.bpm value=112
drums(0, "DRUMS", "Hand drum kit, sampled", 80, [10, 0, 14])
beat("BAR", {K: "x.......x.......", S: "....x.......x..."}, 104, 70, 118, 0)
for w in [[6, l1.value], [7, l2.value], [5, l3.value]]
  drum.length pad=w[0] value=w[1]
  drum.hit pad=w[0] s=0
end
say song.tracks[0].patterns[0].padSteps
```

Listen for the rim, the bell and the tom, which move against the kick and the snare. With lengths of 3, 4 and 5, the three meet again after 60 steps.

## Ready grooves

A groove is a pattern for a kit, with the [mangles](mangles.md) that belong to it. The next cells load one. The number of mangles is the number of rules that change the hits as they play.

```spl
let groove_ = choice("groove_", "Groove", ["Deep boom-bap", "Four on the floor", "Driving techno", "Breakbeat", "Electro", "Dembow", "Afrobeat", "One drop", "Bossa nova", "Trap", "Disco", "Funk", "Rock", "Blues shuffle", "Dub steppers", "New wave"], 5)
```

```spl
song.init
song.name value="A GROOVE"
song.bpm value=100
drums(0, "DRUMS", "Acoustic kit, sampled", 80, [0, 0, 10])
track.select t=0
preset.load for="grooves" name=["Deep boom-bap", "Four on the floor", "Driving techno", "Breakbeat", "Electro", "Dembow", "Afrobeat", "One drop", "Bossa nova", "Trap", "Disco", "Funk", "Rock", "Blues shuffle", "Dub steppers", "New wave"][groove_.value]
let p = song.tracks[0].patterns[here.pattern]
say p.name + ": " + len(p.notes) + " hits, " + len(p.mangles) + " mangles"
```

## A drum that plays a melody

A pad does not follow the keys, but its sound can. The next cells copy a pad to a melodic track, turn on the key tracking of its operator, and play a line with it.

```spl
let from_ = choice("from_", "Pad", ["KICK", "SNARE", "CLAP", "HAT", "OPEN HAT", "TOM", "RIM", "COWBELL"], 5)
let ring_ = slider("ring_", "Length, ms", 60, 2500, 700)
```

```spl
song.init
song.name value="A TUNE FOR TOMS"
song.bpm value=108
song.key value=2
song.scale value="MINOR"
drums(0, "DRUMS", "Boom kit", 60, [0, 0, 8])
beat("BEAT", {K: "x.......x.x.....", H: "..x...x...x...x."}, 100, 66, 116, 0)
setup(2, 0, "TOMS", 88, [25, 0, 30])
let many = copy(song)
let one_pad = copy(many.tracks[0].kit[from_.value])
one_pad.ops[0].keytrack = 1
one_pad.ops[0].fixed = 0
one_pad.ops[0].env.d = ring_.value
many.tracks[2].patch = one_pad
song.put value=many
phrase.put t=2 bar=1 bars=2 text="d4@2 f4@2 a4@2 d5@2 c5@2 a4@2 g4@2 a4@2 | bb4@2 a4@2 g4@2 f4@2 e4@4 d4@4"
```

Listen for the line of toms over the beat.

## In SPL

Table: The commands of a kit

| Command | Function |
| --- | --- |
| `preset.load for="kit"` | Loads a kit on a track. |
| [`pad.select`](ref/cmd-drum.md#pad-select) | Chooses the pad that the sound commands change. |
| [`pad.level`](ref/cmd-drum.md#pad-level), [`pad.pan`](ref/cmd-drum.md#pad-pan), [`pad.send`](ref/cmd-drum.md#pad-send) | Mixes one pad. |
| [`drum.hit`](ref/cmd-drum.md#drum-hit) | Adds or removes a hit. |
| [`drum.length`](ref/cmd-drum.md#drum-length) | Gives a pad its own number of steps. |

`beat` in the library [`songs`](ref/lib-songs.md) reads a bar from lines of text. In a line, `x` is a hit and `.` is a rest.

## Notes

- Pads can stop each other, as a closed hat stops an open one. The value `choke` of a pad is its group, 1 to 4, or 0 for none. After `pad.select t=0 pad=3`, the command is `patch.value key="choke" value=1`. See [Running a command on the open song](tracks.md#running-a-command-on-the-open-song).
- A drum track does not follow the chords, the key or the tuning of the song.

## Related topics

- [Drum sounds](ref/ref-drums.md): the drums that a DRUM operator makes.
- [Rhythm](rhythm.md): grooves, swing and patterns from numbers.
- [Samples](samples.md): a kit from the pieces of a recording.
- [Mixing](mixing.md): the drum track among the others.
- [The drum commands](ref/cmd-drum.md): every command for hits and pads.
