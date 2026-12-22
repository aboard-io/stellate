# Lessons and listening

<!-- tutorial -->

A course is a set of short lessons on one subject, and each lesson asks you to write something and checks it. The Studio has six courses, and one page that trains the ear. This page shows how to work through them, and gives a recording to hear beside each subject.

## What you make

You make a short piece in each lesson: a line, a row of chords, a beat or the plan of a song. By the end you can write to a rule, hear whether the result keeps it, and put the result in a song of your own.

## Before you start

- Open the Studio. A lesson plays its notes with the sounds of the song that is open, so open a song with a melodic track and a drum track.
- Know that a lesson does not change the song until you click **LOAD IN TIMELINE**.

Table: The courses

| Course | Lessons | What you write |
| --- | --- | --- |
| [Counterpoint](#/open/course/counterpoint) | 9 | A second tune above a given one |
| [Harmony](#/open/course/harmony) | 9 | Chords in four voices |
| [Bass lines](#/open/course/bass) | 9 | A bass under four chords |
| [Drum grooves](#/open/course/drums) | 9 | Four bars for eight drums |
| [Chords](#/open/learn_studio/chords) | 6 | A row of four chords, chosen by numeral |
| [Song form](#/open/learn_studio/form) | 5 | The order of the sections of a song |

## Open a course

To open a course from the Library:

1. Click **LIBRARY** in the top bar.
2. Click **Learn** in the list at the left.
   The lessons stand at the top of the list in the middle.
3. Click the name of a course.
   The panel at the right shows a picture of it and the names of its lessons.
4. Click **OPEN**.
   The course opens at the lesson where you left it.

Each lesson has an address of its own. The third lesson on drums is `#/open/course/drums/3`.

## Work through a lesson

The lessons stand in a row at the top. The lesson that you are in has a coloured number, and a lesson that you have passed has a tick. The task and its explanation are on the left, and the board on which you write is on the right.

To do the first lesson on drums:

1. Open [the first lesson](#/open/course/drums/1).
   The task asks for a kick on each beat, a clap on beats two and four, and a hat between the beats.
2. Click **HEAR EXAMPLE**.
   A beat plays that shows the subject.
3. Click the squares in the row **KICK** under 1, 2, 3 and 4.
   A mark appears in each square, and the drum plays.
4. Fill the rows **CLAP** and **HAT** in the same way.
   The line beside **HEAR MINE** names the first thing that is wrong.
5. Open **MORE** and click the button that copies bar 1 to all.
   The other three bars get the same beat. The line says that the groove holds.
6. Click **HEAR MINE** to play your beat.
7. Click **NEXT LESSON**.

Table: The controls of a course

| Control | Function |
| --- | --- |
| The lessons | Open a lesson. You can take them in any order. |
| **HEAR EXAMPLE** | Plays an example of the subject. The button becomes **STOP**. |
| **HEAR MINE** | Plays what you wrote. |
| **NEXT LESSON** | Goes on. It appears when the check has nothing against your work. |
| **UNDO** | Takes back your last change, up to 60 changes. |
| **MORE** | Opens the controls below it. |
| **SHOW ANSWER** | Writes one correct answer in place of your work. **UNDO** brings your work back. |
| **CLEAR** | Removes everything that you wrote. |
| **LOAD IN TIMELINE** | Puts your work into the song as new patterns, and shows the timeline. Song form and Chords do not have it. |
| **SCORE** | Shows your work on staves, in Counterpoint and Harmony. |

Some courses have controls of their own above the board.

Table: The controls of single courses

| Course | Control | Range | Function |
| --- | --- | --- | --- |
| Counterpoint | **Allowed notes**, **Cantus** | See [the counterpoint course](counterpoint.md#the-counterpoint-course) | Sets how much help the board gives, and the given tune. |
| Bass lines | **Length** | 1/16, 1/8, 1/4, or 1/4, 1/2, 3/4 | Sets the length of a new note. |
| Bass lines | **Write** | **NOTE**, **ACCENT**, **SLIDE** | Chooses what a click writes, in the lesson on the acid line. |
| Drum grooves | **Bar** | 1 to 4 | Chooses the bar on the board. |
| Drum grooves | **Write** | **HIT**, **ACCENT**, **GHOST**, **ROLL** | Chooses what a click writes. |
| Drum grooves | **Swing** | 50 to 75% | Delays every second sixteenth. |
| Chords | **CIRCLE OF FIFTHS** | Button | Opens [the chord window](chords.md). |

Your work, the lessons that you passed and the place where you stopped stay in this browser.

The board also works by keyboard. The arrow keys move a cursor, and Return writes a note or takes it out.

## Train the ear

[Ear training](#/open/ear/ear) plays a sound and asks what it was. It has six stages: up or down, three drums, major or minor chords, three intervals, three chords, and major or minor scales.

To answer questions:

1. Open [Ear training](#/open/ear/ear).
2. Click **NEW QUESTION**.
   Two notes play.
3. Click **UP** or **DOWN**.
   The line at the bottom says whether the answer is right.
4. Click **NEW QUESTION** again.
   After four or five right answers, the next stage begins.

## Listen beside the lessons

Each recording here uses an idea from a course or from a page of this manual. Listen for the thing that is named, and then write it.

Table: Recordings and what to listen for

| Idea | Recording | Listen for | Write it |
| --- | --- | --- | --- |
| Three notes against two | Debussy, Arabesque No. 1, bars 6 to 9 | The right hand plays three notes to the left hand's two. | [Rhythm from numbers](rhythm.md) |
| Two lines | Bach, *Musical Offering*, BWV 1079, the canon in contrary motion | One player answers the other with the tune upside down. | [Counterpoint](#/open/course/counterpoint) |
| A bass that repeats | Purcell, *Dido and Aeneas*, "When I am laid in earth" | The bass falls by semitones under the singer, again and again. | [Bass lines](#/open/course/bass) |
| One tune in several voices | Bach, Fugue in G minor, BWV 578 | The tune returns in another voice. Count the entries. | [A fugue from two bars](counterpoint.md#a-fugue-from-two-bars) |
| A filter as a part | Phuture, *Acid Tracks*, 1987 | The notes hardly change, and the filter carries the piece. | [The acid line](#/open/course/bass/9), and [An acid line](acid.md) |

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
for half in range(2)
  for i in range(2)
    push(low, {s: half * 8 + i * 4, n: i == 0 ? 48 : 55, l: 4, v: 80})
  end
  for i in range(3)
    let at = half * 8 + i * 8 / 3
    let on = round(at)
    push(high, {s: on, o: round((at - on) * 100), n: [72, 76, 79][i], l: 2.5, v: 84})
  end
end
track.select t=2
note.add notes=low
track.select t=3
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
phrase.put t=1 bar=1 bars=2 text="g2@4 f#2@4 f2@4 e2@4 | eb2@4 d2@12"
phrase.put t=3 bar=1 bars=2 text="[bb3,d4,g4]@16 | [a3,d4,f#4]@16"
```

Sing the bass until you can go on without it.

## Where to go next

- [The counterpoint course](counterpoint.md#the-counterpoint-course): the rules that the course checks.
- [Follow along: Acid house](play-acid.md): a song made in stages, one cell at a time.
- [Studios and rooms](studios.md): instruments and studies on one screen, with controls.
