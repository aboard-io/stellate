# The effects rack, one by one

<!-- Arranging and mixing 5 -->

An insert is an effect that one track goes through, and there are three places for them on each track. This page plays every kind that comes with the Studio, a family at a time, with four knobs to turn on each.

## The bench

Each family below has two boxes. The first plays all of them in a row, a bar each, on the same music: first the plain sound, then each effect in the order of the table. The second lets you choose one and turn its settings.

```spl
use "songs"
use "widgets"
def play_on_track(t, what, bar_, bars_)
  if what == "drums"
    drums(t, "DRUMS", "ACOUSTIC", 78, [0, 0, 0])
    pattern.len value=bars_ * 16
    note.add notes=drum_grid({K: "x.....x.x.......", S: "....x..x.x..x...", H: "x.x.x.x.x.x.x.x."}, {X: 120, x: 104, hat: 74}, bar_ * 16)
  end
  if what == "line"
    setup(t, 1, "LINE", 72, [0, 0, 0])
    preset.load for="patch" name="FAT BASS" t=t
    pattern.len value=bars_ * 16
    for n in [48, 48, 60, 55, 51, 55, 58, 60] as i
      note.add notes=[{s: bar_ * 16 + i * 2, n: n, l: 2, v: 100}]
    end
  end
  if what == "chords"
    setup(t, 0, "CHORDS", 72, [0, 0, 0])
    preset.load for="patch" name="POLY SYNTH" t=t
    pattern.len value=bars_ * 16
    for n in [48, 60, 63, 67, 70]
      note.add notes=[{s: bar_ * 16, n: n, l: 15, v: 88}]
    end
  end
  if what == "stab"
    setup(t, 0, "STAB", 76, [0, 0, 0])
    preset.load for="patch" name="SYNTH PLUCK" t=t
    pattern.len value=bars_ * 16
    for n in [60, 63, 67, 72]
      note.add notes=[{s: bar_ * 16, n: n, l: 1, v: 112}]
    end
  end
end
def in_a_row(what, kinds)
  song.bpm value=108
  let bars_ = len(kinds) + 1
  play_on_track(0, what, 0, bars_)
  for kind in kinds as i
    play_on_track(i + 1, what, i + 1, bars_)
    insert.add t=i + 1 type=kind
  end
  section.bars k=0 bars=bars_
  say "Plain, then " + join(kinds, ", ")
end
# some settings are a choice from a short list: how many there are in each (0: a number from 0 to 100)
def choices_of(kind)
  let all_ = {
    "TRANCE GATE": [3, 0, 0, 0],
    "CHOPPER": [4, 0, 0, 0],
    "FILTER": [0, 0, 0, 8],
    "AUTOPAN": [8, 0, 0, 0],
    "HARMONIZER": [25, 3, 0, 0],
    "SPRING": [3, 0, 0, 0],
    "ROTARY": [3, 0, 0, 0],
    "WAH": [3, 0, 0, 0],
    "TREMOLO": [3, 0, 0, 9],
    "DE-ESSER": [0, 0, 0, 2],
    "RING MOD": [3, 0, 0, 0],
    "SPACE": [4, 0, 0, 0],
    "TAPE": [0, 0, 0, 2],
    "RESONATOR": [3, 12, 0, 0],
    "LO-FI": [3, 0, 0, 0],
    "VINYL": [3, 0, 0, 2],
    "ECHO": [9, 0, 0, 0],
    "PING-PONG": [9, 0, 0, 0],
    "TAPE ECHO": [9, 0, 0, 0],
    "PING-PONG II": [3, 9, 0, 0],
    "MAIL ECHO": [9, 0, 0, 0],
    "WIDER": [0, 0, 2, 0],
    "SPONSOR DUCK": [4, 0, 3, 0],
    "LAUGH TRACK": [3, 0, 0, 0],
    "AUTO-TALENT": [12, 3, 0, 0],
    "FIR ECHO": [15, 0, 0, 2],
    "CLOUD": [9, 0, 0, 0],
    "FREQ SHIFT": [0, 0, 0, 2]
  }
  return all_[kind] ?? [0, 0, 0, 0]
end
def alone(what, kind, a, b, c, d, mix)
  song.bpm value=108
  play_on_track(1, what, 0, 1)
  insert.add t=1 type=kind
  let many = choices_of(kind)
  for v in [a, b, c, d] as k
    insert.param t=1 slot=0 k=k value=many[k] > 0 ? round(v / 100 * (many[k] - 1)) : v
  end
  insert.mix t=1 slot=0 value=mix
  say kind + ": " + join(song.tracks[1].inserts[0].p, ", ") + ", mix " + mix
end
```

