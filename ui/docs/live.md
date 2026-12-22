# Playing live

<!-- guide -->

Playing live means changing the music by hand while it plays: starting sections, moving controls, recording loops and mixing two songs. The timeline plays on its own, and the tools in this chapter play over it or in place of it.

## Purpose

Use these tools to perform a song in front of people, or to find an arrangement by playing it. Moves that you record become part of the song.

Table: The tools for playing live

| Tool | Address | Use it for |
| --- | --- | --- |
| Section loop | The Studio, at [the timeline](#/) | Holding one section while you work or play. |
| Perform view | `machine.html#arrange` | Starting scenes, and moving the controls of every track. |
| Looper | `machine.html#looper` | Recording a microphone or an instrument in layers. |
| Decks | `machine.html#dj` | Mixing two songs. |
| Key zones | `machine.html#zones` | Playing two or more tracks from one MIDI keyboard. |
| Broadcast playlist | `machine.html#vid` | Showing pictures and words in turn for a long time. |

The tools with an address that starts with `machine.html` are in the full machine, which is a page at the address of the Studio.

## Holding a section

To repeat one section of the song in the Studio:

1. Open [the timeline](#/).
2. Double-click the name of a section.
   The section plays and starts again when it ends.
3. Press Escape to let the song continue.

[Timeline](timeline.md) describes the sections.

## Performing scenes

A scene chooses one pattern for each track. In the Perform view, a scene that you choose plays again and again until you choose another.

![The Perform view: 1 the menu of scenes, 2 the sections, 3 a track, 4 its controls, 5 the choice of controls, 6 the record button, 7 how a move plays, 8 what happens on release, 9 the levels, 10 the transitions, 11 the settings of a transition](img/live-perform.png)

To move from scene to scene:

1. Open the full machine at the address `machine.html#arrange`.
2. Click **PERFORM**.
3. Click **SCENE** in the bar at the top.
   The current scene plays in a loop, and the button shows its name.
4. Click **SCENES** and choose another scene.
   The new scene takes over, and the button shows its name.

To record a move of a control:

1. Click **SCENE** or **PLAY**.
2. Click **RECORD** at the right of the Perform view.
   The button turns red.
3. Drag a control of a track, such as its cutoff.
   The move becomes [an automation lane](automation.md) of the pattern that plays.
4. Click **RECORD** again to stop recording.

Table: Controls of the Perform view

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TONE**, **MIX**, **EQ**, **ALL** | Button | **TONE** | Chooses which controls each track shows. |
| **ONCE**, **LOOP**, **PING-PONG** | One of three | **ONCE** | Plays a move once, again and again, or forward and back. |
| **JUMP**, **STEP**, 1/4 to 8 bars | One of eight | **STEP** | Sets how long a control takes to reach a new value. |
| **LATCH**, **HOLD** | LATCH, HOLD | LATCH | Keeps the new value, or returns to the old one when you let go. |
| **OUT** | 0 to 100 | From the song | Sets the level of the song. |
| **RET A** to **RET C** | 0 to 100 | From the song | Sets the return level of a send effect. |
| Transition buttons | 24 buttons | None | Plays an effect that leads to the next bar. |
| **LEN** | Menu | 1 BAR | Sets the length of the transition. |
| **ON** | Menu | MASTER | Chooses what the transition plays on. |
| **MIX** | 0 to 100 | 100 | Sets the strength of the transition. |

## The looper

The looper records the audio input into four loops, in time with the song. Each loop can take layers on top of the first recording.

![The looper: 1 the level of the input, 2 the button that lets you hear the input, 3 a loop, 4 its length, 5 the buttons of the loop, 6 its level, 7 the track whose inserts it plays through, 8 the button that keeps it in the song, 9 the footswitch](img/live-looper.png)

To record a loop with two layers:

1. Open the full machine at the address `machine.html#looper`.
2. Choose a length for loop 1, or leave **FREE**.
3. Click the red button of loop 1.
   The browser asks for the microphone. The loop records from the next bar.
4. Click the play button to end a **FREE** recording.
   The loop plays from the next bar. A loop with a length does this without a click.
5. Click the green plus.
   The next layer records while the loop plays.
6. Click the play button to stop adding.
7. Click the back arrow to remove the last layer.

> **Warning:** Use headphones when **MONITOR** is on. The microphone can pick up the speakers and make a loud howl.

Table: Controls of the looper

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MONITOR** | ON, OFF | OFF | Plays the input, so that you hear yourself. |
| Length | 1 to 64 steps, or **FREE** | **FREE** | Sets the length of the first recording. |
| **LEVEL** | 0 to 200% | 100% | Sets the level of the loop. |
| **THROUGH** | OFF, or a track | OFF | Sends the loop through the inserts of a track. |
| **KEEP** | Button | None | Puts the loop on the selected audio track as a clip. |
| **FOOTSWITCH** | Button, F2 or a MIDI pedal | None | Records, then plays, then adds a layer. |

**MORE** beside the input shows the settings that you change less often.

Table: More controls of the looper

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **KEEP AT** | Bar number | 1 | Sets the bar where **KEEP** puts a loop. |
| **TRIM** | −100 to 100 ms | 0 ms | Moves recordings earlier or later, to correct the delay of the input. |
| **CC** | MIDI controller | 80 | Chooses the pedal that works as the footswitch. |
| **LEARN** | Button | None | Waits for you to press the pedal, and uses that one. |
| **FADE** | 0 to 100% | 100% | Sets how much of the older layers stays under a new one. |

This view also adds buttons that make the loop half as long, make it twice as long, and play it backwards. **LOSS STUDIO** opens the machines in [Ageing and loss](aging.md).

## Mixing two songs on the decks

The decks play two songs that the machine makes from genres, or the song that you are writing. Each deck has its own tempo and place.

To mix from one song to another:

1. Open the full machine at the address `machine.html#dj`.
2. Click **LOAD** on deck A and choose a genre.
   The deck shows how much is loaded, and then the shape of the whole song.
3. Load another song on deck B in the same way.
4. Click **PLAY** on deck A.
5. Click **SYNC** on deck B.
   Deck B takes the tempo of deck A, as far as its pitch range allows.
6. Click **PLAY** on deck B.
7. Drag the point in the **MIXER** along **CROSSFADE** to go from A to B.
8. Click **LEAVE** to go back to the song.

Table: Controls of the decks

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **LOAD** | Menu | None | Puts a song on the deck. |
| **PLAY** | Button | Stopped | Plays or stops the deck. |
| **CUE** | Button | None | Stops the deck and goes back to its cue point. |
| **SYNC** | Button | None | Sets the tempo to that of the other deck. |
| **BACK**, **AHEAD** | Button | None | Moves the beat a little later or earlier. |
| **PITCH** | −8 to 8% | 0% | Makes the deck slower or faster. |
| Mixer point | Three directions | Deck A | Moves the crossfader, the bass and the high notes together. |
| **REC**, **RETRACE** | Button | None | Records a move of the mixer point, and plays it again. |
| **WANDER** | Button | None | Makes a random move from one deck to the other. |

> **Note:** If two tempos differ by more than 8%, **SYNC** cannot make them equal. Choose songs with closer tempos.

## Playing several tracks from one keyboard

A key zone sends a range of keys to one track. Up to eight zones can divide the keyboard, and zones can overlap to play two sounds at once.

To split a keyboard into a bass and a second sound:

1. Open the full machine at the address `machine.html#zones`.
2. Click the bass track at the left.
3. Click **ADD ZONE**.
   One zone covers the whole keyboard.
4. Click the track for the upper keys.
5. Click **ADD ZONE** again.
   The keyboard divides at middle C.
6. Change **HIGH** of the first zone and **LOW** of the second to move the split.

**WEB MIDI** lets the browser use a MIDI keyboard. [MIDI](midi.md) describes the connection.

Table: Controls of a key zone

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TRACK** | A track | The selected track | Chooses the track that plays. |
| **LOW**, **HIGH** | C-1 to G9 | The whole keyboard | Sets the lowest and the highest key. |
| **CHANNEL** | ALL, or 1 to 16 | ALL | Chooses the MIDI channel that the zone follows. |
| **TRANSPOSE** | Semitones | 0 | Moves the notes up or down. |
| **VEL LOW**, **VEL HIGH** | 1 to 127 | 1 and 127 | Sets the range of velocity that plays. |
| **PEDAL** | ON, OFF | ON | Lets the sustain pedal hold the notes. |
| **THRU** | Menu | OFF | Sends the notes to a MIDI output. |

## Showing a playlist of pictures

The broadcast playlist shows pictures and words in turn, with music, and starts again at the end. It can run without a song.

To put a playlist on the air:

1. Open the full machine and click **VID**.
2. Choose **MORE > BROADCAST PLAYLIST**.
   The list opens with a few items in it.
3. Click the plus to add an item.
   The settings of the new item appear under the list.
4. Choose a picture beside **SCENE**, and type its words in the field below.
5. Set the seconds, and choose the way in beside **IN BY**.
6. Click **ON AIR**.
   The list plays, and the button changes to **OFF AIR**.
7. Click **OFF AIR** to stop.

The playlist belongs to the browser and not to the song. [Pictures](pictures.md) and [Video](video.md) describe how to make the scenes.

## In SPL

### Layers, as a looper makes them

These cells build a song in which each section adds a part, as each pass of a looper does. The first slider sets the number of passes. The second makes the older ones softer, as **FADE** does. Listen for one new part every two bars.

```spl
use "songs"
use "widgets"
let passes = slider("passes", "Passes", 1, 6, 6)
let left_ = slider("left_", "Kept of the pass before, percent", 40, 100, 85)
```

```spl
song.init
song.name value="SIX PASSES"
song.bpm value=96
song.key value=7
song.scale value="MINOR"
let voices_ = [
  ["Felt piano, sampled", "g2@8 d3@8 | eb2@8 bb2@8"],
  ["Felt piano, sampled", "~@2 g3@2 bb3@2 d4@2 g3@2 bb3@2 d4@4 | ~@2 g3@2 bb3@2 eb4@2 g3@2 bb3@2 eb4@4"],
  ["Cello, sampled", "d3@16 | eb3@16"],
  ["Kalimba, sampled", "g4@3 bb4@3 d5@2 ~@8 | f5@3 d5@3 bb4@2 ~@8"],
  ["VOICE OOH", ""],
  ["Tin whistle, sampled", "~@8 d5@4 c5@4 | bb4@6 a4@2 g4@8"]
]
for t in range(passes.value)
  setup(t, 0, "PASS " + str(t + 1), round(82 * pow(left_.value / 100, passes.value - 1 - t)), [0, 0, 30])
  preset.load for="patch" name=t == 4 ? "Choir, sampled" : voices_[t][0] t=t
  if t == 4
    phrase.put t=t bar=1 bars=2 text="[g3,bb3,d4]@16 | [g3,bb3,eb4]@16"
  else
    phrase.put t=t bar=1 bars=2 text=voices_[t][1]
  end
end
for k in range(passes.value)
  let on = []
  for t in range(8)
    push(on, t <= k ? 0 : -1)
  end
  part(k, "PASS " + str(k + 1), 2, on)
end
```

### Two decks on two buses

This song has one beat for each deck, each on a bus of its own. The slider is the crossfader. Move it from 0 to 100, and listen to the second beat replace the first.

```spl
let cross = slider("cross", "From deck A to deck B", 0, 100, 50)
let low_swap = toggle("low_swap", "Take the bass out of B", true)
```

```spl
song.init
song.name value="A AND B"
song.bpm value=124
song.key value=9
song.scale value="MINOR"
drums(0, "A DRUMS", "Club kit", 78, [0, 0, 0])
beat("A", {K: "x...x...x...x...", C: "....x.......x...", O: "..x...x...x...x."}, 106, 72, 118, 0)
setup(1, 1, "A BASS", 74, [0, 0, 0])
preset.load for="patch" name="Fat saw bass" t=1
phrase.put t=1 bar=1 bars=1 text="~@2 a1@2 ~@2 a1@2 ~@2 a1@2 ~@2 g1@2"
drums(4, "B DRUMS", "Electro kit", 78, [0, 0, 0])
beat("B", {K: "x.....x...x.....", S: "....x.......x..x", H: "x.xxx.xxx.xxx.xx"}, 106, 66, 118, 0)
setup(2, 0, "B CHORDS", 66, [0, 0, 20])
preset.load for="patch" name="Poly synth" t=2
phrase.put t=2 bar=1 bars=1 text="[a3,c4,e4,g4]@3 ~@3 [a3,c4,e4,g4]@2 ~@4 [g3,b3,d4]@4"
group.add
group.rename g=0 value="DECK A"
group.add
group.rename g=1 value="DECK B"
track.out t=0 value=1
track.out t=1 value=1
track.out t=4 value=2
track.out t=2 value=2
group.level g=0 value=round(100 * cos(cross.value / 100 * 1.5708))
group.level g=1 value=round(100 * sin(cross.value / 100 * 1.5708))
if low_swap.value
  track.eqCut t=4 value=80
end
say "A at " + song.groups[0].level + ", B at " + song.groups[1].level
```

The two levels follow a sine and a cosine. The loudness then stays about the same in the middle.

### Zones in a script

This cell divides the keyboard at middle C and prints the two zones.

```spl
song.init
zone.add
zone.add
zone.hi z=0 value=59
zone.track z=0 value=1
zone.lo z=1 value=60
zone.track z=1 value=2
for z in song.zones as i
  say "Zone " + str(i + 1) + ": keys " + z.lo + " to " + z.hi + ", track " + str(z.t + 1)
end
```

[`zone.add`](ref/cmd-track.md#zone-add) and the commands beside it set every control of a zone.

## Notes

- The looper, the decks and the playlist are not part of the song. Use **KEEP** to put a loop into the song.
- The loops of the looper and of the Loss Studio are the same four loops.
- The studios are instruments made for playing by touch, such as [Acid Line](#/open/room/acid) and [Pulse](#/open/room/pulse). [Studios](studios.md) describes them.

## Related topics

- [Timeline](timeline.md) describes sections, scenes and transitions.
- [Recording](recording.md) puts audio on a track.
- [Automation](automation.md) edits the moves that you record.
- [Commands for loops and decks](ref/cmd-loop.md) lists the commands of the looper and the decks.
- [Commands for playing](ref/cmd-transport.md) lists the commands of the Perform view.
