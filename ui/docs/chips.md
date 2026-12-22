# Chip sounds and the music driver

<!-- guide -->

A chip sound is a plain wave that a list of numbers changes many times a second. The list is called a macro. The driver does the same work from four tables, and it can control any sound.

## Purpose

Use a chip or a driver for fast arpeggios, for drums made from a few waves, and for tones that change in steps. Both belong to a sound, and are saved with it. On a drum track they belong to one pad.

The pages for them are in the full machine, which is the page `machine.html` at the address of the Studio. The Studio plays the sounds, but it has no page for them.

A tick is one step of a macro or a table. There are normally 50 ticks in a second, so a tick lasts 20 ms.

## The CHIP page

![The CHIP page of the full machine: 1 the macros, 2 the values of the chosen macro, 3 its loop and release, 4 the voice of each operator, 5 ready chips](img/chips-page.png)

A chip voice replaces an operator with one of five plain sources.

Table: The voices

| Voice | Sound |
| --- | --- |
| **PULSE** | A pulse with one of several widths. |
| **TRI** | A triangle made of steps. |
| **WAVE** | A wave of 32 steps that you can draw. |
| **NOISE** | Noise. |
| **BUZZ** | An envelope that repeats so fast that it becomes a tone. |

Table: The macros

| Macro | Range | Function |
| --- | --- | --- |
| **ARP** | −24 to 24 semitones | Moves the note. |
| **PITCH** | −100 to 100 cents | Bends the note. |
| **VOL** | 0 to 15 | Sets the level. |
| **DUTY** | 0 to 7 | Sets the width of a pulse, or chooses the drawn wave. |
| **NOISE** | 0 to 2 | Chooses the voice, noise, or a noise with a pitch. |
| **CUBE** | 0 to 127 | Moves the point of a [cube](cubes.md) in three directions. |

**LOOP** is the tick that the macro goes back to at its end. **REL** is the tick where it waits while the key is down.

## Playing a chord with one voice

To make one voice sound like a chord:

1. Click the tab **SOUND**.
2. Click a melodic track in the list at the left.
3. Click **CHIP** at the top of the panel **VOICE**.
   The page CHIP opens.
4. Click **STARTS**.
5. Choose **MAJOR ARP**.
   The macro ARP has the values 0, 4 and 7, and a loop.
6. Hold **AUDITION**.
   The three notes follow each other every 20 ms.
7. Drag across the bars to change the notes.

Click **REMOVE** to take the chip off the sound.

## Four voices

The next cells put a chip on a new sound. In a script, the voice of an operator is a number from 1 to 5, and 0 is off.

```spl
use "songs"
use "widgets"
def chip_on(t, name, level)
  setup(t, 1, name, level, [0, 0, 0])
  sound.init
  chip.add
end
let voice_ = choice("voice_", "Voice", ["PULSE", "TRIANGLE", "WAVE", "NOISE", "BUZZ"], 0)
```

```spl
song.init
song.name value="ONE CHIP"
song.bpm value=138
chip_on(1, "CHIP", 72)
chip.voice k=0 value=voice_.value + 1
phrase.put t=1 bar=1 bars=2 text="a3@2 e3@2 a3@2 c4@2 b3@2 g3@2 e3@2 d3@2 | a3@2 e3@2 a3@2 c4@2 d4@2 c4@2 b3@4"
say song.tracks[1].patch.chip.voice
```

Listen to the same melody with each voice.

## A chord from one voice

The next cells write two macros. `chip.set` takes the number of the macro, from 0 for ARP to 4 for NOISE, then the values and the loop.

```spl
let chord_ = choice("chord_", "Chord", ["MAJOR", "MINOR", "FOURTH", "SEVENTH", "OCTAVE"], 1)
let slow = slider("slow", "Ticks on each note", 1, 12, 2)
let thin = steps("thin", "Pulse width: wide where lit", [1, 1, 0, 0, 0, 0, 0, 0])
```

```spl
song.init
song.name value="FAST CHORD"
song.bpm value=138
chip_on(1, "CHIP", 72)
chip.voice k=0 value=1
let macro_ = []
for n in [[0, 4, 7], [0, 3, 7], [0, 5, 7], [0, 4, 7, 10], [0, 12]][chord_.value]
  repeat slow.value
    push(macro_, n)
  end
end
chip.set mac=0 v=macro_ loop=0
let duty = []
for x in thin.value
  push(duty, x == 1 or x == true ? 2 : 0)
end
chip.set mac=3 v=duty loop=0
phrase.put t=1 bar=1 bars=2 text="a3@6 a3@2 a3@8 | f3@6 f3@2 g3@8"
say "Arpeggio " + join(macro_, " ")
```

With 1 or 2 ticks on each note, the notes join into one rough chord. With more ticks, listen for the separate notes.

## Drums from the same chip

A pitch that falls and a level that falls make a kick. Noise with a level that falls makes a snare. The next cells play a band of five chip sounds, with no recordings.

```spl
let fall_ = slider("fall_", "How far the kick falls", 4, 48, 30)
let burst = slider("burst", "Length of the snare", 4, 30, 12)
```

