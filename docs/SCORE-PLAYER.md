# The score player

Stellate 88, December 2026

A printed score leaves much to its players: who comes forward, how a phrase rises and falls, where it is given time. The library's scores used to be played exactly as counted, nearly every note as loud as the next. A song read from a score now says where its phrases are and who has the tune, and the engine plays them. The code is `src/stellate88/ScorePlayer.h`.

## From the print

`ui/os/doc/musicxml.js` is the only reader of MusicXML, for a file dropped on the page and for `tools/import_midi.mjs`. What the signs mean is in `ui/os/doc/score-marks.js`. It reads slurs, dots, tenuto, accents, `fz` and its relatives, dynamics, hairpins and their words, turns, trills, mordents, tremolos, rolled chords, grace notes, ties, `rit.` and fermatas, and repeats. A note printed hidden, there to hang a turn on, is not struck.

- **Voices.** A tie or a slur belongs to its voice, and goes with it from one staff to the other. A chord is one stroke.
- **Repeats.** Marks, hairpins and tempo words hold along the bars as they are played. What the first ending says does not reach the second, and a repeat starts as it did the first time.
- **Grace notes** go before the beat. At the start of a bar they take at most half their note.
- **A file with its own numbers** for how loud most notes are is a performance. It is left as it is.

A song opened in the page and one of the library's scores are made by the same code, `X.joins` and `X.play` in `score-marks.js`.

`pizz.`, `arco`, `con sord.` and `senza sord.` are read for each part, along the bars as they are played, in the usual Italian, French and German, or from what the file tells a machine. A movement begins with the bow and no mute. A page written from a song says them again.

## How a note is joined to the last

A note's `j` says what a bow does. It is written only for bowed parts, and only where the notes alone would not show it.

| `j` | Meaning |
| --- | --- |
| 0 | As it lies: notes that touch are one stroke |
| 1 | Under the slur, though they do not touch or are the same note |
| 2 | A stroke of its own, though they touch |
| 3 | A stroke of its own, lifted: a dot |

Two more are added to that number, and a section of strings heeds them too.

| Added | Meaning |
| --- | --- |
| 4 | `pizz.`: the finger plucks the string |
| 8 | `con sord.`: the mute is on the bridge |

A plucked note is played by the same instrument, through the same body, on the plucked string that was fitted to Iowa's recordings (`docs/BOWED-STRINGS.md`), with one player for a solo part. It is under no slur, a dot takes nothing off it, and it rings a while past its written end. On a MONO track each is plucked afresh, however they overlap. A part that plays into another track is plucked on that track's instrument. A sound that is not bowed strings keeps the marks and plays as it is. The mute takes away the top and a few decibels (`src/stellate88/BridgeMute.h`). It is drawn from how a weight acts on a bridge, as there were no recordings to fit it to. Both are what is written, so they sound at any amount of SCORE PLAYER. A key played by hand has the bow and no mute.

## What the player adds

A song's `play` holds `amount`, `phrases`, `tune` and `loud`. The place in every list is in sixteenths from the start.

- **The tune.** The part that has it comes forward and the others go under. It changes hands over a beat.
- **Phrases.** Each rises to its highest place and falls. The answer is a little louder than the question.
- **Time.** All the players wait together at a phrase's end, a third to a half of a sixteenth, and longer at the last one. Phrases less than half a bar apart wait less.
- **Long notes.** They follow the phrase while they are held. On the tune the hand rocks wider and sooner, and the bow is nearer the bridge.
- **An even hand.** The wood makes some notes jump out by up to 11 dB. The player leans less on those and more on the dull ones, on the violin, viola and cello. From one key to the next the violin now moves by half a decibel, where it moved by two.
- **Room for the others.** The viola and cello lean in by 2 to 3 dB, the parts under a tune go back half as far as they did, and a long note gives way by up to 2.5 dB once it is there, unless it is to grow.
- **Printed hairpins** on a held note are in `loud`. They are the print's, so they sound at any amount.

- **The end of a note.** The bow is lifted while it moves, so the string rings on and dies away.

SCORE PLAYER (`song.player`) turns it from 0 to 100. It stands at 50. At 0 the notes are played exactly as written, and a bow ends its notes as it does in a song that is no score.

The wait is part of the song's tempo map (`TempoMap::breathe` in `src/stellate88/Tempo.h`, `M.tempoMap` in `ui/model.js`). So the drums, the recordings, the MIDI clock, the video and an export all keep the same time as the players. Under a host's clock, or a MIDI clock from outside, nobody waits.

An effect whose time is a part of a beat is the exception. It is told the tempo as written, without the breaths and the swell (`Engine::writtenTempo`, `bpmSong`, which is every effect's `clk.bpm`), because a delay line read at a moving place bends the pitch of what is in it: until 26 December 2026 a ping-pong bent by up to 170 cents at each of the phrase ends of Greensleeves. When the written tempo changes, the echo's read head stays where it is and a second one fades in at the new place (`TempoStand` in `src/stellate88/Tempo.h`). Only TAPE ECHO glides. The place in the song (`clk.pos16`, `inc16`) is still the players' own, so gates, choppers and synced LFOs stay with the beat that is heard. `tests/echo-time.test.mjs` holds all of this.

Every pass of a song that goes round is played alike.

The amounts are in steps of velocity, and a bowed string gives a sixth of a decibel for each. Other instruments give more, so they are asked for half as many steps.

## Changing the song

The lines go with the music. Move, copy, cut or resize a section and its phrases, tune, swells and tempo go with it, in the same step of undo. Move or remove a track and the tune and the swells follow it. Bars that are new hold what was before them. This is a rule on every change to a song, in `ui/os/doc/score-follow.js`.

## Checks

`node tools/test.mjs "/^form:/"` moves sections and tracks of a score.

`node tests/score-player.test.mjs` plays short lines on the violin, and `node tests/bow-hands.test.mjs` plucks and mutes them. `tests/s88pizz.cpp` has the plucked notes and the waits between threads, songs, tracks and clocks, and is run under the address and the thread sanitizers as well. `tests/s88tempo.cpp` has the waits, to the sample, and `tests/export.test.mjs` a score cut in two. `node tests/score-read.test.mjs` and `node tests/note-files.test.mjs` read small files. `node tests/scores.test.mjs` runs every score.
