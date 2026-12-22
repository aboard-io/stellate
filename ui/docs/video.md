# Video

<!-- guide -->

Video is the picture that goes with a song. The Studio has a video row, where you put scenes in order and place objects on a stage. A script can also give the song a picture of its own, with four layers and cues.

## Purpose

Use the video row to make a film that follows the bars of the song: titles, shapes, words, photographs and moving backgrounds. Use a script when the picture must come from the notes, or when it must be part of the song.

The two are separate. The video row is kept in this browser and is the same for every song. The picture that a script makes is kept in the song. It appears under the cell that made it and on the VID page of the full machine, and not in the video row.

## The video row

[The video row](#/row/video) is on the timeline, under the lines of energy. Each scene is a block with a length in bars. When the song plays, the scenes play from left to right.

![The video stage: (1) buttons of the row, (2) a scene and how it enters, (3) the stage, (4) tools of the scene, (5) the objects of the scene, (6) settings of the selected object](img/video-stage.png)

Table: Controls at the left of the row

| Control | Function |
| --- | --- |
| Small picture | Shows the picture at the playhead. |
| **STAGE** | Opens the stage under the row. The button then says **HIDE** and closes it. |
| **FULL** | Shows the picture on the whole screen. **Exit full screen** or Escape goes back. |
| + | Adds a scene of four bars after the last one. |

Table: Controls of a scene in the row

| Control | Function |
| --- | --- |
| The name | Selects the scene. |
| `4b · 4 obj` | The bars and the objects of the scene. |
| **ENTER** | The transition into the scene. |

### The stage

The stage shows the selected scene. While the song plays, it shows the scene at the playhead.

Table: Tools of the scene

| Control | Range | Start | Function |
| --- | --- | --- | --- |
| **OBJECT** | A menu |  | Adds an object. |
| **DUP** |  |  | Copies the scene and puts the copy after it. |
| − and + | 1 to 32 bars | 4 | Makes the scene a bar shorter or longer. |
| **SYNC ON** | On, off | On | On: the picture follows the song. Off: the stage stays on the selected scene. |
| The bin |  |  | Deletes the scene. The last scene cannot be deleted. |
| **SCRUB** | 0 to 100 % | 0 | The moment of the scene that the stage shows while the song is stopped. |
| **SCENE TRANSITION** | A menu | **CROSSFADE** | The change from the scene before. Choosing one plays it on the stage. |
| **L1** to **L4** | On, off | On | Shows or hides a layer. **L1** is in front and **L4** is at the back. |

Table: Objects

| Object | What it draws |
| --- | --- |
| **VSE Synth** | A moving background. |
| **Video Clip**, **Photo** | A clip or a photograph. |
| **3D Model**, **3D Cube**, **3D Torus**, **3D Sphere**, **3D Pyramid** | A solid shape that turns. |
| **Lyrics** | The words of the song. |
| **Title Text** | A title. |
| **Box**, **Circle**, **Ring**, **Star**, **Polygon**, **Beam Line** | A flat shape. |
| **Waveform**, **FFT Bars** | The sound of the song as a line or as bars. |

Table: Settings of the selected object

| Control | Range | Start | Function |
| --- | --- | --- | --- |
| **SHOWN** | Shown, hidden | Shown | Hides the object without deleting it. |
| **BACK**, **FRONT** |  |  | Moves the object one place back or forward. |
| **COPY** |  |  | Copies the object. |
| The bin |  |  | Deletes the object. |
| **X** | 0 to 100 | 50 | The place across at the start of the scene. |
| **Y** | 0 to 100 | 50 | The place down at the start of the scene. |
| **SIZE** | 0 to 300 | 100 | The size at the start of the scene, in per cent. |
| **OPACITY** | 0 to 100 | 100 | How solid the object is at the start of the scene. 0 is invisible. |

An object has a place at the start of the scene and a place at the end. The settings change the start. During the scene the object moves to its end place, which is where it stood when you added it.

## Adding a scene

A new scene has a moving background and nothing else.

To add a scene:

1. Click **STAGE** in the video row.
   The stage opens under the row.
2. Click + in the video row.
   A scene of four bars appears after the last one, and the stage shows it.
3. Click + beside the number of bars until the scene has the length that you want.
   The block in the row gets longer.

## Adding an object and moving it

To add a star that moves across the scene:

1. Click the name of a scene in the video row.
2. Click **OBJECT**.
3. Choose **Star**.
   The star appears in the middle of the stage with a dashed line around it.
4. Drag the star to the left side of the stage.
   **X** shows the new place.
5. Drag the small square at the corner of the dashed line.
   The star changes its size.
6. Drag **SCRUB** from left to right.
   The star moves from the left to the middle, and goes back to its first size.

To select another object, click it on the stage or click its name among the tools.

## Choosing a transition

To change how a scene enters:

1. Click the scene in the video row.
2. Click **SCENE TRANSITION**.
3. Choose **IRIS IN**.
   The stage plays the change, and the block in the row says `ENTER: IRIS IN`.

Table: Transitions

| Transition | What happens |
| --- | --- |
| **CUT** | The picture changes at once. |
| **CROSSFADE** | One picture fades into the other. |
| **DIP BLACK**, **DIP WHITE** | The picture goes to black or white and comes back. |
| **WIPE L**, **WIPE R**, **WIPE U**, **WIPE D**, **WIPE DIAG** | An edge moves across. |
| **IRIS IN**, **IRIS OUT**, **DIAMOND**, **STAR** | A shape opens or closes. |
| **CLOCK**, **SPIRAL** | An edge turns around the middle. |
| **BARN DOOR**, **BLINDS H**, **BLINDS V**, **CHECKER** | Parts of the picture change together. |
| **SLIDE L**, **ZOOM** | The new picture moves in or grows. |

## Watching the film

To watch the film with the song:

1. Click the button at the start of the top bar to return to the start.
2. Click **PLAY**.
   The song plays, and the scenes follow it.
3. Click **FULL** in the video row.
   The picture fills the screen, and the song goes on.
4. Press Escape to go back.

## In SPL

A song has four video layers. Commands count them from 0, and layer 0 is in front. A layer shows a picture generator, words or a scene. Its fader sets how much of it is seen, and its blend sets how it joins the layers behind it. Run a cell to see the picture under it.

### One layer

The first cell makes a function for the music and controls for the picture. The second puts a generator on layer 0.

```spl
use "songs"
use "widgets"
def beat_under()
  song.bpm value=112
  song.key value=9
  song.scale value="MINOR"
  drums(0, "DRUMS", "Electro kit", 74, [0, 0, 8])
  beat("BEAT", {K: "x...x...x...x...", S: "....x.......x...", H: "x.x.x.x.x.x.x.xx"}, 104, 66, 118, 0)
  setup(1, 1, "BASS", 74, [0, 0, 0])
  preset.load for="patch" name="Square bass" t=1
  phrase.put t=1 bar=1 bars=2 text="a1@2 a2@2 a1@2 a2@2 a1@2 a2@2 c2@2 c3@2 | f1@2 f2@2 f1@2 f2@2 g1@2 g2@2 g1@2 g2@2"
  setup(3, 0, "PAD", 52, [0, 25, 35])
  preset.load for="patch" name="Poly synth" t=3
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

Change "Generator", and then move the three knobs. Each generator uses them for something else. [`vid.gen`](ref/cmd-video.md#vid-gen) lists the generators.

### Two layers

A blend says how a layer joins the picture behind it. `SCREEN` adds light, so the dark parts let the layer behind show through. `KEY` makes colour 0 clear.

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

This is a road behind a globe. Choose each blend and compare the dark parts of the globe.

### Words

The words generator draws a title in one of its typefaces and four looks. A slash starts a second line.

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

### Cues

A cue shows or hides a layer at a bar, at once or with a wipe. `cue(bar, layer, action, wipe, beats)` comes from [the songs library](ref/lib-songs.md). The bar counts from 0. The action is 0 to cut in, 1 to cut out, 2 to wipe in and 3 to wipe out.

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

Watch layer 1 come in at bar 2 and leave at bar 4. The cell prints the list of cues.

### Solid shapes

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

Move "Light goes round" to see the shading change. [Picture programs](spl-pictures.md#solid-shapes) has the commands.

### A film of three shots

This cell joins the parts: a title for a bar, a road, and a solid shape from bar 5 with the road behind it.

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

Watch the changes at bars 2, 5 and 8.

## Notes

- After the last scene of the video row, the first one plays again.
- The video row is not saved in a song file. Clearing the data of the browser for this page deletes it.
- **Undo** does not bring back a scene or an object of the video row.
- The words of the song appear at the bottom of the picture when the song has words.

## Related topics

- [Pictures](pictures.md): shapes that move and pictures made by a formula.
- [Picture programs](spl-pictures.md): every rule, node and setting.
- [Video commands](ref/cmd-video.md): layers, cues, titles and clips.
- [The VID page](ref/page-vid.md): the video page of the full machine.
- [Follow along: One picture](play-mirror.md): a mark and its reflection.
