# The films library

<!-- reference -->

Films made as they were on tape and on film: a song's own sounds printed to tape and laid on three decks, and short loops.

```text
use "films"
```

It brings in [`songs`](lib-songs.md), [`hundred`](lib-hundred.md), and their functions work too.

Table: Functions of films

| Function | What it does |
| --- | --- |
| [`loops`](#loops) | The tracks from T on: a Hundred for each of STUDIES, [name, key, study (hundred.spl's), gain in dB]. |
| [`found`](#found) | Track T an empty sound for something found: no filter, one voice, GAIN dB louder. |
| [`metal`](#metal) | Two notes of struck metal that ring for a second and a half. |
| [`sweep`](#sweep) | A tone that climbs from 60 to 580 Hz in two seconds, in from nothing and out again. |
| [`pulses`](#pulses) | Five bursts of noise, 0.4 seconds apart. |
| [`printed`](#printed) | Track T's second bar (the first is still ringing in it) printed to tape. |
| [`deck`](#deck) | An audio track called NAME after the others, for tape. |
| [`echo`](#echo) | Delaylab time, feedback and level for all the decks. |
| [`tape`](#tape) | A piece of tape on deck T: MEDIA from bar BAR (from 0), its first STEPS sixteenths. |
| [`score`](#score) | The whole score on DECKS. |
| [`found_sounds`](#found-sounds) | The three found sounds on the tracks from T on. |
| [`negative`](#negative) | A strip of 64 frames of one solid or a row of them, turning. |
| [`strip`](#strip) | A strip as a picture: negative K, round again after FRAMES of its 64. |
| [`mark`](#mark) | A mark made by hand on frame F of 64. |
| [`drawn_line`](#drawn-line) | A line drawn down frame F at X (from 0 to 384), as a hand draws it. |
| [`contact`](#contact) | The two strips of S printed one over the other, as one thing: a and b [negative, frames in its loop], light (how much of b, 0 to 100), across (how far b is off its place, %), how (as the step STRIPS has it), marks, late (earlier frames printed in, each [beats, light]), fault [type, settings], weave, rate (frames a second). |
| [`fault`](#fault) | What goes wrong with a print, on every beat or bar (DRIVE): its rows slide or smear, or parts of it stay behind (HOW: "Hold"). |
| [`words`](#words) | Words on the film over a dark band: TITLE and LINE under it, WIDE % of the picture, from beat AT for LEN beats, fading in or out over FADE [in, out]. |
| [`still`](#still) | A place that nothing moves from. |

## loops

```text
loops(t, studies)
```

The tracks from T on: a Hundred for each of STUDIES, [name, key, study (hundred.spl's), gain in dB]. The first is built, and each other is a copy of the one before with other settings, which is much quicker than building it. (No two tracks have quite the same Hundred: what runs free in it starts elsewhere. So the gains are by how loud each came out.) Their tapes, as SCORE wants them.

Table: Parameters of loops

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `studies` |  |  |

## found

```text
found(t, name, gain)
```

Track T an empty sound for something found: no filter, one voice, GAIN dB louder.

Table: Parameters of found

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `name` |  |  |
| `gain` |  |  |

## metal

```text
metal(t)
```

Two notes of struck metal that ring for a second and a half.

Table: Parameters of metal

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |

## sweep

```text
sweep(t)
```

A tone that climbs from 60 to 580 Hz in two seconds, in from nothing and out again.

Table: Parameters of sweep

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |

## pulses

```text
pulses(t)
```

Five bursts of noise, 0.4 seconds apart.

Table: Parameters of pulses

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |

## printed

```text
printed(t)
```

Track T's second bar (the first is still ringing in it) printed to tape. The number of the recording.

Table: Parameters of printed

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |

## deck

```text
deck(name)
```

An audio track called NAME after the others, for tape.

Table: Parameters of deck

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## echo

```text
echo(decks, time, feedback, level)
```

Delaylab time, feedback and level for all the decks.

Table: Parameters of echo

| Parameter | Type | Description |
| --- | --- | --- |
| `decks` |  |  |
| `time` |  |  |
| `feedback` |  |  |
| `level` |  |  |

## tape

```text
tape(t, media, name, bar, steps, s)
```

A piece of tape on deck T: MEDIA from bar BAR (from 0), its first STEPS sixteenths. S: speed (1), copies (1), level (100), back (true: backwards), late (sixteenths after the bar) and fade (seconds at its end).

Table: Parameters of tape

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `media` |  |  |
| `name` |  |  |
| `bar` |  |  |
| `steps` |  |  |
| `s` |  |  |

## score

```text
score(decks, tapes, bars, cues, fade)
```

The whole score on DECKS. CUES: a list a cue of BARS bars, and in it for each deck [loop, speed, copies, level, backwards, sixteenths late], where a loop is its place in TAPES, each [recording, name, sixteenths]. The last cue goes down over FADE seconds.

Table: Parameters of score

| Parameter | Type | Description |
| --- | --- | --- |
| `decks` |  |  |
| `tapes` |  |  |
| `bars` |  |  |
| `cues` |  |  |
| `fade` |  |  |

## found_sounds

```text
found_sounds(t)
```

The three found sounds on the tracks from T on. Their tapes, as SCORE wants them: each lasts two seconds.

Table: Parameters of found_sounds

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |

## negative

```text
negative(k, bg, s)
```

A strip of 64 frames of one solid or a row of them, turning. S: kind, style, colour, count, gap, wide, tilt, turn.

Table: Parameters of negative

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |
| `bg` |  |  |
| `s` |  |  |

## strip

```text
strip(k, frames)
```

A strip as a picture: negative K, round again after FRAMES of its 64.

Table: Parameters of strip

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |
| `frames` |  |  |

## mark

```text
mark(f, tool, wide, xs, ys)
```

A mark made by hand on frame F of 64.

Table: Parameters of mark

| Parameter | Type | Description |
| --- | --- | --- |
| `f` |  |  |
| `tool` |  |  |
| `wide` |  |  |
| `xs` |  |  |
| `ys` |  |  |

## drawn_line

```text
drawn_line(f, tool, wide, x)
```

A line drawn down frame F at X (from 0 to 384), as a hand draws it.

Table: Parameters of drawn_line

| Parameter | Type | Description |
| --- | --- | --- |
| `f` |  |  |
| `tool` |  |  |
| `wide` |  |  |
| `x` |  |  |

## contact

```text
contact(s)
```

The two strips of S printed one over the other, as one thing: a and b [negative, frames in its loop], light (how much of b, 0 to 100), across (how far b is off its place, %), how (as the step STRIPS has it), marks, late (earlier frames printed in, each [beats, light]), fault [type, settings], weave, rate (frames a second).

Table: Parameters of contact

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## fault

```text
fault(how, amount, drive, chance)
```

What goes wrong with a print, on every beat or bar (DRIVE): its rows slide or smear, or parts of it stay behind (HOW: "Hold").

Table: Parameters of fault

| Parameter | Type | Description |
| --- | --- | --- |
| `how` |  |  |
| `amount` |  |  |
| `drive` |  |  |
| `chance` |  |  |

## words

```text
words(title, line, colour, wide, at, long, fade)
```

Words on the film over a dark band: TITLE and LINE under it, WIDE % of the picture, from beat AT for LEN beats, fading in or out over FADE [in, out].

Table: Parameters of words

| Parameter | Type | Description |
| --- | --- | --- |
| `title` |  |  |
| `line` |  |  |
| `colour` |  |  |
| `wide` |  |  |
| `at` |  |  |
| `long` |  |  |
| `fade` |  |  |

## still

```text
still(x, y, w, h, opacity)
```

A place that nothing moves from.

Table: Parameters of still

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `y` |  |  |
| `w` |  |  |
| `h` |  |  |
| `opacity` |  |  |
