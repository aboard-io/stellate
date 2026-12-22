# Chords and voices

<!-- Writing 1 -->

A track that is POLY plays as many notes as you give it. This page starts with one chord and ends with four voices that move as little as they can.

## A chord is a list

`pitches` counts semitones up from a root. Four semitones and seven make a major chord.

```spl
use "music"
use "theory"
use "songs"
let chord_c = pitches("C4", [0, 4, 7])
say "major  " + chord_c
say "minor  " + pitches("C4", [0, 3, 7])
say "major seventh  " + chord("C4", "MAJ7")
```

Here is the same chord as notes, on a staff. Each note is a map: `s` its step, `n` its key, `l` its length, `v` its level.

```spl
def block(tones, start, length)
  let out = []
  for k in tones
    push(out, {s: start, n: k, l: length, v: 88})
  end
  return out
end
block(chord_c, 0, 16)
```

## The scale makes the chords

Stack every other note of a scale and you get its seven chords. `numeral` names them: capitals are major, small letters minor.

```spl
for d in range(7)
  let tones = triad("C4", "MAJOR", d)
  say numeral("MAJOR", d) + "  " + chord_name(tones) + "  " + tones
end
```

## Four chords, badly

One of the most used rows of chords is I V vi IV. This plays each from its root, so the whole hand jumps every bar.

```spl
song.init
song.name value="FOUR CHORDS"
song.bpm value=92
setup(2, 0, "KEYS", 70, [10, 20, 40])
preset.load for="patch" name="FM EP" t=2
preset.load for="fx" slot=2 name="SMALL HALL"
let row = [triad("C4", "MAJOR", 0), triad("C4", "MAJOR", 4), triad("C4", "MAJOR", 5), triad("C4", "MAJOR", 3)]
let jumpy = []
for tones in row as bar
  jumpy = jumpy + block(tones, bar * 16, 15)
end
pattern.len value=64
note.add notes=jumpy
```

## Four chords, led

`voice_lead` moves each chord into the octaves nearest the one before. Look at how flat the lines become. Then listen: it sounds like one player instead of four stabs.

```spl
let hand = row[0]
let led = block(hand, 0, 15)
for bar in range(1, 4)
  hand = voice_lead(hand, row[bar])
  led = led + block(hand, bar * 16, 15)
end
track.select t=2
pattern.clear
note.add notes=led
```

## Every voice its own line

`chorale` takes chords as four notes, bass to soprano, and puts the two low voices on one track and the two high ones on another. `@4` holds one for four beats.

```spl
use "writing"
song.init
song.name value="CHORALE"
song.bpm value=80
song.key value=0
setup(2, 0, "LOW", 72, [0, 0, 45])
preset.load for="patch" name="ADDITIVE ORGAN" t=2
setup(3, 0, "HIGH", 72, [0, 0, 45])
preset.load for="patch" name="ADDITIVE ORGAN" t=3
preset.load for="fx" slot=2 name="LONG HALL"
fresh(2)
fresh(3)
chorale(2, 3, "c3,g3,e4,c5 g2,g3,d4,b4 a2,a3,c4,c5 e2,g3,b3,b4 f2,a3,c4,a4 c3,g3,c4,g4 d3,f3,c4,a4 g2,g3,b3,d5 c3,g3,e4,e5 f2,a3,f4,d5 g2,g3,e4,c5 g2,g3,d4,b4 c3,g3,e4,c5@4", 4)
```

Open the STAFF tab. That is the tab to use when you want to check that no two voices move in parallel.

## One step at a time

Three small moves turn any triad into a neighbour by moving one note. P swaps major and minor. R goes to the relative. L takes a major chord's root down a semitone, or a minor chord's fifth up one. Film music leans on them because the chords drift without a key.

```spl
use "widgets"
let moves = field("moves", "Moves, P R or L", 7, "PLRPLRL")
let sound = choice("sound", "Sound", ["GLASS PAD", "STRING MACHINE", "HALO PAD"], 1)
```

```spl
song.init
song.name value="DRIFT"
song.bpm value=100
setup(3, 0, "PAD", 70, [0, 30, 60])
preset.load for="patch" name=["GLASS PAD", "STRING MACHINE", "HALO PAD"][sound.value] t=3
preset.load for="fx" slot=2 name="LONG HALL"
let now = [60, 64, 67]
let drift = block(now, 0, 16)
let names = [chord_name(now)]
let count = min(7, len(moves.value))
for i in range(count)
  let m = moves.value[i]
  let to = m == "P" ? parallel(now) : m == "R" ? relative(now) : m == "L" ? leading_tone(now) : now
  now = voice_lead(now, to)
  push(names, chord_name(now))
  drift = drift + block(now, (i + 1) * 16, 16)
end
pattern.len value=(count + 1) * 16
note.add notes=drift
say names
```

Type other letters in the field and press Return.
