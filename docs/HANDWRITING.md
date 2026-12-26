# Handwriting

One room, two things to do with chalk. **Sheet** is a musical sketchpad: draw whole tracks and drum lines on ruled paper that
knows the harmony. **Board** is the blackboard whose sound is the chalk itself; it is the second half of this page.

## The sheet: what was decided

"Let me scribble whole tracks and drum lines. Let it be very layered, I can see everything transparent on top of everything
else. The combination of paper with chordal and scale locking is phenomenal."

Three visions were written apart and then compared. All three wanted clear sheets over one song, a tray of chalks that are
tracks, ruled lines that are the lock, rolls from a scribble, and a drawing that stays after it is saved. Where they differed is
said below.

**What it is.** A stack of clear sheets, one for each track. Time runs across, in the song's own bars. A chalk is a track: its
colour, its name, its sound. The chalk in hand is at full strength and brings its own ruling over the whole height (pitch lines,
or the lines of a kit); the others lie under it, seen through, and the rest of the song is behind them all, very faint.

**The gestures.** The tray chooses the intention; the hand supplies the detail.

| Chalk | On a pitched track | On drums |
| --- | --- | --- |
| Line | A tune. Its rise is pitch, its thickness loudness. A tap is a dot | A tick is a hit, a longer tick a louder one. A long line is a row of hits, and a slanting one a fill |
| Dots | Taps are short notes. Drag, and the chalk skips along the line in time | The same as a line |
| Shade | A held chord, which swells with the hand | A soft roll |
| Scribble | Each turn of the hand is a note: a tremolo, a trill, a run | Each turn is a stroke: a roll |
| Rubber | Rubs out what is under it. What is left on either side stays | |
| Select | Takes hold of marks: move, copy, stretch, invert, reverse, straighten. With none chosen it is all of this chalk's | |

- **Slides or Keys** is the chalk's own. A violin slides: one line is one bowed note, bent as it is drawn. A piano has keys: each
  ruled line that is crossed is a new note, and a wobble on one line is not. The chalk starts as its instrument would.
- **The ruled lines are the lock.** Free; the song's key; the chord of the moment, whose lines are cut at each change of harmony
  and go on at the next chord's notes; pure ratios over the key; and every scale and tuning of the theory shelf. **Pull** says how strongly a line is
  drawn to them. It is a smooth staircase, so a glide is still a glide, and a quick tremble (vibrato) is left alone. The lock is
  the track's and not the mark's: change it and what is drawn settles on the new lines. The note editor uses the same one.
- **Time has its own**: a grid, and how strongly the starts of notes are drawn to it.
- A line held across a change of chord goes to the nearest note of the new one. (One of the three would have held it and offered the other as a
  choice. Under a lock called Chords a line that leaves the chord is a fault, and the way to hold it is the key.)
- **Straighten** eases marks to the lines and the grid by an amount. It is kept beside the mark, always worked out from the hand
  as it was drawn, and never touches loudness, vibrato or how dense a roll is. One Undo.

**One calculation.** The notes are a function of the marks, the lock, the chords and the tempo (`ui/os/doc/chalk.js`). The
picture, the preview and the saved clips all come from it, so they cannot differ. While the room is open the engine plays the song as it
would be if everything were saved.

**Save to grid** writes ordinary notes in ordinary clips, where they were drawn: other parts that share a pattern keep theirs. The notes that came from the
sheet are marked, so saving again replaces them and no others. The drawing stays with its track, and the clip opens it again.

**The drums of the others** lie as a small strip at the foot of the sheet while a pitched chalk is in hand, and have the whole sheet
when theirs is. (One of the three wanted the strip always to be drawn on. A finger needs 44 px and a kit has eight lines.)

**Left out.** Handwriting recognition, making new tunings here, automatic accompaniment, turning Board writing into tunes, and a lock
for each mark. One of the three would have kept each mark by the number of its line, so that a new scale carries it by degrees. Here
the mark keeps the height at which it was drawn and goes to the nearest line, so the picture never jumps.

