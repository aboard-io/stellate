# Mangles

<!-- reference -->

## EUCLID

Hits spread evenly over a cycle of steps.

Works on: poly, mono, drum tracks.

Table: Controls of EUCLID

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **STEPS** | 1 to 32 | 16 | The cycle, in steps (it can run against the bar). |
| **HITS** | 0 to 32 | 5 | How many hits, spread as evenly as they go. |
| **ROTATE** | 0 to 31 | 0 | Turn the pattern. |
| **NOTE** | 0 to 127 | 36 | The note (on drums: 36 = pad 1 .. 43 = pad 8, or 0..7). |
| **VELOCITY** | 1 to 127 | 100 | How hard. |
| **ACCENT** | 0 to 16 | 0 | Accent every nth hit (0: none). |
| **LENGTH** | 1 to 16 | 1 | Note length in steps. |

```spl alone
track.select t=2
mangle.add type="EUCLID"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## GROOVE

A GENRE'S DRUM LANES (Kx...x... PER LANE), MAPPED TO THE KIT.

Works on: drum tracks.

Table: Controls of GROOVE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **KICK** | 0 to 7 | 0 | The pad the kick lane plays. |
| **SNARE** | 0 to 7 | 1 | The pad the snare lane plays. |
| **CLAP** | 0 to 7 | 4 | The pad the clap lane plays. |
| **HAT** | 0 to 7 | 2 | The pad the closed hat lane plays. |
| **OPEN HAT** | 0 to 7 | 3 | The pad the open hat lane plays. |
| **TOM** | 0 to 7 | 5 | The pad the tom lane plays. |
| **RIDE** | 0 to 7 | 6 | The pad the ride lane plays. |
| **BELL** | 0 to 7 | 7 | The pad the bell lane plays. |

```spl alone
track.select t=0
mangle.add type="GROOVE"
```

```result
song.tracks[0].patterns[0].mangles length: was 0, now 1
```

## ARP

Plays the notes held (in the pattern or from midi) one at a time.

Works on: poly, mono tracks.

Table: Controls of ARP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | UP, DOWN, UP-DOWN, RANDOM, ORDER, CHORD | UP | The order it plays the held notes in. |
| **RATE** | 1/8, 1/16, 1/32, 1/8 T, 1/16 T | 1/16 | How fast. |
| **OCTAVES** | 1 to 4 | 1 | Over how many octaves. |
| **GATE** | 5 to 100 | 60 | Note length, % of a step. |
| **LATCH** | OFF, ON | OFF | Keep playing after the keys are let go. |

```spl alone
track.select t=2
mangle.add type="ARP"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## PROGRESSION

Writes the chords of a progression (a mono track plays the roots).

Works on: poly, mono tracks.

Table: Controls of PROGRESSION

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **BARS** | 1 to 8 | 2 | Bars per chord (your own text). |
| **STYLE** | BLOCK, STAB, OFFBEAT, STRUM, PAD, ARP | BLOCK | How the chords are played. |
| **LOW NOTE** | 24 to 84 | 48 | The lowest note of the voicing. |
| **SPREAD** | 0 to 2 | 0 | Open the voicing by octaves. |
| **VELOCITY** | 1 to 127 | 90 | How hard. |

```spl alone
track.select t=2
mangle.add type="PROGRESSION"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## ACID

An acid line in the song's scale: slides and accents.

Works on: mono tracks.

Table: Controls of ACID

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SEED** | 1 to 999 | 1 | A new number, a new line. |
| **STEPS** | 1 to 32 | 16 | The line's length. |
| **DENSITY** | 0 to 100 | 65 | % of steps that play. |
| **SLIDE** | 0 to 100 | 25 | % of notes that slide in. |
| **ACCENT** | 0 to 100 | 25 | % of notes accented. |
| **RANGE** | 1 to 3 | 1 | Octaves. |
| **LOCK** | OFF, ON | ON | On: the same line every bar until the seed changes. |
| **ROOT** | 24 to 72 | 36 | The line's lowest root. |

## THEME

Plays a theme in the stellate language over the chord track.

Works on: poly, mono, drum tracks.

Table: Controls of THEME

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **OCTAVE NOTE** | 24 to 96 | 60 | Where degree 1 sits. |
| **FOLLOW** | DEGREE, SEMITONE, NONE | DEGREE | How it follows the chord track. |
| **VELOCITY** | 1 to 127 | 100 | How hard. |
| **GATE** | 10 to 100 | 90 | Note length, % of its steps. |

```spl alone
track.select t=2
mangle.add type="THEME"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## FOLLOW

Transposes notes written on the key's chord to the chord track.

Works on: poly, mono tracks.

Table: Controls of FOLLOW

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **HOW** | DEGREE, SEMITONE | DEGREE | Degree: move in the scale; semitone: move the shape. |

```spl alone
track.select t=2
mangle.add type="FOLLOW"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## SCALE

Keeps notes in the song's scale.

Works on: poly, mono tracks.

Table: Controls of SCALE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **HOW** | SNAP, DROP | SNAP | Notes out of the scale: moved to the nearest, or dropped. |

```spl alone
track.select t=2
mangle.add type="SCALE"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## CHORD

Makes every note a chord.

Works on: poly tracks.

Table: Controls of CHORD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **KIND** | TRIAD, SEVENTH, SUS, OPEN, OCTAVE, POWER, SIXTH, NINTH | TRIAD | The chord built on each note, in the scale. |
| **INVERSION** | 0 to 3 | 0 | The lowest tones moved up an octave. |
| **SPREAD** | 0 to 2 | 0 | Open the chord by octaves. |

