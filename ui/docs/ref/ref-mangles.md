# Mangles

<!-- reference -->

Lists the mangles, which write the notes of a track or change them on the way to the sound.

A track has a row of mangles, and the notes pass through them in order. The first six make notes of their own. The rest rewrite the notes they receive, and the pattern itself does not change.

A mangle with chance gives the same result each time the song plays. *Steps* are the steps of the pattern, which are sixteenths unless the grid says otherwise.

## EUCLID

Adds a number of hits spread as evenly as possible over a cycle of steps. Many dance and folk rhythms are such patterns, such as 3 hits in 8 steps.

Works on: poly, mono, drum tracks.

Table: Controls of EUCLID

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **STEPS** | 1 to 32 | 16 | Sets the length of the cycle. A cycle that is not the length of the bar moves against it. |
| **HITS** | 0 to 32 | 5 | Sets how many hits are in the cycle. |
| **ROTATE** | 0 to 31 | 0 | Moves the start of the cycle, so the same rhythm begins on another hit. |
| **NOTE** | 0 to 127 | 36 | Sets the note it plays. On a drum track, 36 to 43 are pads 1 to 8. |
| **VELOCITY** | 1 to 127 | 100 | Sets how hard the notes are played. |
| **ACCENT** | 0 to 16 | 0 | Accents one hit in this many. At 0 there are no accents. |
| **LENGTH** | 1 to 16 | 1 | Sets the length of each note in steps. |

