# Instruments made of parts

<!-- Sounds 4 -->

A sampled piano is a set of recordings. A modelled one is a hammer, a string and a board, worked out as you play. You can change the hammer. You can also build something nobody has made.

## A pick, a string and a body

An instrument is a list of parts and how they touch. Read the box from the top: a plectrum plucks a string, and the string drives a wooden body. The two controls at the end are knobs you will find on the track's SOUND page.

```spl
use "instrument"
def porch(place, ring, bright)
  let i = instrument("PORCH STRING")
  part(i, "quill", "plectrum", {}, ["stiffness", "hold"])
  part(i, "string", "string.wave", {strike: 0.12, loss: 0.998}, [])
  part(i, "body", "body", {}, [])
  excite(i, "quill", "string")
  radiate(i, "string", "body")
  play(i, ["quill"], ["string"], 0.3, 1, 0.03)
  control(i, "PLACE", "Where it is plucked, near the bridge or toward the middle", place / 100, [move("string", "strike", 0.05, 0.4, "linear")])
  control(i, "DECAY", "How long the string rings", ring / 100, [move("string", "loss", 0.99, 0.9995, "linear")])
  control(i, "BRIGHT", "How much of the top the bridge lets through", bright / 100, [move("string", "bridge cutoff", 2000, 16000, "exp")])
  keys_for(i, 40, 88)
  i.gain = 50
  return i
end
```

```spl
use "widgets"
let place = knob("place", "Where it is plucked", 0, 100, 25)
let ring = knob("ring", "How long it rings", 0, 100, 60)
let bright = knob("bright", "Brightness", 0, 100, 55)
```

```spl
song.init
song.name value="PORCH STRING"
song.bpm value=100
preset.load for="fx" slot=2 name="SMALL HALL"
track.select t=2
design.instrument inst=porch(place.value, ring.value, bright.value)
track.send t=2 k=2 value=22
phrase.put t=2 bar=1 bars=2 text="e3@2 b3@2 e4@2 g4@2 f#4@2 e4@2 b3@2 g3@2 | c3@2 g3@2 e4@2 g4@2 d3@2 a3@2 f#4@2 d4@2"
```

Pluck near the bridge and the string is thin and bright. Pluck in the middle and half its overtones are gone, because the pick sits where they do not move.

## Take the pick away, bring a bow

The same grammar with other parts: a bow drawn across the end of a metal bar. The bar's overtones are not in a row, so it sings like a saw.

```spl
song.init
song.name value="BOWED METAL BAR"
song.bpm value=72
preset.load for="fx" slot=2 name="LONG HALL"
track.select t=3
let b = instrument("BOWED BAR")
part(b, "bow", "bow", {}, ["force", "speed"])
part(b, "bar", "bar", {}, ["t60"])
part(b, "air", "air", {}, [])
excite(b, "bow", "bar")
radiate(b, "bar", "air")
play(b, ["bow"], ["bar"], 0.4, 1, 0.1)
control(b, "BOW", "How hard the bow presses", 0.4, [move("bow", "force", 0.3, 4, "exp")])
control(b, "RING", "How long the bar rings after the bow lifts", 0.7, [move("bar", "t60", 0.5, 10, "exp")])
keys_for(b, 36, 84)
b.gain = 1300
design.instrument inst=b
track.send t=3 k=2 value=45
phrase.put t=3 bar=1 bars=4 text="d4@14 ~@2 | f4@6 ~@2 e4@6 ~@2 | a3@14 ~@2 | c4@6 ~@2 d4@8"
```

## A felt mallet and a kettle of air

```spl
song.init
song.name value="KETTLES"
song.bpm value=88
preset.load for="fx" slot=2 name="BIG HALL"
track.select t=1
let k = instrument("KETTLE")
part(k, "mallet", "mallet", {}, ["mass", "K"])
part(k, "head", "drum", {strike: 0.6, principal: 1, harmonic: 1}, ["density", "kettle", "radiation"])
excite(k, "mallet", "head")
play(k, ["mallet"], [], 0.3, 1, 0)
control(k, "MALLET", "Soft felt to hard wood", 0.45, [move("mallet", "K", 10000000, 3000000000, "exp")])
control(k, "DECAY", "How long the head rings", 0.6, [move("head", "radiation", 20, 2, "exp")])
keys_for(k, 23, 71)
design.instrument inst=k
track.send t=1 k=2 value=30
phrase.put t=1 bar=1 bars=2 text="d2@4 ~@2 d2@1 d2@1 a1@4 a1@2 a1@2 | d2@2 d2@2 a1@2 a1@2 d2@8"
```

## The ones already built

Fifteen of these ship with the machine, and the harder ones are families of their own: pianos, guitars, winds and brass. The names that begin MODEL are played by those models.

```spl
let shipped = ["STRUCK STRINGS", "PLUCKED STRINGS", "CLAVI STRINGS", "BOWED BARS", "REED PIPES", "FLUTEPIANO KEYS", "TROMBORGAN PIPES", "SAXOFLUTE LEAD", "SLAP TUBES", "PREPARED STRINGS", "MODEL GRAND", "MODEL NYLON GUITAR", "MODEL ELECTRIC GUITAR", "MODEL TENOR", "MODEL TRUMPET", "MODEL HORN"]
let pick = choice("pick", "Instrument", shipped, 7)
```

```spl
song.init
song.name value=shipped[pick.value]
song.bpm value=92
preset.load for="fx" slot=2 name="SMALL HALL"
track.select t=2
preset.load for="patch" name=shipped[pick.value] t=2
track.send t=2 k=2 value=25
phrase.put t=2 bar=1 bars=2 text="c4@4 d4@2 e4@2 g4@6 e4@2 | f4@4 e4@2 d4@2 c4@8"
```

A flutepiano is a hammer that strikes a column of air. A tromborgan is a rank of organ pipes with a trombone's lips. The scripts that build them are in the Library: [flutepiano](#/source/instruments/inst:flutepiano), [tromborgan](#/source/instruments/inst:tromborgan).
