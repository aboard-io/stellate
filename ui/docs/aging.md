# Ageing and loss

<!-- guide -->

Ageing adds the faults of recording equipment to a sound: the hiss of tape, the crackle of a record, the lost high notes of a copy. An insert adds one fault, and the Loss Studio copies a recording again and again.

## Purpose

Use wear to make a clean part softer, less exact or older, or to turn a loop into another sound over several minutes. A small amount on one track is often enough.

For distortion without the other faults of tape, use [the effects rack](effects-rack.md). For a recording that is old already, see [samples](samples.md).

Table: Ways to add wear

| Way | Use it for |
| --- | --- |
| [TAPE](ref/ref-inserts.md#tape), [VINYL](ref/ref-inserts.md#vinyl), [VHS](ref/ref-inserts.md#vhs), [LO-FI](ref/ref-inserts.md#lo-fi) and [CRUSHER](ref/ref-inserts.md#crusher) inserts | One fault on a whole track, with settings that you can automate. |
| [Generation loss](#/open/room/tool-generation-loss) and [Tape loop](#/open/room/tool-tape-loop) | Three copies in one insert, or a loop that wears as it repeats. |
| **TAPE** on [the master](mixing.md#finishing-on-the-master) | A little rounding on the whole song. |
| The bits and the rate of [a sound](sound.md) | The noise of a low sample rate in one instrument. |
| The Loss Studio | A recording of the song that is copied over and over. |

## Ageing a track

To put a track on tape:

1. Open the [Sound & Mix](#/track/2?rows=2.sound) view of the track.
2. Click **INSERT 2** and choose **TAPE**.
   A card with **DRIVE**, **WOW**, **HISS** and **STOP** appears.
3. Raise **WOW** while the track plays.
   The pitch moves slowly up and down.
4. Lower **MIX** until the effect is as strong as you want.

To add three tape copies in one insert:

1. Open [Generation loss](#/open/room/tool-generation-loss) from the Library.
2. Click **ADD TO TRACK**.
   The effect becomes an insert of the selected track, with **LEVEL**, **WOW**, **HISS** and **TOP**.

## The Loss Studio

The Loss Studio records tracks into a loop, copies the recording, and copies the copy. It has four loops, and five machines that lose different things. It is in the full machine, which is the page `machine.html` at the address of the Studio.

![The Loss Studio: 1 the button that opens it, 2 the track sends, 3 the start and the length, 4 the recorder, 5 the level, 6 what goes to the master, 7 the number of copies, 8 the machine, 9 the copy and what you hear, 10 the settings, 11 the level of the song, 12 the button that stops all loops](img/aging-loss.png)

Table: Controls of a loop in the Loss Studio

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| Track sends | 0 to 100% | 0% | Sets how much of each track the loop records. |
| **EXTERNAL**, **TRACKS** | EXTERNAL, TRACKS | EXTERNAL | Records the audio input, or the tracks. |
| **BAR**, **BEAT** | BAR, BEAT | BAR | Starts the recording on the next bar or the next beat. |
| Length | 1 to 64 steps, or **FREE** | **FREE** | Sets the length of the loop. |
| **RETURN** | 0 to 200% | 100% | Sets the level of the loop. |
| **INPUT** | ON, OFF | OFF | Plays what the loop records. |
| **SOLO** | ON, OFF | OFF | Plays the loop alone. |
| **BYPASS** | ON, OFF | OFF | Plays the loop without the machine. |
| **MACHINE** | Digital, Tape, Room, Film, Disc | Digital | Chooses what the copies lose. |
| Copy | Freeze, Once, Recopy | Freeze | Makes no copy, one copy, or a copy of the last copy at each turn. |
| Listen | Original, First, Latest, Match 1, Match now | Latest | Chooses the copy that you hear. The two matches play it as loud as the original. |
| **SONG** | 0 to 100% | 100% | Sets the level of the song under the loops. |

## Copying a loop until it wears away

To wear out one bar of a track:

1. Open the full machine at the address `machine.html#looper`.
2. Click **LOSS STUDIO**.
   A grid with the tracks and four loops appears.
3. Drag the bar of a track under **LOOP 1** to 100%.
   The button beside **LOOP 1** changes to **TRACKS**.
4. Choose **1 BAR** from the length menu.
5. Click **PLAY**.
6. Click the red button under **LOOP 1**.
   The loop records from the next bar and then plays.
7. Choose **Tape** in the row **MACHINE**.
8. Choose **Recopy** in the row **COPY / LISTEN**.
   The number after **PASS** rises by 1 at each turn of the loop.
9. Choose **Freeze** in the same menu to hold a copy.

Lower **SONG** to hear the loop without the song. The curved arrow beside **LFO** goes back to the recording. **STOP ALL** stops the loops and leaves the song playing.

> **Note:** The song keeps the original recording, the first copy and the latest one. The four loops share 30 seconds.

## The five machines

The machine changes what each copy loses. A short sound with a sharp start shows it best.

- **Digital** loses high notes and small steps of level. With **Native** and **16 bit**, a copy is exact.
- **Tape** loses high notes and adds noise and movement of pitch.
- **Room** adds the echoes of the walls. After several copies, only the tones that fit the room remain.
- **Film** softens the start of each sound, and adds dust and grain.
- **Disc** adds one click in each turn. A turn takes 1.8 seconds at 33 1/3, and 1.33 seconds at 45.

Table: Settings of the machine Digital

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Rate** | Native to 4 kHz | Native | Sets the sample rate of the copy. |
| **Depth** | 16 bit to 2 bit | 16 bit | Sets the bit depth of the copy. |
| **Read** | Linear, Hold | Linear | Joins the samples with a slope, or holds each one until the next. |

Table: Settings of the machine Tape

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Playback** | 25% to 400% | 100% | Changes the pitch and the length of the loop together. |
| **Stock** | Ferric, Chrome, Metal | Ferric | Chooses the kind of tape, which changes the lost high notes, the hiss and the headroom. |
| **Copy ips** | 1.88 ips, 3.75 ips, 7.5 ips, 15 ips, 30 ips | 7.5 ips | Sets the speed of the tape. A slower tape loses more high notes. |
| **Bias** | −100, −50, Normal, +50, +100 | Normal | Sets the bias. A high value makes the sound dull, and both ends compress it. |
| **Saturation** | Clean to 100% | 25% | Sets how much the tape compresses the peaks. |
| **Head wear** | New to Worn | 15% | Removes fine detail on each pass. |
| **Hiss** | Off to 100% | 10% | Adds new noise to each copy. |
| **Wow** | Off to 100% | 10% | Adds a slow change of pitch. |
| **Flutter** | Off to 100% | 10% | Adds a fast change of pitch. |
| **Dropouts** | Off to 100% | Off | Lowers the sound at the same places on every pass. |
| **Deck seed** | 1 to 1234 | 88 | Chooses the pattern of damage. The same number gives the same damage. |

Table: Settings of the machine Room

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Length** | 1.5 m to 30 m | 6 m | Sets the distance between the front and back walls. |
| **Width** | 1.5 m to 30 m | 4 m | Sets the distance between the side walls. |
| **Height** | 1.5 m to 30 m | 3 m | Sets the distance from floor to ceiling. |
| **Listen along** | All walls, Length, Width, Height | All walls | Plays the echoes of all the walls, or of one pair. |
| **Reflections** | Off to 100% | 40% | Sets how much of the echoes each copy records. |
| **Damping** | Hard to Soft | 40% | Softens the high notes of the echoes. |

Table: Settings of the machine Film

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Slit** | Point to 160 µs | 60 µs | Sets the width of the slit that reads the sound. A wide slit softens the start of each sound. |
| **Contrast** | Off to 100% | 20% | Rounds off the loud peaks. |
| **Film speed** | 16 fps, 18 fps, 24 fps, 25 fps, 30 fps | 24 fps | Sets the number of frames in a second. |
| **Weave** | Off to 100% | 10% | Mixes the left and right sides a little. |
| **Grain** | Off to 100% | 10% | Adds new noise to each copy. |
| **Dust** | Off to 100% | Off | Interrupts the sound at the same places on every pass. |

Table: Settings of the machine Disc

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Speed** | 33 1/3, 45 rpm, 78 rpm | 33 1/3 | Sets the time of one turn. |
| **Wear** | Off to 100% | 20% | Softens fast changes. |
| **Off centre** | Off to 100% | 10% | Changes the pitch once in each turn. |
| **Pre-echo** | Off to 100% | Off | Adds a little of the sound one turn ahead. |
| **Scratch** | Off to 100% | Off | Adds a click once in each turn. |
| **Crackle** | Off to 100% | 10% | Adds small clicks at new places on each pass. |

Each loop has a slow oscillator. **LFO** shows its controls. With a target such as **Feedback**, the machine wears a different part of the loop on each copy.

Table: Controls of the oscillator of a loop

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Target** | Off, Feedback, Head, Drift, Filter, Colour, Playback | Off | Chooses what the oscillator moves. |
| **Amount** | 0% to 100% | 40% | Sets how far it moves. |
| **Cycle** | 1/4 beat to 8 Hz | 1 beat | Sets the length of a cycle, in beats or in hertz. |
| **Shape** | Soft, Triangle, Ramp, Square | Soft | Sets the shape of the wave. |
| **Phase** | 0 deg to 315 deg | 0 deg | Sets the place in the cycle where it starts. |

## In SPL

### Something clean

These cells play one phrase with an electric piano and a music box, and then age it. Listen to the phrase without wear first.

```spl
use "songs"
use "widgets"
def clean()
  song.bpm value=88
  song.key value=5
  song.scale value="MAJOR"
  setup(2, 0, "KEYS", 80, [0, 0, 14])
  preset.load for="patch" name="Tine piano, FM" t=2
  phrase.put t=2 bar=1 bars=4 text="[f3,a3,c4,e4]@10 [e3,g3,c4]@6 | [d3,f3,a3,c4]@10 [c3,f3,a3]@6 | [bb2,f3,a3,d4]@10 [bb2,e3,g3]@6 | [a2,e3,g3,c4]@8 [c3,e3,g3,bb3]@8"
  setup(5, 0, "TUNE", 70, [12, 0, 20])
  preset.load for="patch" name="Music box, sampled" t=5
  phrase.put t=5 bar=1 bars=4 text="~@4 a5@4 g5@2 f5@2 e5@4 | f5@6 c5@2 a4@8 | ~@4 d5@4 f5@2 a5@2 g5@4 | e5@6 g5@2 c5@8"
end
song.init
song.name value="CLEAN"
clean()
```

### Tape

The controls set the drive, the slow change of pitch and the noise. Listen to the long chords for the movement of the pitch.

```spl
let push_ = slider("push_", "Drive", 0, 100, 55)
let wow = slider("wow", "Wow", 0, 100, 45)
let hiss = slider("hiss", "Hiss", 0, 100, 25)
```

```spl
song.init
song.name value="ON TAPE"
clean()
for t in [2, 5]
  insert.add t=t type="TAPE"
  insert.param t=t slot=0 k=0 value=push_.value
  insert.param t=t slot=0 k=1 value=wow.value
  insert.param t=t slot=0 k=2 value=t == 2 ? hiss.value : 0
end
```

### A record

The crackle comes from wear, and the slow change of pitch from a bent disc. A turn at 33 takes nearly two seconds.

```spl
let speed_ = choice("speed_", "Speed", ["33", "45", "78"], 0)
let wear_ = slider("wear_", "Wear", 0, 100, 60)
let warp_ = slider("warp_", "Warp", 0, 100, 40)
```

```spl
song.init
song.name value="ON A RECORD"
clean()
for t in [2, 5]
  insert.add t=t type="VINYL"
  insert.param t=t slot=0 k=0 value=speed_.value
  insert.param t=t slot=0 k=1 value=t == 2 ? wear_.value : 0
  insert.param t=t slot=0 k=2 value=warp_.value
end
```

### A copy of a copy

A track has three places for inserts, so it can go through three machines, one after another. Listen for the high notes, which leave first.

```spl
let copies = slider("copies", "Copies", 0, 3, 3)
let machine_ = choice("machine_", "Copied on", ["TAPE", "VHS", "LO-FI", "CRUSHER"], 1)
```

```spl
song.init
song.name value="GENERATIONS"
clean()
let kind = ["TAPE", "VHS", "LO-FI", "CRUSHER"][machine_.value]
for t in [2, 5]
  repeat copies.value as i
    insert.add t=t type=kind
  end
end
say str(copies.value) + " times through " + kind
```

### Fewer bits and samples

These controls belong to the sound and not to an insert. Fewer bits add a buzz to quiet notes. A lower rate adds false tones to the high ones.

```spl
let bits_ = slider("bits_", "Bits", 4, 16, 8)
let rate_ = choice("rate_", "Rate", ["48,000", "32,000", "22,000", "11,000"], 2)
```

```spl
song.init
song.name value="8 BITS"
clean()
for t in [2, 5]
  track.select t=t
  patch.value key="bits" value=bits_.value
  patch.value key="rate" value=rate_.value
end
```

### Wear that grows

AGE is a setting of every sound, which moves its parts out of tune with each other. A [pattern lane](automation.md#pattern-lanes) can raise it over four bars. The lane then starts again.

```spl
let oldest = slider("oldest", "How old it gets", 0, 127, 110)
```

```spl
song.init
song.name value="OLDER"
clean()
for t in [2, 5]
  track.select t=t
  lane("AGE", ramp(64, 0, oldest.value))
  lane.shape j=0 value=1
end
insert.add t=2 type="TAPE"
insert.param t=2 slot=0 k=1 value=35
```

### Setting a loop in the Loss Studio

This cell sets the first loop to record the bass and to copy it on tape. It does not record, because a recording takes real time.

```spl alone
loss.send k=0 t=1 value=100
loss.length k=0 value="1 bar"
loss.set k=0 key="medium" value="Tape"
loss.set k=0 key="speed" value="3.75 ips"
loss.set k=0 key="copy" value="Recopy"
say song.loss[0]
```

[`loss.set`](ref/cmd-loop.md#loss-set) lists the names of all the settings.

## Notes

- The order of the machines matters. Hiss that goes into a second machine is copied, and its high notes are lost too.
- The noise of three inserts adds up. Lower **HISS** on all but one track.
- The samples of the Library have versions that are aged already: [tape](#/library/effects.aging/aging:tape), [film](#/library/effects.aging/aging:film), [disc](#/library/effects.aging/aging:disc) and [digital](#/library/effects.aging/aging:digital).
- [Tape](#/open/room/tape) is a lesson about a loop of tape that you slow, turn round, cut and record over.

## Related topics

- [The effects rack](effects-rack.md) plays the inserts for age and wear.
- [Playing live](live.md) uses the same four loops with a microphone.
- [Writing an effect](effects.md) makes a fault of your own.
- [Commands for loops and loss](ref/cmd-loop.md) lists the commands of the Loss Studio.
