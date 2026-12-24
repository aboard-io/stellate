# Mixing

<!-- guide -->

Mixing sets how loud each track is, where it sits between the left and right speakers, and which effects it goes through. The Studio mixes in three rows of the timeline: the buses, the shared effects and the final mix.

## Purpose

Mix when the parts of a song are written, or as you add them. A mix gives each part a place of its own in level, in pitch and in space.

To choose effects for one track, see [the effects rack](effects-rack.md). To change the sound of an instrument itself, see [sound](sound.md). To make a control move during the song, see [automation](automation.md).

## The path of the sound

The sound of a track goes through these stages in this order:

- Its inserts, up to three effects one after another.
- Its equaliser.
- Its volume, pan and width.
- Its three sends, which copy the sound to the shared effects.
- Its output: a bus, or the master.

The master adds the buses and the shared effects. Then it goes through its own equaliser, tape, compressor and limiter to the output.

## The final mix row

![The final mix: 1 the output menu, 2 the switches and buttons of a strip, 3 the volume, 4 the pan and width, 5 the sends, 6 the automation buttons, 7 the strip of a shared effect, 8 the scope, 9 the master equaliser, 10 the console, 11 the compressor and limiter, 12 the output, 13 the lanes of the master, 14 the button for the full strips](img/mixing-final.png)