## Louder, softer

A compressor turns the loud parts down, a gate shuts the quiet parts out, and a transient shaper works on the front of each hit. Drums show it best.

| Effect | What it does | Its four settings |
| --- | --- | --- |
| COMPRESSOR | Turns down what is over the threshold. | THRESHOLD, RATIO, ATTACK, RELEASE |
| MULTIBAND | Three compressors: lows, middle and highs. | THRESHOLD, RATIO, SPEED, SPLIT |
| LIMITER | Lets nothing past the ceiling. | INPUT, CEILING, RELEASE, LOOK |
| NOISE GATE | Shuts when the sound is under the threshold. | THRESHOLD, RANGE, ATTACK, RELEASE |
| TRANSIENT | More or less attack, more or less sustain. | ATTACK, SUSTAIN, SPEED, OUTPUT |
| DE-ESSER | Turns only the hiss down. | FREQ, THRESHOLD, RANGE, LISTEN |

```spl
song.init
in_a_row("drums", ["COMPRESSOR", "MULTIBAND", "LIMITER", "NOISE GATE", "TRANSIENT", "DE-ESSER"])
```

```spl
let pick1 = choice("pick1", "Effect", ["COMPRESSOR", "MULTIBAND", "LIMITER", "NOISE GATE", "TRANSIENT", "DE-ESSER"], 0)
let a1 = knob("a1", "Setting 1", 0, 100, 85)
let b1 = knob("b1", "Setting 2", 0, 100, 70)
let c1 = knob("c1", "Setting 3", 0, 100, 20)
let d1 = knob("d1", "Setting 4", 0, 100, 40)
let mix1 = knob("mix1", "Mix", 0, 100, 100)
```

```spl scope
song.init
alone("drums", ["COMPRESSOR", "MULTIBAND", "LIMITER", "NOISE GATE", "TRANSIENT", "DE-ESSER"][pick1.value], a1.value, b1.value, c1.value, d1.value, mix1.value)
```

## Dirt

Each of these bends the wave, and each bends it differently. Turn them up slowly.

| Effect | What it does | Its four settings |
| --- | --- | --- |
| DRIVE | Pushes the sound until it rounds off. | DRIVE, TONE, BITE, LEVEL |
| FUZZ | Clips it twice and scoops the middle. | SUSTAIN, TONE, MIDS, LEVEL |
| DIODE CLIP | Clips it like two small parts on a board. | DRIVE, TONE, ASYM, LEVEL |
| CRUSHER | Fewer bits and fewer samples a second. | BITS, RATE, DRIVE, TONE |
| EXCITER | Makes new high notes out of the old ones. | FREQ, DRIVE, AMOUNT, COLOUR |
| LO-FI | A telephone, a radio or a megaphone. | MODE, DRIVE, NOISE, TONE |

```spl
song.init
in_a_row("line", ["DRIVE", "FUZZ", "DIODE CLIP", "CRUSHER", "EXCITER", "LO-FI"])
```

```spl
let pick2 = choice("pick2", "Effect", ["DRIVE", "FUZZ", "DIODE CLIP", "CRUSHER", "EXCITER", "LO-FI"], 0)
let a2 = knob("a2", "Setting 1", 0, 100, 60)
let b2 = knob("b2", "Setting 2", 0, 100, 60)
let c2 = knob("c2", "Setting 3", 0, 100, 50)
let d2 = knob("d2", "Setting 4", 0, 100, 70)
let mix2 = knob("mix2", "Mix", 0, 100, 100)
```

