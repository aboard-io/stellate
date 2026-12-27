# Playing live

<!-- guide -->

Playing live means changing the music by hand while it plays: holding a part, bending the sound, recording loops and mixing two songs. Open **Studios** in the browser to find **Remix** and **Decks**. For keys and loops, select a track and open **Devices**.

## Purpose

Use these tools to perform in front of people, or to find an arrangement by playing it.

Table: The tools for playing live

| Tool | Where | Use it for |
| --- | --- | --- |
| Repeat | The bar | Repeating one part while you work or play. |
| Moves | **Remix** | Bending the whole song, or one track, while you hold a button. |
| Keys | **Devices** | [Playing the chosen track](midi.md#playing-from-the-keys) over the song. |
| Looper | **Devices**, **Loops** | Recording a voice or an instrument in layers. |
| Remix | [The Remix room](#room:remix/in) | Starting the parts of the song in a new order. |
| Decks | [The Decks room](#room:decks/in) | Mixing two songs. |
| Picture | **Video** | Showing [the picture](video.md) to an audience. |

## Holding a part

To repeat one part of the song:

1. Click the name of the part above the bars.
2. Press the button with two arrows in the bar.
   The button lights, and the part starts again each time it ends.
3. Press the button again to let the song continue.

[Arranging a song](timeline.md) describes the parts.

## Bending the sound while it plays

The twelve moves sit below the parts in **Remix**. A move works while you hold it, and the song goes on as before when you let go.

To play a move:

1. Open [Remix](#room:remix/in) in **Studios**.
2. Choose **Everything** or one track beside **What they move**.
3. Press the play button in the bar.
4. Hold **Filter drop**.
   The sound gets darker while you hold it, and comes back when you let go.

[Controls](ref/ref-controls.md) says what each move does.

## The looper

The looper has four loops. Each loop records the chosen track or the microphone, and can take layers on top of the first recording. When the song plays, a loop starts and ends on a bar, so it stays in time.

![The box Loops while the first loop plays: 1 the loop, 2 takes the last layer off, 3 stops the loop, 4 empties it, 5 opens its other settings](img/live-looper.png)

A loop is one round button. It always does the next thing: it records, plays or adds a layer. The word under it says what it does now.

> **Warning:** Use headphones when a loop records the microphone. The microphone can pick up the speakers.

To record a loop with two layers:

1. Select a track and open **Devices**. Scroll to **Loops**.
2. Choose the track, or **Microphone**, in the menu **Record** of the box **Loops**.
3. Choose **2 bars** in the menu **For**.
4. Press the play button in the bar.
5. Press **Loop 1**.
   It records for two bars from the next bar, and then it plays by itself.
6. Press **Loop 1** again.
   What sounds now goes on top of the loop.
7. Press **Loop 1** again to keep the layer.
8. Press **Undo** in the box to take the layer off.

**Stop** stops the loop, and **Clear** empties it. **More** opens its level, **Keeps**, and the buttons that halve, double and reverse it. **Keeps** sets how much of the older layers stays under a new one.

## Making a remix

In the Remix room you start the parts of the song by hand, and the room writes down what you do.

To record a remix:

1. Open [Remix](#room:remix/in) in **Studios**.
   The room shows a column for each part, and a row for each track.
2. Press **Record a remix**.
3. Press the names of the parts in the order that you want.
   Each part starts when its turn comes.
4. Press **Stop and keep it**.
   The parts of the song are now in the order that you played. **Undo** brings the old order back.

You can also press one sound of a part. It starts at the next bar and plays with the sounds of the other tracks. Press it again to take it away.

Press **End** to let everything go at the next bar. A sound that you press before the bar stays, and only the others go.

To do the same from a controller, open **Controls** and choose **Clips** over the pads. Each column of pads is a track, and each step button is a part.

## Mixing two songs on the decks

The Decks room has two decks and a fader between them. Deck A has the song that is open. Your song does not change.

To mix a second song in:

1. Open [Decks](#room:decks/in) in **Studios**.
   Deck A gets the song ready, and a number shows how much is done.
2. Press **Choose a song** on deck B, and choose one.
   The songs you kept are in the list under **Yours**.
   The songs are in the order of their tempo.
3. Press A to play deck A.
4. Press **Match tempo** on deck B.
   Deck B gets the speed of deck A.
5. Press B to play deck B.
   The text between the decks says whether the beats are together, and which deck to push on or to hold back.
6. Drag **Crossfader** slowly from A to B.
   The second song takes the place of the first.

**Set cue** marks a place on a deck, and **Back to cue** returns to it. Two songs with a full bass sound heavy together: lower **Low** on one deck before you cross over.

## In SPL

### Layers, as a looper makes them

These cells build a song in which each section adds a part, as each pass of a looper does. The first slider sets the number of passes. The second makes the older ones softer, as **Keeps** does. Listen for one new part every two bars.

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
for t in 0..passes.value
  setup(t, 0, f"PASS {t + 1}", round(82 * pow(left_.value / 100, passes.value - 1 - t)), [0, 0, 30])
  preset.load for="patch" name=t == 4 ? "Choir, sampled" : voices_[t][0] track=t
  if t == 4
    phrase.put track=t bar=1 bars=2 text="[g3,bb3,d4]@16 | [g3,bb3,eb4]@16"
  else
    phrase.put track=t bar=1 bars=2 text=voices_[t][1]
  end
end
for k in 0..passes.value
  let on = []
  for t in 0..8
    push(on, t <= k ? 0 : -1)
  end
  part(k, f"PASS {k + 1}", 2, on)
end
```

### Two decks in two groups

This song has one beat for each deck, each in a group of its own. The slider is the crossfader. Move it from 0 to 100, and listen to the second beat replace the first. The switch takes the bass out of the second beat.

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
preset.load for="patch" name="Fat saw bass" track=1
phrase.put track=1 bar=1 bars=1 text="~@2 a1@2 ~@2 a1@2 ~@2 a1@2 ~@2 g1@2"
drums(4, "B DRUMS", "Electro kit", 78, [0, 0, 0])
beat("B", {K: "x.....x...x.....", S: "....x.......x..x", H: "x.xxx.xxx.xxx.xx"}, 106, 66, 118, 0)
setup(2, 0, "B CHORDS", 66, [0, 0, 20])
preset.load for="patch" name="Poly synth" track=2
phrase.put track=2 bar=1 bars=1 text="[a3,c4,e4,g4]@3 ~@3 [a3,c4,e4,g4]@2 ~@4 [g3,b3,d4]@4"
group.add
group.rename bus=0 value="DECK A"
group.add
group.rename bus=1 value="DECK B"
track.out track=0 value=1
track.out track=1 value=1
track.out track=4 value=2
track.out track=2 value=2
group.level bus=0 value=round(100 * cos(cross.value / 100 * 1.5708))
group.level bus=1 value=round(100 * sin(cross.value / 100 * 1.5708))
if low_swap.value
  track.eqCut track=4 value=80
end
say f"A at {song.groups[0].level}, B at {song.groups[1].level}"
```

The two levels follow a sine and a cosine. The loudness then stays about the same in the middle.

## Notes

- The loops go on when you open another tab, and they are lost when you load the page again.
- A loop that you recorded is not in [an exported file](exporting.md). To keep what you play, [record it on a track](recording.md), or [record the notes](midi.md#recording-notes-from-the-keys).
- When the song is stopped, the length of the first loop sets the tempo of the song. Start the song first to keep its tempo.

## Related topics

- [Arranging a song](timeline.md) describes parts and transitions.
- [Recording audio](recording.md) puts recordings on a track, where you can edit them.
- [Studios](studios.md) describes the instruments made for playing by touch.
- [Commands for loops and decks](ref/cmd-loop.md) lists the commands of the looper and the decks.
