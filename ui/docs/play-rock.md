# Follow along: Rock

<!-- tutorial -->

This page makes a rock song with scripts. The song has a drum beat, a bass and a guitar that enters after eight bars.

## What you make

You make a song of 16 bars with drums, bass and power chords. By the end you can write a backbeat, build a power chord from one note, and hold a part back until a later section.

## Before you start

- Press the button under each cell in order. A cell that makes a sound has **Hear**, and the others have **Run**.

- Know that a bar has 16 steps, and that a beat is four of them.

## Make the backbeat

A backbeat is a snare on beats two and four. The kick falls on beats one and three and once more, half a beat after three.

```spl
use "songs"
song.init
song.name value="ROCK"
song.bpm value=132
track.select track=0
preset.load for="kit" name="Power kit, sampled" track=0
note.add notes=kit(0, {K: "x.......x.x.....", S: "....x.......x...", H: "x.x.x.x.x.x.x.x."})
```

Count one, TWO, three, FOUR. The snare falls on TWO and FOUR.

## Add a power chord

A power chord has two notes a perfect fifth apart, which is seven semitones. It has no third, so it is neither major nor minor. This cell makes a slider for the distance.

```spl
use "widgets"
let gap = slider("gap", "Semitones apart", 3, 12, 7)
```

This cell writes the guitar: a riff of four low notes, and a second note above each.

```spl
track.select track=2
preset.load for="patch" name="Driven guitar, sampled" track=2
track.level track=2 value=52
let riff = [[0, 40, 6], [6, 43, 2], [8, 45, 6], [14, 43, 2]]
note.add notes=line(riff, 100)
for x in riff
  note.add notes=[{s: x[0], n: x[1] + gap.value, l: x[2], v: 100}]
end
```

Listen to the chord at 7. Move the slider to 6 or 8 and listen again. With distortion, those distances sound rougher than the fifth.

## Add the bass

The bass plays two notes for each beat and follows the riff.

```spl
track.select track=1
preset.load for="patch" name="Fat saw bass" track=1
let pulse_ = []
for s in 0..16 by 2
  push(pulse_, {s: s, n: s < 6 ? 28 : s < 8 ? 31 : s < 14 ? 33 : 31, l: 2, v: s % 4 == 0 ? 104 : 88})
end
note.add notes=pulse_
```

Listen for the even pulse under the longer notes of the guitar.

## Hold the guitar back

This cell writes two sections of eight bars. The guitar rests in the first.

```spl
part(0, "WITHOUT", 8, [0, 0, -1, -1, -1, -1, -1, -1])
part(1, "WITH", 8, [0, 0, 0, -1, -1, -1, -1, -1])
section.select section=0
```

Listen for the guitar at bar 9. To compare, rest the drums instead: change the first number of the first list to `-1` and the third to `0`.

## Where to go next

- [The lessons on drums](#course:drums/in): lesson 2 is the backbeat. Write a backbeat, and have it checked.
- [Follow along: The return](play-return.md): another song that uses a rest.
- [Chords](chords.md): how chords are built.
- [Timeline](timeline.md): the parts of a song in the window.
