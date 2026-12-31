# Mixing

<!-- guide -->

Mixing sets how loud each track is, where it sits between the left and right speakers, and which effects it goes through. The tab **Mix** has a strip for each track, for each bus and for the whole song. The **Console** in its menu holds the desk and the last stage.

## Purpose

Mix when the parts of a song are written, or as you add them. A mix gives each part a place of its own in level, in pitch and in space.

To choose effects for one track, see [the effects of a track](effects-rack.md). To change the sound of an instrument itself, see [sound](sound.md). To make a control move during the song, see [automation](automation.md).

## The path of the sound

The sound of a track goes through these stages in this order:

- Its effects, one after another.
- Its equalizer.
- Its level, its place and its width.
- Its sends, which copy the sound to buses.
- Its output: a bus, or the master.

A bus is a channel that adds up what is sent to it. It has the same stages as a track, and it can go to another bus. The master adds the tracks and the buses that come to it. Then the song goes through a desk, an equalizer, a compressor, tape and a limiter to the speakers.

The mixer follows that path from left to right: the tracks, the buses and the master. The effects and the equalizer of one channel are in the tab **FX**: see [The effects rack](effects-rack.md).

## The mixer

To open the mixer, click **Mix** under the tracks, or press X. On a phone, press **Mix** at the top. Each track has a strip with its output, its effects, its place, **M** and **S**, and its level. **Effects** and **Sends** at the top show those rows or put them away. The buses stand after the tracks, and the master is always at the right. Double-click a track name to open its instrument tab (**Sound** on a phone). Double-click a bus or the master to open **FX**. Shift-X, or the button **Fill the window**, gives the strips the whole height.

The strip of a drum track has an arrow, which opens the kit. Each drum then has a strip of its own beside it, with its output into the kit, one effect, its sends, its place, **M** and **S**, and its level. The strip of the track is still the whole kit. On a phone, press **Each drum** under the kit.

For the desk and the last stage, open the three dots at the top of **Mix** and choose **Console**. On a phone, return to **All channels** first if you have one strip open.

![The mixer: 1 where a track goes, 2 its effects, 3 its place, 4 mute and solo, 5 its level, 6 its sends, 7 a bus, 8 the master, 9 adds a bus](img/mixing-final.png)

The console has these boxes, and it scrolls to the side:

- **Console** holds the sound of a mixing desk for every channel.
- **Where it goes** shows which tracks play into which bus. You can drag a track to another one.
- Final Mix → Reverb → Delay lets you chain `VERBLAB` and `DELAYLAB` in series on the master bus (`g=-1` via `grid.put` / `grid.join` and `insert.mix`), with per-stage bypass and wet/dry Mix sliders.
- **Main** holds the last stage.

To return to the strips, press **Console** again. On a phone, tap **Mix**.

[Controls](ref/ref-controls.md) lists every control with its range.

## Setting levels

To balance a song:

1. Click **Mix** under the tracks, or press X. On a phone, press **Mix** at the top.
2. Open the three dots at the top of the mixer and choose **Balance levels**.
   The page listens to the song, without a sound, for 10 to 20 seconds. You can go on working. The levels and equalizers of the tracks change, and so does the level of the song.
3. Press Space to play the song.
4. Raise the level of the track that matters most, and lower the ones that cover it.
5. Click **S** on one track to hear it alone.
   The others are silent until you click **S** again.

The balance comes from how loud each track really is. A singer is put in front, and a lead when nobody sings. One **Undo** brings the old levels back.

On a computer, the level is on the head of the track as well, so you can balance a song without opening the mix.

> **Tip:** Keep the kick drum and the bass in the middle. Low notes give little sense of direction, and small speakers play them better when both sides agree.

## Choosing a console

A console is a way of mixing that belongs to a kind of record: a concert hall, a dub desk, a four-track cassette. It gives every channel the color of that desk.

To choose a console:

1. Press X to open the mixer, click the three dots at the right of its head, and choose **Console**.
2. Click **No console** in the box **Console**.
   A list opens, with the place and the years of each.
3. Choose one while the song plays.
   The button has its name, and the song sounds through it.

Choose **No console** in the same list to take it away.

## Using the equalizer

The equalizer of a track is the box **EQ** of the tab **FX**, after the effects. Its curve shows how much each frequency is raised or lowered, with the low notes at the left. The curve has four points, one for each band: drag a point up or down for the amount, and to the side for the frequency.

Press the name **Curve**, and then **More**, to see every setting with its number.

Table: Bands of the equalizer

