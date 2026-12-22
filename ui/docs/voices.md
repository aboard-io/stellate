# The machine that sings

<!-- Sounds 5 -->

A voice here is a model of a mouth. It has a throat that buzzes, a tongue that moves and a nose. You give it notes and words.

## A sung line

`singer` sets a track up with a voice. Its fourth word is a number from the list of voices: 0 is a bass, 1 a tenor, 2 an alto and 3 a soprano. `sing` takes the notes and the words together, a syllable to a note. A hyphen carries on into the next note.

```spl
use "songs"
song.init
song.name value="STAY A WHILE"
song.bpm value=84
song.key value=0
preset.load for="fx" slot=2 name="SMALL HALL"
singer(6, "ALTO", 2, 90, 0, [10, 0, 30])
pattern.len value=64
sing(line([[0, 67, 4], [4, 69, 4], [8, 72, 8], [16, 71, 4], [20, 69, 4], [24, 67, 8], [32, 65, 4], [36, 67, 4], [40, 69, 8], [48, 67, 14]], 100), "stay a while and let the eve- ning come")
```

## Another throat

The same tune in other bodies. Some of these are people. Some are not.

```spl
use "widgets"
let who = choice("who", "Voice", ["BASS", "TENOR", "ALTO", "SOPRANO", "ROBOT", "WHISPER", "CHILD", "OLD MAN", "OLD WOMAN", "GIANT", "CHIPMUNK", "DIVA", "MONK"], 6)
let wobble = slider("wobble", "Vibrato", 0, 100, 40)
let air = slider("air", "Breath", 0, 100, 15)
```

```spl
track.select t=6
op.select k=0
voice.type value=who.value
voice.vib value=wobble.value
voice.breath value=air.value
```

## Speech

A speaking voice takes its words the same way. The pitch of each note is the pitch of the talk, so keep it low and nearly flat. Leave a gap between phrases or it never breathes.

```spl
song.init
song.name value="THE FORECAST"
song.bpm value=100
track.select t=6
track.rename t=6 value="ANNOUNCER"
preset.load for="patch" name="SPEECH NARRATOR" t=6
pattern.len value=64
let words = "good eve- ning this is the ma- chine it is clear and cold to- night"
let at = [0, 2, 4, 8, 10, 12, 14, 16, 24, 26, 28, 32, 34, 38, 40]
let pitch = [47, 46, 43, 45, 44, 43, 46, 41, 46, 45, 47, 45, 46, 43, 40]
let speech = []
for s in at as i
  push(speech, {s: s, n: pitch[i], l: 2, v: 100})
end
note.add notes=speech words=words
```

## A choir

VOX LEAD is one person. SPREAD CHOIR is a roomful, and it sings vowels. A note's word can be only a vowel.

```spl
song.init
song.name value="FOUR VOWELS"
song.bpm value=72
setup(3, 0, "CHOIR", 86, [0, 10, 55])
preset.load for="patch" name="SPREAD CHOIR" t=3
preset.load for="fx" slot=2 name="LONG HALL"
pattern.len value=64
for x in [[57, 64, 69, 72], [53, 60, 69, 72], [55, 62, 67, 71], [57, 64, 69, 73]] as bar
  for n in x
    note.add notes=[{s: bar * 16, n: n, l: 15, v: 88}] words=["ooh", "ah", "oh", "ah"][bar]
  end
end
```

## Someone to sing over

The singer again, now with a bass and an electric piano under her. Four chords, one verse.

```spl
song.init
song.name value="PORCH LIGHT"
song.bpm value=78
song.key value=0
sequence(0, [["I", "MAJ"], ["VI", "MIN"], ["IV", "MAJ"], ["V", "MAJ"]])
preset.load for="fx" slot=2 name="SMALL HALL"
drums(0, "DRUMS", "RHYTHM BOX", 46, [0, 0, 15])
beat("SOFT", {K: "x.....x.x.......", S: "....x.......x...", H: "x.x.x.x.x.x.x.x."}, 90, 56, 104, 0)
setup(1, 1, "BASS", 66, [0, 0, 0])
preset.load for="patch" name="SUB BASS" t=1
phrase.put t=1 bar=1 bars=4 text="c2@6 c2@2 g1@8 | a1@6 a1@2 e2@8 | f1@6 f1@2 c2@8 | g1@6 g1@2 d2@8"
setup(2, 0, "KEYS", 48, [0, 25, 25])
preset.load for="patch" name="FM EP" t=2
phrase.put t=2 bar=1 bars=4 text="[e3,g3,c4]@16 | [e3,a3,c4]@16 | [f3,a3,c4]@16 | [d3,g3,b3]@16"
singer(6, "SINGER", 3, 88, 0, [12, 0, 30])
pattern.len value=64
sing(line([[0, 67, 3], [4, 67, 3], [8, 72, 6], [16, 71, 3], [20, 69, 3], [24, 64, 6], [32, 69, 3], [36, 69, 3], [40, 72, 3], [44, 74, 3], [48, 74, 12]], 100), "leave the porch light on for me I am al- most home")
```

Look under SCOPE while she sings. Each vowel is a different set of hills in the spectrum. Those hills are the shape of the mouth.