```spl
song.init
song.name value="CHIP BAND"
song.bpm value=138
chip_on(0, "KICK", 82)
chip.voice k=0 value=2
let drop = []
let quiet = []
for i in range(12)
  push(drop, 0 - round(fall_.value * i / 11))
  push(quiet, max(0, 15 - i))
end
push(quiet, 0)
chip.set mac=0 v=drop loop=-1
chip.set mac=2 v=quiet loop=-1
phrase.put t=0 bar=1 bars=1 text="c3@4 ~@4 c3@2 ~@2 c3@4"
chip_on(4, "SNARE", 66)
chip.voice k=0 value=4
let fade_ = []
for i in range(burst.value)
  push(fade_, round(15 * (1 - i / burst.value)))
end
push(fade_, 0)
chip.set mac=2 v=fade_ loop=-1
phrase.put t=4 bar=1 bars=1 text="~@4 c5@4 ~@4 c5@4"
chip_on(1, "BASS", 74)
chip.start name="WAVE BASS"
phrase.put t=1 bar=1 bars=2 text="a2@2 a2@2 a3@2 a2@2 e2@2 a2@2 g2@2 a2@2 | f2@2 f2@2 f3@2 f2@2 g2@2 g2@2 g3@2 b2@2"
chip_on(2, "CHORDS", 58)
chip.start name="MINOR ARP"
phrase.put t=2 bar=1 bars=2 text="a3@3 a3@3 a3@2 a3@8 | f3@3 f3@3 f3@2 g3@8"
chip_on(5, "LEAD", 64)
chip.start name="VIBRATO"
phrase.put t=5 bar=1 bars=2 text="e5@4 c5@2 d5@2 e5@6 a5@2 | g5@4 f5@2 e5@2 d5@8"
```

Listen to the kick while you change how far it falls. A small fall gives a tone, and a large fall gives a hit.

## The driver

![The DRIVER page: 1 the table for pitch, 2 its picture, 3 its rows, 4 the tables for the wave, the pulse and the filter, 5 the rate, 6 vibrato and glide](img/chips-driver.png)

The driver has four tables. Each row of a table holds a value for some ticks. A **LOOP TO** row sends the table back to an earlier row, and an end row stops it.

Table: The tables of the driver

| Table | Function |
| --- | --- |
| **ARP** | Moves the note, −48 to 48 semitones, or sets a fixed key. |
| **WAVE** | Changes the wave. |
| **PULSE** | Sets the width of the pulse, or adds to it on each tick. |
| **FILTER** | Sets the cutoff, or adds to it on each tick. |

Table: The settings of the driver

| Setting | Range | Default | Function |
| --- | --- | --- | --- |
| **RATE** | 50, 60, 100, 200 ticks a second, **SYNC** | 50 | Sets the ticks in a second. **SYNC** follows the tempo. |
| **SPEED** | 25 to 400% | 100% | Makes the tables run slower or faster. |
| **VIBRATO** | 0 to 400 cents | 0 | Sets the depth of a vibrato. |
| **PORTA** | 0 to 400 cents a tick | 0 | Slides from note to note. |

## Writing a table

To write an arpeggio by hand:

1. Click the tab **SOUND**.
2. Click **DRV** at the top of the panel **VOICE**.
   The page DRIVER opens.
3. If the sound has no driver, click **ADD**.
4. Click **ADD A ROW** in the table **ARP**.
5. Click the button with the plus sign at the top of the table for each further row.
6. Drag the value of each row, for example to 0, 3 and 7.
7. Click the button with the arrow, at the right of the plus sign.
   A **LOOP TO** row appears under the others.
8. Hold **AUDITION** to hear the table.

The next cells load a ready driver and print its tables. **STARTS** on the page has the same list.

```spl
let preset_ = choice("preset_", "Table", ["CHORD ARP", "MINOR ARP", "OCTAVE BOUNCE", "PWM SWEEP", "FILTER PLUCK", "FILTER SWEEP", "VIBRATO"], 0)
```

```spl
song.init
song.name value="DRIVEN"
song.bpm value=125
setup(1, 1, "DRIVER", 74, [15, 0, 10])
sound.init
drv.add
drv.preset name=["CHORD ARP", "MINOR ARP", "OCTAVE BOUNCE", "PWM SWEEP", "FILTER PLUCK", "FILTER SWEEP", "VIBRATO"][preset_.value]
phrase.put t=1 bar=1 bars=2 text="d3@4 d3@2 a3@2 f3@4 a3@4 | bb2@4 bb2@2 f3@2 c3@4 e3@4"
let t_ = song.tracks[1].patch.drv
for k in keys(t_)
  say k + ": " + str(t_[k])
end
```

Listen to FILTER PLUCK and FILTER SWEEP. The notes stay the same, and only the cutoff moves.

## In SPL

Table: The commands of chips and drivers

| Command | Function |
| --- | --- |
| [`chip.add`](ref/cmd-chip.md#chip-add) | Gives the sound a chip. |
| [`chip.voice`](ref/cmd-chip.md#chip-voice) | Chooses the voice of an operator. |
| [`chip.set`](ref/cmd-chip.md#chip-set) | Writes a macro. |
| [`chip.start`](ref/cmd-chip.md#chip-start) | Loads a ready chip. |
| [`drv.preset`](ref/cmd-chip.md#drv-preset) | Loads a ready driver. |
| [`drv.row.add`](ref/cmd-chip.md#drv-row-add), [`drv.row.value`](ref/cmd-chip.md#drv-row-value) | Adds a row, and sets its values. |

## Notes

- A macro has up to 64 ticks, and a table has up to 32 rows.
- With **MIX** set to **CONSOLE**, the voices of a chip press on each other as they get louder.
- The voices of a chip step in level and in pitch. For smooth changes, use an envelope or [modulation](modulation.md).

## Related topics

- [The CHIP page](ref/page-chip.md): every control of the chip.
- [The DRIVER page](ref/page-driver.md): every setting and procedure of the driver.
- [Filters](filters.md): the filters that go with these sounds.
- [Modulation](modulation.md): slower movement.
- [The chip commands](ref/cmd-chip.md): every command, with its arguments.
