# Music of the world

<!-- guide -->

Music of the world is a room with rhythms, scales and tunings from many countries, and with lessons on how they work. You can hear each one, read how musicians use it, and put it in your song.

## Purpose

Use this room to find a rhythm or a scale that you do not know yet, or to learn how one that you know is put together. Each entry has its own name, the place it comes from, the people who play it, and the sources of its numbers.

To change the sizes of the steps in a tuning, use [the Tuning room](tunings.md). To make rhythms from numbers, use [Rhythm from numbers](rhythm.md).

A cycle is a number of beats that comes round again and again. A rhythm in this room is a cycle with parts, and with strokes that belong to some of its beats.

Table: The tabs of the room

| Tab | Holds |
| --- | --- |
| **Lessons** | Ten subjects, from sound to chance. Each has its lessons in order. |
| **Rhythms** | Cycles, claves, bells and grooves, by the part of the world they come from. |
| **Scales** | Scales and modes, with the way up, the way down and the notes to rest on. |
| **Tunings** | Exact pitches, in cents. |
| **Examples** | Short pieces that show one way to make a melody, to put voices together or to build a form. |
| **This song** | What the open song is made of, in words. |

## Reading a rhythm

A rhythm is drawn as a ring. One turn of the hand is one cycle, and the hand passes the top at the first beat. The thick arcs outside are the parts. Each drum has a ring of its own, and a larger dot is a louder hit.

Table: The signs on the ring

| Sign | Meaning |
| --- | --- |
| Filled mark with a halo | The strongest beat. In Java it is the last beat of the cycle. |
| Filled mark | A clap in a tala, or the start of a part. |
| Open mark | A wave of the hand in a tala. |

The words below the ring are what the player says for each stroke. **Musicians differ** says where players do not agree, and what this entry chose.

## Hearing a rhythm or a scale

To hear an entry:

1. Open [the room](#room:theory/in).
2. Press **Rhythms**.
3. Choose a name in the list, or type a name or a country in the search field. On a phone, press **Find** to reach it.
   The ring and the words show the new rhythm.
4. Press **Hear**.
   The rhythm plays with drums of its own. Your song is left alone.

## Reading an example

An example is drawn as notes, with time from left to right and high notes at the top. Each part has a colour, and the names above the notes say what happens there.

To take an example apart:

1. Press **Examples**.
2. Choose **Kotekan telu**, and press **Hear**.
   A line moves through the notes as they play.
3. Press **Use in the song**.
   Each part is on a track of its own, with its own sound and tuning.
4. Mute one of the tracks to hear what the others leave out.

## Using a rhythm in a song

To put a rhythm in the open song:

1. Choose the rhythm.
2. Press **Use in the song**.
   The rhythm is on a drum track, and the song counts its bars in the new cycle.
3. Open the drum track.
   The ruler has the beats of the cycle, with the claps and waves, and the length of the pattern is counted in rounds.

**Undo** takes it out again. If the song has other parts, its tempo stays as it is.

## Using a scale in a song

To put a scale in the open song:

1. Press **Scales**.
2. Choose the scale.
3. Press **Use in the song**.
   The keys get the exact pitches of the scale.
4. Open a melodic track.
   The note editor names each note of the scale beside its key. An arrow means that the note belongs only to the way up, or only to the way down.

The bar beside a key marks a note where a phrase can rest.

## Writing against a clave or a bell

A guide shows where the strokes of a timeline fall, behind the steps of the drum editor. It makes no sound.

To show a guide:

1. Open a drum track.
2. Choose a timeline in **Guide**, beside the grid.
   The steps where it falls are blue and have a dot.
3. Write your hits with it or around it.

Choose **None** to take the guide away.

## Taking a rhythm lesson

The button above the subjects offers a first lesson. When you come back, it offers to continue where you left off or to start the next lesson.

The twelve rhythm lessons go from the pulse to playing late on purpose. Each takes a few minutes. The music goes round while you work, and a step is done when you have done what it asks.

To do a lesson:

1. Press **Lessons**.
2. Choose [Pulse](#studio:rhythm-pulse/in).
   A drum beat plays.
3. Press the large pad in time with the drum, or press F on the keyboard.
   The line above the pad shows whether you were early or late, and by how many thousandths of a second.
4. Go on until the lesson says that the step is done.
   The next step appears by itself, with a sentence on what you heard.
5. Press **Add to my song** at the last step.
   The rhythm that you made is on a drum track of your song.

You can press **Skip**, or any mark in the row at the top, and take the steps in any order. **Show me** does a step once and puts everything back. The lesson opens at the step where you left it.

If a step asks for two hands, F is the left pad and J is the right.

## In SPL

A record you supply with `thing=` stays with the song when you save it or copy a link. Look under **In this song** at the top of the list on its tab. A new scale replaces the old scale. **Undo** brings it back.

[`theory.use`](ref/cmd-theory.md#theory-use) puts an entry in the song by its name, which is its folder and its file. This cell puts a North Indian cycle of ten beats in a new song.

```spl
song.init
theory.use id="rhythm/north-india/jhaptal"
```

[`theory.why`](ref/cmd-theory.md#theory-why) returns what the room finds in the song. [`theory.fit`](ref/cmd-theory.md#theory-fit) moves the notes of a pattern into the scale, and gives each note the form that belongs to its direction.

## Notes

- An entry is one description of a living practice. Another player or another town can do it in another way.
- The numbers of a scale come from books and from measurements, or are given as general knowledge where no source was found. The entry says which.
- The gongs of Java and some strokes of the tabla are played by the nearest sounds that the program has.
- A tap that is always late by the same amount can come from a wireless speaker. After six such taps the lesson allows for it.

## Related topics

- [Tunings and scales](tunings.md): how to change the steps of a tuning by hand.
- [Rhythm from numbers](rhythm.md): rhythms that a rule makes.
- [Lessons and listening](lessons.md): the courses in counterpoint, harmony, bass and drums.
- [Notes and drums](notes.md): how to write in the note editor and the drum editor.