[Open the final mix](#/row/final) to fill the page with it. Click **ALL** to see every control of the strips. The button then says **TRIM**.

Table: Controls of a track strip

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MST** | Menu | Master | Adds an insert, chooses the output, sets the equaliser, or bypasses and removes an insert. |
| **M** | ON, OFF | OFF | Silences the track. |
| **S** | ON, OFF | OFF | Silences every track that has no **S**. |
| **ST**, **MN** | ST, MN | ST | Plays the track in stereo, or the same in both speakers. |
| Phase | ON, OFF | OFF | Turns the wave of the track upside down. |
| **EQ** | ON, OFF | ON | Turns the equaliser of the track on or off. |
| **SND** | Button | None | Shows the sound and the mix of the track in its own row. |
| **VOL** | 0 to 100 | 80 | Sets the volume. |
| **PAN** | −100 to 100 | 0 | Places the track from left to right. |
| **WID** | 0 to 200% | 100% | Narrows or widens the stereo image. |
| Three sends | 0 to 100 | 0 | Sends a copy to each shared effect. Each one has the name of its effect. |
| **A:V**, **A:P**, **A:W**, **A:S** | Button | None | Adds [an automation lane](automation.md) for the volume, the pan, the width or the first send. |

After the tracks come the buses, and then the shared effects with **RET** and **FEED**. The buttons **A:RET** and **A:FD** add their lanes.

Table: Controls at the head of the row

| Control | Function |
| --- | --- |
| **MIX** | Opens a menu that balances the levels, sets the equalisers, adds a bus or opens the [routing window](#the-routing-window). |
| **A-EQ** | Sets the equaliser of every track from its sound. |
| **ALL**, **TRIM** | Shows every control of the strips, or only the volume. |
| **OUT** | Sets the output level, 0 to 100%. |

## Setting levels

To balance a song:

1. Open [the final mix](#/row/final).
2. Choose **MIX > Balance the mix**.
   STELLATE plays the song to itself, without a sound, for 10 to 20 seconds. You can go on working.
   The levels and equalisers of the tracks change, and so does **GAIN** on the master. The loudness becomes that of most music services.
3. Click **PLAY**.
4. Raise **VOL** on the track that matters most, and lower the ones that cover it.
   The meter of each strip shows its level.
5. Click **S** on one track to hear it alone.
   The others are silent until you click **S** again.

The balance comes from how loud each track really is. A singer is put in front, and a lead when nobody sings.

> **Tip:** Keep the kick drum and the bass in the middle. Low notes give little sense of direction, and small speakers play them better when both sides agree.

## Using the equaliser

The equaliser of a track is in its [Sound & Mix](#/track/2?rows=2.sound) view. A line shows how much each frequency is raised or lowered. It has six points.

Table: Points of the equaliser

| Point | Range | Default | Function |
| --- | --- | --- | --- |
| Red, low cut | 20 to 500 Hz | OFF | Removes everything below the frequency. |
| Yellow, low | 20 to 500 Hz, −15 to 15 dB | 100 Hz, 0 dB | Raises or lowers the low notes. |
| Green, middle | 200 to 8000 Hz, −15 to 15 dB, Q 0.3 to 6 | 1000 Hz, 0 dB, Q 1 | Raises or lowers a band around the frequency. |
| Orange, upper | 200 to 8000 Hz, −15 to 15 dB, Q 0.3 to 6 | 3000 Hz, 0 dB, Q 1 | Raises or lowers a second band. |
| Blue, high | 1500 to 16000 Hz, −15 to 15 dB | 8000 Hz, 0 dB | Raises or lowers the high notes. |
| Violet, high cut | 2000 to 20000 Hz | OFF | Removes everything above the frequency. |

To make room for the bass in another track:

1. Open the Sound & Mix view of the track.
2. Drag the red point to the right, to about 100 Hz.
   The line falls at its left end.
3. Drag the green point down.
   A dip appears in the line.
4. Turn the mouse wheel over the graph to make the dip wider or narrower.
5. Click **EQ ON** to compare.
   The button changes to **EQ OFF** and the track plays without the equaliser.

Double-click a point to reset it. **FLAT** resets all four.

## Sharing an effect between tracks

The **FX** row holds three effects that every track can use. A send is a copy of a track that goes to one of them. Use a send for a room or an echo, so that several tracks share one space.

To put two tracks in one room:

1. Open [the effects row](#/row/fx).
2. Click the name of the third effect and choose **HALL**.
   The controls of the hall appear under its picture.
3. Click **EXIT ZOOM**.
4. Raise **HALL** on the strips of both tracks in the final mix.
   Both tracks sound in the same room.
5. Lower **RET** on the effect if there is too much of it.

Table: Controls of a shared effect

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| Name | [The effects](ref/ref-effects.md) | None | Chooses the effect. |
| **SYNC** | ON, OFF | From the effect | Follows the tempo of the song, or keeps its own time. Only some effects have it. |
| **RET** | 0 to 100% | 70% | Sets the level of the effect in the mix. |
| **FEED** | 0 to 100% | 0% | Sends the effect on into the next one. |
| **DIV** | A note value | 1/8 DOT | Sets the time of an effect that follows the tempo. |
| Others | 0 to 100 | From the effect | Sets the effect. [The list](ref/ref-effects.md) describes them. |

The card shows [a picture of what the effect does](pictures.md#the-picture-on-an-effect). Drag the square in it to move two controls at once.

## Grouping tracks on a bus

A bus adds several tracks and gives them one level, one pan, three sends and up to three effects.

![The buses: 1 the name of a bus and its number of tracks, 2 its output, 3 the level, 4 the sends, 5 the feedback, 6 an insert, 7 the menu for another insert](img/mixing-buses.png)

To group the drums, the bass and the rest:

1. Open [the buses](#/row/buses).
2. Click **STUDIO**.
   Three buses appear, **DRUMS**, **BASS** and **MUSIC**, each with an effect. Every track now plays through one of them.
3. Drag **LVL** on **MUSIC**.
   All its tracks become softer or louder together.

**STUDIO** is there only when the song has no bus. To make one bus yourself, click **BUS**. Then choose the bus as the output in the **MST** menu of each track. A song has up to four buses.

Table: Controls of a bus

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| Output | Master, or a later bus | Master | Chooses where the bus plays to. |
| **M**, **S** | ON, OFF | OFF | Silences the bus, or the other ones. |
| **LVL** | 0 to 100 | 80 | Sets the level. |
| **PAN** | −100 to 100 | 0 | Places the bus from left to right. |
| Three sends | 0 to 100 | 0 | Sends a copy to each shared effect. |
| **FB** | 0 to 100 | 0 | Returns the output of the bus to its own input. |
| **ADD EFFECT** | Menu | None | Adds an insert, up to three. |
| **FX MIX** | 0 to 100% | 100% | Sets how much of an insert is heard. |
| Cross | Button | None | Removes the bus, or the insert that it stands on. |

> **Warning:** Raise **FB** slowly. A high value keeps the sound of the bus going round and distorts it. A limiter inside the loop holds the level.

### Giving a part of a rack its own bus

A [modular rack](racks.md#sending-parts-of-a-rack-to-the-mixer) can send up to four of its sounds to a bus each, such as the kick, the snare and the hats of one drum rack. Each then has the level, equaliser, effects and sends of its bus.

## Playing one instrument from several tracks

A piano has one set of strings, one soundboard and one pedal, whichever hand plays. The hands can be on separate tracks and still share one piano.

To play the left hand on the piano of the right hand:

1. On the track of the left hand, click **Sound & Mix**.
2. Click **PLAYS INTO**.
3. Click the track with the piano.
   The head of the left hand's track shows the name of that track in place of its volume.

To give the track its own sound again, click **ITS OWN**.

What each track keeps, and what they share:

- Each track keeps its own notes, swing, velocities, mangles, **M** and **S**.
- The sound, volume, pan, equaliser, effects and output are those of the instrument's track. An automation lane that changes them works on that track only.
- The voices are those of the instrument. The other track uses none.
- When two hands hold one key, it stays down until both let go.
- The sustain, sostenuto and soft pedals are shared. A pedal lane on either track holds the notes of both.
- **M** on the instrument's track silences its own notes only. The other hand plays on.
- An exported stem of the instrument has all the hands in it.

Only a track that plays its own instrument can be played into, so tracks cannot form a chain or a loop. Notes play into notes, and drums into drums. An audio track has no instrument to share. If the instrument's track is removed, the others play their own sounds.

## The routing window

The routing window shows where every sound goes. Choose **SONG > Routing**, or **MIX > Routing** in the final mix.

Table: Parts of the routing window

| Part | Function |
| --- | --- |
| Where each track goes | Has a row for each track, with a button for the mix and one for each bus. If the song has no bus, **BUS** adds one. |
| Send effects, in the order they run | Shows the three shared effects. The arrows move an effect earlier or later. |
| Effects that can listen to another track | Lists each **COMPRESSOR**, **NOISE GATE** and **VOCODER** of the song, and each effect written in SPL. The menu chooses the track that the effect listens to. |

## Lowering one track when another plays

A side chain is a second input of a compressor. The compressor then turns its own track down whenever the other track plays. The usual case is a pad that makes room for a kick drum.

To make the drums push a pad down:

1. Open the Sound & Mix view of the pad.
2. Click **INSERT 1** and choose **Dynamics > COMPRESSOR**.
   A card with the compressor appears.
3. Choose **SONG > Routing**.
4. Click **ITS OWN SOUND** beside the compressor of the pad, and choose the track of the drums.
   The button shows the name of that track.
5. Close the window with the cross.
6. Raise **RATIO** and lower **THRESHOLD** on the card.
   The pad drops each time the drums play.

## Finishing on the master

Table: Controls of the master

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MASTER EQ** | The points of the track equaliser | Flat | Changes the tone of the whole song. |
| **CONSOLE** | ON, OFF | ON | Adds the colour of a mixing desk. |
| **DRIVE** | 0 to 100% | 0% | Sets how hard the desk is driven. |
| **TAPE** | 0 to 100% | 0% | Adds the rounding of tape. |
| **MONO** | ON, OFF | ON | Plays everything below **XOVER** the same in both speakers. |
| **XOVER** | 40 to 300 Hz | 120 Hz | Sets the frequency for **MONO**. |
| **COMP** | ON, OFF | ON | Turns the master compressor on or off. |
| **GLUE** | 0 to 100% | 0% | Sets how much it compresses. |
| **GAIN** | −24 to 24 dB | 0 dB | Sets the level into the limiter. |
| **LIMIT** | ON, OFF | ON | Keeps the peaks below **CEIL**. |
| **CEIL** | −12 to 0 dB | −1 dB | Sets the highest level that comes out. |
| **DITH** | ON, OFF | ON | Adds a very soft noise that hides the steps of a low bit depth. |
| **BITS** | 4 to 16 | 16 | Sets the bit depth. |
| **OUTPUT** | 0 to 100% | 85% | Sets the level after everything. |
| **A:OUT**, **A:GLUE**, **A:TAPE**, **A:DRV** | Button | None | Adds an automation lane for the control. |
| **RST** | Button | None | Resets the master. |

The scope shows the output. **DUAL** draws two traces, **WAVE** the wave, **SPEC** the spectrum and **X-Y** the stereo image. **HOLD** stops the picture, and **MAX** makes it larger. The strip **AUTOMATE** under the mix adds lanes for the output, **GLUE** and **TAPE**.

To make a song louder:

1. Click **PLAY** at the loudest section.
2. Raise **GAIN** by 1 dB at a time.
   The song becomes louder, and its peaks become flatter.
3. Lower **GAIN** again when the kick drum loses its attack.
4. Raise **GLUE** a little if the parts seem apart from each other.

## In SPL

These cells mix one loop, a step at a time. The first cell writes it with every track at the same level.

```spl
use "songs"
use "widgets"
song.init
song.name value="MIX ME"
song.bpm value=108
song.key value=9
song.scale value="MINOR"
drums(0, "DRUMS", "Club kit", 80, [0, 0, 0])
beat("BEAT", {K: "x...x...x...x...", S: "....x.......x..x", H: "x.x.x.x.x.x.x.x.", O: "......x.......x."}, 104, 70, 118, 0)
setup(1, 1, "BASS", 80, [0, 0, 0])
preset.load for="patch" name="Square bass" t=1
phrase.put t=1 bar=1 bars=2 text="a1@2 a1@2 a2@2 a1@2 ~@2 a1@2 c2@2 e2@2 | f1@2 f1@2 f2@2 f1@2 ~@2 f1@2 g1@2 g1@2"
setup(2, 0, "KEYS", 80, [0, 0, 0])
preset.load for="patch" name="Tine piano, FM" t=2
phrase.put t=2 bar=1 bars=2 text="[a3,c4,e4]@6 [a3,c4,e4]@4 ~@6 | [a3,c4,f4]@6 [g3,b3,d4]@4 ~@6"
setup(3, 0, "PAD", 80, [0, 0, 0])
preset.load for="patch" name="Warm pad, sampled" t=3
phrase.put t=3 bar=1 bars=2 text="[e4,a4,c5]@16 | [f4,a4,c5]@8 [d4,g4,b4]@8"
setup(5, 0, "LEAD", 80, [0, 0, 0])
preset.load for="patch" name="Square lead" t=5
phrase.put t=5 bar=1 bars=2 text="~@4 e5@2 d5@2 c5@4 a4@4 | ~@4 c5@2 d5@2 e5@6 ~@2"
```

These controls set the levels, and how far the keys and the lead sit from the middle.

```spl
let drums_ = slider("drums", "Drums", 0, 100, 74)
let bass_ = slider("bass", "Bass", 0, 100, 60)
let keys_ = slider("keys", "Keys", 0, 100, 52)
let pad_ = slider("pad", "Pad", 0, 100, 34)
let lead_ = slider("lead", "Lead", 0, 100, 56)
let wide = knob("wide", "How far apart", 0, 100, 40)
```

```spl
track.level t=0 value=drums_.value
track.level t=1 value=bass_.value
track.level t=2 value=keys_.value
track.level t=3 value=pad_.value
track.level t=5 value=lead_.value
track.pan t=2 value=0 - wide.value
track.pan t=5 value=round(wide.value / 2)
```

The next controls set three sends. The cell after them loads the shared effects. Listen for the echo on the lead and the hall on everything but the bass.

```spl
preset.load for="fx" slot=0 name="Eighth ping-pong"
preset.load for="fx" slot=1 name="Ensemble chorus"
preset.load for="fx" slot=2 name="Big hall"
let echo_ = slider("echo", "Lead to the echo", 0, 100, 40)
let wash = slider("wash", "Pad to the ensemble", 0, 100, 55)
let hall_ = slider("hall", "Everything to the hall", 0, 100, 24)
```

```spl
track.send t=5 k=0 value=echo_.value
track.send t=3 k=1 value=wash.value
for t in [0, 2, 3, 5] as i
  track.send t=t k=2 value=round(hall_.value * [0.3, 1, 1.4, 1][i])
end
```

Here a compressor on the pad and one on the bass listen to the drums. Listen for the pad between the kicks.

`insert.key` names the track to listen to, counted from 1, and 0 means none. `insert.param` counts the settings from 0: 0 is the threshold, 1 the ratio, 2 the attack and 3 the release.

```spl
let duck = slider("duck", "How much the drums push the pad down", 0, 100, 75)
let back = slider("back", "How slowly it comes back", 0, 100, 45)
```

```spl
insert.add t=3 type="COMPRESSOR"
insert.key t=3 slot=0 value=1
insert.param t=3 slot=0 k=0 value=duck.value
insert.param t=3 slot=0 k=1 value=90
insert.param t=3 slot=0 k=2 value=5
insert.param t=3 slot=0 k=3 value=back.value
insert.add t=1 type="COMPRESSOR"
insert.key t=1 slot=0 value=1
insert.param t=1 slot=0 k=0 value=round(duck.value * 0.7)
say song.tracks[3].inserts[0]
```

The bands of the equaliser are flat at 64. A lower number takes away, and a higher one adds.

```spl
let cut_ = slider("cut", "Low cut on keys, pad and lead", 0, 127, 50)
let mud = slider("mud", "Middle of the keys", 0, 127, 46)
let air = slider("air", "Top of the drums", 0, 127, 78)
```

```spl
for t in [2, 3, 5]
  track.eqCut t=t value=cut_.value
end
track.eq t=2 band="mid" value=mud.value
track.eq t=0 band="high" value=air.value
```

This cell groups the keys and the pad on a bus, and puts a tape effect on it.

```spl
let glue_ = slider("glue", "Level of the bus", 0, 100, 80)
group.add
group.rename g=0 value="MUSIC"
track.out t=2 value=1
track.out t=3 value=1
insert.add g=0 type="TAPE"
insert.param g=0 slot=0 k=0 value=55
group.level g=0 value=glue_.value
say song.groups[0].name + " has " + len(song.groups[0].inserts) + " insert"
```

The master comes last. Raise the first control and listen to the attack of the kick drum.

```spl
let loud = slider("loud", "Drive into the limiter, dB", 0, 12, 3)
let tape_ = slider("tape", "Tape", 0, 100, 20)
let hold = slider("hold", "Glue", 0, 100, 35)
mix.gain value=loud.value
mix.tape value=tape_.value
mix.glue value=hold.value
```

[`mix.smart`](ref/cmd-mix.md#mix-smart) sets the levels, the equalisers and the dynamics of every track. This cell compares its result with your levels.

```spl
let mine = []
for t in song.tracks as i
  push(mine, t.level)
  track.level t=i value=80
end
mix.smart
for i in [0, 1, 2, 3, 5]
  say song.tracks[i].name + ": you had " + mine[i] + ", it says " + round(song.tracks[i].level)
end
```

## Notes

- A track that plays to a bus keeps its own sends to the shared effects.
- **FEED** passes a shared effect on to the next one. The [routing window](#the-routing-window) shows the order.
- A song has up to sixteen tracks and four buses. [The limits of the song](limits.md#what-a-song-may-use) can also set a budget for its effects.
- A track whose output is a bus that does not exist plays to the master. Add the bus before you choose it.
- [Commands for inserts](ref/cmd-insert.md) and [`mix.smartUndo`](ref/cmd-mix.md#mix-smartundo) work in scripts only.

## Related topics

- [The effects rack](effects-rack.md) plays the effects that a track can have as inserts.
- [Automation](automation.md) moves the controls of the mix while the song plays.
- [Export](exporting.md) writes the finished mix to a file.
- [The effect types](ref/ref-inserts.md) and [the shared effects](ref/ref-effects.md) list every setting.
- [Commands for the mix](ref/cmd-mix.md) has the commands of the master and the shared effects.
