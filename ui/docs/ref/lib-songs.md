# The songs library

<!-- reference -->

The demo songs' own words (ui/spl/songs/*.spl): a track set up, a chord sequence, a drum pattern from lines, the song.

```text
use "songs"
```

It brings in [`notes`](lib-notes.md), and their functions work too.

Table: Functions of songs

| Function | What it does |
| --- | --- |
| [`setup`](#setup) | A track shown and set up: its mode (0 POLY, 1 MONO, 2 DRUMS), name, level and its three sends. |
| [`tracks`](#tracks) | The song down to N tracks, the last ones taken away. |
| [`sequence`](#sequence) | Sequence P as these chords, each [numeral, quality] a bar of 4 beats. |
| [`beat`](#beat) | The shown drum pattern, named, from lines of x (a hit), X (a loud one) and . |
| [`part`](#part) | Section K of the song: a new scene after the one before, named, BARS long, playing pattern PATS[t] on each track (-1: silent). |
| [`again`](#again) | Scene I again, as section K, BARS long. |
| [`lane`](#lane) | A lane on the shown pattern to DST, a value a step. |
| [`sub`](#sub) | A SUB on the shown pattern (from step S for STEPS, rows LO to HI): its variant A the notes written there, played REP times, then each further variant a list of notes, steps counted from the SUB's start, played once. |
| [`fade`](#fade) | A lane that plays once through, then holds its last value (a fade in or out). |
| [`ramp`](#ramp) | N values from A to B, evenly. |
| [`n`](#n) | ---- a score's words: notes as note.add takes them, a pattern at a time a note: step, pitch, length, level (notes' note_at). |
| [`slide`](#slide) | The same, sliding into it. |
| [`line`](#line) | A line of [step, pitch, length] at one level (notes' note_rows). |
| [`kit`](#kit) | A bar of drums from lines of x, X and . |
| [`drumbars`](#drumbars) | The bars of a drum part, one after another, as kit() plays them. |
| [`bassline`](#bassline) | The bass: a bar a root, each bar the FIGURE's [step, length, level, semitones above the root]. |
| [`comp`](#comp) | The chords: a bar a chord, struck at each of HITS' [step, length, level], UP semitones higher. |
| [`four`](#four) | The four bars of NOTES from bar FROM on, as a pattern's own (a pattern holds four bars: an eight-bar part is two). |
| [`pattern`](#pattern) | The pattern shown, named and sized, its notes. |
| [`sing`](#sing) | A sung line on the pattern shown: its notes, and WORDS a syllable a note ("wea- ther": a hyphen goes on into the next). |
| [`arp`](#arp) | The ARP mangle on the pattern shown: up and down, in eighths, one octave. |
| [`drums`](#drums) | A drum track: its kit, level and sends (its FOLLOW is OFF: a drum track follows nothing). |
| [`singer`](#singer) | A singer: the track a VOX LEAD, one voice of the type WHO. |
| [`changes`](#changes) | Section K plays chord sequence P. |
| [`cue`](#cue) | A cue on the picture: at BAR channel CH does WHAT (0 CUT IN, 1 CUT OUT, 2 WIPE IN, 3 WIPE OUT) with WIPE over BEATS. |
| [`lane_levels`](#lane-levels) | A LEVEL lane's values: a fraction of the track's level (0..100), as 0..127. |
| [`progression`](#progression) | The chord sequence called NAME (made when the song has none of that name), its chords CHORDS, each a map: deg (a numeral, "ii") or root (a name, "D"), and any of q (MAJ MIN 7 M7 ...), beats, inv (0 to 3), bass (a slash bass's name), add_bass (1: the root doubled below), pedal (a held bass's name) with span (the chords it holds under, this one first), voicing (semitones from the root at C4). |
| [`progression_named`](#progression-named) | The sequence called NAME's number in song.progs (-1: none). |
| [`changes_named`](#changes-named) | Section K plays the sequence called NAME. |
| [`keep_progression`](#keep-progression) | The sequence called NAME kept in the set called SET, for every song (the user's library). |

## setup

```text
setup(t, mode, name, level, sends)
```

A track shown and set up: its mode (0 POLY, 1 MONO, 2 DRUMS), name, level and its three sends.

Table: Parameters of setup

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `mode` |  |  |
| `name` |  |  |
| `level` |  |  |
| `sends` |  |  |

## tracks

```text
tracks(n)
```

The song down to N tracks, the last ones taken away.

Table: Parameters of tracks

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## sequence

```text
sequence(p, chords)
```

Sequence P as these chords, each [numeral, quality] a bar of 4 beats.

Table: Parameters of sequence

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `chords` |  |  |

## beat

```text
beat(name, lines, level, hat, loud, accent)
```

The shown drum pattern, named, from lines of x (a hit), X (a loud one) and . (a rest), a line a pad: KICK SNARE CLAP HAT OPEN TOM RIM BELL. A hit at LEVEL, a closed hat at HAT, a loud one at LOUD (accented if ACCENT).

Table: Parameters of beat

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `lines` |  |  |
| `level` |  |  |
| `hat` |  |  |
| `loud` |  |  |
| `accent` |  |  |

## part

```text
part(k, name, bars, pats)
```

Section K of the song: a new scene after the one before, named, BARS long, playing pattern PATS[t] on each track (-1: silent).

Table: Parameters of part

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |
| `name` |  |  |
| `bars` |  |  |
| `pats` |  |  |

## again

```text
again(k, i, bars)
```

Scene I again, as section K, BARS long.

Table: Parameters of again

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |
| `i` |  |  |
| `bars` |  |  |

## lane

```text
lane(dst, vals)
```

A lane on the shown pattern to DST, a value a step.

Table: Parameters of lane

| Parameter | Type | Description |
| --- | --- | --- |
| `dst` |  |  |
| `vals` |  |  |

## sub

```text
sub(s, steps, lo, hi, rep, vars)
```

A SUB on the shown pattern (from step S for STEPS, rows LO to HI): its variant A the notes written there, played REP times, then each further variant a list of notes, steps counted from the SUB's start, played once.

Table: Parameters of sub

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |
| `steps` |  |  |
| `lo` |  |  |
| `hi` |  |  |
| `rep` |  |  |
| `vars` |  |  |

## fade

```text
fade(dst, vals)
```

A lane that plays once through, then holds its last value (a fade in or out).

Table: Parameters of fade

| Parameter | Type | Description |
| --- | --- | --- |
| `dst` |  |  |
| `vals` |  |  |

## ramp

```text
ramp(n, a, b)
```

N values from A to B, evenly.

Table: Parameters of ramp

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |
| `a` |  |  |
| `b` |  |  |

## n

```text
n(s, p, l, v)
```

---- a score's words: notes as note.add takes them, a pattern at a time a note: step, pitch, length, level (notes' note_at).

Table: Parameters of n

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |
| `p` |  |  |
| `l` |  |  |
| `v` |  |  |

## slide

```text
slide(s, p, l, v)
```

The same, sliding into it.

Table: Parameters of slide

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |
| `p` |  |  |
| `l` |  |  |
| `v` |  |  |

## line

```text
line(notes, v)
```

A line of [step, pitch, length] at one level (notes' note_rows).

Table: Parameters of line

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |
| `v` |  |  |

## kit

```text
kit(bar, lines)
```

A bar of drums from lines of x, X and . (a line a pad: KICK SNARE CLAP HAT OPEN TOM RIM BELL), at bar BAR: X at 120, x at 104, an x on the hat at 74 (notes' drum_grid, for a feel of a song's own).

Table: Parameters of kit

| Parameter | Type | Description |
| --- | --- | --- |
| `bar` |  |  |
| `lines` |  |  |

## drumbars

```text
drumbars(bars)
```

The bars of a drum part, one after another, as kit() plays them.

Table: Parameters of drumbars

| Parameter | Type | Description |
| --- | --- | --- |
| `bars` |  |  |

## bassline

```text
bassline(roots, figure)
```

The bass: a bar a root, each bar the FIGURE's [step, length, level, semitones above the root].

Table: Parameters of bassline

| Parameter | Type | Description |
| --- | --- | --- |
| `roots` |  |  |
| `figure` |  |  |

## comp

```text
comp(chords, hits, up)
```

The chords: a bar a chord, struck at each of HITS' [step, length, level], UP semitones higher.

Table: Parameters of comp

| Parameter | Type | Description |
| --- | --- | --- |
| `chords` |  |  |
| `hits` |  |  |
| `up` |  |  |

## four

```text
four(notes, from)
```

The four bars of NOTES from bar FROM on, as a pattern's own (a pattern holds four bars: an eight-bar part is two).

Table: Parameters of four

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |
| `from` |  |  |

## pattern

```text
pattern(name, steps, notes)
```

The pattern shown, named and sized, its notes.

Table: Parameters of pattern

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `steps` |  |  |
| `notes` |  |  |

## sing

```text
sing(notes, words)
```

A sung line on the pattern shown: its notes, and WORDS a syllable a note ("wea- ther": a hyphen goes on into the next).

Table: Parameters of sing

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |
| `words` |  |  |

## arp

```text
arp()
```

The ARP mangle on the pattern shown: up and down, in eighths, one octave.

## drums

```text
drums(t, name, kit, level, sends)
```

A drum track: its kit, level and sends (its FOLLOW is OFF: a drum track follows nothing).

Table: Parameters of drums

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `name` |  |  |
| `kit` |  |  |
| `level` |  |  |
| `sends` |  |  |

## singer

```text
singer(t, name, who, level, pan, sends)
```

A singer: the track a VOX LEAD, one voice of the type WHO.

Table: Parameters of singer

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `name` |  |  |
| `who` |  |  |
| `level` |  |  |
| `pan` |  |  |
| `sends` |  |  |

## changes

```text
changes(k, p)
```

Section K plays chord sequence P.

Table: Parameters of changes

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |
| `p` |  |  |

## cue

```text
cue(bar, ch, what, wipe, beats)
```

A cue on the picture: at BAR channel CH does WHAT (0 CUT IN, 1 CUT OUT, 2 WIPE IN, 3 WIPE OUT) with WIPE over BEATS.

Table: Parameters of cue

| Parameter | Type | Description |
| --- | --- | --- |
| `bar` |  |  |
| `ch` |  |  |
| `what` |  |  |
| `wipe` |  |  |
| `beats` |  |  |

## lane_levels

```text
lane_levels(vals, level)
```

A LEVEL lane's values: a fraction of the track's level (0..100), as 0..127.

Table: Parameters of lane_levels

| Parameter | Type | Description |
| --- | --- | --- |
| `vals` |  |  |
| `level` |  |  |

## progression

```text
progression(name, chords)
```

The chord sequence called NAME (made when the song has none of that name), its chords CHORDS, each a map: deg (a numeral, "ii") or root (a name, "D"), and any of q (MAJ MIN 7 M7 ...), beats, inv (0 to 3), bass (a slash bass's name), add_bass (1: the root doubled below), pedal (a held bass's name) with span (the chords it holds under, this one first), voicing (semitones from the root at C4). One undo step for the chords. Its number in song.progs   progression("VERSE", [{deg: "I", beats: 4}, {deg: "vi", q: "M7", beats: 4, pedal: "C", span: 2}]).

Table: Parameters of progression

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `chords` |  |  |

## progression_named

```text
progression_named(name)
```

The sequence called NAME's number in song.progs (-1: none).

Table: Parameters of progression_named

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## changes_named

```text
changes_named(k, name)
```

Section K plays the sequence called NAME.

Table: Parameters of changes_named

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |
| `name` |  |  |

## keep_progression

```text
keep_progression(name, set)
```

The sequence called NAME kept in the set called SET, for every song (the user's library).

Table: Parameters of keep_progression

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `set` |  |  |
