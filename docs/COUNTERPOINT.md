# The counterpoint course

Counterpoint is writing a second tune that goes with the first. The course gives you a slow cello line and has you write an oboe line against it, in nine steps, and checks your notes.

- To read about it and change the rules yourself, open [Two tunes at once](../ui/docs/counterpoint.md), at `#/docs/counterpoint`.
- To take the course, open `#/open/course/counterpoint`, or LIBRARY, LEARN & TUTS, COUNTERPOINT (FUX).
- For the same steps on one screen with a coach, open the room [Fux](../ui/spl/studios/fux.spl).

The steps come from Johann Joseph Fux's [Gradus ad Parnassum (1725)](https://imslp.org/wiki/Gradus_ad_Parnassum_%28Fux%2C_Johann_Joseph%29), cut down to two voices in C major. [Open Music Theory](https://viva.pressbooks.pub/openmusictheory/chapter/species-counterpoint/) explains them at more length.

## The nine steps

Each cello note lasts eight sixteenths.

| Step | Write | Listen for |
| --- | --- | --- |
| 1 Intervals | One oboe note over each cello note | Which pairs could end here, and which want to go on |
| 2 First species | The same rhythm. Start on a fifth or octave, end on a unison or octave | Can you sing each line by itself? |
| 3 Motion | Nothing: check the line that is there | Do both go the same way into a fifth or octave? |
| 4 Parallels | Mend a line that has them | Where two voices seem to be one |
| 5 Second species | Two notes to one. The first may be silent | The strong beats alone |
| 6 Third species | Four notes to one | Notes that pass through a clash |
| 7 Fourth species | Hold notes across the cello's change | A note that settles, clashes, then steps down |
| 8 Fifth species | Mix the lengths | Quick notes making way for a long one |
| 9 Your own | A piece. Plan the last two notes first | The slow voice while the other is busy |

Each step has four cello melodies.

## What the check looks at

- **Sweet or not.** Thirds, fifths, sixths and octaves are. A fourth above the cello counts as a clash.
- **Fifths and octaves in a row.** Not allowed, even with a short note between them on the strong beats.
- **How you come to a clash and leave it.** By step, on a weak beat. In fourth species the note must be held over, and then step down.
- **Keeping apart.** The oboe stays above, and within an octave and a fifth.
- **The end.** Both arrive by step from opposite sides, and one of them moves a half step.

It can count these. Whether the lines sing is yours to judge.

If you change a cello note by mistake, the check says so and offers to put it back.

## In the full machine

Type `course counterpoint` in the console. `course map 7 2` goes to step 7, second melody. `course mark 2` reads the second mistake and `course find 2` goes to it. Each melody keeps its own draft in this browser.

The course is [counterpoint.spl](../ui/spl/courses/counterpoint.spl) and the checking is in [ui/os/music](../ui/os/music). [Adding a script](../ui/spl/CONTRIBUTING.md#lessons-and-courses) says how to write a course.
