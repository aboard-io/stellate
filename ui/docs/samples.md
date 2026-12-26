# Samples

<!-- guide -->

A sample is a recording that an operator plays. The key sets how fast it plays, so a higher key gives a higher pitch. A sampled instrument has several recordings, one for each range of keys, which are called zones.

## Purpose

Use samples for the sound of a real instrument, for noises, and for loops that you cut into pieces. This chapter shows how to put a sampled instrument on a track and how to set where it starts. It then shows, in scripts, how to cut a recording into slices.

STELLATE has a library of sampled instruments. It cannot make an instrument from a file of yours. To use a recording of your own, [drop it on the song](files.md#dropping-a-file-on-the-window).

## Putting a sample on a track

The presets whose names end in "sampled" play recordings. Each family of instruments has some of them.

To play a sampled instrument:

1. Click the head of a melodic track.
2. Click **Replace** on the tab **Devices**.
   The Library opens at the sounds.
3. Type `cello, sampled` in the field **Search sounds, effects, songs**.
4. Click **Cello, sampled**.
   It plays, and what you can do with it appears under the list.
5. Click **Use on**, which has the name of the track after it.
   The track plays with the new sound.

In the console, `preset Cello, sampled` does the same for the active track. [The preset library](ref/lib-presets.md) lists every name.

A drum track has sampled kits, such as **Acoustic kit, sampled**. See [Drum kits](drum-kits.md).

## Changing where a sample starts

The box **Recording** has the settings of the sample. **All settings** on the tab **Devices** shows it, and **More** in the box shows the whole of it. A sound of several layers gives each box a number, such as Recording 1.

![The recording of a sound: 1 which take a note plays, 2 the slice, 3 how much of the start is left out, 4 plays it backwards, 5 its pitch](img/samples-panel.png)

Table: Some controls of the box

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Which take** | | | Chooses among several recordings of one note: always one, each in turn, or by chance. |
| **Slice** | −2 and up | −1 | −2 plays a slice for each key, and −1 the whole recording. |
| **Start at** | 0 to 100% | 0% | Leaves out the start of the recording. |
| **Backwards** | On, off | Off | Plays the recording backwards. |

To take the attack off a sampled sound:

1. Click the name of the track, and press **All settings** on the tab **Devices**.
2. Press **More** on the box **Recording**.
3. Drag **Start at** to 10%.
   The track sounds. The note starts inside the recording, without its attack.

The filter, the envelopes and the effects work on a sample as on any other sound. [Sound](sound.md) describes them.

## A sample in a script

The next cells play one recording at several pitches. The second cell has a function, `set_sample`, that the other cells use too. It reads the song, changes one operator, and puts the song back.

```spl
use "songs"
use "widgets"
let which = choice("which", "Recording", ["KOTO", "KALIMBA", "CHURCH BELL", "CELLO", "HARMONICA", "VOICE OOH", "TUBULAR BELLS", "MUSIC BOX"], 0)
```

```spl
def set_sample(t, name, changes_)
  let s = copy(song)
  let o = s.tracks[t].patch.ops[0]
  o.type = "SAMPLE"
  o.sample = name
  o.slice = -1
  o.keytrack = 1
  for k in keys(changes_)
    o[k] = changes_[k]
  end
  song.put value=s
end
song.init
song.name value="ONE RECORDING"
song.bpm value=92
setup(2, 0, "SAMPLE", 80, [15, 0, 25])
sound.init
track.select t=2
set_sample(2, ["KOTO", "KALIMBA", "CHURCH BELL", "CELLO", "HARMONICA", "VOICE OOH", "TUBULAR BELLS", "MUSIC BOX"][which.value], {})
phrase.put t=2 bar=1 bars=2 text="d4@4 f4@2 g4@2 a4@4 c5@2 a4@2 | g4@4 f4@2 d4@2 c4@2 d4@6"
```

Listen for the attack of the higher notes, which is shorter, because the recording plays faster.

## The start, the direction and the pitch

A sample can start late, play backwards and be tuned. The next cells change the instrument of the last cell. Without its start, a struck sound seems to be bowed.

```spl
let from_ = slider("from_", "Start, percent", 0, 95, 0)
let round_ = toggle("round_", "Backwards", false)
let tune = slider("tune", "Tune, half steps", -24, 24, 0)
let bend_ = slider("bend_", "Wander where it starts", 0, 100, 0)
```

```spl
track.select t=2
set_sample(2, song.tracks[2].patch.ops[0].sample, {start: from_.value, rev: round_.value ? 1 : 0, coarse: tune.value})
if bend_.value > 0
  mod.wire src="RANDOM" dst="SAMPLE START" amt=bend_.value
end
```

The last slider makes each note start at another place.

## Cutting a sample into slices

A slice is a part of a sample, from one cut to the next. A script makes the cuts.

The key `slices` is a list of places in the recording, in frames from its start. A `slice` of −2 gives each key its own piece. The recording in the next cells has 52920 frames.

```spl
let pieces = slider("pieces", "Pieces", 2, 32, 16)
let speed = slider("speed", "Tune, half steps", -24, 12, 0)
let gate_ = slider("gate_", "How long each piece rings, ms", 20, 1500, 400)
let marks = []
for i in range(pieces.value + 1)
  push(marks, floor(52920 * i / pieces.value))
end
marks
```

```spl
song.init
song.name value="PIECES"
song.bpm value=104
drums(0, "DRUMS", "Lo-fi kit, sampled", 66, [0, 0, 5])
beat("BEAT", {K: "x.....x...x.....", S: "....x.......x..x", H: "x.x.x.x.x.x.x.x."}, 104, 70, 118, 0)
setup(2, 0, "CHIMES", 84, [25, 0, 20])
sound.init
track.select t=2
env.value where="op" k=0 key="r" value=gate_.value
set_sample(2, "WIND CHIMES", {slices: marks, slice: -2, keytrack: 0, root: 60, coarse: speed.value})
pattern.len value=32
seed(8)
let last = 0
for s in range(0, 32, 2)
  last = (last + pick([1, 1, 3, 5, pieces.value - 1])) % pieces.value
  note.add notes=[{s: s, n: 60 + last, l: 2, v: 90 + randint(0, 30)}]
end
```

The number in `seed(8)` sets the order of the pieces. Another number gives another order.

The next cells cut a ratchet into 8 pieces and play them as a beat, over a bass. The field has the order of the pieces.

```spl
let order_ = field("order_", "Order of the pieces, from 0 to 7", 32, "0 1 4 0 2 1 7 5")
let down = slider("down", "Tune, half steps", -24, 12, -7)
```

```spl
song.init
song.name value="RATCHET BREAK"
song.bpm value=126
setup(0, 0, "BREAK", 86, [0, 0, 8])
sound.init
track.select t=0
let cuts = []
for i in range(9)
  push(cuts, floor(28651 * i / 8))
end
set_sample(0, "RATCHET", {slices: cuts, slice: -2, keytrack: 0, root: 60, coarse: down.value})
insert.add t=0 type="COMPRESSOR"
let wanted = split(trim(order_.value), " ")
for w in wanted as i
  if i < 16
    note.add notes=[{s: i * 2 % 16, n: 60 + clamp(num(w), 0, 7), l: 2, v: i % 4 == 0 ? 120 : 92}]
  end
end
setup(1, 1, "SUB", 78, [0, 0, 0])
preset.load for="patch" name="Sub bass" t=1
phrase.put t=1 bar=1 bars=2 text="e1@6 e1@2 g1@4 a1@4 | e1@6 b1@2 d2@4 b1@4"
```

Listen for the piece 0, which returns on the first beat.

## In SPL

Table: The values of a SAMPLE operator

| Key | Range | Function |
| --- | --- | --- |
| `sample` | A name | Chooses the instrument. |
| `start` | 0 to 100% | Skips the start of the recording. |
| `rev` | 0, 1 | Plays it backwards. |
| `coarse` | −48 to 48 | Tunes it in semitones. |
| `root` | 0 to 127 | Sets the key with the recorded pitch. |
| `keytrack` | 0, 1 | Makes the pitch follow the key. |
| `slice` | −2, −1, 0 and up | Plays a slice for each key, the whole sample, or one slice. |
| `slices` | A list | Gives the places of the cuts. |

A cell puts them in the song as `set_sample` does. **Use as the song** under the cell makes it your song, where the track plays its slices.

## Notes

- [Ageing and loss](aging.md) gives a sample the rough tone of an early sampler, or of tape.
- The samples arrive after the page opens. Until then, a sampled track is silent.
- An instrument that has several recordings for one key can take them in turn. Each repeated note then differs a little.

## Related topics

- [Recording audio](recording.md): your own recordings, on the bars.
- [Drum kits](drum-kits.md): sounds on pads.
- [Models of instruments](models.md): instruments without recordings.
- [Cubes](cubes.md): waves made from the sound of a track.
- [The song format](song-format.md): every key of an operator.
