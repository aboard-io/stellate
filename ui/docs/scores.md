# Taking scores apart

<!-- guide -->

A score in the Library is a song made from a printed piece. A script can read its notes, change them and play the result. This page takes tunes by Bach, Chopin and Grieg and shows what holds them together.

## Purpose

Use these methods to study a piece, or to make new music from an old one. Check the source and license in the score before sharing your version. Some editions require credit or the same license for adaptations.

To read a piece on staves, open [**Notation**](score.md) in the bar. For the rules of writing a second voice, use [Counterpoint](counterpoint.md).

Table: The methods on this page

| Method | What changes | What stays |
| --- | --- | --- |
| Canon | When the second voice starts, and its pitch | The tune |
| Inversion | The direction of each step | The rhythm |
| New instruments | The sound | Every note |
| Slower harmony | The time that each chord lasts | The order of the chords |
| Growth | Speed, pitch, loudness and number of voices | The phrase |

## Opening a score

To open a score from the Library:

1. Press B to show the browser. On a phone, tap **Browser**.
2. Type a word, such as `invention`, in the field.
   The pieces with that word appear under **Songs**.
3. Click a piece.
   It takes the place of the open song. **Undo** brings yours back.
4. Press the play button.

Without a word in the field, open **Songs**, then **Scores**. Every score is there, in a folder for each composer, by surname. A composer with many pieces has a folder inside for each kind, such as **Nocturnes**, with its pieces in catalog order.

To find a piece there, type part of its name, or choose an instrument, a period, a level or a meter above the list. New to the piano? Choose **Beginner** or **Easy**. These choices fold away as you scroll down, and come back at the top of the list.

## In SPL

The page starts with the subject of Bach's Invention 8 in F major. The first cell also defines `read`, which turns words into notes. In `c4@2`, the pitch is C4 and the length is 2 steps. The meter is 3/4, so a bar has 12 steps.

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

The tune leaps up the chord and comes down the scale in small steps. The two halves differ clearly, so the ear can follow two copies of the tune at once.

### Making a canon

In a canon, the second voice plays the tune of the first a little later. Bach starts the left hand one bar behind, an octave lower. Set the distance here.

```spl
let behind = slider("behind", "Beats behind", 1, 6, 3)
let below = choice("below", "How far below", ["The same notes", "A fifth", "An octave", "Two octaves"], 2)
```

```spl staff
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
  track.pan track=2 + i value=i == 0 ? 14 : -14
  track.select track=2 + i
  pattern.length value=72
  note.add notes=filter(part_, fits)
end
section.bars section=0 bars=5
```

Listen on the beats where both voices play. At 3 beats behind, they agree. At 1 or 5, some of the beats clash.

### Measuring which distances fit

This cell looks at each beat where both voices sound. It writes a line for a third, a fifth or a sixth. An o is a unison or an octave, which is empty. An x is a second, a fourth or a seventh, which clashes.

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
  for s in 0..steps by 4
    let p = sounding(a, s)
    let q = sounding(b, s)
    if p != none and q != none
      let far = abs(p - q) % 12
      out = out + (far == 0 ? "o" : has([3, 4, 7, 8, 9], far) ? "-" : "x")
    end
  end
  return out
end
for beats in 1..7
  let line_ = meeting(subject, transpose_notes(shift_notes(subject, beats * 4), -12), 60)
  say str(beats) + (beats == 1 ? " beat    " : " beats   ") + line_
end
```

Only 3 beats has no x at all. It is the length of a bar, and it is the distance that Bach chose.

### Turning a tune upside down

In an inversion, a step up becomes a step down. This cell counts in steps of the scale and not in semitones, so the tune stays in its key. The choice sets the note that the tune turns around.

```spl
let mirror = choice("mirror", "Turn it round", ["F", "A", "C"], 1)
let dark = toggle("dark", "In the minor", false)
```

```spl staff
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
track.select track=2
pattern.length value=108
note.add notes=subject
setup(3, 0, "TURNED OVER", 78, [0, 0, 20])
track.select track=3
pattern.length value=108
note.add notes=shift_notes(turned, 51)
section.bars section=0 bars=7
```

The tune plays upright first. In the fifth bar, it starts upside down on the other track.

### Giving the parts to other instruments

Old Hundredth is a psalm tune from 1551. Here is its first line in four parts, with plain chords in the three lower ones. Only the instruments change.

```spl
let who = choice("who", "Played by", ["Organ", "Strings", "Bells and bass", "Square waves"], 1)
let four_ = [
  "b4@8 b4@4 a4@4 g4@4 f#4@4 g4@4 a4@4 b4@12 ~@4",
  "d4@8 d4@4 d4@4 e4@4 d4@4 d4@4 f#4@4 g4@12 ~@4",
  "g3@8 g3@4 a3@4 b3@4 b3@4 b3@4 d4@4 d4@12 ~@4",
  "g2@8 g2@4 f#2@4 e2@4 b2@4 g2@4 d2@4 g2@12 ~@4"
]
```

```spl staff
song.init
song.name value="OLD HUNDREDTH"
song.bpm value=84
song.key value=7
let sounds = [
  ["Drawbar and pipe organ", "Drawbar and pipe organ", "Drawbar and pipe organ", "Drawbar and pipe organ"],
  ["String section, sampled", "String section, sampled", "Cello, sampled", "Cello, sampled"],
  ["Tubular bells, sampled", "Glass pad", "Glass pad", "Sub bass"],
  ["Square lead", "Square lead", "Square lead", "Square bass"]
][who.value]
for words in four_ as i
  let t = i + 2
  setup(t, 0, ["SOPRANO", "ALTO", "TENOR", "BASS"][i], [80, 66, 66, 76][i], [0, 0, 34])
  preset.load for="patch" name=sounds[i] track=t
  track.pan track=t value=[-10, 20, -22, 8][i]
  track.select track=t
  pattern.length value=64
  note.add notes=read(words, 0, 84)
