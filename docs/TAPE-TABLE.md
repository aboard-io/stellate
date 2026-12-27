# The Tape Table

A loop of tape that runs over bark, stone and rust, is knocked by marbles and hammers, with four heads on it, in a studio with a ceiling. It wears a little
every lap. The path of the tape is the length of the loop, up to an hour of it, and one zoom goes from the bark to the whole.

It stands in the [Room](ROOM.md) as a thing among the others: **Start from**, **Tape loops**, or `#room/bark`.

| Part | File |
| --- | --- |
| The tape, the heads, the wear | `src/stellate88/TapeTable.*` |
| What moves the tape: marbles, the wheel, the arm, the hammer, tape against tape, what hangs | `src/stellate88/TapeMotion.*` |
| As one of the things on [the Table](TABLE.md): strings to it and from it, the wind and the knocks | `src/stellate88/TapeWind.h`, `src/stellate88/table/Tape.h`, `ui/table/things/tape/` |
| The air round it: loudspeakers and microphones | `src/stellate88/TapeAir.*`, `ui/os/app/tape-air.js` |
| Broken heads and bias | `src/stellate88/TapeHeads.*`, drawn by `ui/os/core/tape-heads.js` |
| The tape kept with the song | `src/stellate88/StudioTape.cpp` |
| The commands, the starting tables, the chords and drones to put on it | `ui/os/app/tape-table.js` |
| Where the tape goes, and more of it (`stretch`, `zigzag`) | `ui/os/core/tape-path.js` |
| Lengths in beats and bars, and what is kept to them | `ui/os/core/tape-time.js`, `ui/os/app/tape-sections.js` |
| What stands in the room, and the view of it | `ui/tape-room.js` |
| The studio round it, and its light | `ui/tape-studio.js` |
| What a television reads from it | `ui/videotape.js`, `ui/table/things/screen/` |
| The hand, and the settings under the picture | `ui/table/tape.js`, `ui/table/page.js`, `ui/tape-table.css` |
| A script | `ui/spl/examples/tape-table.spl` |
| Tests | `tests/s88tape.cpp`, `tests/s88tapeheads.cpp`, `tests/s88tapeair.cpp`, `tests/tape-heads.test.mjs`, `tests/commands/tape-table.js`, `tests/commands/tape-air.js`, `tests/browser/room-tape.mjs`, `tests/browser/room-film.mjs` |

## The loop

- **Length**: `cm`, the length of the path at true scale, one unit of the table to a centimetre. FREE, a lap is `cm / speed`. By
  BARS, the song's clock, it is rounded to whole beats (`pace`: how many centimetres go to a bar) and the tape runs a little faster or
  slower to fit. The path sets the length; `room.tape.bars` and `room.tape.secs` draw the table out or in until the path agrees.
- **Nothing stands in anything else**: posts, logs, heads and a magnet's whole swing. What is moved gives way: a post or a log
  to the nearest clear floor, a head or a magnet along the tape. With no room anywhere it stays where it was. `S88TapePath.clear`
  sees to it in one place (`S88Doc.rules`), for a hand, a value, a script or a song brought in.
- **The tape goes through nothing, itself least of all.** `way` keeps how it is threaded: every bend in its order, which side it takes
  and which layer it lies in where two stretches go round one thing. A thing dragged into the tape takes the tape with it, and what that
  meets as well. `S88TapePath` and `TapePath::make` find the same path: 400 random tables agree to 0.0001 cm.
- **More tape**: pull a post out, or `room.tape.more`, which folds it back and forth round new posts.
- **An hour at most** (`tapeSecsMost`): 686 m at 19.05 cm/s. The sound is kept in 16 bits, in parts of 65536 frames, 4.7 bytes a
  frame with the wear: 13.5 MB a minute, 400 MB for half an hour, 810 MB for the hour. The page asks for the memory before
  it records, and says so if the device will not give it. If it runs out on the way, what was recorded stays and the rest is blank.
- **A recorded loop whose length changes keeps its recording whole.** Longer, there is blank tape after it. Shorter, its end hangs
  unused, and is back when the loop is long enough again.
- **Recording** starts on the next bar, or at once when the song is stopped. It takes the whole song, a track or nothing
  (`room.tape.from`). `room.tape.chord` and `room.tape.drone` make a held sound off line and put it on. With
  `room.tape.arm` the song records the loop itself, each time it passes that bar.
- **The splice**: the end runs on into what came just before the start, with weights set by how alike the two are, so a held
  chord goes over it. `room.tape.cut` is 5 ms to 2 s.
