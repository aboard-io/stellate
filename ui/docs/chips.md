# Chip sounds and the music driver

<!-- guide -->

> **Optional kit:** Retro chip voices and tracker macros are packaged in the optional **[ChipKit](../../kits/chip-kit/README.md)** (`kits/chip-kit/`). They remain supported for saved songs and opted-in apps, and are not promoted in the core Studio modulation panel.

A chip sound is a plain wave that a list of numbers changes many times a second. The list is called a macro. The driver does the same work from four tables, and it can control any sound.

## Purpose

Use a chip or a driver for fast arpeggios, for drums made from a few waves, and for tones that change in steps. Both belong to a sound, and are saved with it. On a drum track they belong to one pad.

The Studio plays these sounds, and has presets that use them. It has no page for macros and tables, so commands write them. This chapter tries the commands in cells, and [Running a command on the open song](tracks.md#running-a-command-on-the-open-song) uses them on your own track.

A tick is one step of a macro or a table. There are normally 50 ticks in a second, so a tick lasts 20 ms.

## The voices and the macros

A chip voice replaces an operator with one of five plain sources.

Table: The voices

| Number | Voice | Sound |
| --- | --- | --- |
| 1 | PULSE | A pulse with one of several widths. |
| 2 | TRI | A triangle made of steps. |
| 3 | WAVE | A wave of 32 steps that you can write. |
| 4 | NOISE | Noise. |
| 5 | BUZZ | An envelope that repeats so fast that it becomes a tone. |

Table: The macros

| Number | Macro | Range | Function |
| --- | --- | --- | --- |
| 0 | ARP | −24 to 24 semitones | Moves the note. |
| 1 | PITCH | −100 to 100 cents | Bends the note. |
| 2 | VOL | 0 to 15 | Sets the level. |
| 3 | DUTY | 0 to 7 | Sets the width of a pulse, or chooses the written wave. |
| 4 | NOISE | 0 to 2 | Chooses the voice, noise, or a noise with a pitch. |

The loop of a macro is the tick that it goes back to at its end. Its release is the tick where it waits while the key is down. More macros move the point of a [cube](cubes.md): see [`chip.set`](ref/cmd-chip.md#chip-set).

## Playing a chord with one voice

To hear one voice play a chord:

1. Click the name of a melodic track to choose the track.
2. Press B to show the browser. On a phone, tap **Browser**.
3. Type `chip major chord` in the field **Search**.
4. Click *Chip major chord*.
   The notes of the chord follow each other every 20 ms.

[`chip.start`](ref/cmd-chip.md#chip-start) puts one of nine ready chips on the sound that a track has. To do it on the open song, type two lines at the end of [its script](tracks.md#running-a-command-on-the-open-song):

```text
track.select track=2
chip.start name="MAJOR ARP"
```

[`chip.remove`](ref/cmd-chip.md#chip-remove) takes the chip off the sound.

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
chip.voice operator=0 value=voice_.value + 1
phrase.put track=1 bar=1 bars=2 text="a3@2 e3@2 a3@2 c4@2 b3@2 g3@2 e3@2 d3@2 | a3@2 e3@2 a3@2 c4@2 d4@2 c4@2 b3@4"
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
chip.voice operator=0 value=1
let macro_ = []
for n in [[0, 4, 7], [0, 3, 7], [0, 5, 7], [0, 4, 7, 10], [0, 12]][chord_.value]
  repeat slow.value
    push(macro_, n)
  end
end
chip.set macro=0 values=macro_ loop=0
let duty = []
for x in thin.value
  push(duty, x == 1 or x == true ? 2 : 0)
end
chip.set macro=3 values=duty loop=0
phrase.put track=1 bar=1 bars=2 text="a3@6 a3@2 a3@8 | f3@6 f3@2 g3@8"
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
chip.voice operator=0 value=2
let drop = []
let quiet = []
for i in 0..12
  push(drop, 0 - round(fall_.value * i / 11))
  push(quiet, max(0, 15 - i))
end
push(quiet, 0)
chip.set macro=0 values=drop loop=-1
chip.set macro=2 values=quiet loop=-1
phrase.put track=0 bar=1 bars=1 text="c3@4 ~@4 c3@2 ~@2 c3@4"
chip_on(4, "SNARE", 66)
chip.voice operator=0 value=4
let fade_ = []
for i in 0..burst.value
  push(fade_, round(15 * (1 - i / burst.value)))
end
push(fade_, 0)
chip.set macro=2 values=fade_ loop=-1
phrase.put track=4 bar=1 bars=1 text="~@4 c5@4 ~@4 c5@4"
chip_on(1, "BASS", 74)
chip.start name="WAVE BASS"
phrase.put track=1 bar=1 bars=2 text="a2@2 a2@2 a3@2 a2@2 e2@2 a2@2 g2@2 a2@2 | f2@2 f2@2 f3@2 f2@2 g2@2 g2@2 g3@2 b2@2"
chip_on(2, "CHORDS", 58)
chip.start name="MINOR ARP"
phrase.put track=2 bar=1 bars=2 text="a3@3 a3@3 a3@2 a3@8 | f3@3 f3@3 f3@2 g3@8"
chip_on(5, "LEAD", 64)
chip.start name="VIBRATO"
phrase.put track=5 bar=1 bars=2 text="e5@4 c5@2 d5@2 e5@6 a5@2 | g5@4 f5@2 e5@2 d5@8"
```

Listen to the kick while you change how far it falls. A small fall gives a tone, and a large fall gives a hit.

## The driver

The driver has four tables. Each row of a table holds a value for some ticks. A loop row sends the table back to an earlier row, and an end row stops it.

Table: The tables of the driver

| Table | Function |
| --- | --- |
| ARP | Moves the note, −48 to 48 semitones, or sets a fixed key. |
| WAVE | Changes the wave. |
| PULSE | Sets the width of the pulse, or adds to it on each tick. |
| FILTER | Sets the cutoff, or adds to it on each tick. |

Table: The settings of the driver

| Key | Range | Default | Function |
| --- | --- | --- | --- |
| `rate` | 0 to 4 | 0 | Sets the ticks in a second: 0 is 50, 1 is 60, 2 is 100 and 3 is 200. 4 follows the tempo. |
| `speed` | 25 to 400% | 100% | Makes the tables run slower or faster. |
| `vib.depth` | 0 to 400 cents | 0 | Sets the depth of a vibrato. |
| `porta` | 0 to 400 cents a tick | 0 | Slides from note to note. |

[`drv.value`](ref/cmd-chip.md#drv-value) sets them.

## Writing a table

`drv.row.add` adds a row to a table, and `drv.row.value` sets the number in a row. The tables have the numbers 0 for ARP, 1 for WAVE, 2 for PULSE and 3 for FILTER. The next cells write a table for the pitch, with one row for each note and a loop at the end.

```spl
let notes_ = choice("notes_", "Notes", ["0 3 7", "0 5 7 12", "0 12", "0 7 3 10"], 0)
let ticks_ = slider("ticks_", "Ticks on each note", 1, 12, 3)
```

```spl
song.init
song.name value="TABLE BY HAND"
song.bpm value=125
setup(1, 1, "DRIVER", 74, [15, 0, 10])
sound.init
drv.add
let wanted = [[0, 3, 7], [0, 5, 7, 12], [0, 12], [0, 7, 3, 10]][notes_.value]
while len(song.tracks[1].patch.drv.arp.rows) < len(wanted)
  drv.row.add tab=0 kind=0
end
for n in wanted as i
  drv.row.value tab=0 row=i key="v" value=n
  drv.row.value tab=0 row=i key="t" value=ticks_.value
end
drv.row.add tab=0 kind=1
phrase.put track=1 bar=1 bars=2 text="d3@4 d3@2 a3@2 f3@4 a3@4 | bb2@4 bb2@2 f3@2 c3@4 e3@4"
for r in song.tracks[1].patch.drv.arp.rows
  say r
end
```

Listen for the notes of the table inside each note of the melody. With more ticks, you hear them apart.

The next cells load a ready driver and print its tables.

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
phrase.put track=1 bar=1 bars=2 text="d3@4 d3@2 a3@2 f3@4 a3@4 | bb2@4 bb2@2 f3@2 c3@4 e3@4"
let t_ = song.tracks[1].patch.drv
for k in keys(t_)
  say f"{k}: {t_[k]}"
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
- With `mix` at 1, which [`chip.value`](ref/cmd-chip.md#chip-value) sets, the voices of a chip press on each other as they get louder.
- The voices of a chip step in level and in pitch. For smooth changes, use an envelope or [modulation](modulation.md).

## Related topics

- [Tracks](tracks.md#running-a-command-on-the-open-song): using these commands on your own song.
- [Filters](filters.md): the filters that go with these sounds.
- [Modulation](modulation.md): slower movement.
- [The chip commands](ref/cmd-chip.md): every command, with its arguments.