| File | What it has |
| --- | --- |
| `ui/os/doc/lock.js` | The lock: which lines there are at a step, what a pitch and a time are drawn to, and how a line is written as a key and a bend |
| `ui/os/doc/chalk.js` | The marks: how they are thinned and kept, the notes they are, rubbing, changing, and writing them in clips |
| `ui/os/app/lock.js`, `ui/os/app/chalk.js` | The commands: `track.lock`, and `chalk.new`, `draw`, `rub`, `remove`, `change`, `straighten`, `set`, `save` |
| `ui/lock-pick.js` | The lock as a page shows it, for the sheet and for the note editor |
| `ui/handwriting-sheet.js`, `ui/handwriting-room.js`, `ui/handwriting-art.js` | The sheet, the switch between the two halves, and the chalk |
| `tests/commands/chalk.js`, `tests/browser/chalk.mjs` | Marks to notes, locks, straightening, saving; and the room by finger and by mouse |

**What it costs.** A mark is kept as the few points that draw the same line: about 300 bytes for a phrase, 30 for a hit. A chalk holds
1200 marks and 12000 points. Nothing of it is sent to the engine, which gets notes.

**The lock in the note editor.** It was on the machine's Notes page, as a button for `track.snap` and a list of rows (all, scale, chord,
in use). When those screens were taken out the commands stayed, but nothing on the page set them: only a dragged note went to the key, and a new
one did not. The editor now has **Lines**, the same button as the sheet. A note that is written, painted or moved goes to the nearest line, by any
strength over 0, because a note has one key; a line between two keys gives the key a bend. **View** can show only the rows with lines.
Hold Command (or Ctrl) while moving and neither the lock nor the grid holds the note.

**Looked at and listened to.** Pictures at both sizes were reviewed by somebody who had not made them. From that came the thin line of the whole song
at the top, chord tones by their own letters (D sharp over B), drum names in the margin of a phone, fainter pitched chalk behind the drums, and
buttons that are off until something is chosen. Eight bars of violin, pad, bass and drums were drawn by a script and rendered beside the same notes on
a plain grid, and heard three times without being told which was which. The first time the drawn one was "out of time": hits just before a beat were
written on the step before, and the engine moves a note no more than half a step, so they came 64 ms early. They are now written on the nearest step.
The second time a line tugged the wrong way before it left a note, and the roll was "a motor": the tremble of the hand is now told from the start of a
move, and a scribble plays no more than 25 strokes in a second. The third time the drawn one came first of the three, "alive", the straightened one
second, and the plain grid last, "stiff".

**Weak.** A swell is not heard while the hand is drawing it, only when it plays: the engine takes a live note's loudness once. While the song
plays, a line under the hand is heard in steps. The sound of a chalk is changed on its track, not here. The sheet ends where the song does.
A real pen and a real phone have not been tried.

# The board

A blackboard at `#lab:handwriting/in`. Write on it and it sounds as chalk does: a scrape, a tap, a squeal. Lift the chalk
and it writes the same again, in time. The writing is part of the song, so it plays with the room shut and in an export.

| File | What it has |
| --- | --- |
| `ui/spl/sketches/handwriting.spl` | The sound, as an effect in SPL that needs no input |
| `ui/os/app/handwriting.js` | The board as the song keeps it, and the `hand.` commands |
| `ui/handwriting.js`, `ui/handwriting-art.js`, `ui/handwriting.css` | The room |
| `tools/spl_sketches.mjs` | Compiles the SPL to `ui/os/app/sketches.js`, as part of `npm run spl:index` |

There is no new C++. What SPL lacked was a way to read something drawn, and the engine already had it (`TREAD`, a table of
the program). `drawing HAND = 4` and `drawn(HAND, line, turns)` now say it in any effect.

## How it works

**What is kept.** A stroke is a list of points: across, down, pressure, and the time in milliseconds since the chalk first
touched. A board is 60 cm wide on every screen. The strokes are kept in the song beside the program, and from them the
command makes four lines of a table: whether the chalk is down and how hard, how fast it goes, where it is across the board,
and how far it stands from the nearest sixteenth. The engine reads the lines by the song's own beat. So the replay does
not depend on the rate of the screen or of the audio.

