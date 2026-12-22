# Mixing

<!-- Arranging and mixing 2 -->

Mixing is setting how loud each part is, where it sits from left to right, and what it goes through on the way out. This page starts with a loop that is badly mixed and puts it right, one kind of control at a time.

## A loop to mix

Every part plays at once, and every part is at the same level.

```spl
use "songs"
use "widgets"
song.init
song.name value="MIX ME"
song.bpm value=108
song.key value=9
song.scale value="MINOR"
drums(0, "DRUMS", "CLUB", 80, [0, 0, 0])
beat("BEAT", {K: "x...x...x...x...", S: "....x.......x..x", H: "x.x.x.x.x.x.x.x.", O: "......x.......x."}, 104, 70, 118, 0)
setup(1, 1, "BASS", 80, [0, 0, 0])
preset.load for="patch" name="SQUARE BASS" t=1
phrase.put t=1 bar=1 bars=2 text="a1@2 a1@2 a2@2 a1@2 ~@2 a1@2 c2@2 e2@2 | f1@2 f1@2 f2@2 f1@2 ~@2 f1@2 g1@2 g1@2"
setup(2, 0, "KEYS", 80, [0, 0, 0])
preset.load for="patch" name="TINE EP" t=2
phrase.put t=2 bar=1 bars=2 text="[a3,c4,e4]@6 [a3,c4,e4]@4 ~@6 | [a3,c4,f4]@6 [g3,b3,d4]@4 ~@6"
setup(3, 0, "PAD", 80, [0, 0, 0])
preset.load for="patch" name="WARM PAD" t=3
phrase.put t=3 bar=1 bars=2 text="[e4,a4,c5]@16 | [f4,a4,c5]@8 [d4,g4,b4]@8"
setup(5, 0, "LEAD", 80, [0, 0, 0])
preset.load for="patch" name="SQUARE LEAD" t=5
phrase.put t=5 bar=1 bars=2 text="~@4 e5@2 d5@2 c5@4 a4@4 | ~@4 c5@2 d5@2 e5@6 ~@2"
```

## Levels and sides

Pull everything down first, then bring up what the song is about. Pan runs from -100, all left, to 100, all right.

```spl
let drums_ = slider("drums", "Drums", 0, 100, 74)
let bass_ = slider("bass", "Bass", 0, 100, 60)
let keys_ = slider("keys", "Keys", 0, 100, 52)
let pad_ = slider("pad", "Pad", 0, 100, 34)
let lead_ = slider("lead", "Lead", 0, 100, 56)
let wide = knob("wide", "How far apart", 0, 100, 40)
```

```spl
track.level t=0 value=drums_.value
track.level t=1 value=bass_.value
track.level t=2 value=keys_.value
track.level t=3 value=pad_.value
track.level t=5 value=lead_.value
track.pan t=2 value=0 - wide.value
track.pan t=5 value=round(wide.value / 2)
```

Leave the kick and the bass in the middle. Low notes give little sense of side, and a small speaker plays them better when both sides agree.

## Three rooms to share

A send is a second, quieter copy of a track that goes to an effect. There are three effect slots, A, B and C, and every track can send to each. That is how a whole band sits in one room.

```spl
preset.load for="fx" slot=0 name="PING-PONG 1/8"
preset.load for="fx" slot=1 name="ENSEMBLE"
preset.load for="fx" slot=2 name="BIG HALL"
let echo_ = slider("echo", "Lead to the echo", 0, 100, 40)
let wash = slider("wash", "Pad to the ensemble", 0, 100, 55)
let hall_ = slider("hall", "Everything to the hall", 0, 100, 24)
```

```spl
track.send t=5 k=0 value=echo_.value
track.send t=3 k=1 value=wash.value
for t in [0, 2, 3, 5] as i
  track.send t=t k=2 value=round(hall_.value * [0.3, 1, 1.4, 1][i])
end
```