```spl scope
song.init
alone("line", ["DRIVE", "FUZZ", "DIODE CLIP", "CRUSHER", "EXCITER", "LO-FI"][pick2.value], a2.value, b2.value, c2.value, d2.value, mix2.value)
```

## Moving

Slow waves on loudness, side, pitch or tone.

| Effect | What it does | Its four settings |
| --- | --- | --- |
| TREMOLO | Loudness or pitch goes up and down. | MODE, RATE, DEPTH, SYNC |
| AUTOPAN | Side to side. | RATE, DEPTH, SHAPE, PHASE |
| WAH | A pedal, or one that follows how hard you play. | MODE, POSITION, RANGE, Q |
| FILTER | A filter moved in time with the song. | CUTOFF, RESONANCE, SWEEP, RATE |
| ROTARY | A speaker that spins. | SPEED, DRIVE, SPREAD, BALANCE |
| FORMANT | Vowels. | VOWEL, RESONANCE, SIZE, MOVE |

```spl
song.init
in_a_row("chords", ["TREMOLO", "AUTOPAN", "WAH", "FILTER", "ROTARY", "FORMANT"])
```

```spl
let pick3 = choice("pick3", "Effect", ["TREMOLO", "AUTOPAN", "WAH", "FILTER", "ROTARY", "FORMANT"], 0)
let a3 = knob("a3", "Setting 1", 0, 100, 60)
let b3 = knob("b3", "Setting 2", 0, 100, 70)
let c3 = knob("c3", "Setting 3", 0, 100, 60)
let d3 = knob("d3", "Setting 4", 0, 100, 60)
let mix3 = knob("mix3", "Mix", 0, 100, 100)
```

```spl scope
song.init
alone("chords", ["TREMOLO", "AUTOPAN", "WAH", "FILTER", "ROTARY", "FORMANT"][pick3.value], a3.value, b3.value, c3.value, d3.value, mix3.value)
```

## Thicker

A copy of the sound, a little late and a little out of tune, laid over itself.

| Effect | What it does | Its four settings |
| --- | --- | --- |
| DOUBLER | A second take on the other side. | TIME, DEPTH, SPREAD, TONE |
| ENSEMBLE | Many copies. | RATE, DEPTH, WIDTH, TONE |
| SPACE | A wide chorus with four settings. | MODE, WIDTH, TONE |
| BBD | A delay on an old, dark chip. | TIME, DEPTH, RATE, REGEN |
| FLANGER | The copy slides past the sound. | RATE, DEPTH, FEEDBACK, MANUAL |
| PHASER | Notches that move. | RATE, DEPTH, FEEDBACK, STAGES |
| WIDER | Very wide, and gone in mono. | WIDTH, TIME, MONO, TONE |

```spl
song.init
in_a_row("chords", ["DOUBLER", "ENSEMBLE", "SPACE", "BBD", "FLANGER", "PHASER", "WIDER"])
```

```spl
let pick4 = choice("pick4", "Effect", ["DOUBLER", "ENSEMBLE", "SPACE", "BBD", "FLANGER", "PHASER", "WIDER"], 0)
let a4 = knob("a4", "Setting 1", 0, 100, 50)
let b4 = knob("b4", "Setting 2", 0, 100, 60)
let c4 = knob("c4", "Setting 3", 0, 100, 60)
let d4 = knob("d4", "Setting 4", 0, 100, 50)
let mix4 = knob("mix4", "Mix", 0, 100, 100)
```

```spl scope
song.init
alone("chords", ["DOUBLER", "ENSEMBLE", "SPACE", "BBD", "FLANGER", "PHASER", "WIDER"][pick4.value], a4.value, b4.value, c4.value, d4.value, mix4.value)
```

## Echoes

The time of these counts in parts of a bar.

