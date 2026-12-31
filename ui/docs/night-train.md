# Night train

<!-- tutorial -->

Night train is a song of sixteen bars with a picture of the view from a carriage window. You set the speed, the name of the town, and whether there is a tunnel and snow. This tutorial builds the parts and then joins them.

## What you make

You make a song with drums, bass, an engine, a whistle, a crossing bell and a singing voice, and a picture of four layers. By the end you can write words for a voice, move a sound across the stereo field, and draw layers that move at different speeds.

## Before you start

- Run the cells in order.
- Read [Voices](voices.md) for how words become notes, and [Video](video.md) for layers.

## Set the journey

This cell makes the controls. In the name of the town, a hyphen and a space stand between two syllables. `Lan- cas- ter` has three syllables and is sung on three notes.

```spl
use "songs"
use "neon"
use "theory"
use "notes"
use "widgets"
let town = field("town", "The town", 32, "Lan- cas- ter")
let speed = slider("speed", "Speed", 88, 168, 126)
let tunnel = toggle("tunnel", "A tunnel", true)
let snow = toggle("snow", "Snow", true)
let whistle = xypad("whistle", "Far to near", "Low to high", 60, 40)
```

Type another town if you want one. The name has at most 32 characters.

## Make the wheels

On rails with joints, the two axles at each end of a carriage strike a joint one after the other. The kick plays this as two hits, a gap and two hits. A brush plays sixteenth notes with an accent on the third of each beat. `ground` adds the bass and the chords of the engine.

```spl
def wheels()
  drums(0, "WHEELS", "Brush kit, sampled", 78, [0, 0, 10])
  beat("RAILS", {K: "xX......xX......", S: "xxXxxxXxxxXxxxXx", T: "........x......."}, 66, 40, 104, 0)
end
def ground()
  song.key value=2
  song.scale value="MINOR"
  setup(1, 1, "BASS", 76, [0, 0, 0])
  preset.load for="patch" name="Sub bass" track=1
  phrase.put track=1 bar=1 bars=4 text="d2@2 a2@2 d2@2 a2@2 d2@2 a2@2 c3@2 a2@2 | d2@2 a2@2 d2@2 a2@2 f2@2 g2@2 a2@2 c3@2 | bb1@2 f2@2 bb1@2 f2@2 bb1@2 f2@2 a2@2 f2@2 | c2@2 g2@2 c2@2 g2@2 c2@2 e2@2 g2@2 bb2@2"
  setup(3, 0, "ENGINE", 56, [0, 22, 24])
  preset.load for="patch" name="Poly synth" track=3
  phrase.put track=3 bar=1 bars=4 text="~@2 [d3,f3,a3,e4]@1 ~@5 [d3,f3,a3,e4]@1 ~@7 | ~@2 [d3,f3,a3,e4]@1 ~@5 [d3,f3,c4,e4]@1 ~@7 | ~@2 [bb2,f3,a3,d4]@1 ~@5 [bb2,f3,a3,d4]@1 ~@7 | ~@2 [c3,e3,bb3,d4]@1 ~@5 [c3,e3,g3,bb3]@1 ~@7"
end
song.init
song.name value="ON THE RAILS"
song.bpm value=speed.value
wheels()
ground()
section.bars section=0 bars=4
```

Listen for the two kicks at the start of beats one and three. Move **Speed** to change the tempo.

## Blow the whistle

The whistle of a North American locomotive sounds several pipes at once. This one plays a minor chord with an added sixth. The rhythm is long, long, short, long, which is the signal before a road crossing.

```spl
def blow(at, far, high)
  let out = []
  let root = 57 + round(high / 100 * 12)
  for call_ in [[0, 6], [8, 6], [16, 2], [20, 10]]
    for up in [0, 3, 7, 9] as i
      push(out, {s: at + call_[0], n: root + up, l: call_[1], v: round(34 + far * 0.7 - i * 3)})
    end
  end
  return out
end
def whistle_track(notes, far)
  setup(5, 0, "WHISTLE", round(40 + far * 0.3), [0, 0, round(70 - far * 0.5)])
  preset.load for="patch" name="Clarinet, model" track=5
  track.select track=5
  pattern.length value=256
  note.add notes=notes
end
song.init
song.name value="WHISTLE"
song.bpm value=speed.value
wheels()
whistle_track(blow(4, whistle.x, whistle.y), whistle.x)
section.bars section=0 bars=4
```

Move the pad to the right to bring the whistle nearer, and up to make it higher.

## Pass the crossing

A bell at a crossing keeps its pitch. A person on the train hears a higher pitch while the train comes nearer, and a lower pitch after it has passed. This is the Doppler effect. `crossing` lowers the pitch by a semitone halfway and makes the notes loudest there. The lane moves the bell from right to left.

