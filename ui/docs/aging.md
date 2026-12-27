# Ageing and loss

<!-- guide -->

Ageing adds the faults of recording equipment to a sound: the hiss of tape, the crackle of a record, the lost high notes of a copy. An effect on a track adds one fault, and a loop can copy its recording again and again.

## Purpose

Use wear to make a clean part softer, less exact or older, or to turn a loop into another sound over several minutes. A small amount on one track is often enough.

For distortion without the other faults of tape, use [the effects rack](effects-rack.md). For a recording that is old already, see [samples](samples.md).

Table: Ways to add wear

| Way | Use it for |
| --- | --- |
| The effects [Tape](ref/ref-inserts.md#tape), [Vinyl](ref/ref-inserts.md#vinyl), [VHS](ref/ref-inserts.md#vhs), [Lo-fi](ref/ref-inserts.md#lo-fi) and [Crusher](ref/ref-inserts.md#crusher) | One fault on a whole track, with settings that you can automate. |
| [Generation Loss](#studio:tool-generation-loss/in) and [Tape Loop](#studio:tool-tape-loop/in) | Three copies in one effect, or a loop that wears as it repeats. |
| **Tape** on [the whole song](mixing.md#finishing-on-the-master) | A little rounding on the whole song. |
| The bits and the rate of [a sound](sound.md) | The noise of a low sample rate in one instrument. |
| [A loop](#a-loop-that-copies-itself) with a machine | A recording of the song that is copied over and over. |

## Ageing a track

To put a track on tape:

1. Click the name of the track.
2. Open the tab **Devices**.
3. Click **Add effect**.
4. Choose **Tape** in the list, under **Wear**.
   A box with **Drive**, **Wow**, **Hiss**, **Amount** and **Stop** appears.
5. Raise **Wow** while the track plays.
   The pitch moves slowly up and down.
6. Lower **Amount** until the effect is as strong as you want.

To add three tape copies in one effect:

1. Click the name of the track.
2. Open the studio [Generation Loss](#studio:tool-generation-loss/in).
3. Click **Add to the track**.
4. Click the cross at the top right.
5. Open the tab **Devices**.
   The effect has a box with the settings **P1** to **P4**, in the order of the studio: the level, the slow change of pitch, the hiss and the high notes. **Amount** sets how much of the effect you hear.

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
  preset.load for="patch" name="Tine piano, FM" track=2
  phrase.put track=2 bar=1 bars=4 text="[f3,a3,c4,e4]@10 [e3,g3,c4]@6 | [d3,f3,a3,c4]@10 [c3,f3,a3]@6 | [bb2,f3,a3,d4]@10 [bb2,e3,g3]@6 | [a2,e3,g3,c4]@8 [c3,e3,g3,bb3]@8"
  setup(5, 0, "TUNE", 70, [12, 0, 20])
  preset.load for="patch" name="Music box, sampled" track=5
  phrase.put track=5 bar=1 bars=4 text="~@4 a5@4 g5@2 f5@2 e5@4 | f5@6 c5@2 a4@8 | ~@4 d5@4 f5@2 a5@2 g5@4 | e5@6 g5@2 c5@8"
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
  insert.add track=t type="TAPE"
  insert.param track=t slot=0 setting=0 value=push_.value
  insert.param track=t slot=0 setting=1 value=wow.value
  insert.param track=t slot=0 setting=2 value=t == 2 ? hiss.value : 0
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
  insert.add track=t type="VINYL"
  insert.param track=t slot=0 setting=0 value=speed_.value
  insert.param track=t slot=0 setting=1 value=t == 2 ? wear_.value : 0
  insert.param track=t slot=0 setting=2 value=warp_.value
end
```

### A copy of a copy

A track has three places for effects, so it can go through three machines, one after another. Listen for the high notes, which leave first.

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
  for i in 0..copies.value
    insert.add track=t type=kind
  end
end
say f"{copies.value} times through {kind}"
```

### Fewer bits and samples

These controls belong to the sound and not to an effect. Fewer bits add a buzz to quiet notes. A lower rate adds false tones to the high ones.

```spl
let bits_ = slider("bits_", "Bits", 4, 16, 8)
let rate_ = choice("rate_", "Rate", ["48,000", "32,000", "22,000", "11,000"], 2)
```

```spl
song.init
song.name value="8 BITS"
clean()
for t in [2, 5]
  track.select track=t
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
  track.select track=t
  lane("AGE", ramp(64, 0, oldest.value))
  lane.shape lane=0 value="GLIDE"
end
insert.add track=2 type="TAPE"
insert.param track=2 slot=0 setting=1 value=35
```

### A loop that copies itself

A song has four loops. A script can set a loop to record tracks of the song, and to copy its recording on a machine. With **Recopy**, each turn of the loop is a copy of the turn before it. [The five machines](#the-five-machines) lose different things.

This cell sets the first loop to record the keys and to copy them on slow tape.

```spl
let medium_ = choice("medium_", "Machine", ["Digital", "Tape", "Room", "Film", "Disc"], 1)
```

```spl
song.init
song.name value="WEARING OUT"
clean()
loss.send loop=0 track=2 value=100
loss.length loop=0 value="1 bar"
loss.set loop=0 key="medium" value=["Digital", "Tape", "Room", "Film", "Disc"][medium_.value]
loss.set loop=0 key="copy" value="Recopy"
if medium_.value == 1
  loss.set loop=0 key="speed" value="3.75 ips"
end
loss.dry value=40
say song.loss[0]
```

The cell makes the settings and does not record, because a recording takes real time.

To record the loop and hear it wear out:

1. Press **Use as the song** under the cell.
   The song of the cell becomes your song. One **Undo** brings the other one back.
2. Click the cross at the top right.
3. Click the name of the track **Keys**.
4. Open **Devices** and scroll to **Loops**.
5. Press Space to play the song.
6. Click **Loop 1** in the box **Loops**.
   After one bar the loop plays, and each turn loses more high notes.
7. Click **Stop** in the box **Loops** to stop the loop.

The box **Loops** has no controls for the machine. [`loss.send`](ref/cmd-loop.md#loss-send) sets how much of a track goes to a loop.

## The five machines

The machine of a loop changes what each copy loses. A short sound with a sharp start shows it best. A script sets these with [`loss.set`](ref/cmd-loop.md#loss-set).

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

## Notes

- The order of the machines matters. Hiss that goes into a second machine is copied, and its high notes are lost too.
- The noise of three effects adds up. Lower **Hiss** on all but one track.
- [Tape](#studio:tape/in) is a studio with a loop of tape that you slow, turn round, cut and record over.

## Related topics

- [The effects rack](effects-rack.md) describes every effect for age and wear.
- [Playing live](live.md) uses the same four loops with your own playing.
- [Writing an effect](effects.md) makes a fault of your own.
- [Commands for loops and loss](ref/cmd-loop.md) lists the commands that set a loop.