- The tape goes round with the song stopped (`always`), and falls back into place when the song starts or is moved.
- **Hold** plays on and wears nothing. The logs and the magnets stand still too. **Start again** puts the recording back
  unworn. **Erase** wipes the tape and leaves it as worn as it is.

- **Run on** (`room.tape.later`) lets laps go by unheard, with their wear. With no head writing, the logs and magnets are stepped
  256 frames of tape at a time: twenty laps end as twenty laps waited for (0.4107 of the oxide left against 0.4108), and half an
  hour goes by in 7 seconds. With a record or an erase head on, every sample is worked out, eight times as fast as it sounds.

An export and the live sound come from the same code. Rendered in blocks of other sizes, they differ by -90 dB.

## In time

- **Two clocks** (`room.tape.lock`). BARS is the song's: the loop is so many sixteenths long and its place is worked out from the song's,
  so it cannot drift. FREE is its own. The page has it as one switch, **Clock: The song's, Its own**.
- **What gives way is the motor.** Another tempo keeps the path and every length in beats, and turns the tape faster or slower. When the
  song jumps, the tape goes to its new place at once. What bends the tape for a moment (slack, a hammer, a hand) is pulled back slowly, by 2 % at most.
- **A stretch** runs from one head or thing to the next. `room.tape.section from=h0 to=h1 value=12` makes it three beats: the head goes
  along the tape to there. Nothing is delayed: the length is the tape between them. `h0` is the first head and `t0` the first thing.
- **It is kept.** `after` and `gap` on a head, or on a thing that stands beside the tape, say what it is kept from and by how many
  sixteenths. When the loop's length changes, `S88TapeTime.keep` puts it where that length is now, and what is kept from it goes along. A
  head dragged by hand has its new length kept. With something in the way they all move along the tape together, as little as will do. If
  that will not do either, the head stays where it is and the page says that it does not fit.
- **Between two posts** the second is moved until the tape is that long. That is not kept: a post stays where it is put.
- **Any length**: thirds, dotted lengths, 7 sixteenths, 13 beats. Three beats and four beats from the same head come round together every twelve.
- **Snap** (`room.tape.grid`, a beat to begin with): a head dragged stops at whole beats, a post where the loop is a whole number of
  them. Shift lets it go anywhere. `room.tape.even` makes the loop whole bars.
- **What moves** keeps time as well (`room.tape.every`, `room.tape.rocks`): hammers, pinches, a lumpy wheel's strikes, a magnet's
  swing, a log's turns and the lean of the table.
- **A mark** is a flag beside the tape that does nothing. A length can be counted from it.
- Backwards, the lengths are the same and the order is the other way round.

An echo three beats long was 0 samples off after 30 laps, and 1 sample off after a change of tempo and a jump in the song
(`tests/s88tape.cpp`).

## What wears it

Each patch of tape has its own oxide, scuffing, weakness and dirt, left and right.

- **A log** takes oxide as Archard's law has it: by its press, its bark's height there, and how weak that patch is. Bark
  scuffs before it strips, so the top goes first. A log turns by its own motor (`spin`), so its ridges fall somewhere else each lap.
- **Lifted tape** loses its top by Wallace's spacing loss, e^(-kd): measured 1.25, 6.93 and 14.13 dB at 1, 5 and 10 kHz, where
  the law says 1.43, 7.17 and 14.33. A slower tape has shorter waves and loses more.
- **A magnet** on a string takes level where it swings near, and no oxide.

### Materials

Loss after eight laps under the same press, measured in `tests/s88tape.cpp`, low and high:

| Log | dB | What is its own |
| --- | --- | --- |
| PINE, BIRCH, OAK | -1.6 / -6.2, -0.2 / -2.3, -1.0 / -5.9 | Broad plates; smooth with sharp lines; close ridges |
| SANDPAPER | -2.0 / -13.6 | An even, fast loss, the top first |
| STONE | 0 / -0.2 | Not quite round, and dragged round by the tape: a slow wobble in pitch, almost no wear |
| GLASS | 0 / 0 | Sticks and slips: a squeal near 1150 Hz, by fits, louder near it |
| FELT | -0.1 / -4.4 | Drags, damps what moves the tape, and leaves fluff on it |
| IRON | -1.7 / -9.6 | Scrapes, and prints a little noise that stays at its place on the tape |
| TIN | -0.3 / -5.3 | Presses a ripple every 0.3 cm: a hum whose pitch follows the tape's speed |
| ICE | -0.4 / -7.4 | Melts, gets smoother, and wets the tape |
| HONEY | 0 / -0.5 | Holds the tape, then lets go: 0.20 to 2.35 of its speed |

## What moves it