```spl alone
track.select track=2
mangle.add type="EUCLID"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`GROOVE`](ref-mangles.md#groove), [`ACID`](ref-mangles.md#acid), [Words in a mangle block](words-mangle.md), [Rhythm from numbers](../rhythm.md).

## GROOVE

Plays the drum pattern of a genre on the pads of a drum kit.

Works on: drum tracks.

Table: Controls of GROOVE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **KICK** | 0 to 15 | 0 | Sets the pad for the kick. |
| **SNARE** | 0 to 15 | 1 | Sets the pad for the snare. |
| **CLAP** | 0 to 15 | 4 | Sets the pad for the clap. |
| **HAT** | 0 to 15 | 2 | Sets the pad for the closed hat. |
| **OPEN HAT** | 0 to 15 | 3 | Sets the pad for the open hat. |
| **TOM** | 0 to 15 | 5 | Sets the pad for the tom. |
| **RIDE** | 0 to 15 | 6 | Sets the pad for the ride cymbal. |
| **BELL** | 0 to 15 | 7 | Sets the pad for the bell. |

```spl alone
track.select track=0
mangle.add type="GROOVE"
```

```result
song.tracks[0].patterns[0].mangles length: was 0, now 1
```

See also: [`mangle.param`](cmd-mangle.md#mangle-param), [`EUCLID`](ref-mangles.md#euclid), [`HUMANIZE`](ref-mangles.md#humanize), [Drum kits](../drum-kits.md).

## ARP

Plays the held notes one at a time, from the pattern or from a keyboard.

Works on: poly, mono tracks.

Table: Controls of ARP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | UP, DOWN, UP-DOWN, RANDOM, ORDER, CHORD | UP | Sets the order of the notes. CHORD plays them all at once on each step. |
| **RATE** | 1/8, 1/16, 1/32, 1/8 T, 1/16 T | 1/16 | Sets how fast the notes follow each other. |
| **OCTAVES** | 1 to 4 | 1 | Repeats the notes over this many octaves. |
| **GATE** | 5 to 100 | 60 | Sets the length of each note, in percent of the time to the next one. |
| **LATCH** | OFF, ON | OFF | Keeps the last notes going after the keys are up. |

```spl alone
track.select track=2
mangle.add type="ARP"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`PROGRESSION`](ref-mangles.md#progression), [`STRUM`](ref-mangles.md#strum), [`CHORD`](ref-mangles.md#chord), [Playing live](../live.md).

## PROGRESSION

Writes the chords of a progression. A mono track plays the roots.

Works on: poly, mono tracks.

Table: Controls of PROGRESSION

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **BARS** | 1 to 8 | 2 | Sets how many bars each chord lasts, when you write your own chords. |
| **STYLE** | BLOCK, STAB, OFFBEAT, STRUM, PAD, ARP | BLOCK | Sets how the chords are played, such as held, short, on the offbeat or as an arpeggio. |
| **LOW NOTE** | 24 to 84 | 48 | Sets the lowest note the chord can use. |
| **SPREAD** | 0 to 2 | 0 | Opens the chord over more octaves. |
| **VELOCITY** | 1 to 127 | 90 | Sets how hard the notes are played. |

> **Note:** The text names the chords. SONG follows the chord track, and you can also write numerals such as i VI III VII or names such as Dm7.

```spl alone
track.select track=2
mangle.add type="PROGRESSION"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`mangle.param`](cmd-mangle.md#mangle-param), [`FOLLOW`](ref-mangles.md#follow), [`chord.add`](cmd-chord.md#chord-add), [`chords`](lib-classics.md#chords).

## ACID

Writes a bass line in the scale of the song, with slides and accents. The low root, the fifth and the seventh come up most often.

Works on: mono tracks.

Table: Controls of ACID

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SEED** | 1 to 999 | 1 | Picks the line. Another number gives another line. |
| **STEPS** | 1 to 32 | 16 | Sets the length of the line before it repeats. |
| **DENSITY** | 0 to 100 | 65 | Sets how many steps have a note, in percent. |
| **SLIDE** | 0 to 100 | 25 | Sets how many notes slide in from the one before, in percent. |
| **ACCENT** | 0 to 100 | 25 | Sets how many notes are accented, in percent. |
| **RANGE** | 1 to 3 | 1 | Sets how many octaves the line uses. |
| **LOCK** | OFF, ON | ON | Repeats the same line until the seed changes. When it is off, the line goes on changing. |
| **ROOT** | 24 to 72 | 36 | Sets the note near which the line starts. |

```spl alone
track.select track=1
mangle.add type="ACID"
```

```result
song.tracks[1].patterns[0].mangles length: was 0, now 1
```

See also: [`SLIDE`](ref-mangles.md#slide), [`EUCLID`](ref-mangles.md#euclid), [Filters](../filters.md), [`acid`](lib-classics.md#acid).

## THEME

Plays a melody that you write as text and moves it with the chords. A digit from 1 to 9 is a step of the scale, a dot is a rest and a hyphen holds the note.

Works on: poly, mono, drum tracks.

Table: Controls of THEME

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **OCTAVE NOTE** | 24 to 96 | 60 | Sets the octave of step 1. |
| **FOLLOW** | DEGREE, SEMITONE, NONE | DEGREE | Sets how the melody follows the chords: by steps of the scale, by semitones or not at all. |
| **VELOCITY** | 1 to 127 | 100 | Sets how hard the notes are played. |
| **GATE** | 10 to 100 | 90 | Sets the length of each note, in percent of its written length. |

> **Note:** The letters a to i are the steps below step 1. On a drum track the text is a row of hits for each drum.

```spl alone
track.select track=2
mangle.add type="THEME"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`mangle.param`](cmd-mangle.md#mangle-param), [`FOLLOW`](ref-mangles.md#follow), [`DEVELOP`](ref-mangles.md#develop), [`chords`](lib-classics.md#chords).

## FOLLOW

Moves notes that you wrote for the first chord of the key so that they fit each chord of the chord track.

Works on: poly, mono tracks.

Table: Controls of FOLLOW

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **HOW** | DEGREE, SEMITONE | DEGREE | Sets how the notes move. DEGREE moves them in the scale, and SEMITONE keeps the exact shape. |

```spl alone
track.select track=2
mangle.add type="FOLLOW"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`PROGRESSION`](ref-mangles.md#progression), [`SCALE`](ref-mangles.md#scale), [`chord.add`](cmd-chord.md#chord-add), [`chords`](lib-classics.md#chords).

## SCALE

Keeps the notes in the scale of the song.

Works on: poly, mono tracks.

Table: Controls of SCALE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **HOW** | SNAP, DROP | SNAP | Sets what happens to a note outside the scale. SNAP moves it to the nearest note, and DROP removes it. |

```spl alone
track.select track=2
mangle.add type="SCALE"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`song.scale`](cmd-song.md#song-scale), [Scales](ref-scales.md), [`FOLLOW`](ref-mangles.md#follow), [`mangles`](lib-presets.md#mangles).

## CHORD

Builds a chord on every note, with notes from the scale.

Works on: poly tracks.

Table: Controls of CHORD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **KIND** | TRIAD, SEVENTH, SUS, OPEN, OCTAVE, POWER, SIXTH, NINTH | TRIAD | Sets the chord it builds. |
| **INVERSION** | 0 to 3 | 0 | Moves this many of the lowest notes up an octave. |
| **SPREAD** | 0 to 2 | 0 | Opens the chord over more octaves. |

```spl alone
track.select track=2
mangle.add type="CHORD"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`HARMONY`](ref-mangles.md#harmony), [`STRUM`](ref-mangles.md#strum), [`SCALE`](ref-mangles.md#scale), [`chords`](lib-classics.md#chords).

## HARMONY

Adds a second voice at a fixed distance in the scale.

Works on: poly tracks.

Table: Controls of HARMONY

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **INTERVAL** | -OCT, -6TH, -5TH, -4TH, -3RD, +3RD, +4TH, +5TH, +6TH, +OCT | +3RD | Sets the distance to the second voice, below or above. |
| **CHANCE** | 0 to 100 | 100 | Sets how many notes get a second voice, in percent. |

```spl alone
track.select track=2
mangle.add type="HARMONY"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`CHORD`](ref-mangles.md#chord), [`HARMONIZER`](ref-inserts.md#harmonizer), [`song.scale`](cmd-song.md#song-scale), [Counterpoint](../counterpoint.md).

## STRUM

Spreads the notes of a chord in time, as a hand does across the strings.

Works on: poly tracks.

Table: Controls of STRUM

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME MS** | 0 to 120 | 25 | Sets the time between two notes, in milliseconds. |
| **DIRECTION** | DOWN, UP, ALTERNATE | DOWN | Sets the order: low to high, high to low, or each in turn. |

```spl alone
track.select track=2
mangle.add type="STRUM"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`CHORD`](ref-mangles.md#chord), [`HUMANIZE`](ref-mangles.md#humanize), [`GUITAR`](ref-operators.md#guitar), [`mangles`](lib-presets.md#mangles).

## OCTAVE

Moves some notes up or down by octaves.

Works on: poly, mono tracks.

Table: Controls of OCTAVE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **CHANCE** | 0 to 100 | 50 | Sets how many notes move, in percent. |
| **RANGE** | -2 to 2 | 1 | Sets how many octaves they move. At 0 each one moves up or down by one. |

```spl alone
track.select track=2
mangle.add type="OCTAVE"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`THIN`](ref-mangles.md#thin), [`ROLL`](ref-mangles.md#roll), [`ACID`](ref-mangles.md#acid), [`mangles`](lib-presets.md#mangles).

## SLIDE

Adds slides and accents to the notes of a mono track.

Works on: mono tracks.

Table: Controls of SLIDE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SLIDE** | 0 to 100 | 30 | Sets how many notes slide in from the one before, in percent. |
| **ACCENT** | 0 to 100 | 25 | Sets how many notes are accented, in percent. |

```spl alone
track.select track=1
mangle.add type="SLIDE"
```

```result
song.tracks[1].patterns[0].mangles length: was 0, now 1
```

See also: [`ACID`](ref-mangles.md#acid), [`VELOCITY`](ref-mangles.md#velocity), [`acid`](lib-classics.md#acid).

## VELOCITY

Changes how hard the notes are played.

Works on: poly, mono, drum tracks.

Table: Controls of VELOCITY

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **CURVE** | -100 to 100 | 0 | Makes quiet notes quieter below 0 and louder above 0. The loudest notes stay. |
| **ACCENT EVERY** | 0 to 16 | 4 | Accents the notes that fall on one step in this many. At 0 there are no accents. |
| **ACCENT** | 0 to 60 | 20 | Sets how much louder an accent is. |
| **RANDOM** | 0 to 100 | 0 | Varies each note by chance. At 100 the change is up to half its velocity. |

```spl alone
track.select track=2
mangle.add type="VELOCITY"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`HUMANIZE`](ref-mangles.md#humanize), [`lane.add`](cmd-automation.md#lane-add), [`THIN`](ref-mangles.md#thin), [Rhythm from numbers](../rhythm.md).

## HUMANIZE

Moves each note a little in time and in force, so the part sounds less even.

Works on: poly, mono, drum tracks.

Table: Controls of HUMANIZE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME MS** | 0 to 40 | 8 | Sets the most a note can be early or late, in milliseconds. |
| **VELOCITY %** | 0 to 50 | 10 | Sets the most a note can be softer or harder, in percent. |

> **Note:** Notes played live can only be late, since they have not been played before the key is down.

```spl alone
track.select track=2
mangle.add type="HUMANIZE"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`VELOCITY`](ref-mangles.md#velocity), [`STRUM`](ref-mangles.md#strum), [Rhythm from numbers](../rhythm.md).

## THIN

Removes some of the notes.

Works on: poly, mono, drum tracks.

Table: Controls of THIN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **CHANCE** | 0 to 100 | 30 | Sets how many notes go, in percent. |
| **KEEP BEATS** | OFF, ON | ON | Keeps every note that falls on a beat. |

```spl alone
track.select track=2
mangle.add type="THIN"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`ROLL`](ref-mangles.md#roll), [`JOIN`](ref-mangles.md#join), [`EUCLID`](ref-mangles.md#euclid), [Generative music](../generative.md).

## ROLL

Turns some notes into quick repeats inside one step, as in a drum roll.

Works on: poly, mono, drum tracks.

Table: Controls of ROLL

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **CHANCE** | 0 to 100 | 25 | Sets how many notes become rolls, in percent. |
| **COUNT** | 2 to 8 | 3 | Sets how many hits a roll has. |
| **DECAY** | 0 to 100 | 30 | Sets how much softer each hit is than the one before, in percent. |

```spl alone
track.select track=2
mangle.add type="ROLL"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`SPLIT`](ref-mangles.md#split), [`ECHO`](ref-mangles.md#echo), [`THIN`](ref-mangles.md#thin), [Rhythm from numbers](../rhythm.md).

## ECHO

Repeats each note as new notes, which play the sound again.

Works on: poly, mono, drum tracks.

Table: Controls of ECHO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR | 1/8 DOT | Sets the time between repeats. |
| **REPEATS** | 1 to 8 | 2 | Sets how many repeats there are. |
| **DECAY** | 0 to 100 | 40 | Sets how much softer each repeat is, in percent. |
| **PITCH** | -12 to 12 | 0 | Moves each repeat by this many semitones from the one before. |

> **Note:** An echo from an effect repeats the finished sound. This one repeats the notes, so it can change their pitch.

```spl alone
track.select track=2
mangle.add type="ECHO"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`ROLL`](ref-mangles.md#roll), [`ECHO`](ref-inserts.md#echo), [`ECHO`](ref-effects.md#echo), [`mangles`](lib-presets.md#mangles).

## DEVELOP

Changes one bar in a cycle in a way a player might, so a loop does not stay the same.

Works on: poly, mono, drum tracks.

Table: Controls of DEVELOP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **WORD** | 32 choices: AGAIN, UP, SLOW, HEAD, FLIPPED and on to OUT | AGAIN | Sets what happens to the bar, such as moving up, turning backwards or getting busier. |
| **EVERY** | 1 to 16 | 4 | Sets the length of the cycle in bars. |
| **ON BAR** | 1 to 16 | 4 | Sets which bar of the cycle changes. |

```spl alone
track.select track=2
mangle.add type="DEVELOP"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`THEME`](ref-mangles.md#theme), [`THIN`](ref-mangles.md#thin), [Generative music](../generative.md).

## JOIN

Joins repeated or neighboring notes into longer ones.

Works on: poly, mono, drum tracks.

Table: Controls of JOIN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **GAP** | 0 to 8 | 1 | Sets the longest rest it can close, in steps. At 0 only notes that touch are joined. |
| **PITCH** | SAME, NEAR, ANY | SAME | Sets which notes join: the same pitch, up to two semitones apart, or any. |
| **VELOCITY** | FIRST, LOUDEST | FIRST | Sets the velocity of the joined note, from the first note or the loudest. |

```spl alone
track.select track=2
mangle.add type="JOIN"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`SPLIT`](ref-mangles.md#split), [`THIN`](ref-mangles.md#thin), [`mangles`](lib-presets.md#mangles).

## SPLIT

Divides each note into shorter repeats.

Works on: poly, mono, drum tracks.

Table: Controls of SPLIT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **HOW** | COUNT, GRID | COUNT | Sets how it divides. COUNT makes a fixed number of pieces, and GRID cuts at every step. |
| **COUNT** | 2 to 8 | 2 | Sets the number of pieces. |
| **VELOCITY** | FLAT, FALLING, RISING, ACCENT FIRST | FLAT | Sets how the force changes over the pieces. |
| **GATE** | 10 to 100 | 80 | Sets the length of each piece, in percent. |

```spl alone
track.select track=2
mangle.add type="SPLIT"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`ROLL`](ref-mangles.md#roll), [`JOIN`](ref-mangles.md#join), [`mangles`](lib-presets.md#mangles).

## USER

Runs a mangle that you write as a short program.

Works on: poly, mono, drum tracks.

Table: Controls of USER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **K1** | 0 to 127 | 64 | Sets the first setting, `k1` in the program. |
| **K2** | 0 to 127 | 64 | Sets the second setting, `k2` in the program. |
| **K3** | 0 to 127 | 64 | Sets the third setting, `k3` in the program. |
| **K4** | 0 to 127 | 64 | Sets the fourth setting, `k4` in the program. |

```spl alone
track.select track=2
mangle "FALL AWAY"
  vel = vel * fade(20, index) / 1000
end
```

```result
song.micro: added a list of 1
```

See also: [Note program nodes](words-note.md), [Words in a mangle block](words-mangle.md), [`mangles`](lib-presets.md#mangles).

## Related topics

- [Mangles and transform lanes](../mangles.md)
- [Generative music](../generative.md)
- [Rhythm from numbers](../rhythm.md)
