# Lessons and listening

<!-- tutorial -->

A course is a set of short lessons on one subject, and each lesson asks you to write something and checks it. There are six courses, a page that trains the ear and a page on the circle of fifths.

To write a first piece with help at every step, begin with [Write my first song](first-song.md). This page shows how to work through them, and gives a recording to hear beside each subject.

## What you make

You make a short piece in each lesson: a line, a row of chords, a beat or the plan of a song. By the end you can write to a rule, hear whether the result keeps it, and put the result in a song of your own.

## Before you start

- Open a song with a melodic track and a drum track. A lesson can play its notes with a sound of the open song.
- Know that a lesson does not change the song until you choose **Put it in the song**.

Table: The courses

| Course | Lessons | What you write |
| --- | --- | --- |
| [Counterpoint](#course:counterpoint/in) | 9 | A second tune above a given one |
| [Harmony](#course:harmony/in) | 9 | Chords in four voices |
| [Bass lines](#course:bass/in) | 9 | A bass under four chords |
| [Drum grooves](#course:drums/in) | 9 | Four bars for eight drums |
| [Chords](#learn:chords/in) | 6 | A row of four chords, chosen by numeral |
| [Song form](#learn:form/in) | 5 | The order of the parts of a song |
| [Circle of fifths](#learn:cof/in) | 5 | Nothing. You press keys on the circle and hear how they are related. |
| [Ear training](#learn:ear/in) | 8 | The name of what you hear |

## Open a course

To open a course from the Library:

1. Show the browser with the button at the left of the bar, or press B.
2. Click the shelf **Learn**.
3. Click **Music theory**.
   The subjects stand in a list, from **Rhythm** to **Writing it down**.
4. Click a subject, and click a course, such as **Drums** in **Rhythm**.
5. Click **Start**.
   The course opens over the song, at the lesson where you left it.
6. Click the cross at the top right when you want to go back to the song.

## Work through a lesson

The numbers of the lessons stand in a row at the top. The lesson that you are in is dark, and a lesson that you have passed has a tick. The task and its explanation are on the left, and the board on which you write is on the right.

To do the first lesson on drums:

1. Open [Drum grooves](#course:drums/in).
   The task asks for a kick on each beat, a clap on beats two and four, and a hat between the beats.
2. Click **Hear the example**.
   A beat plays that shows the subject.
3. Click the four darker squares in the row **Kick**.
   Each square is filled, and the line above the board names the first thing that is wrong.
4. Click the second and the fourth darker square in the row **Clap**.
5. Click the square halfway between each pair of darker squares in the row **Hat**.
   Bar 1 has a tick.
6. Choose the item in **More** that copies bar 1 to the others.
   The other three bars get the same beat. The line says that the groove holds.
7. Click **Hear mine** to play your beat.
8. Click **Next lesson**.

Table: The controls of a course

| Control | Function |
| --- | --- |
| The numbers | Open a lesson. You can take them in any order. |
| **Sound** | Chooses what plays the notes: modelled instruments, or a track of the song. Drum grooves and Song form do not have it. |
| **Hear the example** | Plays an example of the subject. |
| **Hear mine** | Plays what you wrote. |
| **Take back** | Takes back your last change. |
| **Next lesson** | Goes on. It appears when the check has nothing against your work. |
| **More**, **Show the answer** | Writes one correct answer in place of your work. **Take back** brings your work back. |
| **More**, **Clear it** | Removes everything that you wrote. |
| **More**, **Put it in the song** | Puts your work into the part of the song that is named beside it. One **Undo** takes it out. Song form and Chords do not have it. |
| **More**, **Show the score** | Shows your work on staves, in Counterpoint and Harmony. |

Some courses have controls of their own above the board.

Table: The controls of single courses

| Course | Control | Range | Function |
| --- | --- | --- | --- |
| Counterpoint | **Allowed notes**, **Given tune** | See [the counterpoint course](counterpoint.md#the-counterpoint-course) | Sets how much help the board gives, and the given tune. |
| Bass lines | **Length** | 1/16, 1/8, 1/4 in the lesson on the acid line | Sets the length of a new note. |
| Bass lines | **Write** | **Note**, **Accent**, **Slide** | Chooses what a click writes, in the lesson on the acid line. |
| Drum grooves | **Bar** | 1 to 4 | Chooses the bar on the board. |
| Drum grooves | **Write** | **Hit**, **Accent**, **Ghost**, **Roll** | Chooses what a click writes. |
| Drum grooves | **Swing** | 50 to 75% | Delays every second sixteenth. |
| Chords | **More**, **The circle of fifths** | Button | Opens the circle of fifths. |

Your work, the lessons that you passed and the place where you stopped stay in this browser.

## Train the ear

[Ear training](#learn:ear/in) plays a sound and asks what it was. It has eight stages: up or down, three drums, major or minor chords, three intervals, three chords, major or minor scales, every interval, and every triad.

To answer questions:

1. Open [Ear training](#learn:ear/in).
2. Click **Hear it**.
   Two notes play.
3. Click **Up** or **Down**.
   The line below says whether the answer is right, and the next two notes play by themselves.
4. Click **Hear it again** if you want to hear the notes once more.
   Four right answers in a row pass the first stage. The later stages ask for four to six.

## Listen beside the lessons

Each recording here uses an idea from a course or from a page of this manual. Listen for the thing that is named, and then write it.

Table: Recordings and what to listen for

| Idea | Recording | Listen for | Write it |
| --- | --- | --- | --- |
| Three notes against two | Debussy, Arabesque No. 1, bars 6 to 9 | The right hand plays three notes to the left hand's two. | [Rhythm from numbers](rhythm.md) |
| Two lines | Bach, *Musical Offering*, BWV 1079, the canon in contrary motion | One player answers the other with the tune upside down. | [Counterpoint](#course:counterpoint/in) |
| A bass that repeats | Purcell, *Dido and Aeneas*, "When I am laid in earth" | The bass falls by semitones under the singer, again and again. | [Bass lines](#course:bass/in) |
| One tune in several voices | Bach, Fugue in G minor, BWV 578 | The tune returns in another voice. Count the entries. | [A fugue from two bars](counterpoint.md#a-fugue-from-two-bars) |
| A filter as a part | Phuture, *Acid Tracks*, 1987 | The notes hardly change, and the filter carries the piece. | Lesson 9 of [Bass lines](#course:bass/in), and [An acid line](acid.md) |

## Hear two of the ideas

This cell plays three notes against two. The low part has two notes to a half bar, and the high part has three in the same time.

```spl
use "songs"
song.init
song.name value="THREE AGAINST TWO"
song.bpm value=68
setup(2, 0, "TWO", 74, [0, 0, 24])
setup(3, 0, "THREE", 66, [0, 0, 24])
let low = []
let high = []
for half in 0..2
  for i in 0..2
    push(low, {s: half * 8 + i * 4, n: i == 0 ? 48 : 55, l: 4, v: 80})
  end
  for i in 0..3
    let at = half * 8 + i * 8 / 3
    let on = round(at)
    push(high, {s: on, o: round((at - on) * 100), n: [72, 76, 79][i], l: 2.5, v: 84})
  end
end
track.select track=2
note.add notes=low
track.select track=3
note.add notes=high
```

Count two with the low part, and then three with the high part. The two parts start together every half bar.

This cell plays a bass that falls by semitones, and repeats. The bass falls from G to D, as it does in the piece by Purcell, and two chords are held above it.

```spl
song.init
song.name value="FALLING BASS"
song.bpm value=60
song.key value=7
song.scale value="MINOR"
setup(1, 0, "GROUND", 78, [0, 0, 20])
setup(3, 0, "ORGAN", 58, [0, 0, 30])
phrase.put track=1 bar=1 bars=2 text="g2@4 f#2@4 f2@4 e2@4 | eb2@4 d2@12"
phrase.put track=3 bar=1 bars=2 text="[bb3,d4,g4]@16 | [a3,d4,f#4]@16"
```

Sing the bass until you can go on without it.

## Where to go next

- [The counterpoint course](counterpoint.md#the-counterpoint-course): the rules that the course checks.
- [Follow along: Acid house](play-acid.md): a song made in stages, one cell at a time.
- [Studios and rooms](studios.md): instruments and studies, each in the whole window.
