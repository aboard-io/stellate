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

Every effect costs a number of cycles, and [the list of inserts](ref/ref-inserts.md) gives the cost of each. In a song with a limit on effects, the program pays for them in order. The three send effects come first, then the inserts of the groups, then the inserts of the tracks.

In a song with the limit `effects`, an insert that cannot be paid for is passed over. The sound goes through it unchanged, and the effects after it may still work. A reverb is among the dearest effects, and a filter or a drive among the cheapest.

## Memory for recordings

Recordings that you bring in, samples that you make and wavetables that you draw share one memory. The samples that come with the program do not count.

The size of a recording is its length multiplied by its rate, and twice that for stereo. Half the rate takes half the memory, and removes the highest sounds.

## Setting limits on a song

A new song has no limits of its own. The box **Limits on the song** holds the song to what a smaller machine can do, and the engine then plays it that way. It is among **All settings** in the tab **Devices**.

![The limits on a song: 1 a whole set of limits, 2 one limit for each thing, 3 the sound of the converter](img/memory-limits.png)

To give a song a set of limits:

1. Click the name of a track.
2. Click the tab **Devices**, and press **All settings**.
3. Move to the right, to the box **Limits on the song**.
4. Choose a machine in the list, for example **32 operators**.
   The song now plays inside its limits.
5. Click **More** in the box to see each limit and to change one alone.

Choose **No limits** to take them all off. [Limits](limits.md#named-sets-of-limits) lists what each set holds.

## Making a song smaller

To make room, change one thing at a time in this order, and listen after each:

1. Shorten **Release** in the box **Shape** of the pads.
2. Take one copy off a voice that has several, with **Copies** under **More**.
3. Move a reverb from the effects of the tracks to a shared effect: see [Mixing](mixing.md).
4. Remove a voice of a sound that you cannot hear in the mix.
5. Take a note out of a full chord, when the bass has the same note.
   Fewer notes stop early after each change.

## Choosing how many notes sound at once

A song without limits of its own has 256 places for notes. **Voices** in the box **Limits on the song** sets a smaller number, from 8 to 256.

A single track can have a limit too. **Voices** under **More** in the box **Playing** of the tab **Devices** sets how many notes that track plays at once. At 0 the engine decides. At 1 the track plays one note at a time.

## When the sound clicks

A click means that the computer did not finish in time. The places can be free at the same moment.

To make less work for the computer:

1. Close other pages and programs that use the processor.
   The clicks stop if another program took the time.
2. Click **S** on one track after another while the song plays.
   A track that clicks alone is the one that asks the most.
3. Choose another sound for that track, or play fewer notes in it.
4. Turn off the effects that you do not hear.

## In SPL

A script can count the notes that sound together. This cell makes a song with a piano, a pad and a bass, and then says the largest number of notes in each track at one moment.

```spl
use "songs"
song.init
song.name value="COUNT ME"
song.bpm value=100
setup(2, 0, "KEYS", 68, [0, 0, 20])
preset.load for="patch" name="Tine piano, FM" track=2
phrase.put track=2 bar=1 bars=2 text="[a2,e3,c4,g4]@16 | [f2,c3,a3,e4]@16"
setup(3, 0, "PAD", 54, [0, 20, 30])
preset.load for="patch" name="Warm pad, sampled" track=3
phrase.put track=3 bar=1 bars=2 text="[c4,e4,g4,b4,d5]@16 | [a3,c4,e4,g4,b4]@16"
setup(1, 1, "BASS", 74, [0, 0, 0])
preset.load for="patch" name="Fat saw bass" track=1
phrase.put track=1 bar=1 bars=2 text="a1@6 a1@2 e2@8 | f1@6 f1@2 c2@8"
def most(notes, steps)
  let top = 0
  for s in 0..steps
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
    say f"{t.name}: {most(p.notes, p.len)} at once, {len(p.notes)} notes"
  end
end
```

The count leaves out the release. The real number is higher for the pad.

[`limits.set`](ref/cmd-song.md#limits-set) gives the song a limit. This cell leaves the song three notes at a time, which is fewer than the chords need. Play it, and listen for the notes that stop early.

```spl
limits.set key="voices" value=3
say song.limits
```

## Related topics

- [Limits](limits.md) for the limits a song can have, and the places of each operator
- [Mixing](mixing.md) for sharing an effect between tracks
- [The sound of a track](sound.md) for operators and unison
- [Samples](samples.md) for the length and the rate of a recording
