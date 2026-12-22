# Playing live

<!-- The Studio 1 -->

A song on the timeline plays itself. This page is about the parts of the Studio you play with your hands: the looper, the two decks, the keyboard zones and the studios.

The cells here build with code what each of those does, so that you can hear the idea before you open it.

## The looper

[The looper](#/?over=perform/looper) records what you play or sing and repeats it, and records again on top. REC starts and stops a pass, UNDO takes the last one off, FEEDBACK sets how much of the old passes is left after each new one. MIC records from the microphone.

This is what a player does with one. Each time round adds a part. The parts come in order from the sections of a song.

```spl
use "songs"
use "widgets"
let passes = slider("passes", "Passes", 1, 6, 6)
let left_ = slider("left_", "Kept of the pass before, percent", 40, 100, 85)
```

```spl
song.init
song.name value="SIX PASSES"
song.bpm value=96
song.key value=7
song.scale value="MINOR"
let voices_ = [
  ["FELT PIANO", "g2@8 d3@8 | eb2@8 bb2@8"],
  ["FELT PIANO", "~@2 g3@2 bb3@2 d4@2 g3@2 bb3@2 d4@4 | ~@2 g3@2 bb3@2 eb4@2 g3@2 bb3@2 eb4@4"],
  ["CELLO", "d3@16 | eb3@16"],
  ["KALIMBA", "g4@3 bb4@3 d5@2 ~@8 | f5@3 d5@3 bb4@2 ~@8"],
  ["VOICE OOH", ""],
  ["TIN WHISTLE", "~@8 d5@4 c5@4 | bb4@6 a4@2 g4@8"]
]
for t in range(passes.value)
  setup(t, 0, "PASS " + str(t + 1), round(82 * pow(left_.value / 100, passes.value - 1 - t)), [0, 0, 30])
  preset.load for="patch" name=t == 4 ? "SAMPLED CHOIR" : voices_[t][0] t=t
  if t == 4
    phrase.put t=t bar=1 bars=2 text="[g3,bb3,d4]@16 | [g3,bb3,eb4]@16"
  else
    phrase.put t=t bar=1 bars=2 text=voices_[t][1]
  end
end
for k in range(passes.value)
  let on = []
  for t in range(8)
    push(on, t <= k ? 0 : -1)
  end
  part(k, "PASS " + str(k + 1), 2, on)
end
```

## Two decks

[The decks](#/?over=perform/dj) play two songs from the library at once. Each has its own tempo, level and place, and a crossfader goes from one to the other. SYNC makes the tempo of one match the other.

Here are two beats in one song, each on its own bus. The slider is the crossfader. In the middle you hear both.

```spl
let cross = slider("cross", "From deck A to deck B", 0, 100, 50)
let low_swap = toggle("low_swap", "Take the bass out of B", true)
```

```spl
song.init
song.name value="A AND B"
song.bpm value=124
song.key value=9
song.scale value="MINOR"
drums(0, "A DRUMS", "CLUB", 78, [0, 0, 0])
beat("A", {K: "x...x...x...x...", C: "....x.......x...", O: "..x...x...x...x."}, 106, 72, 118, 0)
setup(1, 1, "A BASS", 74, [0, 0, 0])
preset.load for="patch" name="FAT BASS" t=1
phrase.put t=1 bar=1 bars=1 text="~@2 a1@2 ~@2 a1@2 ~@2 a1@2 ~@2 g1@2"
drums(4, "B DRUMS", "ELECTRO", 78, [0, 0, 0])
beat("B", {K: "x.....x...x.....", S: "....x.......x..x", H: "x.xxx.xxx.xxx.xx"}, 106, 66, 118, 0)
setup(2, 0, "B CHORDS", 66, [0, 0, 20])
preset.load for="patch" name="POLY SYNTH" t=2
phrase.put t=2 bar=1 bars=1 text="[a3,c4,e4,g4]@3 ~@3 [a3,c4,e4,g4]@2 ~@4 [g3,b3,d4]@4"
group.add
group.rename g=0 value="DECK A"
group.add
group.rename g=1 value="DECK B"
track.out t=0 value=1
track.out t=1 value=1
track.out t=4 value=2
track.out t=2 value=2
group.level g=0 value=round(100 * cos(cross.value / 100 * 1.5708))
group.level g=1 value=round(100 * sin(cross.value / 100 * 1.5708))
if low_swap.value
  track.eqCut t=4 value=80
end
say "A at " + song.groups[0].level + ", B at " + song.groups[1].level
```

Both levels follow a circle and not a straight line. With a straight line the middle would sound quieter than the ends.

## One keyboard, two sounds

[Key zones](#/?over=perform/zones) split a MIDI keyboard. Notes in one range go to one track and notes in another range to another, and the ranges may overlap. A zone can also listen to one MIDI channel.

```spl
song.init
zone.add
zone.add
zone.hi z=0 value=59
zone.track z=0 value=1
zone.lo z=1 value=60
zone.track z=1 value=2
for z in song.zones as i
  say "Zone " + str(i + 1) + ": keys " + z.lo + " to " + z.hi + ", track " + str(z.t + 1)
end
```

With no MIDI keyboard the letter keys play the selected track.

## The studios

A studio is one instrument that fills the page, made to be played with fingers. The table has some, and the document that goes with each if there is one.

| Studio | What you do | Follow along |
| --- | --- | --- |
| [Acid Line](#/open/room/acid) | Draw a bass line on a grid and turn its filter. | [Play acid](play-acid.md) |
| [Pulse](#/open/room/pulse) | Set wheels of beats against each other. | [Rhythm from numbers](rhythm.md) |
| [Tape](#/open/room/tape) | Move a loop of tape under your finger. | [Aging](aging.md) |
| [Cubes](#/open/room/cubes) | Move through a wave cube. | [Cubes](cubes.md) |
| [Chords](#/open/room/chords) | Lead one chord to the next. | [Chords and voices](chords.md) |

All of them are in the library, under [studios](#/modules/studios).

## Try this

In [The looper](#the-looper) set what is kept to 60 and listen to the first pass fade under the others. Then change the words of the last pass to a tune of yours.

- [Chop something as it plays](samples.md).
- [The mix](mixing.md) has more on buses.
- [Play a minuet](play-minuet.md) puts a score under your hands.
