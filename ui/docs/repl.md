# How the REPL thinks

<!-- Start here 2 -->

The REPL is the line you type at, on the timeline. It is quicker than SPL for notes, because it remembers where you are: a track, a section, some measures. Every line works on that place.

The boxes on this page hold lines as you would type them there, one after another. They work on a song of this page's own.

## Where you are

`in` goes somewhere. A track can be its number or its letter, `s` is a section and `m` is measures. Then `=` replaces the notes there.

```repl new
bpm 112
in b
preset fat bass
= c2 eb2 g2 bb2
```

Four words, four notes. Each took a quarter of the bar.

## A division, and a unit

By default the notes you type share the measure between them. Type four and they are quarters. Type sixteen and they are sixteenths. `*` repeats: this is sixteen notes, so each is a sixteenth.

```repl
= c2 * 16
```

Sometimes you want to say how long a note is and let the line grow. That is `unit`. After `unit 1/8`, each word is an eighth, however many you type.

```repl
unit 1/8
= c2 c2 eb2 c2 f2 c2 bb1 c2
```

`unit off` goes back to sharing the measure.

## Groups

Square brackets divide one word's time again. A comma inside brackets stacks. `~` is a rest and `@` makes a word longer than its neighbours.

```repl
unit off
in 3
preset poly synth
= [c4,eb4,g4]@3 ~ [~ [bb3,d4,g4]]@2 [c4 d4 eb4 f4]@2
```

Read it aloud: a long chord, a gap, a late chord, a quick run of four.

## Shorter, slid, struck

A line of notes is only the start. The commands below change the notes that are there. `gate` is how much of its length a note sounds. `slide` and `accent` take step numbers, counted from 0.

```repl new
bpm 126
in b
preset acid box
= a1 a1 a2 a1 c2 a1 g1 a1 a1 e2 a1 a2 a1 g1 c2 b1
gate 55
slide 2 9 14
accent 0 4 11
cutoff 28 96
```

`cutoff 28 96` draws a sweep over the pattern, from closed to open. Type `cutoff 28 96 40` instead and it comes back down.

## Drums are drawn

On a drum track a line is a picture of the bar. Give a pad's name, then its steps.

```repl
in d
preset club
drums kick x...x...x...x... clap ....x.......x... hat ..x...x...x...x.
```

A Euclid rhythm spreads a number of hits as evenly as it can. Here are five in sixteen on the bass's note, on another track.

```repl
in 4
preset kalimba
euclid 5 16 e4
```

## A machine that plays for you

A mangle sits on a pattern and changes its notes as they play. The written notes stay as they are. `mangle acid` makes up a bass line from a seed; the same seed always gives the same line.

```repl
in b
mangle acid seed 7 density 80 lock on
```

`mangle 1 off` turns it off. Change the seed and run the box for another line.

## The same thing in SPL

Each of those lines makes the same edits a script can make. When you want to keep what you did, name it, or work it out from a formula, write SPL. This box goes on from the song the REPL lines made.

```spl
let bass = song.tracks[1].patterns[0]
say "The bass has " + len(bass.notes) + " notes in " + bass.len + " steps."
for n in bass.notes
  if n.a
    say "step " + n.s + " is accented"
  end
end
```

A line the REPL does not know is tried as SPL, so `say 3 * 12` works there too. `help` lists every command.