| Effect | What it does | Its four settings |
| --- | --- | --- |
| ECHO | Repeats, each softer. | TIME, FEEDBACK, TONE, WOW |
| PING-PONG | Repeats that change sides. | TIME, FEEDBACK, TONE, SPREAD |
| TAPE ECHO | Repeats that get darker and wobble. | TIME, FEEDBACK, TONE, WOW |
| FIR ECHO | The echo of an old game console. | DELAY, FEEDBACK, LEVEL, INVERT |
| CLOUD | Each repeat more blurred. | TIME, FEEDBACK, DIFFUSE, MOD |
| PING-PONG II | A ball that comes to rest. | BALL, TIME, DECAY, SPREAD |
| MAIL ECHO | Repeats in the wrong order. | TIME, FEEDBACK, LOST, TONE |

```spl
song.init
in_a_row("stab", ["ECHO", "PING-PONG", "TAPE ECHO", "FIR ECHO", "CLOUD", "PING-PONG II", "MAIL ECHO"])
```

```spl
let pick5 = choice("pick5", "Effect", ["ECHO", "PING-PONG", "TAPE ECHO", "FIR ECHO", "CLOUD", "PING-PONG II", "MAIL ECHO"], 0)
let a5 = knob("a5", "Setting 1", 0, 100, 40)
let b5 = knob("b5", "Setting 2", 0, 100, 55)
let c5 = knob("c5", "Setting 3", 0, 100, 60)
let d5 = knob("d5", "Setting 4", 0, 100, 60)
let mix5 = knob("mix5", "Mix", 0, 100, 60)
```

```spl scope
song.init
alone("stab", ["ECHO", "PING-PONG", "TAPE ECHO", "FIR ECHO", "CLOUD", "PING-PONG II", "MAIL ECHO"][pick5.value], a5.value, b5.value, c5.value, d5.value, mix5.value)
```

## Rooms

A reverb is so many echoes that you hear a place and not the echoes.

| Effect | What it does | Its four settings |
| --- | --- | --- |
| ROOM | Small. | SIZE, DAMPING, EARLY, WIDTH |
| HALL | Large. | SIZE, PRE-DELAY, DAMPING, WIDTH |
| HALL 16 | Large and smooth. | SIZE, TIME, LOW, HIGH |
| PLATE | A sheet of metal. | DECAY, DAMPING, PRE-DELAY, WIDTH |
| TANK | A bigger plate. | DECAY, DAMPING, SIZE, PRE-DELAY |
| SPRING | A spring in a box. | TANKS, LENGTH, DRIP, BOING |
| GATED | A room cut off short. | GATE TIME, DENSITY, DAMPING, WIDTH |

```spl
song.init
in_a_row("stab", ["ROOM", "HALL", "HALL 16", "PLATE", "TANK", "SPRING", "GATED"])
```

```spl
let pick6 = choice("pick6", "Effect", ["ROOM", "HALL", "HALL 16", "PLATE", "TANK", "SPRING", "GATED"], 0)
let a6 = knob("a6", "Setting 1", 0, 100, 70)
let b6 = knob("b6", "Setting 2", 0, 100, 40)
let c6 = knob("c6", "Setting 3", 0, 100, 50)
let d6 = knob("d6", "Setting 4", 0, 100, 80)
let mix6 = knob("mix6", "Mix", 0, 100, 60)
```

```spl scope
song.init
alone("stab", ["ROOM", "HALL", "HALL 16", "PLATE", "TANK", "SPRING", "GATED"][pick6.value], a6.value, b6.value, c6.value, d6.value, mix6.value)
```

## Rooms that are not places

| Effect | What it does | Its four settings |
| --- | --- | --- |
| SHIMMER | The tail climbs by octaves. | SIZE, SHIMMER, DAMPING, WIDTH |
| REVERSE | The tail comes first. | TIME, DENSITY, DAMPING, WIDTH |
| SHOEBOX | A tail that swells. | SIZE, SWELL, RISE, DAMPING |
| CONVOLVER | The sound of a real place, or of any sample. | PRE-DELAY, DECAY, LOW CUT, HIGH CUT |
| GRANULAR | The last few seconds in small pieces. | POSITION, SIZE, DENSITY, PITCH |

```spl
song.init
in_a_row("stab", ["SHIMMER", "REVERSE", "SHOEBOX", "CONVOLVER", "GRANULAR"])
```

