# The effects rack

<!-- guide -->

An insert is an effect that the whole sound of one track goes through. A track, a bus, a drum pad and the master each have a chain of them, as long as you like. The tab **Devices**, in the editor under the song, holds the ones of the chosen track.

## Purpose

Use an insert for an effect that belongs to one track: a compressor on a bass, a distortion on a lead, a tremolo on a chord. For a room or an echo that several tracks share, put the effect on [a bus](mixing.md#sharing-an-effect-between-tracks) instead. For a change that should happen in one bar only, use [a transition](timeline.md) or [automation](automation.md).

This chapter explains the effects of a track, and then plays them by kind, so that you can compare them. [The effect types](ref/ref-inserts.md) lists every effect with its settings, ranges and defaults.

## The inserts of a track

![The tab Devices with two effects: 1 the box of an effect, 2 its picture, 3 how loud the sound is before and after it, 4 its main setting, 5 its switch, 6 its menu, 7 adds another effect](img/effects-rack-inserts.png)

The sound goes through the effects from left to right, and then through the equaliser, the level and the sends.

The effects that are used most, such as **Drive** and **Compressor**, have a small box with their main setting. Its picture is the shape of the settings. The bars **In** and **Out** show how loud the sound is before the effect and after it. A click on the picture opens such an effect over the whole tab, with all its settings. The other effects show everything in their box.

![Drive, opened: 1 goes back to all the effects, 2 settings for a job, 3 the picture, 4 a handle in the picture, 5 a setting, 6 plays only what the effect changes, 7 its switch](img/effects-rack-face.png)

Table: Controls of an insert

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **On** | ON, OFF | ON | Turns the effect on and off. |
| Three dots | Menu | None | Turns the effect off, moves it earlier or later, or removes it. |
| **Mix**, or **Amount** | 0 to 100 | 100, or less for echoes and reverbs | Sets how much of the effect is heard. |
| Handle in the picture | One setting or two | None | Changes the settings of the effect from the picture. |
| **Preset** | A list | None | Sets everything for a job, such as **Warm a voice**. |
| Settings and menus | 0 to 100, or a list | From the effect | Set the effect. [The effect types](ref/ref-inserts.md) lists them. |
| **Ducked by**, **Second input** | A track, or a drum | **Itself**, **Nothing** | Chooses the sound that the effect listens to. Only some effects have it. |

An effect on one drum is on the tab **Devices**, beside the settings of the drum that you chose.

## Reading the picture

The picture beside the settings shows what the effect does to sound. It is drawn from the sound of the track while the song plays, and from a test sound or the settings when it does not. The word **Live**, **Test** or **Settings** says which one you see. What goes in is gray, and what comes out has a colour.

Table: What the pictures show

| Effects | Picture |
| --- | --- |
| Echoes | Each repeat as a line on the beats. For an echo that moves from side to side, the left is above the middle and the right is below. |
| Reverbs | How the sound dies away in time. The thin line is the high part of the sound. |
| Filters, **Wah**, **Flanger**, **Phaser** | How much of each frequency goes through. The coloured area is the ground that a moving filter covers. |
| **Drive**, **Fuzz**, **Tape** and other distortions | The level that goes out for each level that goes in, and the wave of a tone. |
| **Compressor**, **Limiter**, **Noise gate** | The loudness that goes out for each loudness that goes in, and one bar of drum hits. |
| **Tremolo**, **Autopan**, **Trance gate**, **Rotary** | The level as it goes up and down. |
| **Doubler**, **Ensemble**, **Wider** | How wide the sound is, from the low part at the bottom to the high part at the top. |
| **Harmonizer**, **Ring mod** | The notes that come out for one note. |

To set an effect in its picture:

1. Play the song.
2. Click the picture of the effect, if it has a small box.
   The effect opens over the whole tab.
3. Drag a round handle in the picture.
   A setting of the effect moves with it. Some handles move one setting from left to right and another up and down.
4. Hold Shift while you drag to move more slowly.
5. Double-click the handle.
   Its settings go back to the values that the effect started with.

The settings and their values appear in the picture while you hold the handle. One drag is one step of **Undo**. The arrow keys also move the handle after you click it, and Home puts it back.

## Adding an effect

To add an effect to a track:

1. Click the name of the track.
2. Open the tab **Devices**.
3. Click **Add effect**, a **+** on the line between the boxes.
   A menu shows all the effects by kind. Those you used lately are at the top.
4. Choose **Drive**, under **Drive**.
   A box with **Drive** in it appears.
5. Drag **Drive** in the box while the track plays.
   The sound becomes rougher.
6. Click the picture in the box.
   The effect opens, with all its settings.
7. Drag **Mix** to 50.
   Half of the sound is now the original.
8. Click the arrow at the left to go back to the other effects.

Table: The menu of effects

| Kind | Effects |
| --- | --- |
| **Space** | [Verblab](verblab.md) includes **Hall 16**, **Plate** and **Spring**. |
| **Echo** | Echoes and delays, such as **Echo**, **Ping-pong** and **BBD**. |
| **Modulation** | [Modlab](modlab.md) moves copies, notches, level and stereo position. |
| **Rhythm** | Effects that cut a sound up in time, such as **Trance gate**, **Chopper**, **Sawmill** and **Camshaft**. |
| **Filter** | EQs and filters, such as **Surgical EQ**, **Filter** and **Wah**. |
| **Pitch** | Effects that move the pitch, such as **Pitch fix** and **Harmonizer**. |
| **Drive** | Distortions, such as **Drive**, **Furnace** and **Amp**. |
| **Wear** | The sound of old equipment, such as **Tape**, **Crusher** and **Vinyl**. |
| **Dynamics** | Effects that change the loudness, such as **Compressor**, **Mortar** and **Noise gate**. |

To find an effect in the menu, type a part of its name, or what it does, such as `reverb`. The effect circuits of the Library are found in this way too. The arrow keys go from one effect to the next, and Return adds one.

To hear an effect before you add it, press Space on it, or click the sign at the right of its name. On a touch screen, hold your finger on it. The track plays through the effect by itself, and the song stays as it was.

The same menu opens for a bus, for one drum and for the master. There is a **+** on each side of every effect, so you choose the place of a new one.

An effect can also come with its settings already made. The shelf **Effects** of the Library holds them by kind.

To use one of them:

1. Click the name of the track.
2. Show the browser with the button at the left of the bar, or press B.
3. Click the shelf **Effects**.
4. Click a kind.
5. Rest the pointer on an effect in the list.
   The track plays through it.
6. Click it.
   The effect is at the end of its chain.

## Comparing and removing

To hear a track with and without an effect:

1. Press Space to play the song.
2. Click **On** in the box of the effect.
   The track plays without the effect.
3. Click the button again.
4. If the effect does not help, click the cross at the right of its name.
   The box goes away, and the place is free again.

In an effect with **Listen**, press it to hear the difference between the input and the sound at the current **Mix**. Go back to the other effects to stop listening.

To compare settings in the web app, choose **Preset** then **Compare A/B**. Change B, including Mix or the trigger. Press Play. The app measures the same passage twice, starting at the current bar. It plays up to two bars in a loop, with an eight-second limit. **Loudness matched** shows how much the louder version was turned down. Switch between **A** and **B**. If there is no match, the song keeps playing as it was.

Choose **Keep this one, stop comparing** for one Undo step, or go back to the other effects to discard both versions. The listening level stays out of the song.

## Choosing an effect

Table: Where to start

| To do this | Use |
| --- | --- |
| Make a part more even | **Compressor** |
| Make a part cut through | **Drive**, **Exciter**, **Transient** |
| Make a part wider | **Doubler**, **Ensemble** |
| Put a part further away | **Verblab** with **Room**, **Hall** or **Plate** |
| Fill the gaps between notes | **Echo**, **Ping-pong** |
| Give a held chord a rhythm | **Trance gate**, **Tremolo** |
| Repeat a piece of a bar, or play its slices in a new order | **Sawmill** |
| Remove noise between notes | **Noise gate** |
| Lower a part when another plays | **Compressor** with [a side chain](mixing.md#lowering-one-track-when-another-plays) |
| Make a part sound like an amplifier | **Amp** |
| Make a part sound old | **Tape**, **Vinyl**, **Lo-fi** |

## Ordering the effects

The order changes the result. A reverb after a distortion is a clean room around a rough sound. A distortion after a reverb makes the room rough too. The usual order is a gate or compressor, then distortion, then movement, then echo, then reverb.

The boxes in the tab **Devices** stand in the order of the chain, from left to right.

To move an effect, click an arrow at the top of its box. The effect changes places with the one on that side.

Beside the arrows, the first sign turns the effect off and on, and the cross removes it. On a phone the boxes stand under each other, and the arrows point up and down. You can also drag the name of the effect earlier or later. The command [`insert.move`](ref/cmd-insert.md#insert-move) moves an effect to another track.

## The bench

The rest of this chapter plays the effects, one kind at a time. Each kind has a cell that plays the plain sound for one bar, and then each effect of the table for one bar. The controls after it choose one effect and set it.

This cell has the words that the others use, and makes no sound. `play_on_track` writes a bar of music, `in_a_row` plays several effects, and `alone` plays one.

```spl
use "songs"
use "widgets"
def play_on_track(t, what, bar_, bars_)
  if what == "drums"
    drums(t, "DRUMS", "Acoustic kit, sampled", 78, [0, 0, 0])
    pattern.length value=bars_ * 16
    note.add notes=drum_grid({K: "x.....x.x.......", S: "....x..x.x..x...", H: "x.x.x.x.x.x.x.x."}, {X: 120, x: 104, hat: 74}, bar_ * 16)
  end
  if what == "line"
    setup(t, 1, "LINE", 72, [0, 0, 0])
    preset.load for="patch" name="Fat saw bass" track=t
    pattern.length value=bars_ * 16
    for n in [48, 48, 60, 55, 51, 55, 58, 60] as i
      note.add notes=[[bar_ * 16 + i * 2, n, 2]]
    end
  end
  if what == "chords"
    setup(t, 0, "CHORDS", 72, [0, 0, 0])
    preset.load for="patch" name="Poly synth" track=t
    pattern.length value=bars_ * 16
    for n in [48, 60, 63, 67, 70]
      note.add notes=[[bar_ * 16, n, 15, 88]]
    end
  end
  if what == "stab"
    setup(t, 0, "STAB", 76, [0, 0, 0])
    preset.load for="patch" name="Synth pluck" track=t
    pattern.length value=bars_ * 16
    for n in [60, 63, 67, 72]
      note.add notes=[[bar_ * 16, n, 1, 112]]
    end
  end
end
# The short names choose original paths in Modlab.
def example_insert(t, kind)
  let paths = {
    "ENSEMBLE":[9,30,50,80,60], "FLANGER":[18,30,50,40,50],
    "PHASER":[27,30,50,40,50], "ROTARY":[36,1,20,60,50],
    "SPACE":[45,1,100,60,50], "TREMOLO":[55,0,45,50,0],
    "RING MOD":[64,0,40,0,0], "WIDER":[73,70,40,0,30],
    "FREQ SHIFT":[82,60,0,0,0], "AUTOPAN":[91,4,70,0,0],
    "DOUBLER":[100,40,50,80,60]
  }
  let path = paths[kind] ?? []
  if len(path) == 0
    insert.add track=t type=kind
    return 0
  end
  insert.add track=t type="MODLAB"
  for value_ in path as k
    insert.param track=t slot=0 setting=k + 4 value=value_
  end
  insert.mix track=t slot=0 value=path[0] <= 27 ? 50 : 100
  return 5
end
def in_a_row(what, kinds)
  song.bpm value=108
  let bars_ = len(kinds) + 1
  play_on_track(0, what, 0, bars_)
  for kind in kinds as i
    play_on_track(i + 1, what, i + 1, bars_)
    example_insert(i + 1, kind)
  end
  section.bars section=0 bars=bars_
  say "Plain, then " + join(kinds, ", ")
end
# some settings are a choice from a short list: how many there are in each (0: a number from 0 to 100)
def choices_of(kind)
  let all_ = {
    "TRANCE GATE": [3, 0, 0, 0],
    "CHOPPER": [4, 0, 0, 0],
    "FILTER": [0, 0, 0, 8],
    "AUTOPAN": [8, 0, 0, 0],
    "HARMONIZER": [25, 3, 0, 0],
    "SPRING": [3, 0, 0, 0],
    "ROTARY": [3, 0, 0, 0],
    "WAH": [3, 0, 0, 0],
    "TREMOLO": [3, 0, 0, 9],
    "DE-ESSER": [0, 0, 0, 2],
    "RING MOD": [3, 0, 0, 0],
    "SPACE": [4, 0, 0, 0],
    "TAPE": [0, 0, 0, 2],
    "RESONATOR": [3, 12, 0, 0],
    "LO-FI": [3, 0, 0, 0],
    "VINYL": [3, 0, 0, 2],
    "ECHO": [9, 0, 0, 0],
    "PING-PONG": [9, 0, 0, 0],
    "TAPE ECHO": [9, 0, 0, 0],
    "PING-PONG II": [3, 9, 0, 0],
    "MAIL ECHO": [9, 0, 0, 0],
    "WIDER": [0, 0, 2, 0],
    "SPONSOR DUCK": [4, 0, 3, 0],
    "LAUGH TRACK": [3, 0, 0, 0],
    "AUTO-TALENT": [12, 3, 0, 0],
    "FIR ECHO": [15, 0, 0, 2],
    "CLOUD": [9, 0, 0, 0],
    "FREQ SHIFT": [0, 0, 0, 2]
  }
  return all_[kind] ?? [0, 0, 0, 0]
end
def alone(what, kind, a, b, c, d, mix)
  song.bpm value=108
  play_on_track(1, what, 0, 1)
  let first_ = example_insert(1, kind)
  let many = choices_of(kind)
  for v in [a, b, c, d] as k
    insert.param track=1 slot=0 setting=first_ + k value=many[k] > 0 ? round(v / 100 * (many[k] - 1)) : v
  end
  insert.mix track=1 slot=0 value=mix
  let p = song.tracks[1].inserts[0].p
  say f"{kind} " + join([p[first_],p[first_+1],p[first_+2],p[first_+3]], ", ") + f", mix {mix}"
end
```

## Dynamics

These effects change the loudness. The bench plays them on drums.

Table: Effects for dynamics

| Effect | Function | Settings |
| --- | --- | --- |
| [COMPRESSOR](ref/ref-inserts.md#compressor) | Turns down what is above the threshold. | THRESHOLD, RATIO, ATTACK, RELEASE |
| [MULTIBAND](ref/ref-inserts.md#multiband) | Compresses the lows, the middle and the highs apart from each other. | THRESHOLD, RATIO, SPEED, SPLIT |
| [LIMITER](ref/ref-inserts.md#limiter) | Keeps every peak below a ceiling. | INPUT, CEILING, RELEASE, LOOK |
| [NOISE GATE](ref/ref-inserts.md#noise-gate) | Silences what is below the threshold. | THRESHOLD, RANGE, ATTACK, RELEASE |
| [TRANSIENT](ref/ref-inserts.md#transient) | Raises or lowers the start and the tail of each hit. | ATTACK, SUSTAIN, SPEED, OUTPUT |
| [DE-ESSER](ref/ref-inserts.md#de-esser) | Turns down the sharp high part of a sound only when it is loud. | FREQ, THRESHOLD, RANGE, LISTEN |

This cell plays them in the order of the table, after one plain bar. Listen to the front of each hit and to the space between hits.

```spl
song.init
in_a_row("drums", ["COMPRESSOR", "MULTIBAND", "LIMITER", "NOISE GATE", "TRANSIENT", "DE-ESSER"])
```

Choose one effect here. The four controls are its settings, in the order of the table.

```spl
let pick1 = choice("pick1", "Effect", ["COMPRESSOR", "MULTIBAND", "LIMITER", "NOISE GATE", "TRANSIENT", "DE-ESSER"], 0)
let a1 = knob("a1", "Setting 1", 0, 100, 85)
let b1 = knob("b1", "Setting 2", 0, 100, 70)
let c1 = knob("c1", "Setting 3", 0, 100, 20)
let d1 = knob("d1", "Setting 4", 0, 100, 40)
let mix1 = knob("mix1", "Mix", 0, 100, 100)
```

```spl scope
song.init
alone("drums", ["COMPRESSOR", "MULTIBAND", "LIMITER", "NOISE GATE", "TRANSIENT", "DE-ESSER"][pick1.value], a1.value, b1.value, c1.value, d1.value, mix1.value)
```

## Distortion

These effects bend the wave and so add new tones. The bench plays them on a bass line.

Table: Effects for distortion

| Effect | Function | Settings |
| --- | --- | --- |
| [DRIVE](ref/ref-inserts.md#drive) | Rounds off the peaks. | DRIVE, TONE, BITE, LEVEL |
| [FUZZ](ref/ref-inserts.md#fuzz) | Clips the sound twice and lowers the middle. | SUSTAIN, TONE, MIDS, LEVEL |
| [DIODE CLIP](ref/ref-inserts.md#diode-clip) | Clips the sound as a pair of diodes does. | DRIVE, TONE, ASYM, LEVEL |
| [CRUSHER](ref/ref-inserts.md#crusher) | Lowers the bits and the sample rate. | BITS, RATE, DRIVE, TONE |
| [EXCITER](ref/ref-inserts.md#exciter) | Makes new high tones from the ones that are there. | FREQ, DRIVE, AMOUNT, COLOUR |
| [LO-FI](ref/ref-inserts.md#lo-fi) | Gives the narrow sound of a telephone, a radio or a megaphone. | MODE, DRIVE, NOISE, TONE |

This cell plays them in the order of the table, after one plain bar. Listen for the added high tones on the long notes.

```spl
song.init
in_a_row("line", ["DRIVE", "FUZZ", "DIODE CLIP", "CRUSHER", "EXCITER", "LO-FI"])
```

Choose one effect here. The four controls are its settings, in the order of the table.

```spl
let pick2 = choice("pick2", "Effect", ["DRIVE", "FUZZ", "DIODE CLIP", "CRUSHER", "EXCITER", "LO-FI"], 0)
let a2 = knob("a2", "Setting 1", 0, 100, 60)
let b2 = knob("b2", "Setting 2", 0, 100, 60)
let c2 = knob("c2", "Setting 3", 0, 100, 50)
let d2 = knob("d2", "Setting 4", 0, 100, 70)
let mix2 = knob("mix2", "Mix", 0, 100, 100)
```

```spl scope
song.init
alone("line", ["DRIVE", "FUZZ", "DIODE CLIP", "CRUSHER", "EXCITER", "LO-FI"][pick2.value], a2.value, b2.value, c2.value, d2.value, mix2.value)
```

## Movement

These effects change the loudness, the side or the tone again and again. The bench plays them on a held chord.

Table: Effects for movement

| Effect | Function | Settings |
| --- | --- | --- |
| [TREMOLO](ref/ref-inserts.md#tremolo) | Moves the loudness or the pitch up and down. | MODE, RATE, DEPTH, SYNC |
| [AUTOPAN](ref/ref-inserts.md#autopan) | Moves the sound from side to side. | RATE, DEPTH, SHAPE, PHASE |
| [WAH](ref/ref-inserts.md#wah) | Moves a narrow filter by hand, by itself or with the loudness. | MODE, POSITION, RANGE, Q |
| [FILTER](ref/ref-inserts.md#filter) | Moves a filter in time with the song. | CUTOFF, RESONANCE, SWEEP, RATE |
| [ROTARY](ref/ref-inserts.md#rotary) | Gives the sound of a turning speaker. | SPEED, DRIVE, SPREAD, BALANCE |
| [FORMANT](ref/ref-inserts.md#formant) | Gives the sound the shape of a vowel. | VOWEL, RESONANCE, SIZE, MOVE |

This cell plays them in the order of the table, after one plain bar. Listen for the speed of each movement.

```spl
song.init
in_a_row("chords", ["TREMOLO", "AUTOPAN", "WAH", "FILTER", "ROTARY", "FORMANT"])
```

Choose one effect here. The four controls are its settings, in the order of the table.

```spl
let pick3 = choice("pick3", "Effect", ["TREMOLO", "AUTOPAN", "WAH", "FILTER", "ROTARY", "FORMANT"], 0)
let a3 = knob("a3", "Setting 1", 0, 100, 60)
let b3 = knob("b3", "Setting 2", 0, 100, 70)
let c3 = knob("c3", "Setting 3", 0, 100, 60)
let d3 = knob("d3", "Setting 4", 0, 100, 60)
let mix3 = knob("mix3", "Mix", 0, 100, 100)
```

```spl scope
song.init
alone("chords", ["TREMOLO", "AUTOPAN", "WAH", "FILTER", "ROTARY", "FORMANT"][pick3.value], a3.value, b3.value, c3.value, d3.value, mix3.value)
```

## Chorus and width

These effects add a copy that is a little late and a little out of tune. The bench plays them on a held chord.

Table: Effects for chorus and width

| Effect | Function | Settings |
| --- | --- | --- |
| [DOUBLER](ref/ref-inserts.md#doubler) | Adds a second performance on the other side. | TIME, DEPTH, SPREAD, TONE |
| [ENSEMBLE](ref/ref-inserts.md#ensemble) | Adds many copies. | RATE, DEPTH, WIDTH, TONE |
| [SPACE](ref/ref-inserts.md#space) | Adds a wide chorus with four settings. | MODE, WIDTH, TONE |
| [BBD](ref/ref-inserts.md#bbd) | Delays the sound with the dark tone of an analogue delay chip. | TIME, DEPTH, RATE, REGEN |
| [FLANGER](ref/ref-inserts.md#flanger) | Slides a copy past the sound. | RATE, DEPTH, FEEDBACK, MANUAL |
| [PHASER](ref/ref-inserts.md#phaser) | Moves several notches through the sound. | RATE, DEPTH, FEEDBACK, STAGES |
| [WIDER](ref/ref-inserts.md#wider) | Widens the image. In mono, the added part disappears. | WIDTH, TIME, MONO, TONE |

This cell plays them in the order of the table, after one plain bar. Listen to the width of the chord.

```spl
song.init
in_a_row("chords", ["DOUBLER", "ENSEMBLE", "SPACE", "BBD", "FLANGER", "PHASER", "WIDER"])
```

Choose one effect here. The four controls are its settings, in the order of the table.

```spl
let pick4 = choice("pick4", "Effect", ["DOUBLER", "ENSEMBLE", "SPACE", "BBD", "FLANGER", "PHASER", "WIDER"], 0)
let a4 = knob("a4", "Setting 1", 0, 100, 50)
let b4 = knob("b4", "Setting 2", 0, 100, 60)
let c4 = knob("c4", "Setting 3", 0, 100, 60)
let d4 = knob("d4", "Setting 4", 0, 100, 50)
let mix4 = knob("mix4", "Mix", 0, 100, 100)
```

```spl scope
song.init
alone("chords", ["DOUBLER", "ENSEMBLE", "SPACE", "BBD", "FLANGER", "PHASER", "WIDER"][pick4.value], a4.value, b4.value, c4.value, d4.value, mix4.value)
```

## Echo

These effects repeat the sound. Their times are note values, so they follow the tempo. The bench plays them on a short chord.

An echo keeps the tempo that is written. A player who waits at the end of a phrase does not slow it down, because the pitch of the repeats would bend. When the tempo of the song changes, the repeats move to their new times and keep their pitch. TAPE ECHO is the exception: its motor runs up or down to the new time, and the pitch goes with it.

Table: Effects for echo

| Effect | Function | Settings |
| --- | --- | --- |
| [ECHO](ref/ref-inserts.md#echo) | Repeats the sound, each time softer. | TIME, FEEDBACK, TONE, WOW |
| [PING-PONG](ref/ref-inserts.md#ping-pong) | Repeats the sound on alternate sides. | TIME, FEEDBACK, TONE, SPREAD |
| [TAPE ECHO](ref/ref-inserts.md#tape-echo) | Repeats the sound, each time darker, with an unsteady pitch. | TIME, FEEDBACK, TONE, WOW |
| [FIR ECHO](ref/ref-inserts.md#fir-echo) | Repeats the sound through the digital filter of a game console. | DELAY, FEEDBACK, LEVEL, INVERT |
| [CLOUD](ref/ref-inserts.md#cloud) | Blurs each repeat more than the last. | TIME, FEEDBACK, DIFFUSE, MOD |
| [PING-PONG II](ref/ref-inserts.md#ping-pong-ii) | Repeats the sound faster and faster, as a ball that comes to rest. | BALL, TIME, DECAY, SPREAD |
| [MAIL ECHO](ref/ref-inserts.md#mail-echo) | Repeats the sound in a changed order, and leaves some repeats out. | TIME, FEEDBACK, LOST, TONE |

This cell plays them in the order of the table, after one plain bar. Listen to the time between the repeats.

```spl
song.init
in_a_row("stab", ["ECHO", "PING-PONG", "TAPE ECHO", "FIR ECHO", "CLOUD", "PING-PONG II", "MAIL ECHO"])
```

Choose one effect here. The four controls are its settings, in the order of the table.

```spl
let pick5 = choice("pick5", "Effect", ["ECHO", "PING-PONG", "TAPE ECHO", "FIR ECHO", "CLOUD", "PING-PONG II", "MAIL ECHO"], 0)
let a5 = knob("a5", "Setting 1", 0, 100, 40)
let b5 = knob("b5", "Setting 2", 0, 100, 55)
let c5 = knob("c5", "Setting 3", 0, 100, 60)
let d5 = knob("d5", "Setting 4", 0, 100, 60)
let mix5 = knob("mix5", "Mix", 0, 100, 60)
```

```spl scope
song.init
alone("stab", ["ECHO", "PING-PONG", "TAPE ECHO", "FIR ECHO", "CLOUD", "PING-PONG II", "MAIL ECHO"][pick5.value], a5.value, b5.value, c5.value, d5.value, mix5.value)
```

## Reverb

A reverb is so many echoes that you hear a space. In [Verblab](verblab.md) choose a space under **Path**. The table gives the original controls.

Table: Effects for reverb

| Effect | Function | Settings |
| --- | --- | --- |
| [ROOM](ref/ref-inserts.md#room) | Gives a small space. | SIZE, DAMPING, EARLY, WIDTH |
| [HALL](ref/ref-inserts.md#hall) | Gives a large space. | SIZE, PRE-DELAY, DAMPING, WIDTH |
| [HALL 16](ref/ref-inserts.md#hall-16) | Gives a large and even space, with separate lows and highs. | SIZE, TIME, LOW, HIGH |
| [PLATE](ref/ref-inserts.md#plate) | Gives the dense sound of a metal plate. | DECAY, DAMPING, PRE-DELAY, WIDTH |
| [TANK](ref/ref-inserts.md#tank) | Gives a larger plate. | DECAY, DAMPING, SIZE, PRE-DELAY |
| [SPRING](ref/ref-inserts.md#spring) | Gives the sound of springs in a box. | TANKS, LENGTH, DRIP, BOING |
| [GATED](ref/ref-inserts.md#gated) | Cuts a reverb off after a short time. | GATE TIME, DENSITY, DAMPING, WIDTH |

This cell plays them in the order of the table, after one plain bar. Listen to the length and the brightness of the tail.

```spl
song.init
in_a_row("stab", ["ROOM", "HALL", "HALL 16", "PLATE", "TANK", "SPRING", "GATED"])
```

Choose one effect here. The four controls are its settings, in the order of the table.

```spl
let pick6 = choice("pick6", "Effect", ["ROOM", "HALL", "HALL 16", "PLATE", "TANK", "SPRING", "GATED"], 0)
let a6 = knob("a6", "Setting 1", 0, 100, 70)
let b6 = knob("b6", "Setting 2", 0, 100, 40)
let c6 = knob("c6", "Setting 3", 0, 100, 50)
let d6 = knob("d6", "Setting 4", 0, 100, 80)
let mix6 = knob("mix6", "Mix", 0, 100, 60)
```

```spl scope
song.init
alone("stab", ["ROOM", "HALL", "HALL 16", "PLATE", "TANK", "SPRING", "GATED"][pick6.value], a6.value, b6.value, c6.value, d6.value, mix6.value)
```

## Special reverb

These effects make spaces that do not exist, or take the sound apart. The bench plays them on a short chord.

Table: Effects for special reverb

| Effect | Function | Settings |
| --- | --- | --- |
| [SHIMMER](ref/ref-inserts.md#shimmer) | Raises the tail by octaves. | SIZE, SHIMMER, DAMPING, WIDTH |
| [REVERSE](ref/ref-inserts.md#reverse) | Plays the tail before the sound fades. | TIME, DENSITY, DAMPING, WIDTH |
| [SHOEBOX](ref/ref-inserts.md#shoebox) | Gives a tail that swells. | SIZE, SWELL, RISE, DAMPING |
| [CONVOLVER](ref/ref-inserts.md#convolver) | Gives the sound of a recorded space, or of any sample. | PRE-DELAY, DECAY, LOW CUT, HIGH CUT |
| [GRANULAR](ref/ref-inserts.md#granular) | Plays the last few seconds in small pieces. | POSITION, SIZE, DENSITY, PITCH |

This cell plays them in the order of the table, after one plain bar. Listen to the tail after the chord ends.

```spl
song.init
in_a_row("stab", ["SHIMMER", "REVERSE", "SHOEBOX", "CONVOLVER", "GRANULAR"])
```

Choose one effect here. The four controls are its settings, in the order of the table.

```spl
let pick7 = choice("pick7", "Effect", ["SHIMMER", "REVERSE", "SHOEBOX", "CONVOLVER", "GRANULAR"], 0)
let a7 = knob("a7", "Setting 1", 0, 100, 70)
let b7 = knob("b7", "Setting 2", 0, 100, 60)
let c7 = knob("c7", "Setting 3", 0, 100, 40)
let d7 = knob("d7", "Setting 4", 0, 100, 80)
let mix7 = knob("mix7", "Mix", 0, 100, 60)
```

```spl scope
song.init
alone("stab", ["SHIMMER", "REVERSE", "SHOEBOX", "CONVOLVER", "GRANULAR"][pick7.value], a7.value, b7.value, c7.value, d7.value, mix7.value)
```

## Pitch and harmony

These effects add or change pitches. The bench plays them on a bass line.

Table: Effects for pitch and harmony

| Effect | Function | Settings |
| --- | --- | --- |
| [HARMONIZER](ref/ref-inserts.md#harmonizer) | Adds a second note at an interval. | INTERVAL, MODE, DETUNE, SPREAD |
| [RING MOD](ref/ref-inserts.md#ring-mod) | Multiplies the sound by a tone. | MODE, FREQ, DRIFT, SHAPE |
| [FREQ SHIFT](ref/ref-inserts.md#freq-shift) | Moves every part of the sound by the same number of hertz. | SHIFT, FEEDBACK, SPREAD, CARRIER |
| [RESONATOR](ref/ref-inserts.md#resonator) | Adds tuned strings that ring with the sound. | MODE, NOTE, FEEDBACK, DAMPING |
| [AUTO-TALENT](ref/ref-inserts.md#auto-talent) | Follows the newest note played on the track. | KEY, SCALE, RETUNE, AMOUNT |
| [PITCH FIX](pitch-fix.md) | Listens to one voice and tunes it. | KEY, SCALE, FOLLOW, SPEED, STRENGTH, EASE, FORMANT, SINGING NOW |

This cell plays them in the order of the table, after one plain bar. Listen to the pitch and not to the tone.

```spl
song.init
in_a_row("line", ["HARMONIZER", "RING MOD", "FREQ SHIFT", "RESONATOR", "AUTO-TALENT"])
```

Choose one effect here. The four controls are its settings, in the order of the table.

```spl
let pick8 = choice("pick8", "Effect", ["HARMONIZER", "RING MOD", "FREQ SHIFT", "RESONATOR", "AUTO-TALENT"], 0)
let a8 = knob("a8", "Setting 1", 0, 100, 60)
let b8 = knob("b8", "Setting 2", 0, 100, 50)
let c8 = knob("c8", "Setting 3", 0, 100, 50)
let d8 = knob("d8", "Setting 4", 0, 100, 60)
let mix8 = knob("mix8", "Mix", 0, 100, 100)
```

```spl scope
song.init
alone("line", ["HARMONIZER", "RING MOD", "FREQ SHIFT", "RESONATOR", "AUTO-TALENT"][pick8.value], a8.value, b8.value, c8.value, d8.value, mix8.value)
```

## Rhythm

These effects cut the sound in time with the song. The bench plays them on a held chord.

Table: Effects for rhythm

| Effect | Function | Settings |
| --- | --- | --- |
| [TRANCE GATE](ref/ref-inserts.md#trance-gate) | Opens and closes the sound in a pattern of 16 steps. | RATE, DEPTH, SMOOTH, SWING |
| [CHOPPER](ref/ref-inserts.md#chopper) | Repeats, reverses or drops slices of the sound. | SLICE, CHANCE, REVERSE, PITCH DOWN |
| [SPONSOR DUCK](ref/ref-inserts.md#sponsor-duck) | Lowers the sound for a short time every few bars. | EVERY, DEPTH, LENGTH, FADE |

This cell plays them in the order of the table, after one plain bar. Listen to the rhythm that the held chord gets.

```spl
song.init
in_a_row("chords", ["TRANCE GATE", "CHOPPER", "SPONSOR DUCK"])
```

Choose one effect here. The four controls are its settings, in the order of the table.

```spl
let pick9 = choice("pick9", "Effect", ["TRANCE GATE", "CHOPPER", "SPONSOR DUCK"], 0)
let a9 = knob("a9", "Setting 1", 0, 100, 60)
let b9 = knob("b9", "Setting 2", 0, 100, 80)
let c9 = knob("c9", "Setting 3", 0, 100, 30)
let d9 = knob("d9", "Setting 4", 0, 100, 40)
let mix9 = knob("mix9", "Mix", 0, 100, 100)
```

```spl scope
song.init
alone("chords", ["TRANCE GATE", "CHOPPER", "SPONSOR DUCK"][pick9.value], a9.value, b9.value, c9.value, d9.value, mix9.value)
```

## Age and wear

These effects add the faults of old equipment. The bench plays them on a held chord. [Ageing](aging.md) uses them at length.

Table: Effects for age and wear

| Effect | Function | Settings |
| --- | --- | --- |
| [TAPE](ref/ref-inserts.md#tape) | Adds drive, an unsteady speed and hiss. | DRIVE, WOW, HISS, STOP |
| [VINYL](ref/ref-inserts.md#vinyl) | Adds crackle and the slow pitch change of a bent record. | SPEED, WEAR, WARP, STOP |
| [VHS](ref/ref-inserts.md#vhs) | Adds the faults of a video tape. | TRACKING, TICKS, DROPOUTS, TONE |
| [LAUGH TRACK](ref/ref-inserts.md#laugh-track) | Adds the sound of an audience on some downbeats. | ON, CROWD, CHANCE, LEVEL |

This cell plays them in the order of the table, after one plain bar. Listen for the noise under the chord and the movement of its pitch.

```spl
song.init
in_a_row("chords", ["TAPE", "VINYL", "VHS", "LAUGH TRACK"])
```

Choose one effect here. The four controls are its settings, in the order of the table.

```spl
let pick10 = choice("pick10", "Effect", ["TAPE", "VINYL", "VHS", "LAUGH TRACK"], 0)
let a10 = knob("a10", "Setting 1", 0, 100, 60)
let b10 = knob("b10", "Setting 2", 0, 100, 60)
let c10 = knob("c10", "Setting 3", 0, 100, 60)
let d10 = knob("d10", "Setting 4", 0, 100, 30)
let mix10 = knob("mix10", "Mix", 0, 100, 100)
```

```spl scope
song.init
alone("chords", ["TAPE", "VINYL", "VHS", "LAUGH TRACK"][pick10.value], a10.value, b10.value, c10.value, d10.value, mix10.value)
```

## The vocoder

[VOCODER](ref/ref-inserts.md#vocoder) needs a second track. It splits that track into 16 bands, measures how loud each one is, and gives its own track the same shape. The two settings used here are the release and the level of the sharp consonants.

The cell plays chords that take the shape of a drum pattern or of a singer. Listen for the words in the chords.

```spl
let mouth = choice("mouth", "Shaped by", ["DRUMS", "A SINGER"], 1)
let hold_ = slider("hold_", "Release", 0, 100, 25)
let teeth = slider("teeth", "Sibilance", 0, 100, 50)
```

```spl
song.init
song.bpm value=92
song.key value=0
song.scale value="MINOR"
if mouth.value == 0
  play_on_track(0, "drums", 0, 1)
else
  singer(6, "SINGER", 1, 80, 0, [0, 0, 0])
  pattern.length value=32
  sing(line([[0, 60, 4], [4, 60, 4], [8, 63, 6], [14, 62, 2], [16, 60, 12]], 104), "sing it through a wire")
end
setup(3, 0, "CHORDS", 84, [0, 0, 30])
preset.load for="patch" name="Poly synth" track=3
pattern.length value=32
note.add notes=[[0, "C3", 16], [0, "C4", 16, 90], [0, "D#4", 16, 90], [0, "G4", 16, 90], [0, "C5", 16, 90], [16, "G#2", 16], [16, "G#3", 16, 90], [16, "C4", 16, 90], [16, "D#4", 16, 90], [16, "G#4", 16, 90]]
insert.add track=3 type="VOCODER"
insert.key track=3 slot=0 value=mouth.value == 0 ? 1 : 7
insert.param track=3 slot=0 setting=0 value=hold_.value
insert.param track=3 slot=0 setting=1 value=teeth.value
if mouth.value == 1
  track.level track=6 value=20
end
```

## Order in practice

This cell puts three effects on a drum pattern. Turn the switch to put the reverb first, and listen to the end of each hit.

```spl
let turn_round = toggle("turn_round", "The room first", false)
let grit_ = slider("grit_", "Drive", 0, 100, 70)
```

```spl
song.init
song.bpm value=108
play_on_track(1, "drums", 0, 1)
let chain = turn_round.value ? ["PLATE", "FUZZ", "COMPRESSOR"] : ["FUZZ", "COMPRESSOR", "PLATE"]
for kind in chain as i
  insert.add track=1 type=kind
  if kind == "FUZZ"
    insert.param track=1 slot=i setting=0 value=grit_.value
  end
  if kind == "PLATE"
    insert.mix track=1 slot=i value=45
  end
end
say join(chain, ", then ")
```

## In SPL

The cell loads one of the effects of the shelf **Effects** into the first place of a track. [The presets library](ref/lib-presets.md) and [the Library](library.md) describe others.

```spl alone
track.select track=2
insert.add track=2 type="TRANCE GATE"
preset.load for="insert" name="Gallop gate" track=2 slot=0
say f"{song.tracks[2].inserts[0].type} with a preset"
```

Table: Commands for inserts

| Command | Function |
| --- | --- |
| [`insert.add`](ref/cmd-insert.md#insert-add) | Adds an effect after the ones that are there. |
| [`insert.param`](ref/cmd-insert.md#insert-param) | Changes one setting. |
| [`insert.mix`](ref/cmd-insert.md#insert-mix) | Sets how much of the effect is heard. |
| [`insert.bypass`](ref/cmd-insert.md#insert-bypass) | Turns the effect off, or on again. |
| [`insert.move`](ref/cmd-insert.md#insert-move) | Moves the effect to another place or track. |
| [`insert.copy`](ref/cmd-insert.md#insert-copy) | Copies the effect. |
| [`insert.key`](ref/cmd-insert.md#insert-key) | Sets the track that the effect listens to. |
| [`insert.remove`](ref/cmd-insert.md#insert-remove) | Removes the effect. |

## Notes

- A song can have [a budget for its effects](limits.md#what-a-song-may-use). A new song has none. With a budget, an effect that does not fit passes its sound through unchanged.
- [Freqlab](freqlab.md) shapes individual notes. [Delaylab](delaylab.md) places repeats on the beat. [Verblab](verblab.md) puts them in a room.
- [Filterlab](filterlab.md) puts two filters on a track. [Fuzzlab](fuzzlab.md) bends a sound in bands.
- [USER](ref/ref-inserts.md#user) runs an effect that you [wrote in SPL](effects.md).
- [AMP](ref/ref-inserts.md#amp) models a guitar amplifier, and makes the track mono.

## Related topics

- [Mixing](mixing.md) describes the sends, the buses and the side chain.
- [Writing an effect](effects.md) makes an effect that is not here.
- [The effect types](ref/ref-inserts.md) has every setting of every insert.
- [Commands for inserts](ref/cmd-insert.md) lists the commands with their arguments.
- [Ageing](aging.md) uses the effects for wear.
