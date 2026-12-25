# Handwriting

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
