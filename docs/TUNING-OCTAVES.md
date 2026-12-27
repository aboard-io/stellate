# An octave that is not twelve keys

A tuning can have any number of notes before it repeats: 5 (slendro), 13 (thirteen steps of a twelfth), 19, 31, 53. With no
keyboard map each key plays the next note, so the octave above C4 is 31 keys up in 31 equal, not 12. Everything that adds 12 for
an octave, or takes a note modulo 12 for its name, is wrong there. This is the list of those places, what goes wrong, what was
decided, and what still counts in twelve on purpose.

## What counts twelve

### The engine (src/stellate88)

| Where | What it does | In 31 equal |
|---|---|---|
| Mangles.cpp `Scale` (degOf, note, in, snap, shift) | scale degrees, SNAP, DEG, HARMONY, ACID, THEME | the scale starts again a third up, and most keys are "in" it |
| Mangles.cpp near6, nearPc, rootNear | the nearest key with a chord's root | a root in no octave at all |
| Mangles.cpp chordShift, followNote, followTrack, unfollowTrack, rootDegree | a track follows the chords | moved by the wrong distance |
| Mangles.cpp chordVoicing | PROGRESSION: close, spread, bass, pedal, doubled root | clusters, a bass a third below |
| Mangles.cpp progression, acid, theme, OCTAVE, DEVELOP's OCTAVES, PEDAL and ARP words, chance octave, arpTick | "+ 12" for an octave, "+ 7" for a fifth | a third, a tone and a bit |
| Mangles.cpp NO_TONE, NI_ROOT | a USER mangle's chord tone and root | as above |
| Mangles.cpp lowestOf, turned, turnChord, buildBar's root test | C/E and other turned chords | the wrong note is moved |
| Chords.cpp notePc, degreeRoot, chordFromJson, spellChord; Harmony.cpp nameChord, romanChord | chords read as half steps | a triad is a cluster |
| Song3.cpp chordAt | the key's own chord when none is written | the same |
| Model.cpp lifeInto | a LIFE sub's keys, those in the scale | the wrong keys |
| Commands.cpp spell, noteEval | what the page asks to be spelt | the same |
| Process.cpp songCtx, Sequencer.cpp e.chord, Synth.cpp and Micro.cpp setScale, FxPack.cpp scaleMask | twelve bits: which half steps the scale and the chord have, for effects and programs | see "What stays in twelve" |
| SingerTrack.cpp harmonies, Speech.cpp harmonies and snap | a pitch in half steps, after the tuning | right as it is: they work on pitches, not keys |

### The page (ui)

| Where | What it does | In 31 equal |
|---|---|---|
| model.js noteName, inScale, snapToScale, chordOf | names, the scale's rows, snapping, stamped chords | C# for a key 39 cents above C; stamps are clusters |
| model.js notePc, degreeRoot, chordPcs, chordKeys, spellChord | the twin of Chords.cpp | the same as the engine's |
| os/music/theory.js noteName, voice leading, voicings, lattice, inversions | the harmony room | chords in the wrong keys |
| os/doc/lock.js | the scale and chord lock's lines, chord-tone names | the lines are in the wrong rows |
| os/app/notes.js | transpose with snap, chord stamps, highlights, octave commands | moved by twelve keys, not an octave |
| daw-notes.js, daw-note-place.js, daw-note-menu.js, daw-note-space.js | the note grid: black rows, the line under each C, names, drag by an octave, the rows it opens on | black and white rows where there are none; an octave drag lands on a third |
| kit/keybed.js, daw-playing.js, daw-note-record.js | keys on the screen, an octave up and down | the shift is not an octave |
| os/doc/sub-life.js | the twin of lifeInto | the same |
| os/music/scales.js | reading a scale | reads half steps, which is right: see the design |
| os/app/chords.js `chord.root`, `prog.transpose`; theory.js rootNames | twelve roots to choose from | the roots between them cannot be chosen |
| music-labels.js microtonalLabel | a key's name in a tuning, the nearest half step and its cents | right, but C half sharp is better than C# -61c |
| os/app/melody.js, rooms.js (ear and bass lessons), karaoke.js; os/doc/musicxml.js, note-score.js, score-marks.js | lessons and printed music, written for twelve | see "What stays in twelve" |

