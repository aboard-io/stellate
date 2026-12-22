# Follow along: Acid house

<!-- Follow along 1 -->

This is the companion to the [ACID HOUSE tutorial](#/open/tutorial/acid). The tutorial asks you to do each step by hand on the machine. Here each step is a line of SPL, so you can hear where it is going and see what your hands would have done.

## The beat

An empty song at 124. Kicks on every beat, a clap on two and four, and a hat halfway between the kicks.

```spl
use "songs"
song.init
song.name value="ACID HOUSE"
song.bpm value=124
track.select t=0
preset.load for="kit" name="CLUB" t=0
note.add notes=kit(0, {K: "x...x...x...x...", C: "....x.......x...", H: "..x...x...x...x."})
```

Count the four kicks. Can you hear the hat on each AND?

## Six gates

The bass is MONO, so a new note takes over from the last. Six steps are lit, with two side by side and gaps for the drums. Draw your own.

```spl
use "widgets"
let gates = steps("gates", "Gates", [1, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0])
let slides = steps("slides", "Slides", [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0])
let accents = steps("accents", "Accents", [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0])
```

```spl
track.select t=1
track.mode v=1
preset.load for="patch" name="ACID BOX" t=1
let ups = [0, 0, 0, 12, 7, 0, 0, 0, 0, 0, 3, 0, 5, 0, 10, 0]
for on in gates.value as s
  if on
    note.add notes=[{s: s, n: 33 + ups[s], l: slides.value[s] ? 2 : 1, v: accents.value[s] ? 122 : 92, g: slides.value[s], a: accents.value[s]}]
  end
end
```

A slide joins its note to the one before it. An accent hits harder and opens the filter.

## Play the filter

```spl
let cutoff = knob("cutoff", "Cutoff", 10, 120, 45)
let ring = knob("ring", "Resonance", 0, 127, 95)
```

```spl
track.select t=1
patch.value key="cut" value=cutoff.value
patch.value key="res" value=ring.value
```

Run it, then turn the cutoff slowly over four bars. Does the bass pull against the beat or move with it? Now do it by hand in the [tutorial](#/open/tutorial/acid), or carry on with [An acid line from nothing](acid.md).
