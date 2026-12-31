# Samples

<!-- guide -->

A sample is a recording that an operator plays. The key sets how fast it plays, so a higher key gives a higher pitch. A sampled instrument has several recordings, one for each range of keys, which are called zones.

## Purpose

Use samples for the sound of a real instrument, for noises, and for loops that you cut into pieces. This chapter shows how to put a sampled instrument on a track and how to set where it starts. It then shows, in scripts, how to cut a recording into slices.

Use a sound from the library, bring in a whole instrument, or [drop one recording on the song](files.md#dropping-a-file-on-the-window).

## Importing an SFZ or SoundFont

For a bank, pick the folder that contains the instrument and all its recordings. Keep its subfolders together. For a zip, a SoundFont (.sf2), or an SFZ and its recordings selected together, use **Files**. You can also drop these on the song.

To put an instrument on a track:

1. Choose a melodic track.
2. Open the instrument tab (**Sound** on a phone).
3. Open **All settings**.
4. Open **Sampler**.
5. Press **Folder** or **Files** and select the instrument.
   If there are several maps, press **Instrument** to see the list.
6. Choose a map from the list.
   The map takes over the track's sound. A SoundFont opens at its first preset.
7. Check the region count and open **Import notes** for settings the sampler could not use. If a recording is missing or fails to load, the sampler names the file and leaves your track unchanged.

Undo restores the previous sound. WAV and AIFF files can carry their own loop points. The SFZ takes precedence. FLAC and Ogg depend on the audio formats your browser can read. An instrument can have up to 12,338 regions. Keep the zip and the selected recordings each within 256 MiB on a computer or 64 MiB on a phone. The song also needs enough sample memory. If the bank is too large, **Load one layer** lets you choose among available microphone folders, groups, velocities or takes. A single velocity layer plays across the full velocity range. Choosing a folder can leave out other drums or articulations.

## Editing regions

A rectangle shows the notes that play one recording. Low notes are on the left. A harder strike plays higher up the picture. Overlapping rectangles can sound together. Tap a rectangle to hear it. Tap again to cycle through the overlaps or open the list at that position. Use **Group**, **Switch**, **Take** or **Layer** to narrow the list. Press **Hear** to hold one region and **Stop region** to release it. Hold a keyboard key to hear the whole map. **Zoom** shows seven keys. Drag the middle to move it or an edge to change its range. **Root** is the note at the original speed. For a recording already on the track, **Map sample** starts a map from its zones.

Drag **In** and **Out** on the wave to set the loop. **Zero** moves a mark to a nearby rising zero crossing. Drag **Fade** to blend the end with the sound leading into the loop. Leave some sound before the loop for this fade. **Find a loop** looks for matching crossings. Play a low and a high note to check the join.

With **Off** the recording plays through once and responds to key release. **One shot** plays to the end even if you lift the key. **Loop** repeats during release. **Sustain loop** leaves the loop on release. The sustain pedal can delay that release.

In SPL, `sample.region i=0 values={lovel: 24, hivel: 90}` changes the first region. `sample.regionLoop i=0 start=4800 end=9599 fade=0.01 mode="loop_sustain"` includes frame 9599 and blends for ten milliseconds. The song script holds the map. Keep the recordings with it or use the zip to move the instrument.

## Saving SFZ

**Save SFZ** writes a zip containing an instrument folder, readable SFZ and WAV recordings. Unzip the whole folder together. For a sound built from several operators or shaped by effects, use **Render SFZ** to record how it plays.

Choose notes in **Keys** and strike strengths in **Velocities**. Press a selected value again to remove it. Choose up to 96 combinations. Each recording lasts three seconds with a two-second hold. The sampler looks for a loop when the note sustains. Use closer keys and more velocities where the tone changes quickly. A recording captures one performance of the sound, so long tails and changes between strikes may differ.

On a drum track **Save kit** records each pad at the chosen velocities. The first pad plays on MIDI note 36. Load the zip on a melodic track to play the exported map.

## Putting a sample on a track

The presets whose names end in "sampled" play recordings. Each family of instruments has some of them.

To play a sampled instrument:

1. Click the head of a melodic track.
2. Choose **Replace instrument…** in the track menu.
   The Library opens at the sounds.
3. Type `cello, sampled` in the search field.
4. Click *Cello, sampled*.
   The track plays with the new sound.
   To hear a sound first, rest the pointer on its name, or hold your finger on it.

In the console, `preset Cello, sampled` does the same for the active track. [The preset library](ref/lib-presets.md) lists every name.

A drum track has sampled kits, such as *Acoustic kit, sampled*. See [Drum kits](drum-kits.md).

## Changing where a sample starts

The box **Recording** has the settings of the sample. **All settings** on the instrument tab shows it, and **More** in the box shows the whole of it. A sound of several layers gives each box a number, such as Recording 1.

![The recording of a sound: 1 which take a note plays, 2 the slice, 3 how much of the start is left out, 4 plays it backward, 5 its pitch](img/samples-panel.png)

Table: Some controls of the box

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Which take** | | | Chooses among several recordings of one note: always one, each in turn, or by chance. |
| **Slice** | −2 and up | −1 | −2 plays a slice for each key, and −1 the whole recording. |
| **Start at** | 0 to 100% | 0% | Leaves out the start of the recording. |
| **Backwards** | On, off | Off | Plays the recording backward. |

To take the attack off a sampled sound:

1. Click the name of the track, and press **All settings** on the instrument tab.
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
track.select track=2
set_sample(2, ["KOTO", "KALIMBA", "CHURCH BELL", "CELLO", "HARMONICA", "VOICE OOH", "TUBULAR BELLS", "MUSIC BOX"][which.value], {})
phrase.put track=2 bar=1 bars=2 text="d4@4 f4@2 g4@2 a4@4 c5@2 a4@2 | g4@4 f4@2 d4@2 c4@2 d4@6"
```

Listen for the attack of the higher notes, which is shorter, because the recording plays faster.

## The start, the direction and the pitch

A sample can start late, play backward and be tuned. The next cells change the instrument of the last cell. Without its start, a struck sound seems to be bowed.

```spl
let from_ = slider("from_", "Start, percent", 0, 95, 0)
let round_ = toggle("round_", "Backwards", false)
let tune = slider("tune", "Tune, half steps", -24, 24, 0)
let bend_ = slider("bend_", "Wander where it starts", 0, 100, 0)
```

```spl
track.select track=2
set_sample(2, song.tracks[2].patch.ops[0].sample, {start: from_.value, rev: round_.value ? 1 : 0, coarse: tune.value})
if bend_.value > 0
  mod.wire source="RANDOM" target="SAMPLE START" amount=bend_.value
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
for i in 0..pieces.value + 1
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
track.select track=2
env.value where="op" operator=0 key="r" value=gate_.value
set_sample(2, "WIND CHIMES", {slices: marks, slice: -2, keytrack: 0, root: 60, coarse: speed.value})
pattern.length value=32
seed(8)
let last = 0
for s in 0..32 by 2
  last = (last + pick([1, 1, 3, 5, pieces.value - 1])) % pieces.value
  note.add notes=[[s, 60 + last, 2, 90 + randint(0, 30)]]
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
track.select track=0
let cuts = []
for i in 0..9
  push(cuts, floor(28651 * i / 8))
end
set_sample(0, "RATCHET", {slices: cuts, slice: -2, keytrack: 0, root: 60, coarse: down.value})
insert.add track=0 type="LIMITLAB"
let wanted = split(trim(order_.value), " ")
for w in wanted as i
  if i < 16
    note.add notes=[[i * 2 % 16, 60 + clamp(num(w), 0, 7), 2, i % 4 == 0 ? 120 : 92]]
  end
end
setup(1, 1, "SUB", 78, [0, 0, 0])
preset.load for="patch" name="Sub bass" track=1
phrase.put track=1 bar=1 bars=2 text="e1@6 e1@2 g1@4 a1@4 | e1@6 b1@2 d2@4 b1@4"
```

Listen for the piece 0, which returns on the first beat.

## In SPL

Table: The values of a SAMPLE operator

| Key | Range | Function |
| --- | --- | --- |
| `sample` | A name | Chooses the instrument. |
| `start` | 0 to 100% | Skips the start of the recording. |
| `rev` | 0, 1 | Plays it backward. |
| `coarse` | −48 to 48 | Tunes it in semitones. |
| `root` | 0 to 127 | Sets the key with the recorded pitch. |
| `keytrack` | 0, 1 | Makes the pitch follow the key. |
| `slice` | −2, −1, 0 and up | Plays a slice for each key, the whole sample, or one slice. |
| `slices` | A list | Gives the places of the cuts. |

A cell puts them in the song as `set_sample` does. **Use as the song** under the cell makes it your song, where the track plays its slices.

## Notes

- [Aging and loss](aging.md) gives a sample the rough tone of an early sampler, or of tape.
- The samples arrive after the page opens. Until then, a sampled track is silent.
- An instrument that has several recordings for one key can take them in turn. Each repeated note then differs a little.

## Related topics

- [Recording audio](recording.md): your own recordings, on the bars.
- [Drum kits](drum-kits.md): sounds on pads.
- [Models of instruments](models.md): instruments without recordings.
- [Cubes](cubes.md): waves made from the sound of a track.
- [The song format](song-format.md): every key of an operator.
