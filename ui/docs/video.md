# Video

<!-- guide -->

Video is the picture that goes with a song. The Studio has a video of scenes, which play one after another with the bars of the song. A script can also give the song a picture of its own, with four layers and cues.

## Purpose

The video row edits scenes of words, shapes, solids, photographs, clips and moving patterns. Edits travel with your song. Scripted VSE-88 pictures still use their own layers, cues and film export.

## Follow music scenes

Open a video scene and select **Follow music scenes**. This fits the pictures to the song in order. The first appearance of a musical scene supplies its picture. Extra sections cycle through the available pictures. Undo restores the free strip.

While linked, changing the name, length, order or number of sections changes the music too. **Repeat section** reuses the musical scene and its picture. **This time only** lets you change one occurrence's picture. **Use shared picture** goes back to the common version. The incoming transition always belongs to that occurrence.

## New School

Choose **+ New School** in a scene for a ring patched to the first track and the beat. Or choose an existing object. In its New School panel, select an output on the left and then an input on the right. Choose the track under the cable. The depth slider reverses direction left of center. The × button unplugs a cable.

Try Decay into Scan height on a moving pattern. Each drum hit bends the scan lines, then they settle. Patch Pitch into Frame on a built-in clip to play its frames with notes. Gate hides a picture between notes at full depth. Up to six cables can control one picture. Each track reads its written pattern, taking the latest sounding note and the strongest velocity on ties. The beat sine runs independently of notes.

## Film and Glitch

