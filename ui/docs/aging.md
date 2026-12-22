# Aging and loss

<!-- Arranging and mixing 6 -->

Every way of keeping sound takes something away from it, and people came to like what each one takes. This page wears a clean loop out: on tape, on a record, through a telephone, and by copying a copy.

## Something clean

```spl
use "songs"
use "widgets"
def clean()
  song.bpm value=88
  song.key value=5
  song.scale value="MAJOR"
  setup(2, 0, "KEYS", 80, [0, 0, 14])
  preset.load for="patch" name="TINE EP" t=2
  phrase.put t=2 bar=1 bars=4 text="[f3,a3,c4,e4]@10 [e3,g3,c4]@6 | [d3,f3,a3,c4]@10 [c3,f3,a3]@6 | [bb2,f3,a3,d4]@10 [bb2,e3,g3]@6 | [a2,e3,g3,c4]@8 [c3,e3,g3,bb3]@8"
  setup(5, 0, "TUNE", 70, [12, 0, 20])
  preset.load for="patch" name="MUSIC BOX" t=5
  phrase.put t=5 bar=1 bars=4 text="~@4 a5@4 g5@2 f5@2 e5@4 | f5@6 c5@2 a4@8 | ~@4 d5@4 f5@2 a5@2 g5@4 | e5@6 g5@2 c5@8"
end
song.init
song.name value="CLEAN"
clean()
```

## Tape

Tape rounds off loud notes, hisses, and never runs at quite one speed.

```spl
let push_ = slider("push_", "Drive", 0, 100, 55)
let wow = slider("wow", "Wow", 0, 100, 45)
let hiss = slider("hiss", "Hiss", 0, 100, 25)
```

```spl
song.init
song.name value="ON TAPE"
clean()
for t in [2, 5]
  insert.add t=t type="TAPE"
  insert.param t=t slot=0 k=0 value=push_.value
  insert.param t=t slot=0 k=1 value=wow.value
  insert.param t=t slot=0 k=2 value=t == 2 ? hiss.value : 0
end
```

## A record

A record crackles where it is dirty and rises and falls once a turn where it is bent. A turn at 33 takes nearly two seconds.

```spl
let speed_ = choice("speed_", "Speed", ["33", "45", "78"], 0)
let wear_ = slider("wear_", "Wear", 0, 100, 60)
let warp_ = slider("warp_", "Warp", 0, 100, 40)
```

```spl
song.init
song.name value="ON A RECORD"
clean()
for t in [2, 5]
  insert.add t=t type="VINYL"
  insert.param t=t slot=0 k=0 value=speed_.value
  insert.param t=t slot=0 k=1 value=t == 2 ? wear_.value : 0
  insert.param t=t slot=0 k=2 value=warp_.value
end
```

## A copy of a copy

Copy a tape and you add its faults to the faults that are on it. A track has three insert places, so it can go through three machines, one after another.

```spl
let copies = slider("copies", "Copies", 0, 3, 3)
let machine_ = choice("machine_", "Copied on", ["TAPE", "VHS", "LO-FI", "CRUSHER"], 1)
```

```spl
song.init
song.name value="GENERATIONS"
clean()
let kind = ["TAPE", "VHS", "LO-FI", "CRUSHER"][machine_.value]
for t in [2, 5]
  repeat copies.value as i
    insert.add t=t type=kind
  end
end
say str(copies.value) + " times through " + kind
```

Taking off the high notes each time matters more than the noise does. After three copies the tune is still there, and the room it was in has gone.

## Fewer bits, fewer samples

A computer keeps sound as numbers. Fewer bits makes each number rougher, which you hear as a buzz on quiet notes. Fewer numbers a second folds high notes back down as wrong ones.

```spl
let bits_ = slider("bits_", "Bits", 4, 16, 8)
let rate_ = choice("rate_", "Rate", ["48,000", "32,000", "22,000", "11,000"], 2)
```

```spl
song.init
song.name value="8 BITS"
clean()
for t in [2, 5]
  track.select t=t
  patch.value key="bits" value=bits_.value
  patch.value key="rate" value=rate_.value
end
```

## Getting older as it plays

AGE is a setting of every sound: how far its parts have drifted since it was new. As a lane it can go from new to old in four bars, and then start again.

```spl
let oldest = slider("oldest", "How old it gets", 0, 127, 110)
```

```spl
song.init
song.name value="FORTY YEARS"
clean()
for t in [2, 5]
  track.select t=t
  lane("AGE", ramp(64, 0, oldest.value))
  lane.shape j=0 value=1
end
insert.add t=2 type="TAPE"
insert.param t=2 slot=0 k=1 value=35
```

## The loop machines

The Studio has loops that wear out while you listen. [Tape loops](#/open/room/tool-tape-loop) and [Generation loss](#/open/room/tool-generation-loss) are two to play with. [Tape](#/open/room/tape) puts a phrase on a loop that you can slow, turn round and record over.

The samples in the library have the same treatment as chains: [tape](#/library/effects.aging/aging:tape), [film](#/library/effects.aging/aging:film), [disc](#/library/effects.aging/aging:disc) and [digital](#/library/effects.aging/aging:digital).

## Try this

In [A copy of a copy](#a-copy-of-a-copy) make each copy on a different machine. Replace `type=kind` with `type=["VHS", "TAPE", "LO-FI"][i]`. Then change the order.

- [The effects rack](effects-rack.md) has all of these in its last family.
- [Write an effect](effects.md) to build a fault of your own.
- [Samples and slices](samples.md) for something old to begin with.