A **MARBLE** rolls by its weight and momentum, off posts, logs, other marbles and the tape, which it pushes aside like a string.
A tilted table (`tilt`, `lean`), one whose tilt goes round (`rock`) or a hollow one (`dish`) keeps it going; on a flat one it comes to
rest. A **CAM** is a lumpy wheel, a **HAMMER** strikes, an **ARM** dances on its spring, a **ROLLER** sticks, and a **PINCH** crumples:
its creases are in the tape and click each lap. HAMMER and PINCH go in time with the song (`every`) or by their own seconds.

- **The engine moves them** and the picture draws what it says (`moves`, `knocks`). A roll follows from the table, where the marble was
  put and its flicks, each kept with the lap and place it came at (`room.tape.flick`), so it is the same each time, exported or live.
- **The loop closes**: each mover shifts the tape near itself, up to 150 cm away, by an amount that is drawn back to nothing. The motor
  holds the tape's mean place. What is held back lies slack before that place and runs through after it, so by BARS the tape is never
  early or late for good: after 20 laps it is on the song to the sample.
- **The speed is bounded**, and never jumps: a head reads at 0.015 to about 2.65 times the tape's own speed. A sticky roller or a pinch letting go can throw the tape back for a moment. Each head hears the pitch and the timing where it stands.
  Slack tape lifts off a head a little and loses its top. A LOSS head hears nothing of any of it.
- **Hold** puts all of it to rest.
- A knock still ringing when the song is saved is not kept, so the first second after opening can differ by that much.

## Tape against tape

Where two stretches meet (`rubs` in the path) both are held back, and they stick and slip by how hard they press: a chatter, and a squeal
when they press hard. Oxide against oxide wears most, back against back hardly: 0.73 and 0.97 of it left after eight laps. Each prints a
ghost of itself on the other, at -27 and -43 dB.

## From the ceiling

A **HOOK** and a **PULLEY** hang from the rails, 20 to 225 cm up. A **WEIGHT** hangs in the tape, no higher than the tape would run without it.
A POST can be 120 cm tall. A thing's `z` is the height of the tape there. The straights between are linear in height and sag as a
parabola, so the length of the loop counts them. Tape can go over other tape without touching it. Nothing goes over what hangs, as its rod goes to the ceiling.

- **Tension**: 30 g with no weight, and more with one (`S88TapePath.pull`). A tight loop sags and sways less, and is sooner pulled off a sticky roller.
- **Sway**: each free length swings as a string of its length and tension would, in the air of the room and when the tape is knocked.
  A hung loop of 571 cm goes by at 0.997 to 1.001 of its speed, and at 0.998 to 1.000 with a weight in it.

## Backwards

`room.tape.back` turns the tape about. The motor slows it through nothing and up again, so the pitch falls and rises.

- **Bars**: it comes up to speed just so quickly that a beat of the recording falls on a beat of the song. Turned forwards again, too.
- **What goes by the way it runs**: the order of the heads, the side slack gathers on, the way a record head lays its sound, and bark. Six laps of
  pine leave 0.95 of the oxide with the grain and 0.87 against it. Laps count up both ways. A magnet, a hammer and a log's motor keep their own time.
- **A take is always recorded forwards**, and turns about after if `back` is on.
- **A LOSS head** listens to the play head the tape passes before it, whichever way it runs, and is silent with nothing lost between them.
- **By hand** (`room.tape.pull`): press the tape and it stands still, drag it and it follows. `[` and `]` pull it 2 cm. It wears as it goes. A pull is
  not kept with the song as a flick is: what it leaves is the wear, and where the tape lies.

## The heads

| Head | What it does |
| --- | --- |
| PLAY | Hears the tape as it is where it stands. Moved by hand, it reads faster or slower on the way |
| RECORD | Writes what the tape records, and what the other heads play by `feed`, over what is there by `keep` |
| ERASE | Wipes the tape as it passes, by its level |
| LOSS | Plays only what was lost since the play head before it, 12 dB up |
| OFF | Off the tape |

### What is wrong with them

