# Memory and the budget

<!-- The Studio 3 -->

The Studio is built like a machine with a fixed size: so many notes at once, so much effect, so much room for recordings. This page measures a song against those limits, so you know what to take out when it will not fit.

## What a note costs

The machine has 256 places for sound. A note takes some for each operator in its sound, and more if the operator is doubled. An oscillator takes one, a wave table three, a singer six. A model of an instrument takes ten or more.

```spl
use "songs"
use "widgets"
let doubled = slider("doubled", "Copies of each oscillator", 1, 8, 4)
let fingers = slider("fingers", "Notes held at once", 1, 16, 8)
let price = {OSC: 1, FM: 1, TABLE: 3, PD: 1, PLUCK: 2, SAMPLE: 2, VOICE: 6, DRUM: 6, PHYS: 4, ADD: 6, SPECTRA: 12, SPLICE: 3, FORMANT: 6, FM6: 4, FM4: 3, PIANO: 6}
for k in keys(price)
  let one = price[k] * (k == "OSC" or k == "FM" or k == "TABLE" ? doubled.value : 1)
  say k + ": " + one + " a note, " + one * fingers.value + " for the chord" + (one * fingers.value > 256 ? ". Too many" : "")
end
```

When the places run out, the machine takes them from the notes that have been sounding longest. You hear old notes end early.

## Count a song

This works out the most notes each track plays at one moment, from its patterns.

```spl
song.init
song.name value="COUNT ME"
song.bpm value=100
drums(0, "DRUMS", "ACOUSTIC", 72, [0, 0, 10])
beat("BEAT", {K: "x.....x.x.......", S: "....x.......x...", H: "x.x.x.x.x.x.x.x."}, 104, 70, 118, 0)
setup(2, 0, "KEYS", 68, [0, 0, 20])
preset.load for="patch" name="TINE EP" t=2
phrase.put t=2 bar=1 bars=2 text="[a2,e3,c4,g4]@16 | [f2,c3,a3,e4]@16"
setup(3, 0, "PAD", 54, [0, 20, 30])
preset.load for="patch" name="WARM PAD" t=3
phrase.put t=3 bar=1 bars=2 text="[c4,e4,g4,b4,d5]@16 | [a3,c4,e4,g4,b4]@16"
setup(1, 1, "BASS", 74, [0, 0, 0])
preset.load for="patch" name="FAT BASS" t=1
phrase.put t=1 bar=1 bars=2 text="a1@6 a1@2 e2@8 | f1@6 f1@2 c2@8"
def most(notes, steps)
  let top = 0
  for s in range(steps)
    let n = 0
    for x in notes
      if x.s <= s and x.s + x.l > s
        n = n + 1
      end
    end
    top = max(top, n)
  end
  return top
end
for t in song.tracks as i
  let p = t.patterns[0]
  if len(p.notes) > 0
    say t.name + ": " + most(p.notes, p.len) + " at once, " + len(p.notes) + " notes"
  end
end
```

The release of a note counts as well. A pad that takes four seconds to die away has two chords sounding after each change.

## What an effect costs

Effects run on another part of the machine, with 1,536 units to share. The three send effects are paid for first and then each track's inserts, in order. When there is no more, the next insert is passed over and the sound goes straight through it.

```spl
let halls = slider("halls", "Tracks with a HALL of their own", 0, 8, 3)
let presses = slider("presses", "Tracks with a COMPRESSOR", 0, 8, 6)
let sends_ = {HALL: 196, ENSEMBLE: 192, "PING-PONG": 68}
let spent = sum([sends_.HALL, sends_.ENSEMBLE, sends_["PING-PONG"]])
say "The three sends: " + spent
spent = spent + halls.value * 196 + presses.value * 44
say "With the inserts: " + spent + " of 1536"
if spent > 1536
  say "Too much by " + str(spent - 1536) + ". One hall as a send would do for all of them."
else
  say str(1536 - spent) + " left"
end
```

The large ones are the reverbs, from about 200 to 350, and VOCODER at 300. A drive, a filter or a tremolo is under 50. That is why reverb belongs on a [send](mixing.md#three-rooms-to-share).

## Room for recordings

The recordings that come with the Studio do not count. Your own go into 2 MB. A sample takes two bytes and there are as many a second as its rate, so this is how long a recording can be.

```spl
let rate_ = choice("rate_", "Samples a second", ["48,000", "32,000", "22,050", "11,025"], 1)
let card = toggle("card", "Memory card in", false)
let room = card.value ? 8 * 1024 * 1024 : 2 * 1024 * 1024
let secs = room / (2 * [48000, 32000, 22050, 11025][rate_.value])
say str(floor(secs)) + " seconds in " + str(room / 1024 / 1024) + " MB"
```

A song can ask for the memory card: 512 places for notes and 8 MB for recordings. The song remembers, so it plays the same on any computer.

```spl
song.init
machine.expanded
say song.machine
```

## How hard it is working

The [processor panel](#/?over=cpu) shows how much of the time between two blocks of sound is used, now and at its worst. If it comes near the top on your computer:

- take one voice off a doubled oscillator before you take out a note
- give tracks one reverb to share
- shorten the release of pads

## Try this

Put your own song through [Count a song](#count-a-song): in the [REPL](#/row/repl) on the timeline, type the `def` and then the loop under it. Which track plays the most notes at once?

- [Mixing](mixing.md) for sharing effects.
- [A sound from four operators](sound.md) for what each operator does.
- [Components](#/components) shows the machine's parts as they are drawn.