| Band | Range | Default | Function |
| --- | --- | --- | --- |
| **Low cut** | Off to 500 Hz | Off | Removes everything below the frequency. |
| **Low**, **Low freq** | −15 to 15 dB, 20 to 500 Hz | 0 dB, 100 Hz | Raises or lowers the low notes. |
| **Middle**, **Mid freq**, **Q** | −15 to 15 dB, 200 Hz to 8 kHz, 0.3 to 6 | 0 dB, 1 kHz, 1 | Raises or lowers a band around the frequency. |
| **Upper**, **Upper at**, **Q** | −15 to 15 dB, 200 Hz to 8 kHz, 0.3 to 6 | 0 dB, 3 kHz, 1 | Raises or lowers a second band. |
| **High**, **High freq** | −15 to 15 dB, 1.5 to 16 kHz | 0 dB, 8 kHz | Raises or lowers the high notes. |
| **High cut** | Off to 2 kHz | Off | Removes everything above the frequency. |

To make room for the bass in another track:

1. Click the name of the other track.
2. Open the tab **FX**.
3. Press the name **Curve** in the box **EQ**.
   **More** appears at the top of the box.
4. Press **More**.
   The settings appear beside the curve.
5. Drag **Low cut** to the right, to about 100 Hz.
   The curve falls at its left end.
6. Drag the second point of the curve down.
   A dip appears, and **Middle** goes below 0 dB.
7. Drag **Q** under **Mid freq** to make the dip wider or narrower.
8. Click **On** in the box **EQ** to compare.
   The track plays without the equalizer until you click the button again.

Double-click a point or a setting to put it back.

## Adding a bus

A bus has a name, a color, effects of its own, a place, **M**, **S** and a level. Use one for a room or an echo that several tracks share, or for tracks that you turn up and down together. A new song has none, and a song can have sixteen.

To add a bus:

1. Press X to open the mixer.
2. Click plus button labeled **Bus** after the last strip.
   A strip appears, named **Bus 1**.
3. Click the plus button at the top of the strip, and choose an effect.

A right-click on the name of the bus opens its menu, with its color, its name, its place among the buses and **Remove**. On a phone, hold the name. What played into a removed bus goes to the master.

## Sharing an effect between tracks

A send is a copy of a track that goes to a bus. The track itself still goes to its output. Use sends for a room or an echo, so that several tracks share one space.

To put two tracks in one room:

1. Press X to open the mixer.
2. Click **Send** in the strip of the first track.
   If you do not see it, click **Sends** at the top.
3. Choose **New bus with an effect**.
4. Choose **Hall**.
   A bus with the hall appears, and the track has a slider with its name.
5. Drag the slider to the right.
6. Click **Send** in the strip of the second track.
7. Choose the bus.
   Both tracks sound in the same room.

