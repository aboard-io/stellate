# Playing live

<!-- guide -->

Playing live means changing the music by hand while it plays: repeating a section, recording loops and mixing two songs. The timeline plays on its own, and the tools in this chapter play over it.

## Purpose

Use these tools to perform in front of people, or to find an arrangement by playing it. The menu command **SONG > Perform: looper, decks and zones** opens the Perform window, which holds three of them.

Table: The tools for playing live

| Tool | Where | Use it for |
| --- | --- | --- |
| Section loop | [The timeline](#/) | Repeating one section while you work or play. |
| Looper | [Perform, **LOOPER**](#/?over=perform/looper) | Recording a voice or an instrument in layers. |
| Decks | [The DJ studio](#/open/room/dj) | Mixing two songs. |
| Key zones | Perform, **KEY ZONES** | [Dividing a keyboard](midi.md#splitting-the-keyboard) between tracks. |
| Keyboard | The top bar, "Show the keyboard" | Playing the selected track over the song. |
| Picture | The head of the **VIDEO** row, "The video, full screen" | Showing [the picture](video.md) to an audience. |

## Holding a section

To repeat one section of the song:

1. Open [the timeline](#/).
2. Double-click the name of a section.
   The section plays and starts again when it ends.
3. Press Escape to let the song continue.

[Timeline](timeline.md) describes the sections.

## The looper

The looper records the microphone into four loops. Each loop can take layers on top of the first recording. When the song plays, a loop starts and ends on a bar, so it stays in time.

![The looper: 1 the three tools, 2 a loop, 3 the large button, 4 the level of the loop, 5 how much of the older layers stays, 6 where the loop plays through, 7 plays the microphone](img/live-looper.png)

The large button changes its name. It always does the next thing for the chosen loop: it records, plays or adds a layer.

> **Warning:** Use headphones when **MICROPHONE** is on. The microphone can pick up the speakers and make a loud howl.

To record a loop with two layers:

1. Click **PLAY** in the top bar.
2. Choose **SONG > Perform: looper, decks and zones**.
3. Click **RECORD**.
   The first time, the browser asks for the microphone. The loop records from the next bar, and the button says **FINISH AND PLAY**.
4. Click **FINISH AND PLAY**.
   The loop ends at the next bar and plays again and again. Its card shows its length in bars.
5. Click **ADD A LAYER**.
   What you play now goes on top of the loop.
6. Click **KEEP AND PLAY** to stop adding.
7. Click **UNDO** to remove the last layer.

To record another loop, click its card and click **RECORD**.

> **Note:** When the song is stopped, the first loop records at once, and its length sets the tempo of the song. Start the song first to keep its tempo.

Table: Controls of the looper

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| Loop card | 1 to 4 | 1 | Chooses the loop, and shows what it does. |
| **RECORD** | Button | None | Records from the next bar. **CANCEL** in its place gives up before that bar. |
| **FINISH AND PLAY** | Button | None | Ends the recording and plays the loop. |
| **ADD A LAYER** | Button | None | Records more on top of the loop. |
| **KEEP AND PLAY** | Button | None | Ends the layer. |
| **STOP** | Button | None | Stops the loop at the bar. |
| **UNDO**, **REDO** | Button | None | Removes the last layer, and brings it back. |
| **MORE > Half as long** | Command | None | Keeps the first half of the loop. |
| **MORE > Twice as long** | Command | None | Doubles the length of the loop. |
| **MORE > Backwards** | Command | None | Plays the loop backwards. |
| **MORE > Clear the loop** | Command | None | Empties the loop. |
| Level, with the number of the loop | 0 to 200% | 100% | Sets the level of the chosen loop. |
| **KEEP OLD LAYERS** | 0 to 100% | 100% | Sets how much of the older layers stays under a new one. |
| **PLAYS THROUGH** | The mix, or a track | The mix | Sends the loop through the effects of a track. |
| **MICROPHONE OFF** | ON, OFF | OFF | Plays the microphone, so that you hear yourself. |

## Mixing two songs on the decks

The DJ studio has two records and a mixer. It teaches a mix in 8 steps: to start a record, to match the tempo, to change the bass and to cross over. Your own song stays as it is.

To make the first step of a mix:

1. Open the Perform window and click **DECKS**.
2. Click **OPEN THE DJ STUDIO**.
   Two bars show how much of the records is loaded.
3. Click **PLAY A**.
   The first record plays, and its beats move past the red line.
4. Follow the text at the top of the studio.
   A green line shows how many steps are done.

**SHOW ME** does a step for you, and **SKIP** goes to the next one. **TIMELINE** returns to your song. [Studios](studios.md) describes the other studios for playing.

## In SPL

### Layers, as a looper makes them

These cells build a song in which each section adds a part, as each pass of a looper does. The first slider sets the number of passes. The second makes the older ones softer, as **KEEP OLD LAYERS** does. Listen for one new part every two bars.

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

## Notes

- The Perform window can stay open while the song plays. Escape closes it, and the loops go on.
- The loops are lost when you load the page again. A loop that you recorded while the song played is not in [an exported file](exporting.md). To keep what you play, [record it on an audio track](recording.md).
- The looper has no control for a foot pedal.

## Related topics

- [Timeline](timeline.md) describes sections, scenes and transitions.
- [Recording audio](recording.md) puts recordings on a track, where you can edit them.
- [Studios](studios.md) describes the instruments made for playing by touch.
- [Commands for loops and decks](ref/cmd-loop.md) lists the commands of the looper and the decks.
