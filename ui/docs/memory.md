# Memory and the budget
<!-- guide -->

The budget is the amount of sound that a song can make at one time. It has three parts: places for notes, processing for effects, and memory for recordings. A song can set a limit on each part, and then it plays the same on every computer.

## Purpose

Read this chapter when a note ends too early, when an effect has no sound, or when a recording does not fit. A new song has no limits of its own, so the only limit is the speed of the computer: see [When the sound clicks](#when-the-sound-clicks). A song can also carry limits, and [Limits](limits.md#what-a-song-may-use) has the range of each. This chapter describes how each part is used, and how to use less.

## Places for notes

Every note that sounds takes places from one pool. The number depends on the sound:

- Each operator takes places, and a complex one takes more. An oscillator takes few, and a model of an instrument takes many.
- Copies in unison multiply the places of an oscillator.
- A filter adds to the note.
- A note keeps its places until its release has ended. A pad with a long release has the notes of two chords for some time after each change.

A song can limit the pool. When it is empty and a new note begins, the program ends another one. It takes a note that has been released first, then the quietest, then the oldest. It fades the note in a few thousandths of a second, so you hear a note that stops early and no click.

## Processing for effects

Every effect costs a number of cycles, and [the list of inserts](ref/ref-inserts.md) gives the cost of each. The program pays for the three send effects first, then for the inserts of the groups, then for the inserts of the tracks from first to last.

In a song with the limit `effects`, an insert that cannot be paid for is passed over. The sound goes through it unchanged, and the effects after it may still work. A reverb is among the dearest effects, and a filter or a drive among the cheapest.

## Memory for recordings

Recordings that you bring in, samples that you make and wavetables that you draw share one memory. The samples that come with the program do not count.

The size of a recording is its length multiplied by its rate, and twice that for stereo. Half the rate takes half the memory, and removes the highest sounds.

## The processor window

The processor window shows how much of the computer's time the sound takes, and how many places the notes take.

![The processor window: 1 the time in use, 2 the last minute, 3 the highest value, 4 the breaks, 5 the button that starts the counts again, 6 the time of each track, 7 the places in use, 8 the most places at once, 9 the details](img/memory-processor.png)

Table: The parts of the processor window

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| The large number | Percent | None | Shows how much of the time that there is to make the sound is used. |
| The graph | One minute | None | Shows the same number over the last minute. Over the red line the sound breaks up. |
| **Highest** | Percent | None | Shows the highest value so far. |
| **Breaks in the sound** | Number | 0 | Counts the times that the sound was late, which you hear as clicks. |
| **COUNT AGAIN** | Button | None | Starts the highest value and the breaks from nothing. |
| **Which track asks the most** | Percent | None | Shows the time that each track takes, the largest first. |
| **Voices** | Places | None | Shows the places in use, and how many there are. |
| **The most at once** | **256**, **512**, **2048** | **256** | Chooses the number of places, in a song without limits. |
| **DETAILS** | Button | Closed | Opens the time of each part of the sound, the memory, and facts about the computer. |

Under **DETAILS**, **Samples and recordings** shows how much of the memory for recordings is in use.

## Finding what takes the most

To find the track that takes the most time:

1. Open [the processor window](#/?over=cpu).
2. Click **COUNT AGAIN**.
3. Close the window, and start the song.
4. Open the window again at the loudest section.
   The track at the top of the list on the left takes the most time.
5. Look at **Voices**.
   When the two numbers are close, new notes end old ones.

## Making a song smaller

To make room, change one thing at a time in this order, and listen after each:

1. Shorten the release of the pads.
2. Take one copy off the unison of a sound with several.
3. Move a reverb from the inserts of the tracks to a send: see [Mixing](mixing.md).
4. Remove an operator that you cannot hear in the mix.
5. Take a note out of a full chord, when the bass has the same note.
   The window shows fewer places after each change.

## Choosing how many notes sound at once

A song without limits of its own has 256, 512 or 2,048 places. To choose:

1. Open [the processor window](#/?over=cpu).
2. Click **256**, **512** or **2048** under **The most at once**.
   The second number of **Voices** changes.

The choice is saved in the song. More places ask more of the computer, so look at the large number after the change.

> **Warning:** In a song with limits of its own, these three buttons do something else. Each press replaces all the limits of the song with the next [named set](limits.md#named-sets-of-limits). Undo brings them back. Use [`limits.set`](ref/cmd-song.md#limits-set) in such a song.

## When the sound clicks

A click means that the computer did not finish in time. The places can be free at the same moment.

To make less work for the computer:

1. Close other pages and programs that use the processor.
2. Make the song smaller, as in the procedure before.
   The number under **Breaks in the sound** stops rising.

## In SPL

A script can count the notes that sound together. This cell makes a song with a piano, a pad and a bass, and then says the largest number of notes in each track at one moment.

```spl
use "songs"
song.init
song.name value="COUNT ME"
song.bpm value=100
setup(2, 0, "KEYS", 68, [0, 0, 20])
preset.load for="patch" name="Tine piano, FM" t=2
phrase.put t=2 bar=1 bars=2 text="[a2,e3,c4,g4]@16 | [f2,c3,a3,e4]@16"
setup(3, 0, "PAD", 54, [0, 20, 30])
preset.load for="patch" name="Warm pad, sampled" t=3
phrase.put t=3 bar=1 bars=2 text="[c4,e4,g4,b4,d5]@16 | [a3,c4,e4,g4,b4]@16"
setup(1, 1, "BASS", 74, [0, 0, 0])
preset.load for="patch" name="Fat saw bass" t=1
phrase.put t=1 bar=1 bars=2 text="a1@6 a1@2 e2@8 | f1@6 f1@2 c2@8"
def most(notes, steps)
  let top = 0
  for s in range(steps)
    let n = 0
    for x in notes
      if x.s <= s and x.s + x.l > s
        n = n + 1
      end
    end
    top = max(top, n)
  end
  return top
end
for t in song.tracks
  let p = t.patterns[0]
  if len(p.notes) > 0
    say t.name + ": " + most(p.notes, p.len) + " at once, " + len(p.notes) + " notes"
  end
end
```

The count leaves out the release. The real number is higher for the pad.

[`limits.set`](ref/cmd-song.md#limits-set) gives the song a limit. This cell leaves the song three notes at a time, which is fewer than the chords need. Play it, and listen for the notes that stop early.

```spl
limits.set key="voices" value=3
say song.limits
```

## Notes

- The full machine shows the same amounts on its MEMORY page: see [The MEMORY page](ref/page-memory.md).

## Related topics

- [Limits](limits.md) for the limits a song can have, and the places of each operator
- [Mixing](mixing.md) for sharing an effect between tracks
- [The sound of a track](sound.md) for operators and unison
- [Samples](samples.md) for the length and the rate of a recording
