# Counterpoint

<!-- guide -->

Counterpoint is the writing of two or more tunes that sound together. Each line is a tune by itself, and each pair of notes makes an interval that fits. It has rules, and a program can check them.

## Purpose

Use counterpoint when a second part must have a life of its own, and not only support the first. The program helps in three ways. A course teaches the rules and checks your notes. A script can check or write a line. The command [`phrase.fugue`](ref/cmd-pattern.md#phrase-fugue) writes a whole fugue from a short tune.

To write blocks of notes that support a tune, use [chords](chords.md). To study canons in well-known music, use [Taking scores apart](scores.md).

## The rules

The given tune is the cantus firmus, or cantus for short. The new line is the counterpoint. Intervals are counted by letter names with both ends included, so C to E is a third.

Table: The intervals above the cantus

| Interval | Kind | Use |
| --- | --- | --- |
| Unison, fifth, octave | Perfect consonance | Starts and ends the piece. Two of the same kind in a row are not allowed. |
| Third, sixth | Imperfect consonance | Goes anywhere, and several in a row are allowed. |
| Second, fourth, seventh | Dissonance | Needs a place between two consonances, or a note held over from the bar before. |

Two fifths or two octaves in a row are forbidden because the two voices then sound like one. Voices that move in opposite directions are easier to hear apart than voices that move together.

The exercises go from strict to free. Johann Joseph Fux arranged them in this way in *Gradus ad Parnassum* in 1725.

Table: The five species

| Species | Rhythm | What it adds |
| --- | --- | --- |
| First | One note for each note of the cantus | Consonance on every note |
| Second | Two notes for one | Dissonance that passes by step between the beats |
| Third | Four notes for one | Longer runs by step |
| Fourth | Notes held across the change of the cantus | Suspension: a held note becomes a dissonance, then falls a step |
| Fifth | A mixture | All of these |

## The counterpoint course

![The course: 1 the nine lessons, 2 the task, 3 what the check says, 4 the board, 5 a mark over each bar, 6 the interval under each note, 7 the controls under MORE](img/counterpoint-course.png)

The course has nine lessons in C major, and most of them offer four cantus melodies. The cantus is dark with a white outline, and your line is amber. Green boxes mark the notes that the rules allow next. A bar with a broken rule has an exclamation mark, and its note is red.

Table: The controls of the counterpoint course

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **HEAR EXAMPLE** | Button | none | Shows and plays an example. Your line stays as it was. |
| **HEAR MINE** | Button | none | Plays the cantus with your line. |
| **NEXT LESSON** | Button | none | Goes on. It appears when every bar is good. |
| **HEAR A BETTER NOTE** | Button | none | Plays the note in question, and then one that fits. |
| **GO BACK TO BAR** and a number | Button | none | Removes the notes after the last bar from which the line can still be finished. |
| **UNDO** | Button | none | Takes back your last change. |
| **Allowed notes** | **ALWAYS**, **WHEN STUCK**, **NEVER** | **ALWAYS** | Sets when the board shows the green boxes. |
| **Cantus** | 1 to 4 | 1 | Chooses the given tune. |
| **SHOW ANSWER** | Button | none | Writes a correct line in place of yours. |
| **CLEAR** | Button | none | Removes your line. |
| **LOAD IN TIMELINE** | Button | none | Puts both lines into the song, as the patterns CANTUS and LINE. |
| **SCORE** | Fold | closed | Shows the two lines on staves. |

The controls from **Allowed notes** to **LOAD IN TIMELINE** are in the fold named **MORE**. [Lessons and listening](lessons.md) describes the other courses, which work in the same way.

The check looks at five things:

- whether each interval is a consonance or a dissonance
- fifths and octaves in a row, or reached by both voices moving the same way
- how the line comes to a dissonance and leaves it
- whether the line stays above the cantus, within an octave and a fifth
- whether both voices arrive at the end by step, from opposite sides

## Doing a lesson

To open the course:

1. Click **LIBRARY** in the top bar.
2. Click **Learn** in the list at the left.
3. Double-click **Counterpoint**.
   The course opens at the lesson where you left it.

To write a line:

1. Click **Write note against note**, the second lesson.
2. Click the board above the first cantus note, on the row of the pitch that you want.
   A note appears, and the interval stands below it.
3. Click a note to remove it.
4. Add a note for each bar.
   The line beside **HEAR MINE** names the first broken rule, or the next bar to fill.
5. Click **HEAR MINE**.
   Both lines play, with the sounds of two melodic tracks of the song.

To use the result in a song:

1. Open **MORE** and click **LOAD IN TIMELINE**.
   The timeline opens, with the cantus on one track and your line on another. Each is a new pattern, and the old patterns stay in the song.
2. Click the undo button if the section must play its old patterns again.

## In SPL

This cantus is in D dorian, and it starts and ends on D. The cell shows it on a staff.

```spl staff
use "songs"
use "theory"
let cantus = [62, 65, 64, 62, 67, 65, 69, 67, 65, 64, 62]
def held(line_, from, level)
  let out = []
  for n in line_ as i
    push(out, {s: from + i * 8, n: n, l: 8, v: level})
  end
  return out
end
held(cantus, 0, 90)
```

### Checking the rules

This function reads two lines and reports the intervals and the fifths and octaves that break the rules. It does not know about dissonance that passes by step, so it fits first species only.

```spl
def judge(low, high)
  let wrong = []
  let consonant = [0, 3, 4, 7, 8, 9]
  for n in low as i
    let gap = (high[i] - n) % 12
    if index(consonant, gap) < 0
      push(wrong, "note " + (i + 1) + ": " + gap + " semitones is a dissonance")
    end
    if i > 0
      let was = (high[i - 1] - low[i - 1]) % 12
      if gap == was and (gap == 7 or gap == 0) and high[i] != high[i - 1]
        push(wrong, "note " + (i + 1) + ": two " + (gap == 7 ? "fifths" : "octaves") + " in a row")
      end
    end
  end
  return wrong
end
```

The first test moves a fifth above the cantus all the way. The function objects to nearly every note.

```spl
let lazy = []
for n in cantus
  push(lazy, n + 7)
end
judge(cantus, lazy)
```

### Searching for a line

The next function tries the notes of the scale from a third to a tenth above the cantus. It gives each one a cost. Small steps and opposite motion cost little, and broken rules cost much. The function takes the cheapest note and never goes back, so its answer is not always the best one.

```spl
def answer(low)
  let out = []
  for n in low as i
    let best = -1
    let least = 999
    for up in [3, 4, 7, 8, 9, 12, 15, 16]
      let k = n + up
      if in_scale(k, 62, "DORIAN")
        let cost = 0
        if i == 0 or i == len(low) - 1
          cost = up == 12 ? 0 : 60
        end
        if i > 0
          let mine = k - out[i - 1]
          let theirs = n - low[i - 1]
          cost = cost + abs(mine) * 2 + (mine == 0 ? 6 : 0)
          if mine * theirs > 0
            cost = cost + 5
          end
          if len(judge([low[i - 1], n], [out[i - 1], k])) > 0
            cost = cost + 200
          end
        end
        if cost < least
          least = cost
          best = k
        end
      end
    end
    push(out, best)
  end
  return out
end
let over = answer(cantus)
say over
say len(judge(cantus, over)) == 0 ? "No rule is broken." : judge(cantus, over)
```

This cell plays the result. Listen to each voice by itself, and then to both.

```spl staff
song.init
song.name value="FIRST SPECIES"
song.bpm value=112
song.key value=2
song.scale value="DORIAN"
setup(2, 0, "ANSWER", 74, [0, 0, 30])
track.pan t=2 value=30
pattern.len value=96
note.add notes=held(over, 0, 88)
setup(3, 0, "CANTUS", 74, [0, 0, 30])
track.pan t=3 value=-30
pattern.len value=96
note.add notes=held(cantus, 0, 88)
section.bars k=0 bars=6
```

Change a note of the cantus in the first cell of this section, and the search gives another line.

### A round

A round is one tune that fits with itself. Each voice waits, and then plays the same notes. The first cell sets how long it waits.

```spl
use "widgets"
let wait = slider("wait", "Steps to wait", 4, 32, 16)
```

The tune is written for a wait of 16 steps, which is one bar. Listen to the clashes at 6 or 10 steps.

```spl
song.init
song.name value="ROUND"
song.bpm value=96
song.key value=7
let tune_ = [[0, 67, 4], [4, 69, 2], [6, 71, 2], [8, 74, 8], [16, 71, 4], [20, 72, 2], [22, 74, 2], [24, 79, 8], [32, 74, 4], [36, 76, 4], [40, 74, 2], [42, 71, 2], [44, 67, 4], [48, 74, 6], [54, 72, 2], [56, 71, 4], [60, 67, 4]]
let parts = [[2, -40], [3, 0], [7, 40]]
for p in parts as v
  setup(p[0], 0, "VOICE " + (v + 1), 66, [0, 0, 25])
  track.pan t=p[0] value=p[1]
  pattern.len value=64
  let mine = []
  for x in tune_
    push(mine, {s: (x[0] + v * wait.value) % 64, n: x[1] - (v == 2 ? 12 : 0), l: min(x[2], 64 - (x[0] + v * wait.value) % 64), v: 90})
  end
  note.add notes=mine
end
```

### A fugue from two bars

[`phrase.fugue`](ref/cmd-pattern.md#phrase-fugue) takes a subject of one or more bars and writes the rest. It writes the answer a fifth higher, a countersubject, an episode, a stretto in which the voices enter early, and a close. Only the first two bars here are given.

```spl staff
song.init
song.name value="FUGUE"
song.bpm value=80
song.key value=9
song.scale value="MINOR"
let order = []
for v in [2, 5, 1, 3] as i
  track.rename t=v value="VOICE " + (i + 1)
  track.send t=v k=2 value=20
  push(order, v)
end
phrase.put t=2 bar=1 bars=2 text="a4@2 b4@2 c5@2 a4@2 e5@4 d5@2 c5@2 | b4@2 e4@2 g#4@2 b4@2 a4@8"
phrase.fugue tracks=order bar=1 bars=2 develop=true
section.select k=0
say len(song.sections) + " sections from two bars"
```

## Notes

- The rules describe a style of the sixteenth century. A song can break them on purpose, and parallel fifths are common in rock and in dance music.
- The course keeps a draft of your line for each cantus in this browser.
- The check finds broken rules. It does not say whether a line is worth hearing twice.

## Related topics

- [Taking scores apart](scores.md): canon and inversion with a subject by Bach.
- [Chords and voices](chords.md): how to lead the voices of a row of chords.
- [The theory library](ref/lib-theory.md): the functions for scales and intervals.
- [The counterpoint course](#/open/course/counterpoint): the nine lessons.
- [Fux](#/open/room/fux): the same steps in a room with a coach.