end
section.bars section=0 bars=4
```

Listen to the inner parts. A sound that fades, such as a bell, leaves them empty, and a sound that holds brings them forward.

### Slowing the harmony

The Prelude in C by Bach repeats one figure, and only the chord changes. It is a list of chords and one rule. Each chord has five notes, numbered from the lowest, and the figure plays them in the order 1 2 3 4 5 3 4 5.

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
  for s in 0..steps_
    let k = num(figure[s % len(figure)]) - 1
    push(run_, {s: c * steps_ + s, n: tones[clamp(k, 0, 4)], l: k < 2 ? 6 : 1, v: s % 8 == 0 ? 92 : 72})
  end
  if feel.value == 2
    for s in 0..steps_ by 4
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
  track.select track=2
  pattern.length value=min(256, total)
  note.add notes=filter(run_, early)
end
if feel.value > 0
  setup(3, 0, "CHORDS", 58, [0, 20, 40])
  track.select track=3
  pattern.length value=min(256, total)
  note.add notes=filter(held, early)
end
section.bars section=0 bars=min(16, total / 16)
```

Set 4 bars to a chord with held chords. The figure is gone, and the movement of the harmony is easier to hear.

### Finding what moves

In the Prelude in E minor by Chopin, the left hand sinks slowly under the tune. This cell finds which note of the chord moves at each change.

```spl
let hand = ["g3,b3,e4", "f#3,a3,e4", "f#3,a3,d#4", "f3,a3,d#4", "f3,a3,d4", "f3,g#3,d4", "e3,g#3,d4", "e3,g3,d4", "e3,g3,c#4", "e3,g3,c4", "e3,f#3,c4"]
let last = map(split(hand[0], ","), note_number)
for words in hand as i
  let now = map(split(words, ","), note_number)
  let moved = []
  for n in now as k
    if n != last[k]
      push(moved, ["low", "middle", "high"][k] + f" down {last[k] - n}")
    end
  end
  say words + (i == 0 ? "" : "   " + join(moved, ", "))
  last = now
end
```

Almost every change moves one note, by one or two semitones. The next cells play the chords without the tune, at the speed that you set.

```spl
let each_ = slider("each_", "Steps to a chord", 4, 16, 8)
```

```spl staff
song.init
song.name value="SINKING"
song.bpm value=80
song.key value=4
song.scale value="MINOR"
setup(3, 0, "HAND", 72, [0, 18, 34])
track.select track=3
let out = []
for words in hand as i
  for name in split(words, ",")
    push(out, {s: i * each_.value, n: note_number(name), l: each_.value, v: 84})
  end
end
let bars_ = ceil(len(hand) * each_.value / 16)
pattern.length value=bars_ * 16
note.add notes=out
drums(0, "KIT", "Brush kit, sampled", 58, [0, 0, 16])
beat("SLOW", {K: "x.........x.....", S: "....x.......x...", H: "x.x.x.x.x.x.x.x."}, 90, 56, 100, 0)
section.bars section=0 bars=bars_
```

### Repeating a phrase with growth

In the Hall of the Mountain King by Grieg has one phrase that returns many times. Each time it is faster and louder, and more instruments play. This cell does the same with four tracks.

```spl
let times = slider("times", "Times through", 2, 8, 6)
let rush = slider("rush", "Faster each time, percent", 0, 20, 9)
```

```spl
song.init
song.name value="FASTER AND HIGHER"
song.bpm value=138
song.key value=11
song.scale value="MINOR"
let theme = read("b1 ~ c#2 ~ d2 ~ e2 ~ f#2 ~ d2 ~ f#2@2 ~@2 f2 ~ c#2 ~ f2@2 ~@2 e2 ~ c2 ~ e2@2 ~@2", 0, 60)
def scaled(x, by)
  return round(x / by)
end
let parts_ = [[1, "FIRST", 12], [2, "SECOND", 24], [3, "THIRD", 36], [4, "FOURTH", 48]]
let at = 0
let all_ = [[], [], [], []]
let beats_ = []
for k in 0..times.value
  let quick = pow(1 + rush.value / 100, k)
  for p in parts_ as i
    if k >= i
      for x in theme
        push(all_[i], {s: round(at + x.s / quick), n: x.n + p[2] - 12 * (k % 2 == 0 ? 1 : 0) + 7 * (k % 4 == 2 or k % 4 == 3 ? 1 : 0), l: max(1, round(x.l / quick)), v: min(120, x.v + k * 8)})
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
  track.select track=p[0]
  pattern.length value=bars_ * 16
  if len(all_[i]) > 0
    note.add notes=filter(all_[i], inside)
  end
end
section.bars section=0 bars=bars_
```

A note starts on a step, so a phrase that is made faster loses some of its rhythm to rounding. Compare 0 percent with 20.

## Notes

- `shift_notes` and `transpose_notes` are in [the notes library](ref/lib-notes.md). They take a list of notes and give a new one.
- Most tunes do not fit with themselves. Those that do often outline one chord, as this subject by Bach does.
- A script can read the open song as `song.tracks[0].patterns[0].notes`, so these methods work on your own parts too.

## Related topics

- [Counterpoint](counterpoint.md): the rules for two voices.
- [The score](score.md): the staff and ABC notation.
- [The notes library](ref/lib-notes.md): functions that change lists of notes.
- [Notes and the note editor](notes.md): how to change a part by hand.