## One part making room for another

An insert is an effect the whole track goes through. A track has three places for them. Here a compressor on the pad and one on the bass listen to the drums, and turn their own track down each time the drums hit. That is a sidechain.

The four settings of the compressor are, in order, THRESHOLD, RATIO, ATTACK and RELEASE.

```spl
let duck = slider("duck", "How much the drums push the pad down", 0, 100, 75)
let back = slider("back", "How slowly it comes back", 0, 100, 45)
```

```spl
insert.add t=3 type="COMPRESSOR"
insert.key t=3 slot=0 value=1
insert.param t=3 slot=0 k=0 value=duck.value
insert.param t=3 slot=0 k=1 value=90
insert.param t=3 slot=0 k=2 value=5
insert.param t=3 slot=0 k=3 value=back.value
insert.add t=1 type="COMPRESSOR"
insert.key t=1 slot=0 value=1
insert.param t=1 slot=0 k=0 value=round(duck.value * 0.7)
say song.tracks[3].inserts[0]
```

`insert.key` names the track to listen to, counted from 1, and 0 turns it off. `insert.param` counts its settings from 0.

## Taking away what is not needed

Each track has a low cut and an equaliser with a low, a middle and a high band. The bands are flat at 64. Below 64 takes away and above adds.

```spl
let cut_ = slider("cut", "Low cut on keys, pad and lead", 0, 127, 50)
let mud = slider("mud", "Middle of the keys", 0, 127, 46)
let air = slider("air", "Top of the drums", 0, 127, 78)
```

```spl
for t in [2, 3, 5]
  track.eqCut t=t value=cut_.value
end
track.eq t=2 band="mid" value=mud.value
track.eq t=0 band="high" value=air.value
```

## A bus

Some tracks belong together. Send their sound to one bus and they get a level and three insert places in common.

```spl
let glue_ = slider("glue", "Level of the bus", 0, 100, 80)
group.add
group.rename g=0 value="MUSIC"
track.out t=2 value=1
track.out t=3 value=1
insert.add g=0 type="TAPE"
insert.param g=0 slot=0 k=0 value=55
group.level g=0 value=glue_.value
say song.groups[0].name + " has " + len(song.groups[0].inserts) + " insert"
```

## The end of the chain

Last, everything goes through the final mix: an equaliser, a little tape, a glue compressor that holds it together, and a limiter that keeps the peaks from going over.

```spl
let loud = slider("loud", "Drive into the limiter, dB", 0, 12, 3)
let tape_ = slider("tape", "Tape", 0, 100, 20)
let hold = slider("hold", "Glue", 0, 100, 35)
mix.gain value=loud.value
mix.tape value=tape_.value
mix.glue value=hold.value
```

More drive is louder and flatter. Listen to the kick as you raise it.

## Let it start for you

`mix.smart` works out a level for each track from its notes and its sound. Below is the loop again with every fader at 80, and then as the smart mix leaves it.

```spl
let mine = []
for t in song.tracks as i
  push(mine, t.level)
  track.level t=i value=80
end
mix.smart
for i in [0, 1, 2, 3, 5]
  say song.tracks[i].name + ": you had " + mine[i] + ", it says " + round(song.tracks[i].level)
end
```

It knows nothing about which part the song is about. Use it to begin with, then do what you did above.

## Try this

Turn DRUMS down to nothing in [Levels and sides](#levels-and-sides) and play the sidechain again. The pad stops moving, because there is nothing to push it. Then make the bass listen to nothing, with `insert.key t=1 slot=0 value=0`, and hear how the kick and the bass get in each other's way.

- [Your song's final mix](#/row/final), and [one track's sound and mix](#/track/2?rows=2.sound).
- [The effects rack](effects-rack.md) plays what can go in an insert place.
- [Write an effect](effects.md) makes one that is not there.
- [Automation](automation.md) moves any of these while the song plays.
