# Drum kits and pads

<!-- Sounds 9 -->

A drum track has eight pads, and each pad is a whole sound of its own. This page plays the kits, turns the knobs of one pad, and gives each pad its own length and its own effect.

[Rhythm from numbers](rhythm.md) is about what to play. This page is about what to play it on.

## The pads

| Pad | Letter | Usually |
| --- | --- | --- |
| 1 | K | Kick |
| 2 | S | Snare |
| 3 | C | Clap |
| 4 | H | Closed hat |
| 5 | O | Open hat |
| 6 | T | Tom |
| 7 | R | Rim |
| 8 | B | Bell, or ride |

Draw a bar for the first five and choose a kit.

```spl
use "songs"
use "widgets"
let kit_ = choice("kit_", "Kit", ["BOOM", "CLUB", "RHYTHM BOX", "ELECTRO", "12-BIT", "PERC", "LO-FI", "ACOUSTIC", "BIG ROOM KIT", "WORLD PERC", "S84 DRUMS", "CHIP VOICE KIT", "STANDARD", "ROOM", "POWER", "ELECTRONIC", "JAZZ", "BRUSH", "ORCHESTRA", "MODELED JAZZ", "MODELED ACOUSTIC", "MODELED HANDS", "MODELED WORLD"], 0)
let grid = stepgrid("grid", "A bar", ["KICK", "SNARE", "CLAP", "HAT", "OPEN HAT"], ["x.....x...x.....", "....x.......x..x", "............x...", "x.x.x.x.x.x.x.x.", "......x.......x."])
```

```spl
song.init
song.name value="PADS"
song.bpm value=98
drums(0, "DRUMS", ["BOOM", "CLUB", "RHYTHM BOX", "ELECTRO", "12-BIT", "PERC", "LO-FI", "ACOUSTIC", "BIG ROOM KIT", "WORLD PERC", "S84 DRUMS", "CHIP VOICE KIT", "STANDARD", "ROOM", "POWER", "ELECTRONIC", "JAZZ", "BRUSH", "ORCHESTRA", "MODELED JAZZ", "MODELED ACOUSTIC", "MODELED HANDS", "MODELED WORLD"][kit_.value], 80, [0, 0, 12])
beat("BAR", {K: grid.value[0], S: grid.value[1], C: grid.value[2], H: grid.value[3], O: grid.value[4]}, 106, 74, 118, 0)
for p in song.tracks[0].kit as i
  say str(i + 1) + ". " + p.name
end
```

Some kits are made of recordings, some are drum synths and some are models of the drum itself. They play alike.

## One pad's sound

A pad has everything a track's sound has: four operators, a filter, envelopes, routes. `pad.select` chooses a pad, and then the sound commands work on it. This is a drum operator: a wave that falls in pitch, with some noise.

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
drums(0, "DRUMS", "BOOM", 80, [0, 0, 12])
beat("BAR", {K: "x.....x...x.....", S: "....x.......x..x", H: "x.x.x.x.x.x.x.x."}, 106, 74, 118, 0)
pad.select t=0 pad=0
op.value k=0 key="ratio" value=pitch_.value + 1
env.value where="op" k=0 key="d" value=length_.value
op.value k=0 key="snap" value=bite_.value
patch.value key="drive" value=push_.value
say song.tracks[0].kit[0].name + ", " + length_.value + " ms"
```

## A strip for each pad

Each pad has a level, a side, sends and its own equaliser. The kit is mixed inside its track, and then the track is mixed with the others.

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

A pad can have one effect to itself. The snare above goes through a gated room, and nothing else does.

## Wheels of different sizes

A pad need not go round with the others. `drum.length` gives one pad its own number of steps. The pattern stays a bar long; that pad comes round when it is done.

```spl
let l1 = slider("l1", "Rim", 2, 16, 7)
let l2 = slider("l2", "Bell", 2, 16, 5)
let l3 = slider("l3", "Tom", 2, 16, 11)
```

```spl
song.init
song.name value="WHEELS"
song.bpm value=112
drums(0, "DRUMS", "PERC", 80, [10, 0, 14])
beat("BAR", {K: "x.......x.......", S: "....x.......x..."}, 104, 70, 118, 0)
for w in [[6, l1.value], [7, l2.value], [5, l3.value]]
  drum.length pad=w[0] value=w[1]
  drum.hit pad=w[0] s=0
end
say song.tracks[0].patterns[0].padSteps
```

## A groove to begin with

There are whole beats ready, each with its kit and its genre. Load one, then change it.

```spl
let groove_ = choice("groove_", "Groove", ["DEEP BOOM-BAP", "CLUB FOUR ON THE FLOOR", "TECHNO DRIVE", "BREAKBEAT", "ELECTRO", "DEMBOW", "AFROBEAT", "ONE DROP", "BOSSA NOVA", "TRAP", "DISCO", "FUNK", "ROCK", "SHUFFLE BLUES", "DUB STEPPERS", "NEW WAVE"], 5)
```

```spl
song.init
song.name value="A GROOVE"
song.bpm value=100
drums(0, "DRUMS", "ACOUSTIC", 80, [0, 0, 10])
track.select t=0
preset.load for="grooves" name=["DEEP BOOM-BAP", "CLUB FOUR ON THE FLOOR", "TECHNO DRIVE", "BREAKBEAT", "ELECTRO", "DEMBOW", "AFROBEAT", "ONE DROP", "BOSSA NOVA", "TRAP", "DISCO", "FUNK", "ROCK", "SHUFFLE BLUES", "DUB STEPPERS", "NEW WAVE"][groove_.value]
let p = song.tracks[0].patterns[here.pattern]
say p.name + ": " + len(p.notes) + " hits, " + len(p.mangles) + " mangles"
```

## A drum that plays a tune

A pad's sound can go on any track. On a track with keys it plays a note for each. This takes a tom from one kit, lets it follow the keys, and gives it a tune.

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
drums(0, "DRUMS", "BOOM", 60, [0, 0, 8])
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

## Try this

In [Wheels of different sizes](#wheels-of-different-sizes) set the three to 3, 4 and 5 and count how many bars it takes to start again. Then put the wheels on another kit.

- [Rhythm from numbers](rhythm.md) for even spreads, swing and tuplets.
- [Mangles](mangles.md) for rolls and hits left out.
- [Samples and slices](samples.md) for a kit made out of anything.