In [Film Lab](#/open/lab/film), set Strip A to 16 frames and Strip B to 15. Scratch a line on A. Advance one frame and punch a hole on B. Run the projector and watch the two marks drift apart. Try **Difference** on two copies of the same scene and slip one by a frame to see the motion between them.

In [Glitch Lab](#/open/lab/glitch), choose consecutive scenes as A and B. Set **Wipe A into B**, choose Row Tear, Block Hold or Signal Smear and press **Set incoming wipe**. The wipe belongs to B. For a damaged loop of a single scene, choose **Damage A** and use **Keep clip**.

In either lab, **Keep clip** prints 64 frames into the chosen scene. The projector speed controls the preview. Playback fits the print to the scene. **Reopen print** restores the settings and marks using the current source scenes by position. Changing those scenes can change a new print. The original frames stay intact.

For a retro solid, choose **Hidden** for a wire drawing with the back edges covered, **Poster** for four shades or **Chrome** for bands of reflected light.

## Play a picture from a score

Open [Graphical Sound](#/open/lab/graphical) and press **Rhythmicon**. Listen to the eight parts, then draw or erase a few notes. Press **Keep discs in video** and then **Keep notes**. The two-bar disc loop goes into video scene one. New School patches the melodic track to Glow. The notes go into the first music scene on that track. The harmonic preview uses exact ratios and the song rounds pitches to semitones.

[Chord Harp](#/open/lab/chord-harp) records sweeps on a grid. [Buchla 100](#/open/lab/buchla-100) is a rack on a track of its own. Drag cords between its jacks, slide a finger over its plates and hold a stage's red button to stay on that stage. The song keeps every change. **Keep notes** writes one turn of the sequencer to the rack's track. **Print WAV** saves the same turn as sound.

[Radiophonic Workshop](#/open/lab/radiophonic) opens with a three-deck cue. Try reversing the metal strike and moving the noise pulses earlier. Each deck can take the first 30 seconds of a local recording. Print a WAV before leaving the lab to keep your mix.

## Print a scored loop

1. Open [Buchla 100](#/open/lab/buchla-100). Click the patch name in the bar and choose Points or Uplink. Press **START** on the clock to listen. Turn a knob in row B to zero to make a rest.
2. Choose **Keep loop**. The last decay wraps around so each copy lands on the beat. Choose another patch and keep a second loop.
3. **Open Workshop** and choose those takes under Deck 1 source and Deck 2 source. Try four copies at normal speed against two at half speed. **Play mix**, name the mix and choose **Keep mix**.
4. Open **Film Lab** or **Glitch Lab** and choose your mix under **Soundtrack**. The 64 frames now follow the sound. **Print movie** downloads one pass with audio in browsers with WebCodecs. **Print PNG sheet** saves a lossless grid of all 64 frames. **Keep clip** adds just the picture to the song.

Kept audio lives in this tab until reload. The shelf holds four minutes and drops the oldest takes first. Print WAV to keep sound on disk.

## Videotape Lab

Open [Videotape Lab](#/open/lab/videotape). Choose Pendulum and record a chord. Choose a video scene and two heads. Drag a head on the table to move its picture in time, then mix A and B. **Keep clip** adds a 64-frame print of one lap to the source scene. It follows the same sharing rules as other picture edits. Use **This time only** before entering the lab for a private version.

## The video row

The video row is on the timeline, under the curves. Each scene is a block as long as its bars. When the song plays, the scenes play from left to right. After the last one, the first plays again.

Table: Controls of the video row

| Control | Function |
| --- | --- |
| Small picture | Shows the picture at the playhead. |
| + | Adds a scene of four bars after the chosen one. |
| Square with corners | Opens the page of the video. |
| Four corners | Shows the picture on the whole screen. |
| A scene | Opens the scene on the page of the video. |
| Right edge of a scene | Changes the length of the scene, 1 to 32 bars, by a drag. |
| Small picture between two scenes | Opens the change from one to the other. |

With a scene focused, + and − change its length by a bar. Alt with the left or right arrow moves the scene, and Delete takes it out.

## The page of the video

[The page of the video](#/video) shows the scenes in order, the picture of the chosen scene, what is in the scene, and the settings of what you choose.

![The page of the video: 1 the scenes, 2 a change between two scenes, 3 the picture, 4 the place in the scene, 5 what is in the scene, 6 the settings of the chosen thing, 7 its place at the start and at the end, 8 its movement and its blend](img/video-stage.png)

Table: Controls of the page

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIMELINE** | Button | None | Goes back to the timeline. |
| **FOLLOW THE SONG** | ON, OFF | ON | Shows the picture at the playhead while the song plays. When it is off, the page keeps the chosen scene. |
| **FULL SCREEN** | Button | None | Shows the picture on the whole screen. |
| **+ SCENE** | Button | None | Adds a scene after the chosen one. |
| **PLACE IN THE SCENE** | 0 to 100% | 0% | Chooses the moment that the picture shows while the song is stopped. |
| **ADD** | Button | None | Opens the list of things for the scene. |
| Eye | Shown, hidden | Shown | Hides a layer, or one thing. |

A scene has four layers. Layer 1 covers the others, and Layer 4 is behind them. The list has the front things first.

When nothing in the scene is chosen, the settings are those of the scene.

Table: Settings of a scene

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| Four buttons at the top | Buttons | None | Move the scene earlier or later, copy it, or take it out. The last scene stays. |
| Name | 28 characters | None | Names the scene. |
| Length | 1 to 32 bars | 4 bars | Sets how long the scene is. |
| Background | Eight colours | **Night** | Sets the colour behind everything. |

## Adding a scene

To add a scene:

1. Open [the page of the video](#/video).
2. Click the scene that the new one comes after.
3. Click **+ SCENE**.
   A scene of four bars appears, with a moving pattern in it.
4. Click + beside the length until the scene has the bars that you want.
5. Write a name for the scene.

## Adding a thing and moving it

To make a star that moves across the scene:

1. Click **ADD**.
   A list opens, with a small picture of each thing.
2. Click **Star**.
   The star appears in the middle of the picture, with a dashed line around it.
3. Drag the star to the left.
   **ACROSS** follows.
4. Drag the small square at the corner of the dashed line.
   The star changes its size.
5. Drag **PLACE IN THE SCENE** from left to right.
   The star moves from the left to the middle, which is its place at the end.
6. Click **AT THE END**, and set where the star goes.

Table: Things for a scene

| Group | Things |
| --- | --- |
| Moving patterns | Twelve patterns that fill the screen, such as a road or stars. |
| Clips, Photos | Moving pictures and photographs. |
| Words | Your words with one of five looks, or the lyrics of the song. |
| Shapes | Flat shapes such as a box, a ring, a star and a beam, and simple solids. |
| The sound | The sound of the song, as a line or as bars. |
| Solids | Models of objects that turn. |

Table: Settings of a thing

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| Four buttons at the top | Buttons | None | Move the thing forward or back, copy it, or take it out. |
| **CHANGE** | Button | None | Puts another thing in its place. |
| Colour | Ten colours | From the thing | Sets the colour. |
| **AT THE START**, **AT THE END** | One of two | **AT THE START** | Chooses which end of the scene the next five controls set. |
| **ACROSS** | 0 to 100 | 50 | Sets the place from left to right. |
| **DOWN** | 0 to 100 | 50 | Sets the place from top to bottom. |
| **SIZE** | 10 to 300 | 100 | Sets the size in per cent. |
| **TURN** | −180 to 180 | 0 | Turns the thing, in degrees. |
| **STRENGTH** | 0 to 100 | 100 | Sets how solid the thing is. 0 hides it. |

Words also have the text and a typeface. A clip has a look, and plays forwards, backwards, or there and back.

**MOVES AND BLENDS** opens the rest of the settings. A control appears only for the things that use it.

Table: Moves and blends

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SPEED** | 0 to 255, or 2 to 30 pictures a second for a clip | 64, or 12 | Sets how fast a pattern or a clip moves. |
| **SPIN** | −240 to 240 | 45 | Sets how fast a solid turns. |
| **FADE IN**, **FADE OUT** | 0 to 16 beats | 0 | Lets the thing appear and disappear slowly. |
| Drawn | Filled, Wire, Neon, Outline | Filled | Chooses how a shape or a solid is drawn. |
| With the sound | Nothing, Grows, Glows, Turns, Brightens | Nothing | Lets the thing follow the loudness of the song. |
| Over what is behind | Covers it, Adds light, Adds light softly, Darkens, Turns it over | Covers it | Chooses how the colours join those behind. |
| Comes in | At once, from a side, as an iris, as blinds | At once | Chooses how the thing appears. |
| Moves | Steadily, Slow then fast, Fast then slow, Smoothly, Bounces, Jumps halfway | Smoothly | Sets the speed on the way from the start to the end. |

## Changing how a scene comes in

To choose a change:

1. Click the small picture between two scenes.
   The settings say which scene the change leads into.
2. Click **CHANGE**.
   A list of the 21 changes opens.
3. Click **Clock hand**.
   The small picture between the scenes shows the new change.
4. Choose the number of beats that it takes: 1, 2, 3, 4 or 8.
5. Click **SHOW IT** to see it.

Table: Kinds of change

| Group | Changes |
| --- | --- |
| At once | Cut |
| Fades | Crossfade, Through black, Through white |
| Wipes | Wipe left, Wipe right, Wipe up, Wipe down, Wipe on a slant, Barn doors |
| Shapes | Iris opens, Iris closes, Diamond, Clock hand, Star, Spiral |
| Patterns | Blinds across, Blinds down, Checkers |
| Movement | Slide, Zoom |

Table: Settings of a wipe or a shape

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SOFT EDGE** | 0 to 100 | 24 | Softens the edge between the two pictures. |
| **LINE** | 0 to 24 | 2 | Draws a line on the edge, in a colour that you choose. 0 draws none. |
| **SLANT** | 0 to 360 | 35 | Sets the direction of a wipe on a slant. |
| **FORWARD**, **BACKWARD** | One of two | **FORWARD** | Sets which way the edge moves. |

## Watching the film

To watch the film with the song:

1. Click the button at the start of the top bar to return to the start.
2. Click **PLAY**.
   The song plays, and the scenes follow it.
3. Click **FULL SCREEN** on the page of the video.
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

- Earlier browser-only projects can be saved into a song by editing the video or linking it to the music.
- Composing a song from a genre or a motif makes scenes for that song, in place of the ones that are there.
- The undo arrow in the top bar takes back each change to a scene.
- The words of the song appear at the bottom of the picture when the song has words.

## Related topics

- [Pictures](pictures.md): shapes that move and pictures made by a formula.
- [Picture programs](spl-pictures.md): every rule, node and setting.
- [Video commands](ref/cmd-video.md): layers, cues, titles and clips.
- [Follow along: One picture](play-mirror.md): a mark and its reflection.
