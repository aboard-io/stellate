# Samples

<!-- guide -->

A sample is a recording that an operator plays. The key sets how fast it plays, so a higher key gives a higher pitch. A sampled instrument has several recordings, one for each range of keys, which are called zones.

## Purpose

Use samples for the sound of a real instrument, for noises, and for loops that you cut into pieces. This chapter covers the SAMPLE page of the full machine, where you choose, cut, import and record samples. It then shows samples in a script.

The full machine is the page `machine.html` at the address of the Studio. For a recording that runs along the timeline and does not follow the keys, see [Recording](recording.md).

## The SAMPLE page

![The SAMPLE page of the full machine: 1 the categories, 2 the search, 3 the list, 4 the waveform, 5 the sample on this track, 6 the tape, 7 the buttons for sound from outside](img/samples-page.png)

Table: The controls of the page

| Control | Function |
| --- | --- |
| Categories | Lists the instruments of one family. **USER** has those that you made or brought in. |
| Search | Finds instruments by name in every category. |
| List | Plays an instrument when you click it. |
| **USE** | Puts the instrument on the operator of the track. |
| **PLAY** | Plays the sample. |
| **ROOT** | Sets the key at which the sample has its recorded pitch. |
| **CHOP BY** | Chooses where the cuts go: at the hits, at the beats or in equal parts. |
| **CHOP** | Cuts the sample into slices. |
| **TO KEYS** | Puts one slice on each key. |
| **TO PADS** | Makes a drum kit of the first 8 slices. |
| **FIND LOOP** | Finds a part that can repeat while the key is down. |
| **NEXT** | Tries the next loop. |
| **XFADE** | Blends the two ends of the loop, 0 to 1000 ms. |
| **TAPE** | Holds the last 30 seconds that the machine played. |
| **RESAMPLE TO CUBE** | Makes a [cube](cubes.md) of waves from the sound of the track, and adds a track that plays it. |
| **AUDIO** | Puts the sample on an audio track. |
| **IMPORT** | Reads sound files from your computer. |
| **RESAMPLE** | Records two bars of the song into a new sample. |

## Putting a sample on a track

To play a sampled instrument:

1. Click the track in the list at the left. Choose one that is not a drum track.
2. Click the tab **SAMPLE**.
3. Click a category.
4. Click an instrument to hear it.
5. Click **USE**.
   The track plays the instrument. The panel shows the operator that has it.

A track in the Studio gets a sampled instrument in another way: choose a preset in the family **Sampled & Spectral**. See [Choosing a sound](tracks.md#choosing-a-sound).

## Cutting a sample into slices

A slice is a part of a sample, from one cut to the next.

To play the slices of a sample from the keys:

1. Put the sample on a melodic track with **USE**.
2. Choose **TRANSIENTS** at **CHOP BY** to cut at each hit.
3. Click **CHOP**.
   Lines with numbers show the slices in the waveform.
4. Click **TO KEYS**.
   Middle C plays the first slice, and each key above it plays the next one.

> **Warning:** **TO PADS** changes the track into a drum track, and its kit into the slices. Use it on a drum track, or on a track whose sound you do not need.

## Making a sample of your own

To bring a sound file in:

1. Click **IMPORT**.
2. Choose one or more files from your computer.
3. Click **USER** in the categories.
   The new samples are in the list.

To record the song into a sample:

1. Click **RESAMPLE**.
   The recording starts at the next bar and lasts two bars.
2. Click **USER** in the categories.
   The recording is in the list.

A sample of your own stays in this browser, and a song file takes the samples that it needs: see [Files](files.md).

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

The last slider makes each note start at another place. On a SAMPLE operator, the Studio has **START** and **REVERSE** in the sound row.

## Slices in a script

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

[The sample commands](ref/cmd-sample.md) do what the buttons of the page do.

## Notes

- **MORE** in the panel on the SAMPLE page has a menu named ERA, which gives a sample the rough tone of an early sampler. [Aging](aging.md) wears a sound down in other ways.
- An instrument that has several recordings for one key can take them in turn. The setting is **ROUND ROBIN** on the card of the operator.

## Related topics

- [The SAMPLE page](ref/page-sample.md): every part of the page.
- [Drum kits](drum-kits.md): sounds on pads.
- [Models of instruments](models.md): instruments without recordings.
- [Cubes](cubes.md): waves made from the sound of a track.
- [The sample commands](ref/cmd-sample.md): every command, with its arguments.