**The length.** The writing is stretched to the nearest of 1, 2, 4, 8, 16 or 32 beats. **Length** takes any number to 32.
Rests longer than 0.6 s are cut to that. **Ruler** draws the start of each stroke to the sixteenths, and moves the picture too.

**The sound.** One law makes the dots, the scrape and the squeal. The stick holds, bends and slips:

- *Contact.* With the chalk at a steep angle it hops. A hop has a length on the board, so a faster line has more dots in a
  second and the same number in a centimetre. **Dots** gives the hop a length in time instead: 2, 3, 4, 6 or 8 in a beat.
- *Scrape.* While it touches, grains of the board catch it at a rate that follows the speed. Pressure makes it louder and darker.
- *Squeal.* Friction that falls as the speed rises feeds the bending of the stick, until it sings. Chalk sings between about
  20 and 45 cm/s, a marker on glass to about 60, and a pencil never.
- *Board.* Slate, paper and glass are three sets of resonances. **Board size** moves them all.

**The squeal is held down.** At its starting value the loudest partial of the squeal is 14 dB or more under what it can be, and
the whole goes through a soft limit.

**The hand.** While somebody writes, the room moves five knobs of the running effect directly (the last five: ONWARD, LIVE, PEN,
PACE, PLACE), and they are not written to the song. A pen tells its pressure. For a finger or a mouse, slow counts as heavy, and
so does a finger that lies flat. The first stroke of a new board sounds before the song has the board: it is held up as a preview.

**Out of it.** The sound is a track, so it is mixed, sent and exported as one. `hand.notes` writes the landings to a pad of a
drum track, each as early or late as it was. `hand.lane` writes height, pressure, speed or place as an automation lane that
goes round in the board's own length. Every knob is an insert's knob, with a lane and MIDI like any other.

**When there is nothing to do** it is off: a wiped board switches its insert off, and a stopped song is silent unless the
room is open and going round.

## Measured

In `tests/handwriting.test.mjs`, on the engine that ships, at 48 kHz:

| What | Result |
| --- | --- |
| Peaks of the presets chalk, shaker, tops, dotted, bird | -8.6, -8.0, -7.8, -2.4, -14.4 dB |
| The same board in two new engines | the same to -180 dB |
| Dots four to a beat, 16 drawn | 15 heard apart, none more than 0.05 ms from its sixteenth |
| Loudest partial of the squeal at 0, 45 (as it starts) and 100 | -31, -29, -15 dB |
| Everything at its loudest | peaks at -0.7 dB |
| From a command that presses the pen to sound | 2.7 ms inside the engine |
| At 44.1 and 96 kHz against 48 | 0.11 and -0.34 dB |
| Cost by the effect compiler's own count | 981 of 1536 |

On a shared cloud machine one board took about 4 % of one core (11.6 % of a core with it, 7.9 % without). This is a rough
figure from a busy machine, not a result.

The browser test writes at 390 and 1280 px. It hears the first stroke while it is made, hears it go round, hears it rest, turns the
angle, sends the hits, writes on a second board, takes a preset, writes by keyboard and shuts the room.

## Weak

- The squeal is one bending of the stick with two overtones. Real chalk jumps between several, and changes as it wears.
- Pressure from a mouse or a finger is a guess from the speed and the size of the touch.
- The writing is read from a table of 1024 places a turn, or 2048 for writing longer than 4 s. In 32 beats at 120 bpm that is one
  in 8 ms, so a very quick flick is rounded.
- A stroke of any length is stretched by up to 1.41 to fit whole beats, and its sound follows the new speed. Very slow writing may
  begin to squeal, or stop.
- A new stroke on a board that is playing starts the effect afresh. A small click is possible.
- The first round after a song is loaded can differ slightly from the next ones: the knobs glide to their places in the first 0.2 s.
- A program's drawing is kept as numbers in the song. One word adds about 40 KB to its file.

## Not tested

- A real pen with pressure, a real phone or its speaker. The browser test uses a mouse with a phone's screen size.
- Safari and Firefox. The latency from finger to ear on a real device.
- Whether it sounds like chalk to someone who has not been told. It was judged by its measurements and its spectrum, not by ear.
- The plug-in builds, and the processor time on a quiet machine or a phone.