```spl
let pick7 = choice("pick7", "Effect", ["SHIMMER", "REVERSE", "SHOEBOX", "CONVOLVER", "GRANULAR"], 0)
let a7 = knob("a7", "Setting 1", 0, 100, 70)
let b7 = knob("b7", "Setting 2", 0, 100, 60)
let c7 = knob("c7", "Setting 3", 0, 100, 40)
let d7 = knob("d7", "Setting 4", 0, 100, 80)
let mix7 = knob("mix7", "Mix", 0, 100, 60)
```

```spl scope
song.init
alone("stab", ["SHIMMER", "REVERSE", "SHOEBOX", "CONVOLVER", "GRANULAR"][pick7.value], a7.value, b7.value, c7.value, d7.value, mix7.value)
```

## Other notes

These change the pitches themselves.

| Effect | What it does | Its four settings |
| --- | --- | --- |
| HARMONIZER | Adds a note some way from yours. | INTERVAL, MODE, DETUNE, SPREAD |
| RING MOD | Multiplies the sound by a tone. | MODE, FREQ, DRIFT, SHAPE |
| FREQ SHIFT | Moves every part by the same number of cycles. | SHIFT, FEEDBACK, SPREAD, CARRIER |
| RESONATOR | Strings that ring along. | MODE, NOTE, FEEDBACK, DAMPING |
| AUTO-TALENT | Pulls the pitch to a scale that may not be the song's. | KEY, SCALE, RETUNE, AMOUNT |

```spl
song.init
in_a_row("line", ["HARMONIZER", "RING MOD", "FREQ SHIFT", "RESONATOR", "AUTO-TALENT"])
```

```spl
let pick8 = choice("pick8", "Effect", ["HARMONIZER", "RING MOD", "FREQ SHIFT", "RESONATOR", "AUTO-TALENT"], 0)
let a8 = knob("a8", "Setting 1", 0, 100, 60)
let b8 = knob("b8", "Setting 2", 0, 100, 50)
let c8 = knob("c8", "Setting 3", 0, 100, 50)
let d8 = knob("d8", "Setting 4", 0, 100, 60)
let mix8 = knob("mix8", "Mix", 0, 100, 100)
```

```spl scope
song.init
alone("line", ["HARMONIZER", "RING MOD", "FREQ SHIFT", "RESONATOR", "AUTO-TALENT"][pick8.value], a8.value, b8.value, c8.value, d8.value, mix8.value)
```

## Cut in time

| Effect | What it does | Its four settings |
| --- | --- | --- |
| TRANCE GATE | A gate of sixteen steps. | RATE, DEPTH, SMOOTH, SWING |
| CHOPPER | Repeats and drops slices. | SLICE, CHANCE, REVERSE, PITCH DOWN |
| SPONSOR DUCK | Dips every few bars, for an advert that does not come. | EVERY, DEPTH, LENGTH, FADE |

```spl
song.init
in_a_row("chords", ["TRANCE GATE", "CHOPPER", "SPONSOR DUCK"])
```

```spl
let pick9 = choice("pick9", "Effect", ["TRANCE GATE", "CHOPPER", "SPONSOR DUCK"], 0)
let a9 = knob("a9", "Setting 1", 0, 100, 60)
let b9 = knob("b9", "Setting 2", 0, 100, 80)
let c9 = knob("c9", "Setting 3", 0, 100, 30)
let d9 = knob("d9", "Setting 4", 0, 100, 40)
let mix9 = knob("mix9", "Mix", 0, 100, 100)
```

```spl scope
song.init
alone("chords", ["TRANCE GATE", "CHOPPER", "SPONSOR DUCK"][pick9.value], a9.value, b9.value, c9.value, d9.value, mix9.value)
```

## Worn out

Tape, records and video, in need of care.

| Effect | What it does | Its four settings |
| --- | --- | --- |
| TAPE | Drive, wow and hiss. | DRIVE, WOW, HISS, STOP |
| VINYL | Crackle and a warp. | SPEED, WEAR, WARP, STOP |
| VHS | Tracking and dropouts. | TRACKING, TICKS, DROPOUTS, TONE |
| LAUGH TRACK | An audience on the downbeat. | ON, CROWD, CHANCE, LEVEL |

