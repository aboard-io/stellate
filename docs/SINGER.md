# The new singer

The old singing voice slides between notes, slurs its words, and changes person from one syllable to the next. This is
its replacement, built from nothing. Three designs were made apart and agreed on all but one point.

## What was wrong

- **Changing person.** The old singer (SUNG) keeps a table of formants and stretches its spectrum to fit them. Of the
  table's 800 entries, 642 hold a formant no mouth can make. Which entry is read depends on pitch, loudness and vowel,
  so the stretch changes from note to note. The table is also an average of several singers, with five vowels.
- **Sliding.** Five pitch gestures lie on top of one another: a scoop, a step the wrong way, a slow follower, an
  overshoot and a fall. Many are drawn at random.
- **Slurring.** Endings and openings of words are sung after the beat, so vowels arrive as much as 135 ms late. Vowels
  swell for 300 to 800 ms. Held vowels are stiller than any singer's, and joined by slow blends.
- **The numbers did not show it.** Averages over a song look normal. Judge the worst joins, not the middle of the notes.

## The rules

1. One singer is one person, from end to end. No averaging of people, no second synthesiser for any sound.
2. A vowel begins on the beat. Consonants come before it, taking time from the note before.
3. The pitch is the written pitch by the time the vowel begins. A change under a vowel takes 25 to 55 ms.
4. No gesture happens by itself. Vibrato, slides and scoops are asked for.
5. The ear decides. A test counts only once the old singer fails it and real singers pass.
6. A song's phrases are sung ahead, in a worker, and kept. Live playing uses the same voice with no look ahead.

## The parts, and what passes between them

`tools/sing/` holds the experiment.

- **plan**: words and notes to `plan.json`:
  `{ hop: 0.005, phones: [{ ph, stress, t0, t1, note, word, part }], f0: [Hz each hop], beats: [s] }`.
  `part` is onset, nucleus or coda. `ph` is ARPAbet, and PAU for silence. Times are in seconds.
- **frames**: a voice's answer to a plan, each 5 ms: `env` 64 levels in dB on an ERB grid from 50 Hz to 11 kHz (the
  harmonics' envelope), `noise` 20 bands in dB, `voiced` 0 to 1. Kept as `.npz` with those names and `hop`.
- **vocoder**: frames and f0 to 48 kHz sound: harmonics whose phase never jumps, and shaped noise. The same code
  makes every sound. `analyse` is its other half, recording to frames.

Two voices are tried on the same plan and vocoder, from the same speaker (CMU Arctic slt): **joined** (real movements
from the middle of one sound to the middle of the next, chosen and joined) and **learned** (a small network).

## Deciding

The owner hears the same phrases, in an unknown order: the old singer, joined, learned, and a real voice through the
vocoder. If the real voice through the vocoder sounds silly, the vocoder goes and not the voice.
