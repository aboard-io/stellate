# Modeling the player

A real player carries something from one note to the next: a bow with some length left, a breath running out, a hand that has to reach. The modelled instruments do too. This says what the player does, how the engine works it out and what it leaves out.

To hear it, choose Nylon Guitar and play two notes near each other, first with a gap and then joined. Turn **Player** down to nothing and play them again.

| Instrument | What carries over | Listen for |
| --- | --- | --- |
| Grand piano | Which hand and finger, how far it moved, how the soundboard still rings | Repeated notes a little lighter, and high notes less hard |
| Guitar | Which strings are busy, where the hand is on the neck | An open string that goes on ringing. A small noise when the hand moves |
| Bowed strings | Which way the bow goes and how much is left | A joined note uses the same bow. Long ones turn round |
| Winds and brass | How much breath is left | A short gap softens the start. A rest brings the breath back |
| Organ, accordion | How much air the held keys use | A big chord makes the wind sag |
| Material | The same bow and breath | Both change what the material does |

**Player** is how much of this there is, 0 to 100. **Handling** is the noise of contact: fingers, rosin, keys or hammer, by instrument. A new sound from the modelled presets has Player at about 50. An older song has it at 0, and sounds as it did.

On the full machine's SOUND page, two hands are drawn while you play a piano, teal for left and amber for right, with a dot for each finger down. A guitar shows its neck. These come from the engine and are not guessed by the page.

## Rules in the engine

The score decides when, which and how hard. The player only decides how that is played. It adds no notes and moves none.

- Each track has one `Performer` ([Performer.h](../src/stellate88/Performer.h)) for its sound. A new sound starts a new one.
- Notes within 30 ms are one stroke, unless they are joined. So a very quick ornament can be taken for a chord.
- The feeling of being joined fades over 360 ms, and a rest over 550 ms starts afresh.
- The variation in touch is worked out, not random: the same notes sound the same each time.
- A lane you draw wins. A drawn bow speed takes over from the player's bow.
- Some things are fixed when the note starts. Moving Player during a held piano note does not change the hammer that has already struck.
- With Player at 0 it still keeps track, so you can turn it up while a key is down.

On the piano each hand reaches an octave with up to five fingers. On the guitar it looks for free strings, reach and four fingers, or a finger laid across. If no hand could play it, it still plays the notes you wrote.

## The measurements

The starts of notes follow curves measured from recordings of single notes in the Philharmonia's sample library: violin, viola, cello, double bass, saxophone, oboe, French horn, flute, clarinet and guitar, soft and loud. Measured on 19 December 2026 from 2,399 notes and tried on 610 others:

| The curve used | Average error in level over the first 350 ms |
| --- | ---: |
| One curve for everything | 0.178 |
| One for each instrument, soft and loud | 0.130 |

This says how well the curves describe the recordings. It does not say how real the engine sounds. The 610 may include the same players as the 2,399.

[fit_gestures.py](../tools/model_lab/fit_gestures.py) makes `GestureFit.h` again. It needs the recordings, which are not in the project, and Python with NumPy and SoundFile. It was not run for this guide.

```sh
python tools/model_lab/fit_gestures.py ~/Library/Caches/Stellate/Philharmonia > /tmp/GestureFit.h
cmp /tmp/GestureFit.h src/stellate88/GestureFit.h
```

## What it leaves out

- It knows what has been played and not what comes next, so it cannot shape a phrase toward its end.
- Piano fingering is a set of rules, not learned from players.
- An organ's sag counts keys held, up to six, and not the pipes.
- The sounds of contact are made, not recorded.
- Drums have their own way of doing this.

## Check it

```sh
node tests/performer.test.mjs
node tests/string-contact.test.mjs
c++ -std=c++17 -O1 -Isrc -Isrc/stellate88 tests/performer-state.cpp -o build/performer-state && build/performer-state
```

The first plays ten sounds and checks sharing, finger release and recovery after 36 keys at once. It takes about half a minute. The second checks strings, damping and pickups. The third checks strokes, breath and reset at three sample rates.
