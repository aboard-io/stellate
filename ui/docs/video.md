# Scenes, layers and transitions

<!-- Pictures 2 -->

The Studio's video plays in time with the song, on four layers that lie one over another, the first on top. This page puts scenes on the layers, changes from one to the next with a wipe, and draws solid things that turn.

[Pictures that hear the music](pictures.md) comes first: it moves shapes on the beat. The [video row](#/row/video) on the timeline is where all this is laid out by hand.

## Four layers

A layer shows one thing: a drawing of yours, words, or one of the machine's own generators, each with a few knobs. The fader sets how much of the layer shows, and the blend how it mixes with the ones under it.

```spl
use "songs"
use "widgets"
def beat_under()
  song.bpm value=112
  song.key value=9
  song.scale value="MINOR"
  drums(0, "DRUMS", "ELECTRO", 74, [0, 0, 8])
  beat("BEAT", {K: "x...x...x...x...", S: "....x.......x...", H: "x.x.x.x.x.x.x.xx"}, 104, 66, 118, 0)
  setup(1, 1, "BASS", 74, [0, 0, 0])
  preset.load for="patch" name="SQUARE BASS" t=1
  phrase.put t=1 bar=1 bars=2 text="a1@2 a2@2 a1@2 a2@2 a1@2 a2@2 c2@2 c3@2 | f1@2 f2@2 f1@2 f2@2 g1@2 g2@2 g1@2 g2@2"
  setup(3, 0, "PAD", 52, [0, 25, 35])
  preset.load for="patch" name="POLY SYNTH" t=3
  phrase.put t=3 bar=1 bars=2 text="[a3,c4,e4]@16 | [f3,a3,c4]@8 [g3,b3,d4]@8"
end
let what = choice("what", "Generator", ["BARS", "PLASMA", "CYCLE", "TUNNEL", "STARS", "NOISE", "CUBE", "GRID", "SWOOP", "GLOBE", "FLARE", "LASER"], 7)
let first = slider("first", "First knob", 0, 255, 90)
let second = slider("second", "Second knob", 0, 255, 120)
let third = slider("third", "Third knob", 0, 255, 60)
let speed = slider("speed", "Speed", 0, 255, 64)
```

```spl
song.init
song.name value="ONE LAYER"
beat_under()
vid.gen ch=0 value=[0, 1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13][what.value]
vid.fader ch=0 value=255
vid.speed ch=0 value=speed.value
vid.knob ch=0 j=0 value=first.value
vid.knob ch=0 j=1 value=second.value
vid.knob ch=0 j=2 value=third.value
```

## Two, one over another

Here is a road under a small globe. SCREEN adds light and never takes any away, so the dark of the globe lets the road through. DIFFERENCE turns the one over where the other is bright.

```spl
let blend_ = choice("blend_", "Blend", ["ADD", "MULTIPLY", "SCREEN", "DIFFERENCE", "KEY"], 2)
let over = slider("over", "How much of the globe", 0, 255, 220)
```

```spl
song.init
song.name value="TWO LAYERS"
beat_under()
vid.gen ch=1 value=9
vid.preset ch=1 k=1
vid.fader ch=1 value=255
vid.gen ch=0 value=11
vid.preset ch=0 k=1
vid.fader ch=0 value=over.value
vid.blend ch=0 value=blend_.value
```

## Words

The words generator has twenty type faces and four looks. A slash starts a second line.

```spl
let says = field("says", "Say", 40, "TONIGHT/AT EIGHT")
let face_ = choice("face_", "Face", ["SANS", "WIDE", "SERIF", "PIXEL", "NEWS", "ROUND", "SCRIPT", "TECHNO", "SLAB", "TERMINAL", "SPORT", "STENCIL", "BLOCK", "DOTS", "OUTLINE", "STRIPES", "SLANT", "SHADOW", "BUBBLE", "TALL"], 1)
let look_ = choice("look_", "Look", ["CHROME", "AIRBRUSH", "NEON", "SOLID"], 0)
```

```spl
song.init
song.name value="WORDS"
beat_under()
vid.gen ch=1 value=9
vid.preset ch=1 k=1
vid.fader ch=1 value=255
vid.gen ch=0 value=7
vid.text ch=0 value=says.value
vid.font ch=0 value=face_.value
vid.look ch=0 value=look_.value
vid.fader ch=0 value=255
vid.blend ch=0 value=4
```

## From one scene to the next

A cue brings a layer in or takes it out at a bar. It can cut, or it can wipe, over as many beats as you say. `cue` in the `songs` library takes the bar counted from 0, the layer, what to do, the wipe and the beats. What to do is 0 for cut in, 1 for cut out, 2 for wipe in and 3 for wipe out.

```spl
let wipe_ = choice("wipe_", "Wipe", ["LEFT", "RIGHT", "DOWN", "UP", "DIAG L", "DIAG R", "BOX OUT", "BOX IN", "IRIS OUT", "IRIS IN", "DIAMOND", "CLOCK", "ANTICLOCK", "BLINDS", "BLINDS V", "CHECKER", "DOORS OUT", "DOORS IN", "SPLIT OUT", "SPLIT IN", "DISSOLVE", "BLOCKS", "SLANT", "CROSS", "WAVE", "SPIRAL", "STAR", "PINWHEEL", "TEETH", "RAIN", "BANDS", "BRICKS"], 11)
let beats_ = slider("beats_", "Beats it takes", 1, 8, 3)
```

```spl
song.init
song.name value="AND NOW"
beat_under()
section.bars k=0 bars=4
vid.gen ch=1 value=4
vid.preset ch=1 k=1
vid.fader ch=1 value=255
vid.gen ch=0 value=1
vid.preset ch=0 k=3
vid.fader ch=0 value=255
vid.blend ch=0 value=4
cue(0, 1, 0, 0, 0)
cue(1, 0, 2, wipe_.value, beats_.value)
cue(3, 0, 3, wipe_.value, beats_.value)
for q in song.video.cues
  say "bar " + str(q.bar + 1) + ", layer " + str(q.ch + 1) + ": " + q.do
end
```

## Solid things

The motion editor can hold objects with depth. They have a colour, a place, a size and a turn, and there is a light to move round them. `solid.spin` turns the one you added last.

```spl
let shape_ = choice("shape_", "Object", ["CUBE", "TEAPOT", "BALL", "RING"], 1)
let lamp = slider("lamp", "Light goes round", -180, 180, -40)
let tilt = slider("tilt", "Look down", -30, 45, 18)
let turns = slider("turns", "Turns in two bars", 1, 4, 1)
```

```spl
song.init
song.name value="ON A STAND"
beat_under()
motion.new slot=0 bars=2 palette=[[1, 1, 1, 3], [2, 8, 8, 14], [3, 15, 10, 4]]
motion.bg value=1
solid.cam key="pitch" value=tilt.value
solid.cam key="eye" value=520
solid.light n=0 key="az" value=lamp.value
solid.light n=0 key="el" value=45
solid.light n=1 key="az" value=120
solid.light n=1 key="level" value=35
solid.amb value=20
solid.add kind=["CUBE", "TEAPOT", "BALL", "RING"][shape_.value] x=160 y=100 w=130 col=168
motion.set key="shade" value=1
solid.spin turns=turns.value tip=0
solid.add kind="CUBE" x=160 y=100 w=190 col=2
motion.set key="shade" value=2
solid.spin turns=-1 tip=35
motion.at value=0
motion.air ch=0
```

## A picture for each part

Put together, this is a film of eight bars: a title, a road, then the solid thing with the road behind it. The pictures change where the music does.

```spl
use "neon"
song.init
song.name value="THREE SHOTS"
beat_under()
section.bars k=0 bars=8
vid.gen ch=2 value=9
vid.preset ch=2 k=2
vid.fader ch=2 value=255
motion.new slot=1 bars=2 palette=[[1, 0, 0, 0], [2, 15, 3, 9], [3, 3, 13, 15]]
solid.cam key="eye" value=520
solid.add kind="TEAPOT" x=160 y=96 w=140 col=104
motion.set key="shade" value=1
solid.spin turns=1 tip=10
motion.at value=0
motion.air ch=1
vid.fader ch=1 value=255
vid.blend ch=1 value=4
vid.gen ch=0 value=7
vid.text ch=0 value="STUDIO 88/PRESENTS"
vid.font ch=0 value=7
vid.look ch=0 value=0
vid.fader ch=0 value=255
vid.blend ch=0 value=4
cue(0, 0, 0, 0, 0)
cue(1, 0, 3, 24, 4)
cue(0, 2, 0, 0, 0)
cue(4, 1, 2, 8, 4)
cue(7, 1, 3, 9, 4)
```

## Draw and film

The object menu on the video row also opens Paint, where you draw frames at 320 by 200 with a palette of your own, and takes photographs and clips. STAGE shows the picture large and FULL fills the screen.

## Try this

In [A picture for each part](#a-picture-for-each-part) change the title to your name, then make the teapot arrive at bar 3 with the STAR wipe, which is 26.

- [Pictures that hear the music](pictures.md) has shapes that move and pictures from arithmetic.
- [One picture, twice](play-mirror.md) follows the painting tutorial.
- [The factory's pictures](#/modules/pictures), each a script to open and change.
