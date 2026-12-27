# Follow along: Acid house

<!-- tutorial -->

This page makes an acid house loop with scripts. Each cell makes one stage of the song and plays it.

## What you make

You make a loop of one bar with a kick, a clap, a hat and an acid bass, and two controls that move its filter. By the end you can place notes with a row of switches and tell a slide from an accent.

## Before you start

- Press the button under each cell in order. A cell that makes a sound has **Hear**, and the others have **Run**.
- Know that a bar has 16 steps, and that a beat is four of them.

## Make the beat

This cell makes an empty song at 124 beats per minute. A kick falls on every beat, a clap on beats two and four, and a hat halfway between the kicks.

```spl
use "songs"
song.init
song.name value="ACID HOUSE"
song.bpm value=124
track.select track=0
preset.load for="kit" name="Club kit" track=0
note.add notes=kit(0, {K: "x...x...x...x...", C: "....x.......x...", H: "..x...x...x...x."})
```

Listen for the four kicks, and for the hat between them.

## Choose six steps for the bass

The bass is on a track in **MONO**, so a new note takes over from the last one. This cell makes three rows of switches: which steps have a note, which notes slide, and which notes have an accent.

```spl
use "widgets"
let gates = steps("gates", "Gates", [1, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0])
let slides = steps("slides", "Slides", [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0])
let accents = steps("accents", "Accents", [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0])
```

This cell writes the notes.

```spl
track.select track=1
track.mode mode=1
preset.load for="patch" name="Acid bass" track=1
let ups = [0, 0, 0, 12, 7, 0, 0, 0, 0, 0, 3, 0, 5, 0, 10, 0]
for on in gates.value as s
  if on
    note.add notes=[{s: s, n: 33 + ups[s], l: slides.value[s] ? 2 : 1, v: accents.value[s] ? 122 : 92, g: slides.value[s], a: accents.value[s]}]
  end
end
```

Listen for the slide on step 5, where the pitch glides from the note before. The two accents, on steps 1 and 11, are louder and brighter.
To write another line, switch a gate on beside another one, and give the second note a slide. A slide needs a note on the step before it.

## Move the filter

This cell makes two controls.

```spl
let cutoff = knob("cutoff", "Cutoff", 10, 120, 45)
let ring = knob("ring", "Resonance", 0, 127, 95)
```

This cell gives them to the sound of the bass.

```spl
track.select track=1
patch.value key="cut" value=cutoff.value
patch.value key="res" value=ring.value
```

Drag **Cutoff** slowly from low to high over four bars. The bass gets brighter and comes forward in the mix. Lower **Resonance** to hear the filter without its whistle.

## Where to go next

- [The lessons on bass lines](#course:bass/in): lesson 9 is the acid line. Write a bass with accents and slides, and have it checked.
- [An acid line](acid.md): a longer line, with a lane for the filter and a second voice.
- [Filters](filters.md): what cutoff and resonance do.