```spl
def crossing(at)
  let out = []
  for i in 0..16
    let near = 1 - abs(i - 7.5) / 8
    push(out, {s: at + i * 2, n: (i % 2 == 0 ? 81 : 78) - (i > 7 ? 1 : 0), l: 1, v: round(24 + near * 92)})
  end
  return out
end
def crossing_track(at)
  setup(4, 0, "CROSSING", 66, [0, 0, 24])
  preset.load for="patch" name="Bell plate, model" track=4
  track.select track=4
  pattern.length value=256
  note.add notes=crossing(at)
  let where_ = list(256, 64)
  for i in 0..32
    where_[at + i] = round(120 - i * 3.6)
  end
  lane("PAN", where_)
end
song.init
song.name value="THE CROSSING"
song.bpm value=speed.value
wheels()
crossing_track(16)
section.bars section=0 bars=4
```

Listen for the bell in bars 2 and 3.

## Sing the words

The voice first calls the name of the town. All the syllables have one pitch, except the last, which falls. Then it sings a verse. Each syllable has a note of its own.

```spl
def calling(town, at)
  let bits = []
  for w in split(trim(town), " ")
    if len(w) > 0
      push(bits, w)
    end
  end
  let words = concat_(["next", "stop"], slice(bits, 0, min(8, len(bits))))
  let out = []
  for w in words as i
    let end_ = i == len(words) - 1
    push(out, {s: at + i * 3 + (i > 1 ? 3 : 0), n: end_ ? 57 : 62, l: end_ ? 6 : 2, v: 100})
  end
  return {notes: out, words: join(words, " ")}
end
def concat_(a, b)
  let out = copy(a)
  for x in b
    push(out, x)
  end
  return out
end
def verse(at)
  let out = []
  for x in [[0, 62, 2], [2, 65, 2], [4, 69, 4], [8, 67, 2], [10, 65, 2], [12, 67, 4], [18, 69, 2], [20, 67, 2], [22, 65, 2], [24, 64, 2], [26, 62, 6], [32, 65, 2], [34, 65, 2], [36, 70, 4], [40, 69, 2], [42, 67, 2], [44, 69, 4], [50, 67, 2], [52, 64, 2], [54, 67, 2], [56, 72, 8]]
    push(out, {s: at + x[0], n: x[1], l: x[2], v: 96})
  end
  return out
end
def voice(town, at, from)
  let call_ = calling(town, at)
  singer(6, "GUARD", 2, 88, 0, [16, 0, 34])
  track.select track=6
  pattern.length value=256
  sing(concat_(call_.notes, verse(from)), f"{call_.words} lights are go- ing by some- bo- dy is a- wake I will be there when the morn- ing comes back")
end
song.init
song.name value="THE GUARD"
song.bpm value=speed.value
wheels()
ground()
voice(town.value, 0, 48)
section.bars section=0 bars=8
```

Listen to the call in the first bar and to the verse from bar 4.

## Draw the window

The picture has four layers. From the back they are the hills with the town, the poles beside the line, the snow, and the carriage with its window. A layer that is nearer moves faster. The poles repeat every bar, and the hills take sixteen bars.

