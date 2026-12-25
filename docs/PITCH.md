# Putting a performance in tune

Two tools share one ear.

- **PITCH FIX** is an effect. It listens to a voice or one instrument as it plays and moves it to the nearest right note, at once. Slow, nobody notices. At once, it is the hard, stepped sound of a robot.
- **Sung notes** is an editor. It finds the notes in a recording, draws each on the piano grid, and lets you move them by hand like any other notes. The recording is never changed.

Both are for one note at a time: a voice, a flute, a bass, a cello line. A chord is refused with a sentence that says so. Taking a chord apart is a later step and nothing here claims it.

`sungFind` answers with `chords`, 0 to 1. Over .5 is where a page should refuse it. In 68 recordings of single notes, one was over. In 100 of real chords, nine were under. A bare fifth or octave can pass as one low note. Notes that ring over each other for a second count as a chord, and a short overlap does not. The effect cannot ask: it moves a chord as one sound where it repeats, and leaves the rest as it came.

## The ear (`Pitch.h`, `Pitch.cpp`)

It answers, every 5 ms or so: the frequency, how sure it is, and whether there is a pitch at all. Range 50 to 1,600 Hz. It must not jump an octave on a breathy or creaky voice, must call S, T, breath and room noise unpitched, and must be within 3 cents on a steady tone at any level down to -50 dBFS.

There are two readers of the same frames. The live one decides now, for the effect. The other sees the whole recording and picks the best path through it (Viterbi), for the editor.

## PITCH FIX, the effect

It goes on a track, a send or a rack like any other insert, and a rack module comes with it.

| Setting | What it does |
| --- | --- |
| KEY, SCALE | the notes allowed: the song's key by itself, or one you choose, or all twelve. The song's tuning is respected |
| FOLLOW | instead of a scale, the notes played on another track |
| SPEED | how fast a note is pulled in, 0 to 400 ms. 0 is the robot |
| AMOUNT (Strength on its face) | how far: all the way, or part of it |
| EASE | leaves long notes more of their own movement. The middle of the note is still brought to pitch |
| FORMANT | moves the size of the throat, apart from the pitch, 12 semitones either way. 0 keeps the singer the singer |
| SINGING NOW | for singing through it. OFF is for a recording. HIGH, MIDDLE and LOW VOICE say how low the voice goes |
| MIX | dry against fixed, lined up in time |

Its words, presets and picture are in `ui/spl/effects/pitch/pitch-fix.spl`, and its face is the shared one. The engine reports the note it heard and the note it gave (`src/stellate88/Taps.h`, the fifth kind), and the face says Live only where the engine does.

| SINGING NOW | Lowest note | Late by |
| --- | --- | --- |
| OFF | 50 Hz | 55 ms |
| HIGH VOICE | 160 Hz | 6.4 ms |
| MIDDLE VOICE | 100 Hz | 10.1 ms |
| LOW VOICE | 70 Hz | 14.4 ms |

A live voice is late by one period of its lowest note and no more. OFF uses the longer wait to look ahead: a jump or a gap of up to 15 ms is taken for a flaw in the voice and passed over. Changing SINGING NOW is silent for 10 ms.

It reports its delay to the mixer, so the track stays in time. What is unpitched passes as it came. In tune already and with nothing to move, it does not colour the sound. No allocation, lock or file on the audio thread. It must not click when a note, a setting or voicing changes.

## Sung notes, the editor

### What is kept

A clip gets one more field, `sung`, and the take is never touched:

    sung: { v: 1, notes: [ { a, b, was, to, drift, vib, bend, gain, throat, start, end } ] }

| Field | Meaning |
| --- | --- |
| `a`, `b` | the note's first frame in the take, and the frame after its last |
| `was` | its middle pitch as sung, in semitones (60 is C4, fractions allowed) |
| `to` | the pitch it should have. Left out: as sung |
| `drift` | 0 to 100: how much of its slow wander stays. 100: as sung |
| `vib` | 0 to 200: how much of its vibrato stays. 100: as sung |
| `bend` | 0 to 100: how much of its slide in from the note before stays. 100: as sung |
| `gain` | dB, -60 to 24 |
| `throat` | semitones, -12 to 12 |
| `start`, `end` | where it begins and ends instead, in frames of the take. Left out: `a` and `b` |

A note that says nothing past `was` sounds bit for bit as it did, and so does everything between notes. The measured curve of pitch is not in the song: it is found again from the take, and cached by the take's checksum.

### How it is heard

A note reaches 2 ms past its ends, to blend with a neighbour that was fixed too. In the plug-in the listening and the making are done on a thread of their own, and an offline render waits for them.

The engine makes a second take of the same length from the take and `sung`, away from the audio thread, and the clip plays that one. Its parts with no edited note are the first take's own parts, shared. When one note is changed, only the parts under it are made again. Everything that plays clips (warp, loops, comps, fades, export, the plug-ins) works as it did. While the new take is being made the last one goes on playing.

Voiced sound is moved a period at a time, at the periods the ear found (so the throat stays where it is), and unvoiced sound is only moved in time.

### The commands

All take a track and a clip; `notes` is a list of numbers, `all`, or what is chosen. All can be undone in one step.

| Command | Does |
| --- | --- |
| `sung.find` | listens, and writes the notes |
| `sung.snap` | to the key, the scale or the nearest semitone; `amount` 0 to 100, and `drift` with it |
| `sung.move` | by semitones or cents, or to a pitch |
| `sung.set` | `drift`, `vib`, `bend`, `gain`, `throat` |
| `sung.time` | start and end; `sung.quantise` to the grid by an amount |
| `sung.split`, `sung.join`, `sung.remove` | put right what the ear got wrong. Removing a note leaves its sound as sung |
| `sung.reset` | as sung, for some notes or all |
| `sung.notes` | writes them as ordinary notes on a new or named track, with loudness as velocity |
| `sung.match` | moves them to the notes of another track |
| `sung.harmony` | a new audio track with the same clip moved by a scale step, for backing voices |

### On the screen

An audio clip opens in the same note editor as every other part: the same piano keys, the same grid, the same tools and keys, snap to normal and leave the same way. What differs is the note. It is a blob as thick as the sound is loud, with its pitch drawn through it as a line, so you see where it wavers. A thin outline shows where it was sung if it was moved. How far it is out of tune is said in words on the note being touched ("A3, 23 cents low"), not only by colour.

- Drag up or down: a semitone at a time in the scale, free with Alt. The note sounds as it is dragged.
- Drag an edge or sideways: its time.
- Double click: to the nearest right note.
- **Tune** at the top: one slider from as sung to exact, for what is chosen or for everything, and beside it **Vibrato**, **Drift**, **Throat**. No panel at the bottom.
- Everything can be done by the keyboard and is read out by a screen reader.
- On a phone: the same, with one finger to drag a note and two to move and zoom.

## Checked by

Made voices, whose truth is known: glides, vibrato, creak, noise, octave traps, S and T between vowels, at 44.1, 48 and 96 kHz. For each: the ear's error in cents, its wrong octaves, its false voicing. For the fix: the pitch that comes out against the pitch asked for, the formants before and after, clicks, the unedited parts bit for bit, a block of 1 to 4096 frames giving the same sound, and the time a block takes.