```spl alone
track.select t=2
mangle.add type="CHORD"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## HARMONY

Adds a harmony in the scale.

Works on: poly tracks.

Table: Controls of HARMONY

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **INTERVAL** | -OCT, -6TH, -5TH, -4TH, -3RD, +3RD, +4TH, +5TH, +6TH, +OCT | +3RD | A second voice, in scale degrees. |
| **CHANCE** | 0 to 100 | 100 | % of notes harmonised. |

```spl alone
track.select t=2
mangle.add type="HARMONY"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## STRUM

Spreads a chord's notes like a strum.

Works on: poly tracks.

Table: Controls of STRUM

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME MS** | 0 to 120 | 25 | Between strings. |
| **DIRECTION** | DOWN, UP, ALTERNATE | DOWN | Low to high, high to low, or both in turn. |

```spl alone
track.select t=2
mangle.add type="STRUM"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## OCTAVE

Moves notes by octaves at random.

Works on: poly, mono tracks.

Table: Controls of OCTAVE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **CHANCE** | 0 to 100 | 50 | % of notes moved. |
| **RANGE** | -2 to 2 | 1 | By how many octaves (0: up or down one). |

```spl alone
track.select t=2
mangle.add type="OCTAVE"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## SLIDE

Adds acid slides and accents.

Works on: mono tracks.

Table: Controls of SLIDE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SLIDE** | 0 to 100 | 30 | % of notes that slide in. |
| **ACCENT** | 0 to 100 | 25 | % of notes accented. |

## VELOCITY

Shapes how hard notes play.

Works on: poly, mono, drum tracks.

Table: Controls of VELOCITY

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **CURVE** | -100 to 100 | 0 | Softer (-) or harder (+). |
| **ACCENT EVERY** | 0 to 16 | 4 | Accent the notes on every nth step (0: none). |
| **ACCENT** | 0 to 60 | 20 | How much louder an accent is. |
| **RANDOM** | 0 to 100 | 0 | % of random variation. |

```spl alone
track.select t=2
mangle.add type="VELOCITY"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## HUMANIZE

Plays a little like a person.

Works on: poly, mono, drum tracks.

Table: Controls of HUMANIZE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME MS** | 0 to 40 | 8 | Early or late, at most. |
| **VELOCITY %** | 0 to 50 | 10 | Softer or harder, at most. |

```spl alone
track.select t=2
mangle.add type="HUMANIZE"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## THIN

Drops notes at random.

Works on: poly, mono, drum tracks.

Table: Controls of THIN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **CHANCE** | 0 to 100 | 30 | % of notes dropped. |
| **KEEP BEATS** | OFF, ON | ON | Never drop a note on the beat. |

```spl alone
track.select t=2
mangle.add type="THIN"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## ROLL

Turns notes into rolls.

Works on: poly, mono, drum tracks.

Table: Controls of ROLL

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **CHANCE** | 0 to 100 | 25 | % of notes rolled. |
| **COUNT** | 2 to 8 | 3 | Hits in a step. |
| **DECAY** | 0 to 100 | 30 | Each hit softer by. |

```spl alone
track.select t=2
mangle.add type="ROLL"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## ECHO

Repeats notes, as midi.

Works on: poly, mono, drum tracks.

Table: Controls of ECHO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR | 1/8 DOT | Between repeats. |
| **REPEATS** | 1 to 8 | 2 | How many. |
| **DECAY** | 0 to 100 | 40 | Each repeat softer by. |
| **PITCH** | -12 to 12 | 0 | Semitones per repeat. |

```spl alone
track.select t=2
mangle.add type="ECHO"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## DEVELOP

Develops the bar the way the stellate band does.

Works on: poly, mono, drum tracks.

Table: Controls of DEVELOP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **WORD** | 32 choices: AGAIN, UP, SLOW, HEAD, FLIPPED and on to OUT | AGAIN | What happens to the bar (the stellate band's words). |
| **EVERY** | 1 to 16 | 4 | A cycle of this many bars. |
| **ON BAR** | 1 to 16 | 4 | The bar of the cycle it happens on. |

```spl alone
track.select t=2
mangle.add type="DEVELOP"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## JOIN

Ties repeated or neighbouring notes into longer ones.

Works on: poly, mono, drum tracks.

Table: Controls of JOIN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **GAP** | 0 to 8 | 1 | Join notes at most this many steps apart (0: touching). |
| **PITCH** | SAME, NEAR, ANY | SAME | Which notes join: the same pitch, within a tone, or any. |
| **VELOCITY** | FIRST, LOUDEST | FIRST | The joined note's velocity. |

```spl alone
track.select t=2
mangle.add type="JOIN"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## SPLIT

Divides each note into repeats.

Works on: poly, mono, drum tracks.

Table: Controls of SPLIT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **HOW** | COUNT, GRID | COUNT | Into a count of pieces, or at every step. |
| **COUNT** | 2 to 8 | 2 | Pieces per note. |
| **VELOCITY** | FLAT, FALLING, RISING, ACCENT FIRST | FLAT | The pieces' velocities. |
| **GATE** | 10 to 100 | 80 | Each piece's length, %. |

```spl alone
track.select t=2
mangle.add type="SPLIT"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

## USER

A mangle of your own, made on design.

Works on: poly, mono, drum tracks.

Table: Controls of USER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **K1** | 0 to 127 | 64 | The design's first setting. |
| **K2** | 0 to 127 | 64 | The design's second setting. |
| **K3** | 0 to 127 | 64 | The design's third setting. |
| **K4** | 0 to 127 | 64 | The design's fourth setting. |