A head has a condition (`room.tape.headState`), which sets the faults (`room.tape.headSet`, kept in the head's `set`): worn, dirty, out of
line, magnetised, loose, cracked, a side gone, hum, sides that leak into each other. A record or an erase head has its bias, a constant field in its place,
an unsteady oscillator and drive. docs/TAPE-HEADS.md has the laws and what was measured.

- **A tilt is on the tape**: what a crooked head recorded has its highs back when a head as crooked plays it.
- **Oxide cakes on a head** that is dirty, from what the tape sheds, until it is cleaned (`room.tape.clean`).
- A head in good order costs nothing more than it did.

## The air

`air` in the table has up to four loudspeakers, which play what the heads hear, and two microphones, which hear them. Each has a
place in centimetres and a level, and a loudspeaker the way it faces. `room.air.speaker` and `room.air.mic` put one down, `Move`,
`Level` and `Take` after either name change it, and `room.air.speakerTurn` turns a loudspeaker. The page does not draw them.

- **A path** runs from each loudspeaker to each microphone. Distance is delay (343 m a second), level (one over the distance) and a
  loss of treble. A loudspeaker is quieter behind than in front.
- **Where it goes**: to a record head, to you by `room.air.hear`, and through `room.air.amp` straight back to the loudspeakers. That
  last way is the one that howls, at a note the distance sets.
- **It is held**: a limiter and a soft clip keep it in, the lows and any DC are cut, and a place that jumps is faded over.

## The room

The studio stands on bays of 120 cm fixed to the floor. A longer loop uncovers more bays, and the walls between the eye and the tape
sink away, so half an hour of tape has a hall. The ceiling's rails are always 240 cm up. `room.tape.light` is its light.

Centimetres, 0, 0 the middle. A thing is a POST, a log of one of eleven materials, a MAGNET, a MARBLE or another mover, 48 at most. The tape visits posts and logs
in order, inside the loop or leaning on it from outside; `S88TapePath.settle` finds its way again after each move, and `carry`
keeps the heads and magnets by what they stood by.

Nothing is drawn that the engine does not say: the oxide left and the level along the tape (`tableMap`, once for the whole and once,
finer, for the stretch in view), the logs' `turns`, the magnets' `swings`, the level at each head, `taking` and `left`.

- **The view** is one place on the floor and a distance from it, 9 cm to two and a half times the whole. It is drawn about that
  place, so far off nothing shakes. The wheel, two fingers, `+` and `-` zoom about where they point. The floor drags. The right
  button, Alt or a twist of two fingers turns it. `0` shows the whole loop, Enter goes to what is chosen, as the buttons do.
- **From far off** the tape is a line two pixels wide whatever its size, and what is too small to see has a mark of one size with a
  name where there is room for it. Marks that would touch are one: press it to go closer. Logs lose their bark and shadows first.
- **While a post is dragged** the metres and the minutes stand by the hand, and the view keeps still until it is let go.

With the keyboard, `,` and `.` go from one thing to the next, the arrows move it, `[` and `]` turn a log, and Delete takes a
thing away. Page Up and Page Down raise and lower what holds the tape. With the tape chosen, `[` and `]` pull it. With less movement asked for, the view jumps in place of gliding and there is no dust.

## Videotape

A **Television** (`ui/table/things/screen/`) shows the song's picture, a camera's film, or what a head reads from the tape (`HEAD`). **Start from**, **Videotape** has two of them.

The film has 25 pictures a second from the song's first beat, and a television shows the one before. No picture is kept on the tape: `tapeTable.took` is the beat at which its recording began, so a place on the loop says which picture was filmed there (`beatOn` in `ui/videotape.js`). It is noted as the tape is recorded, without a step of undo. What the television gets is the reel's position less the head's.

The optional fourth argument to `tableMap` requests magnetic strength in place of audio peak. Both formats return five bytes per bin. Oxide, roughness and dirt occupy the first four bytes. The picture uses the map to vary brightness, displace scan lines and draw dropouts: the damage is the sound's own, at the same place. With no tape under the head there is dim snow.

**Keep a lap** (`room.clip`) puts one lap as that television reads it into the film: 64 pictures, an 8 by 8 JPEG sheet in a CLIP object. The sound still comes from the song.

## Numbers and places

Each part of the tape has a number (`no`) that never shifts, and a place in its list. The commands' `thing` and `head` are numbers. The first four heads and the parts of a table just laid out are numbered by their places.

## In the song

`song.tapeTable` has the settings, and `tape` in it the recording (`media`) and the tape as worn as it was (`worn`), both kept as
takes. The worn tape is written when the song is saved or exported. A browser page that is loaded again without a save has the
recording and the wear of the last save.

The Studio's page has no commands of its own, so the lab works on a copy of the open song in a hidden page (`ui/kernel.js`). What
was done goes into the open song when the lab is left, tape and all, as one step of undo.

## Left for later

Dust that sounds where it falls, a half twist, two loops of unequal length that share a head, a slider through the
decay, mending with new tape, a microphone on the bark as a source for knobs, a head as a rack module, stones, water and a
candle. A thing more is a kind in `TapeTable.h`, `tape-path.js` and `tape-room.js`.

A head's `at` and a thing's `at` are places along one loop, 0 to 1. Two loops would each need their own.