## The design

**One number, and one place that knows it.** `S88Octave.of(song, track)` (ui/os/music/octave.js) on the page and `KeyOctave` (Model.h) in the
engine say how the keys are laid out. They are twins, and tests/tuning-octaves.test.mjs holds one to the other.

- `per`: keys to the octave. The tuning's own repeat when that is an octave, or a twelfth, or anything from about a half
  octave up. A tuning that repeats sooner (one step of 88 cents) takes the number of keys nearest an octave.
- `key`: the song's key, as a key: the class of notes, modulo `per`, where 60 is always C4.
- `steps`: the scale, in keys over that key.

**The song's own words do not change.** The key is still one of twelve names, a scale is still half steps ("0 2 4 5 7 9 11", and
now "0 1.5 3.5 5 7 8.5 10.5" where a note lies between), and a chord is still `{ deg: 'ii', q: 'M7' }`. They are names of
sounds. What changes is which key each is on, and that is worked out when the song is read, not when it plays.

**From a name to a key.** In an equal tuning whose fifths make a major third (17, 19, 24, 29, 31, 36, 41, 43, 48, 50, 53, 55) notes
are spelt as they are written, by fifths: C# and Db are two keys of 31, the seventh of G7 is F, the fifth of an augmented C is
G#. In every other tuning a note goes to the key that sounds nearest to it. So a chord is as good as the tuning lets it be:
in 13 steps of a twelfth there is no fifth, and C is the closest three notes there are.

**Between two names.** A root or a bass may have `^` or `v` after it, a key of the tuning up or down: `C^` is C half sharp in 31
and 24 equal, and `C^m7` is a chord on it. In twelve they do nothing.

**At twelve nothing changes.** `per` is 12, every sum is what it was, and tools/engine-same.mjs holds renders to the last sample.
Tunings of twelve notes (Werckmeister, a maqam on twelve keys) are among these: their keys are the same keys.

**A track with a tuning of its own** has its own octave. Its notes, its scale rows, its arpeggios' octaves are its own keys. The
song's chords and scale are brought to it by ear: each note goes to the track's key that sounds nearest. So a bass in twelve
under a lead in 31 plays the same C minor.

**Notes already written** are keys, and stay on their keys when the tuning changes: that is what a key is. A tune written in
twelve and then heard in 31 is squeezed into a smaller range, so the tuning room offers to bring it over: *Move the notes to
the nearest pitches* (`tuning.carry`). Notes of the scale go to its notes, the others by their spelling, and one that would be
off the keyboard comes in by octaves. *Back to twelve keys* moves each to the nearest half step again. Both are one step to undo.

**The keyboard is 128 keys.** In 31 equal that is a little over four octaves, C2 to E6; in 53, two and a half. A track's octave
knob (COARSE in a sound) reaches the rest.

## What stays in twelve, and why

- The twelve bits of the scale and the chord that effects and programs see (a harmoniser, a tuned resonator, the rack's
  QUANTISER). They choose among half steps of pitch, so a chord of 31 is given to them as its nearest half steps.
- MIDI in and out, and MIDI files: a key is sent as its number. A synth on the other end needs the same tuning. Exporting the
  keyboard map (Song > Tuning) gives it one.
- Drums. A pad is not a pitch.
- The written page (notation, MusicXML), the reading and ear lessons, and karaoke. Staves have seven places and five signs.
  The score shows a note at the nearest written pitch.
- A drawn fretboard is twelve frets to the octave: that is the instrument. Its strings play the tuning's keys.