```spl
# little squares in one shape: W by H at each place, each joined to one corner by a line too thin to see
def panes(places, w, h)
  let out = []
  for p in places
    push(out, places[0])
    push(out, [p[0], p[1]])
    push(out, [p[0] + w, p[1]])
    push(out, [p[0] + w, p[1] + h])
    push(out, [p[0], p[1] + h])
    push(out, [p[0], p[1]])
  end
  return out
end
def hills(width, low, high, n)
  let out = [[0, 200]]
  for i in 0..n
    push(out, [round(i * width / (n - 1)), round(low - (high * (0.5 + 0.5 * sin(i * 2.4)) * (0.6 + 0.4 * sin(i * 0.9))))])
  end
  push(out, [width, 200])
  return out
end
def view(inks, stop)
  motion.scene value=0
  motion.new slot=0 bars=16 palette=inks
  motion.bg value=1
  disc(236, 46, 34, 34, 2)
  disc(228, 42, 30, 30, 1)
  paper(0, 0, hills(760, 128, 44, 30), 3)
  glide(0, 0, 0)
  glide(256, -420, 0)
  paper(0, 0, hills(1500, 160, 30, 40), 4)
  glide(0, 0, 0)
  glide(256, -1160, 0)
  # the town: roofs, then lit windows
  paper(700, 0, [[0, 200], [0, 120], [20, 104], [40, 120], [40, 98], [90, 98], [90, 126], [120, 126], [120, 84], [132, 60], [144, 84], [144, 130], [190, 130], [205, 114], [220, 130], [220, 104], [280, 104], [280, 200]], 5)
  glide(stop - 24, 700, 0)
  glide(stop + 40, -500, 0)
  paper(700, 0, panes([[8, 130], [24, 130], [48, 106], [76, 122], [98, 136], [128, 96], [128, 112], [198, 140], [228, 112], [244, 112]], 7, 9), 6)
  glide(stop - 24, 700, 0)
  glide(stop + 40, -500, 0)
  motion.at value=0
  video.track action="add" name="Drawing 0"
  let layer = song.videoLab.next - 1
  video.clip action="add" track=layer source="drawing:0" length=64
end
def poles(inks)
  motion.scene value=1
  motion.new slot=1 bars=1 palette=inks
  motion.bg value=0
  let posts = []
  for i in 0..7
    let x = i * 160
    for c in [[x, 176], [x, 70], [x - 9, 70], [x - 9, 66], [x + 13, 66], [x + 13, 70], [x + 4, 70], [x + 4, 176]]
      push(posts, c)
    end
  end
  paper(0, 0, posts, 7)
  glide(0, 60, 0)
  glide(16, -580, 0)
  motion.at value=0
  video.track action="add" name="Drawing 1"
  let layer = song.videoLab.next - 1
  video.clip action="add" track=layer source="drawing:1" length=64
  video.set address=f"vid.lab.{layer}.blend" value="screen"
end
def carriage(inks, town, cross, stop, dark)
  motion.scene value=2
  motion.new slot=2 bars=16 palette=inks
  motion.bg value=0
  # the crossing's two lamps
  for i in 0..2
    disc(400, 100 + i * 24, 16, 16, 9)
    glide(cross + 12, 400, 100 + i * 24)
    glide(cross + 19, -80, 100 + i * 24)
  end
  # the board with the town's name
  let name = upper(join(split(town, "- "), ""))
  box(520, 118, 40 + len(name) * 13, 30, 10)
  glide(stop, 520, 118)
  glide(stop + 14, -200, 118)
  caption(name, 520, 118, 20, 11)
  glide(stop, 520, 118)
  glide(stop + 14, -200, 118)
  if dark
    box(520, 100, 380, 200, 12)
    glide(158, 520, 100)
    glide(160, 160, 100)
    glide(190, 160, 100)
    glide(192, -200, 100)
    disc(400, 84, 20, 10, 13)
    for i in 0..7
      glide(162 + i * 4, 400, 84)
      glide(164.9 + i * 4, -80, 84)
    end
  end
  box(160, 7, 320, 14, 14)
  box(160, 188, 320, 30, 14)
  box(160, 172, 320, 5, 15)
  box(7, 100, 14, 200, 14)
  box(313, 100, 14, 200, 14)
  box(160, 92, 7, 160, 15)
  # the cup on the sill jumps at the rail joints
  paper(222, 160, [[-8, -9], [8, -9], [8, -6], [12, -6], [12, 3], [7, 3], [6, 9], [-6, 9]], 8)
  for i in 0..16
    glide(i * 16, 222, 163)
    glide(i * 16 + 1, 222, 159)
  end
  motion.at value=0
  video.track action="add" name="Drawing 2"
  let layer = song.videoLab.next - 1
  video.clip action="add" track=layer source="drawing:2" length=64
  video.set address=f"vid.lab.{layer}.blend" value="screen"
end
def out_of_the_window(town, cross, stop, dark, snow)
  let inks = [[1, 1, 1, 4], [2, 15, 15, 11], [3, 2, 3, 7], [4, 1, 2, 4], [5, 1, 1, 2], [6, 15, 12, 4], [7, 3, 2, 3], [8, 14, 14, 13], [9, 15, 2, 2], [10, 1, 5, 11], [11, 15, 15, 15], [12, 1, 1, 1], [13, 15, 9, 3], [14, 7, 3, 2], [15, 11, 6, 3]]
  view(inks, stop)
  poles(inks)
  carriage(inks, town, cross, stop, dark)
  if snow
    video.stage action="add" track=1 kind="analog"
  end
end
```

This cell makes the functions. The next one uses them.

## Put the song together

In the tunnel, a lane lowers the high frequencies of the wheels and the engine. The whistle blows a second time before it.

```spl
def muffled(t)
  track.select track=t
  let n = song.tracks[t].patterns[0].len
  let s = copy(song)
  let p = s.tracks[t].patterns[0]
  let long = []
  for from in 0..256 by n
    for x in p.notes
      let o = copy(x)
      o.s = x.s + from
      push(long, o)
    end
  end
  p.notes = long
  p.len = 256
  song.put value=s
  let highs = list(256, 64)
  for i in 158..194
    highs[i] = 14
  end
  lane("EQ HIGH", highs)
end
song.init
song.name value="NIGHT TRAIN"
song.bpm value=speed.value
usual()
preset.load for="fx" slot=2 name="Long hall"
section.bars section=0 bars=16
wheels()
ground()
if tunnel.value
  muffled(0)
  muffled(3)
end
whistle_track(concat_(blow(4, whistle.x, whistle.y), tunnel.value ? blow(136, 100, whistle.y) : []), whistle.x)
crossing_track(40)
voice(town.value, 80, 194)
out_of_the_window(town.value, 40, 84, tunnel.value, snow.value)
```

Listen for the whistle in bar 1, the bell from bar 3, the call from bar 6, the tunnel from bar 10 and the verse from bar 13. In the picture the crossing lights, the sign and the town pass at the same bars as their sounds.

To sing other words, change the verse in the cell under [Sing the words](#sing-the-words). It has 21 notes and needs 21 syllables.

## Where to go next

- [Voices](voices.md): singers, languages and pronunciation.
- [Video](video.md): layers, cues and wipes.
- [Automation](automation.md): lanes such as the one of the tunnel.
- [The clock shop](clocks.md) and [A tree in four seasons](tree.md): two more pieces with pictures.
