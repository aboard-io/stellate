# Chip sounds and the music driver

<!-- Sounds 10 -->

Early computers and consoles made music with a few plain waves, changed very fast by a small program. This page plays those waves and then writes the programs, first as short lists and then as a table like the ones composers typed.

## Four voices

A chip sound is one voice: a pulse, a triangle, a short drawn wave or noise. BUZZ is a trick: an envelope run so fast that it becomes a note.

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

## A chord from one voice

A chip with one voice free cannot play a chord. So it plays the chord's notes one after another, 50 or 60 times a second, and the ear puts them together. That is a macro: a list of numbers, one for each tick, that goes round.

The macros in order are arpeggio, pitch, volume, pulse width and noise.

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

## Drums from the same chip

A drum is a pitch that falls and a volume that falls. With noise instead of a pulse it is a snare. All of the drums here are one voice each and no recordings.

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

## The driver

Later machines gave their composers a table. Each row says what to do and for how many ticks, and a row can send you back to an earlier one. The Studio calls this the driver. It has a table for the waves and one for the pulse width, the filter and the pitch.

There are some to start from.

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

On a [track's sound](#/track/1?rows=1.sound) the driver has a page of its own, with the table to type in.

## Try this

Write a macro of your own in [A chord from one voice](#a-chord-from-one-voice). `[0, 12, 7, 12]` with one tick each is a good place to begin. Then make the pitch fall as well, with `chip.set mac=1 v=[0, -10, -20, -40] loop=-1`.

- [The filters](filters.md) has the chips' own filters at the end.
- [Old machines](aging.md) for what tape did to all this.
- [Modulation](modulation.md) does slowly what macros do fast.
