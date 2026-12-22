# Taking scores apart

<!-- Writing 7 -->

The Studio comes with more than a hundred pieces that belong to everybody, from Renaissance dances to the 1920s, each written as a script. This page takes a few of them to pieces by code: it chases a tune with itself, turns it over, gives it to other instruments, and slows down the harmony.

Each heading links to the whole score. All of them are in the [Library](#/modules/songs).

## A subject

This is how Bach begins his [eighth Invention](#/source/repertoire/bach-invention-8). A bar is three beats, so 12 steps.

```spl staff
use "songs"
use "notes"
use "theory"
use "widgets"
# notes from words, C4@2 a word: the pitch and its length in steps
def read(text, from, v)
  let out = []
  let at = from
  for w in parse_line(text, 1)
    if not w.rest
      for name in w.names
        push(out, {s: at + w.s, n: note_number(name), l: w.l, v: v + ((at + w.s) % 4 == 0 ? 12 : 0)})
      end
    end
  end
  return out
end
let subject = read("f4@2 a4@2 f4@2 c5@2 f4@2 f5@2 e5 d5 c5 d5 c5 a#4 a4 a#4 a4 g4 f4@2 a4@2 c5@2 a4@2 f5@2 c5@2 a5 c6 a#5 c6 a5 c6 a#5 c6 a5 c6 a#5 c6 f5 a5 g5 a5 f5 a5 g5 a5 f5 a5 g5 a5", 2, 80)
subject
```

It climbs the chord in leaps and comes down the scale in small steps. That difference is what makes it easy to follow when there are two of it.

## Chase it

In a canon the second voice plays what the first has played, a little later. Bach has the left hand follow one bar behind, an octave lower. Try other distances.

```spl
let behind = slider("behind", "Beats behind", 1, 6, 3)
let below = choice("below", "How far below", ["The same notes", "A fifth", "An octave", "Two octaves"], 2)
```

```spl
song.init
song.name value="CHASE"
song.bpm value=104
song.key value=5
let three = copy(song)
three.meter = {num: 3, den: 4}
song.put value=three
let answer = transpose_notes(shift_notes(subject, behind.value * 4), 0 - [0, 7, 12, 24][below.value])
def fits(x)
  return x.s < 72
end
for part_ in [subject, answer] as i
  setup(2 + i, 0, ["RIGHT HAND", "LEFT HAND"][i], 78, [0, 0, 18])
  preset.load for="patch" name="HARPSICHORD" t=2 + i
  track.pan t=2 + i value=i == 0 ? 14 : -14
  track.select t=2 + i
  pattern.len value=72
  note.add notes=filter(part_, fits)
end
section.bars k=0 bars=5
```

## Which distances work?

You can hear that some are smoother than others. Count why. On every beat where both voices sound, take the distance between them. Seconds, fourths and sevenths rub, so they get an x. An octave or the same note is empty, so it gets an o. Thirds, fifths and sixths are what you want, and get a line.

```spl
def sounding(notes, s)
  for x in notes
    if x.s <= s and x.s + x.l > s
      return x.n
    end
  end
  return none
end
def meeting(a, b, steps)
  let out = ""
  for s in range(0, steps, 4)
    let p = sounding(a, s)
    let q = sounding(b, s)
    if p != none and q != none
      let far = abs(p - q) % 12
      out = out + (far == 0 ? "o" : has([3, 4, 7, 8, 9], far) ? "-" : "x")
    end
  end
  return out
end
for beats in range(1, 7)
  let line_ = meeting(subject, transpose_notes(shift_notes(subject, beats * 4), -12), 60)
  say str(beats) + (beats == 1 ? " beat    " : " beats   ") + line_
end
```

Only 3 beats has no x at all, and almost no empty places. It is also the length of a bar, so the second voice begins where the first did. That is the one Bach chose.

## Turn it over

Upside down, every step up is a step down. If you count in steps of the scale and not in semitones, the tune stays in its key.

```spl
let mirror = choice("mirror", "Turn it round", ["F", "A", "C"], 1)
let dark = toggle("dark", "In the minor", false)
```

```spl
# where PITCH stands in the scale, counted from C0
def stand(pitch, root, name)
  let tones = scale(name)
  let up = pitch - root
  let octave = floor(up / 12)
  let k = index(tones, up - octave * 12)
  return octave * 7 + max(0, k)
end
def from_stand(k, root, name)
  let octave = floor(k / 7)
  return root + octave * 12 + scale(name)[k - octave * 7]
end
def over(notes, axis, root, name, to)
  let out = []
  let a = stand(axis, root, name)
  for x in notes
    let o = copy(x)
    o.n = from_stand(a * 2 - stand(x.n, root, name), root, to)
    push(out, o)
  end
  return out
end
let turned = over(subject, [65, 69, 72][mirror.value], 5, "MAJOR", dark.value ? "MINOR" : "MAJOR")
song.init
song.name value="TURNED OVER"
song.bpm value=104
song.key value=5
let three = copy(song)
three.meter = {num: 3, den: 4}
song.put value=three
setup(2, 0, "UPRIGHT", 70, [0, 0, 20])
preset.load for="patch" name="HARPSICHORD" t=2
track.select t=2
pattern.len value=108
note.add notes=subject
setup(3, 0, "TURNED OVER", 78, [0, 0, 20])
preset.load for="patch" name="HARPSICHORD" t=3
track.select t=3
pattern.len value=108
note.add notes=shift_notes(turned, 51)
section.bars k=0 bars=7
```

First you hear it upright, then turned over.

## Other players

[Old Hundredth](#/source/repertoire/old-hundredth) is a psalm tune from 1551 in four parts. This is its first line. The parts are written once, and only the instruments change.

```spl
let who = choice("who", "Played by", ["Organ", "Strings", "Bells and bass", "A choir", "Four square waves"], 1)
let four_ = [
  "b4@8 b4@4 a4@4 g4@4 f#4@4 g4@4 a4@4 b4@12 ~@4",
  "d4@8 d4@4 d4@4 e4@4 d4@4 d4@4 f#4@4 g4@12 ~@4",
  "g3@8 g3@4 a3@4 b3@4 b3@4 b3@4 d4@4 d4@12 ~@4",
  "g2@8 g2@4 f#2@4 e2@4 b2@4 g2@4 d2@4 g2@12 ~@4"
]
```

```spl
song.init
song.name value="OLD HUNDREDTH"
song.bpm value=84
song.key value=7
let sounds = [
  ["ADDITIVE ORGAN", "ADDITIVE ORGAN", "ADDITIVE ORGAN", "ADDITIVE ORGAN"],
  ["STRING SECTION", "STRING SECTION", "CELLO", "CELLO"],
  ["TUBULAR BELLS", "GLASS PAD", "GLASS PAD", "SUB BASS"],
  ["SPREAD CHOIR", "SPREAD CHOIR", "SPREAD CHOIR", "SPREAD CHOIR"],
  ["SQUARE LEAD", "SQUARE LEAD", "SQUARE LEAD", "SQUARE BASS"]
][who.value]
for words in four_ as i
  let t = i + 2
  setup(t, 0, ["SOPRANO", "ALTO", "TENOR", "BASS"][i], [80, 66, 66, 76][i], [0, 0, 34])
  preset.load for="patch" name=sounds[i] t=t
  track.pan t=t value=[-10, 20, -22, 8][i]
  track.select t=t
  pattern.len value=64
  note.add notes=read(words, 0, 84)
end
section.bars k=0 bars=4
```

I have set the three lower parts plainly, a chord to each note of the tune. The score in the Library has the parts as they were published.

## Slow the harmony

The [Prelude in C](#/source/repertoire/bach-prelude-c) is one figure from start to end. Only the chord under it changes. So it can be written as a list of chords and a rule: five tones, low to high, played 1 2 3 4 5 3 4 5, twice.

```spl
let chords_ = ["c4,e4,g4,c5,e5", "c4,d4,a4,d5,f5", "b3,d4,g4,d5,f5", "c4,e4,g4,c5,e5", "c4,e4,a4,e5,a5", "c4,d4,f#4,a4,d5", "b3,d4,g4,d5,g5", "b3,c4,e4,g4,c5"]
let slow = slider("slow", "Bars to a chord", 1, 4, 1)
let order = field("order", "The figure", 24, "1 2 3 4 5 3 4 5")
let feel = choice("feel", "As", ["Bach wrote it", "Held chords", "A pulse", "Both"], 0)
```

```spl
song.init
song.name value="PRELUDE, SLOWED"
def early(x)
  return x.s < 256
end
song.bpm value=66
song.key value=0
let figure = split(trim(order.value), " ")
let steps_ = slow.value * 16
let run_ = []
let held = []
for words in chords_ as c
  let tones = map(split(words, ","), note_number)
  for s in range(steps_)
    let k = num(figure[s % len(figure)]) - 1
    push(run_, {s: c * steps_ + s, n: tones[clamp(k, 0, 4)], l: k < 2 ? 6 : 1, v: s % 8 == 0 ? 92 : 72})
  end
  if feel.value == 2
    for s in range(0, steps_, 4)
      for n in tones
        push(held, {s: c * steps_ + s, n: n, l: 2, v: 80})
      end
    end
  else
    for n in tones
      push(held, {s: c * steps_, n: n, l: steps_, v: 80})
    end
  end
end
let total = steps_ * len(chords_)
if feel.value == 0 or feel.value == 3
  setup(2, 0, "FIGURE", 78, [0, 0, 24])
  preset.load for="patch" name="FELT PIANO" t=2
  track.select t=2
  pattern.len value=min(256, total)
  note.add notes=filter(run_, early)
end
if feel.value > 0
  setup(3, 0, "CHORDS", 58, [0, 20, 40])
  preset.load for="patch" name="WARM PAD" t=3
  track.select t=3
  pattern.len value=min(256, total)
  note.add notes=filter(held, early)
end
section.bars k=0 bars=min(16, total / 16)
```

At four bars to a chord with held chords, it is no longer a prelude. The same eight chords would do for the end of a film.

## See what moves

Under the tune of the [Prelude in E minor](#/source/repertoire/chopin-prelude-4), Chopin's left hand sinks. This finds which finger moves at each change.

```spl
let hand = ["g3,b3,e4", "f#3,a3,e4", "f#3,a3,d#4", "f3,a3,d#4", "f3,a3,d4", "f3,g#3,d4", "e3,g#3,d4", "e3,g3,d4", "e3,g3,c#4", "e3,g3,c4", "e3,f#3,c4"]
let last = map(split(hand[0], ","), note_number)
for words in hand as i
  let now = map(split(words, ","), note_number)
  let moved = []
  for n in now as k
    if n != last[k]
      push(moved, ["low", "middle", "high"][k] + " down " + str(last[k] - n))
    end
  end
  say words + (i == 0 ? "" : "   " + join(moved, ", "))
  last = now
end
```

After the first change, one finger moves at a time, by one or two semitones. The chords it passes through have no simple names, and it does not matter. Here is the same slide at a speed you choose, with the tune left out.

```spl
let each_ = slider("each_", "Steps to a chord", 4, 16, 8)
```

```spl
song.init
song.name value="SINKING"
song.bpm value=80
song.key value=4
song.scale value="MINOR"
setup(3, 0, "HAND", 72, [0, 18, 34])
preset.load for="patch" name="POLY SYNTH" t=3
track.select t=3
let out = []
for words in hand as i
  for name in split(words, ",")
    push(out, {s: i * each_.value, n: note_number(name), l: each_.value, v: 84})
  end
end
let bars_ = ceil(len(hand) * each_.value / 16)
pattern.len value=bars_ * 16
note.add notes=out
drums(0, "KIT", "BRUSH", 58, [0, 0, 16])
beat("SLOW", {K: "x.........x.....", S: "....x.......x...", H: "x.x.x.x.x.x.x.x."}, 90, 56, 100, 0)
section.bars k=0 bars=bars_
```

## Faster, higher, more of them

Grieg's [Mountain King](#/source/repertoire/grieg-mountain-king) is one phrase that comes back again and again. Nothing in it develops. It gets higher, louder and faster, and more people join in.

```spl
let times = slider("times", "Times through", 2, 8, 6)
let rush = slider("rush", "Faster each time, percent", 0, 20, 9)
```

```spl
song.init
song.name value="MORE OF THEM"
song.bpm value=138
song.key value=11
song.scale value="MINOR"
let theme = read("b1 ~ c#2 ~ d2 ~ e2 ~ f#2 ~ d2 ~ f#2@2 ~@2 f2 ~ c#2 ~ f2@2 ~@2 e2 ~ c2 ~ e2@2 ~@2", 0, 60)
def scaled(x, by)
  return round(x / by)
end
let parts_ = [[1, "PIZZ", "FAT BASS", 12], [2, "REEDS", "REED PIPE", 24], [3, "STRINGS", "STRING SECTION", 36], [4, "HIGH", "SQUARE LEAD", 48]]
let at = 0
let all_ = [[], [], [], []]
let beats_ = []
for k in range(times.value)
  let quick = pow(1 + rush.value / 100, k)
  for p in parts_ as i
    if k >= i
      for x in theme
        push(all_[i], {s: round(at + x.s / quick), n: x.n + p[3] - 12 * (k % 2 == 0 ? 1 : 0) + 7 * (k % 4 == 2 or k % 4 == 3 ? 1 : 0), l: max(1, round(x.l / quick)), v: min(120, x.v + k * 8)})
      end
    end
  end
  at = at + round(32 / quick)
end
let bars_ = min(16, ceil(at / 16))
def inside(x)
  return x.s < 256
end
for p in parts_ as i
  setup(p[0], 0, p[1], [82, 62, 60, 46][i], [0, 0, 26])
  preset.load for="patch" name=p[2] t=p[0]
  track.select t=p[0]
  pattern.len value=bars_ * 16
  if len(all_[i]) > 0
    note.add notes=filter(all_[i], inside)
  end
end
section.bars k=0 bars=bars_
```

Notes can only begin on a sixteenth here, so when the phrase is squeezed some of it stumbles. Set the rush to 0 and to 20 to hear what the acceleration was doing.

## Try this

Open any score in the Library and look for its first `patterns`. Copy a line of notes, change it to words for `read`, and put it in [Chase it](#chase-it). Most tunes make bad canons. The ones that work are often built on a chord, as this one is.

- [Two tunes at once](counterpoint.md) has the rules for a second voice.
- [Mangles](mangles.md) can do a canon while the pattern plays.
- [Notes and the note editor](notes.md) for changing notes by hand.