```spl
song.init
in_a_row("chords", ["TAPE", "VINYL", "VHS", "LAUGH TRACK"])
```

```spl
let pick10 = choice("pick10", "Effect", ["TAPE", "VINYL", "VHS", "LAUGH TRACK"], 0)
let a10 = knob("a10", "Setting 1", 0, 100, 60)
let b10 = knob("b10", "Setting 2", 0, 100, 60)
let c10 = knob("c10", "Setting 3", 0, 100, 60)
let d10 = knob("d10", "Setting 4", 0, 100, 30)
let mix10 = knob("mix10", "Mix", 0, 100, 100)
```

```spl scope
song.init
alone("chords", ["TAPE", "VINYL", "VHS", "LAUGH TRACK"][pick10.value], a10.value, b10.value, c10.value, d10.value, mix10.value)
```

## One track speaking through another

A vocoder needs two tracks. It splits the second into sixteen bands, listens to how loud each one is, and shapes the first the same way. Here the chords take the shape of the drums, and then of a voice.

```spl
let mouth = choice("mouth", "Shaped by", ["DRUMS", "A SINGER"], 1)
let hold_ = slider("hold_", "Release", 0, 100, 25)
let teeth = slider("teeth", "Sibilance", 0, 100, 50)
```

```spl
song.init
song.bpm value=92
song.key value=0
song.scale value="MINOR"
if mouth.value == 0
  play_on_track(0, "drums", 0, 1)
else
  singer(6, "SINGER", 1, 80, 0, [0, 0, 0])
  pattern.len value=32
  sing(line([[0, 60, 4], [4, 60, 4], [8, 63, 6], [14, 62, 2], [16, 60, 12]], 104), "sing it through a wire")
end
setup(3, 0, "CHORDS", 84, [0, 0, 30])
preset.load for="patch" name="POLY SYNTH" t=3
pattern.len value=32
note.add notes=[{s: 0, n: 48, l: 16, v: 100}, {s: 0, n: 60, l: 16, v: 90}, {s: 0, n: 63, l: 16, v: 90}, {s: 0, n: 67, l: 16, v: 90}, {s: 0, n: 72, l: 16, v: 90}, {s: 16, n: 44, l: 16, v: 100}, {s: 16, n: 56, l: 16, v: 90}, {s: 16, n: 60, l: 16, v: 90}, {s: 16, n: 63, l: 16, v: 90}, {s: 16, n: 68, l: 16, v: 90}]
insert.add t=3 type="VOCODER"
insert.key t=3 slot=0 value=mouth.value == 0 ? 1 : 7
insert.param t=3 slot=0 k=0 value=hold_.value
insert.param t=3 slot=0 k=1 value=teeth.value
if mouth.value == 1
  track.level t=6 value=20
end
```

## Three in a row

The order matters. Dirt into a room is a dirty sound in a clean room. A room into dirt is a broken room.

```spl
let turn_round = toggle("turn_round", "The room first", false)
let grit_ = slider("grit_", "Drive", 0, 100, 70)
```

```spl
song.init
song.bpm value=108
play_on_track(1, "drums", 0, 1)
let chain = turn_round.value ? ["PLATE", "FUZZ", "COMPRESSOR"] : ["FUZZ", "COMPRESSOR", "PLATE"]
for kind in chain as i
  insert.add t=1 type=kind
  if kind == "FUZZ"
    insert.param t=1 slot=i k=0 value=grit_.value
  end
  if kind == "PLATE"
    insert.mix t=1 slot=i value=45
  end
end
say join(chain, ", then ")
```

Two more are not here. MULTIMODE puts [any of the filters](filters.md) on the whole track. USER plays an effect [written in SPL](effects.md).

## Try this

Find the effect you liked least, turn its MIX to 15 and listen again. Then put it first in the chain above, in place of FUZZ.

- [The rack itself](#/rack), with every effect as a unit.
- [Mixing](mixing.md) has sends, for when many tracks share one effect.
- [Automation](automation.md) turns these knobs as the song plays.