The level of the bus sets how much of the room is in the mix. A double-click on its name opens its effects, each with [a picture](effects-rack.md#reading-the-picture) of what it does. Leave **Amount** of a hall at 100, since the tracks are heard without it already. For an echo, **In time** chooses a length of the song, or **Free**.

A right-click on a send opens its menu. **Before the fader** keeps the send as it is when you turn the track down, and **Remove send** takes it away. A bus has sends too, so an echo can go into a hall.

## Playing tracks through a bus

A track can go through a bus on its way to the master. One level, one place, one equalizer and one row of effects then work on all the tracks that go there.

To send two tracks through a bus:

1. Press X to open the mixer.
2. Click **Main** at the top of the first track's strip.
   A menu shows where the track can go.
3. Choose a bus, or **New bus**.
   The top of the strip now has the name of the bus.
4. Do the same for the second track.
5. Move the level of the bus.
   Both tracks become softer or louder together.

The box **Where it goes** of the **Console** shows the same thing as a drawing, with a line from each track to its place. You can drag the name of a track onto a bus, or onto **New bus**.

### Giving a part of a rack its own bus

A [modular rack](racks.md#sending-parts-of-a-rack-to-the-mixer) can send up to four of its sounds to a bus each, such as the kick, the snare and the hats of one drum rack. Each then has the level, equalizer, effects and sends of its bus.

## Playing one instrument from several tracks

A piano has one set of strings, one soundboard and one pedal, whichever hand plays. The hands can be on separate tracks and still share one piano. A genre with a piano writes its song in this way: *LEFT HAND* and *RIGHT HAND* hold the notes, and both play into *PIANO*.

To play the left hand on the piano of the right hand:

1. Click the three dots on the head of the left hand's track, and choose **MIDI to**.
2. Choose the track with the instrument.
   The track is marked **MIDI**.

In place of its volume and place it has a menu with the name of the track it plays. The last item of that menu opens the instrument. To give the track its own sound again, choose **Own instrument** there.

The **Console** of the mixer has the same choice: click the name of the track in the box **Where it goes**. An arrow joins the two names.

What each track keeps, and what they share:

- Each track keeps its own notes, swing, velocities, mangles, **M** and **S**.
- The sound, level, place, equalizer, effects and output are those of the instrument's track. A line or a wave that changes them works on that track only.
- The voices are those of the instrument. The other track uses none.
- When two hands hold one key, it stays down until both let go.
- The sustain, sostenuto and soft pedals are shared. A pedal lane on either track holds the notes of both.
- **M** on the instrument's track silences its own notes only. The other hand plays on.
- An exported stem of the instrument has all the hands in it.
- Only the instrument's track can be frozen, with the notes of all the hands. No other track can start to play into it until it is unfrozen.

Only a track that plays its own instrument can be played into, so tracks cannot form a chain or a loop. Notes play into notes, and drums into drums. A track of recordings has no instrument to share. If the instrument's track is removed, the others play their own sounds.

## Lowering one track when another plays

A side chain is a second input of a compressor. The compressor then turns its own track down whenever the other track plays. The usual case is a pad that makes room for a kick drum.

To make the drums push a pad down:

1. Click the name of the pad track.
2. Open the tab **FX**.
3. Press the search button (**Open the library**) beside **Add effect**.
4. Choose **Compressor** in the list, under **Dynamics**.
   Its box appears, with its picture and **Threshold**.
5. Click the picture.
   The compressor opens, with all its settings.
6. Choose the drums in the menu **Sidechain**, under the settings.
   You can choose the whole kit or one drum.
7. Raise **Ratio** and lower **Threshold**.
   The pad drops each time the drums play.

The box **Where it goes** of the **Console** shows the link as a dotted line from the drums to the pad.

## Finishing on the master

Choose **Finish** in the box **Main** to [measure loudness and compare a recording](reference.md).

The box **Main** of the **Console** holds the last stage. The menu **Main** in it sets the desk, the tape, the compressor and the level in one choice. Each is for a kind of record: a single of 1965, a cassette or a streaming service. **Listen on** plays the song as a phone, a car or a club would. It changes what you hear, and not the song.

**More** opens the equalizer, the compressor, **Glue**, **Desk drive** and **Tape**. It also has these controls, under **Out**:

- **Trim** sets the level into the limiter.
- **Width** makes the whole song wider or narrower, and **Mono bass** keeps the low notes in the middle.
- **Limiter** keeps the peaks below **Ceiling**, −1 dB unless you change it.
- **Bits** sets the bit depth. **Dither** adds a very soft noise that hides the steps of a low bit depth.

To make a song louder:

1. Press X to open the mixer, click the three dots at the right of its head, and choose **Console**.
2. Click **More** in the box **Main**.
3. Play the loudest part of the song.
4. Raise **Trim**, under **Out**, by 1 dB at a time.
   The song becomes louder, and its peaks become flatter.
5. Lower **Trim** again when the kick drum loses its attack.
6. Raise **Glue** a little, under **Desk**, if the parts seem apart from each other.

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
preset.load for="patch" name="Square bass" track=1
phrase.put track=1 bar=1 bars=2 text="a1@2 a1@2 a2@2 a1@2 ~@2 a1@2 c2@2 e2@2 | f1@2 f1@2 f2@2 f1@2 ~@2 f1@2 g1@2 g1@2"
setup(2, 0, "KEYS", 80, [0, 0, 0])
preset.load for="patch" name="Tine piano, FM" track=2
phrase.put track=2 bar=1 bars=2 text="[a3,c4,e4]@6 [a3,c4,e4]@4 ~@6 | [a3,c4,f4]@6 [g3,b3,d4]@4 ~@6"
setup(3, 0, "PAD", 80, [0, 0, 0])
preset.load for="patch" name="Warm pad, sampled" track=3
phrase.put track=3 bar=1 bars=2 text="[e4,a4,c5]@16 | [f4,a4,c5]@8 [d4,g4,b4]@8"
setup(5, 0, "LEAD", 80, [0, 0, 0])
preset.load for="patch" name="Square lead" track=5
phrase.put track=5 bar=1 bars=2 text="~@4 e5@2 d5@2 c5@4 a4@4 | ~@4 c5@2 d5@2 e5@6 ~@2"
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
track.level track=0 value=drums_.value
track.level track=1 value=bass_.value
track.level track=2 value=keys_.value
track.level track=3 value=pad_.value
track.level track=5 value=lead_.value
track.pan track=2 value=0 - wide.value
track.pan track=5 value=round(wide.value / 2)
```

The next controls set three sends. The first line of the cell makes a bus for each effect. Listen for the echo on the lead and the hall on everything but the bass.

```spl
buses(["Eighth ping-pong", "Ensemble chorus", "Big hall"])
let echo_ = slider("echo", "Lead to the echo", 0, 100, 40)
let wash = slider("wash", "Pad to the ensemble", 0, 100, 55)
let hall_ = slider("hall", "Everything to the hall", 0, 100, 24)
```

```spl
track.send track=5 send=0 value=echo_.value
track.send track=3 send=1 value=wash.value
for t in [0, 2, 3, 5] as i
  track.send track=t send=2 value=round(hall_.value * [0.3, 1, 1.4, 1][i])
end
```

Here a compressor on the pad and one on the bass listen to the drums. Listen for the pad between the kicks.

`insert.key` names the track to listen to, counted from 1, and 0 means none. `insert.param` counts the settings from 0: 0 is the threshold, 1 the ratio, 2 the attack and 3 the release.

```spl
let duck = slider("duck", "How much the drums push the pad down", 0, 100, 75)
let back = slider("back", "How slowly it comes back", 0, 100, 45)
```

```spl
insert.add track=3 type="LIMITLAB"
insert.key track=3 slot=0 value=1
insert.param track=3 slot=0 setting=0 value=duck.value
insert.param track=3 slot=0 setting=1 value=90
insert.param track=3 slot=0 setting=2 value=5
insert.param track=3 slot=0 setting=3 value=back.value
insert.add track=1 type="LIMITLAB"
insert.key track=1 slot=0 value=1
insert.param track=1 slot=0 setting=0 value=round(duck.value * 0.7)
say song.tracks[3].inserts[0]
```

The bands of the equalizer are flat at 64. A lower number takes away, and a higher one adds.

```spl
let cut_ = slider("cut", "Low cut on keys, pad and lead", 0, 127, 50)
let mud = slider("mud", "Middle of the keys", 0, 127, 46)
let air = slider("air", "Top of the drums", 0, 127, 78)
```

```spl
for t in [2, 3, 5]
  track.eqCut track=t value=cut_.value
end
track.eq track=2 band="mid" value=mud.value
track.eq track=0 band="high" value=air.value
```

This cell sends the keys and the pad through a bus of their own, with a tape effect on it.

```spl
let glue_ = slider("glue", "Level of the bus", 0, 100, 80)
let music = len(song.buses)
bus.add name="MUSIC"
track.out track=2 value=music + 1
track.out track=3 value=music + 1
insert.add bus=music type="FUZZLAB"
insert.param bus=music slot=0 setting=0 value=55
bus.level bus=music value=glue_.value
say f"{song.buses[music].name} has {len(song.buses[music].inserts)} insert"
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

[`mix.smart`](ref/cmd-mix.md#mix-smart) sets the levels, the equalizers and the dynamics of every track. This cell compares its result with your levels.

```spl
let mine = []
for t in song.tracks as i
  push(mine, t.level)
  track.level track=i value=80
end
mix.smart
for i in [0, 1, 2, 3, 5]
  say f"{song.tracks[i].name}: you had {mine[i]}, it says {round(song.tracks[i].level)}"
end
```

## Notes

- A track that plays into a bus keeps its own sends.
- **S** on a bus plays only what goes into it. **S** on a track plays the track with its sends.
- A song has up to thirty-two tracks and sixteen buses. [The limits of the song](limits.md#what-a-song-may-use) can also set a budget for its effects.
- In a script, a track whose output is a bus that does not exist plays to the master. Add the bus before you choose it.
- [Commands for inserts](ref/cmd-insert.md) and [`mix.smartUndo`](ref/cmd-mix.md#mix-smartundo) work in scripts only.

## Related topics

- [The effects of a track](effects-rack.md) describes the effects that a track or a bus can have.
- [Automation](automation.md) moves the controls of the mix while the song plays.
- [Export](exporting.md) writes the finished mix to a file.
- [The effect types](ref/ref-inserts.md) lists every setting.
- [Commands for tracks](ref/cmd-track.md) has the commands of the buses, and [commands for the mix](ref/cmd-mix.md) those of the master.
