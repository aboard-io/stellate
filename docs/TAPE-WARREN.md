# The Tape Warren

A loop of tape that runs over bark and past a magnet, with four heads on it. It wears a little every lap. The page is one
spread of a picture book, seen flat: the tape is a brown ribbon that wanders over the hills, and the rabbits are the machine.

It is a lab in the Studio (`#/open/lab/tape-warren`) and **Tape** among the whole song's tabs on the DAW page.

| Part | File |
| --- | --- |
| The tape, the heads, the wear | `src/stellate88/TapeWarren.*` |
| The tape kept with the song | `src/stellate88/StudioTape.cpp` |
| The commands, the starting pages, the chords and drones to put on it | `ui/os/app/tape-warren.js` |
| Where the tape goes | `ui/os/core/tape-path.js` |
| The picture | `ui/tape-page.js`, its inks and its rabbits `ui/tape-ink.js` |
| The hand, and the settings under the picture | `ui/tape-warren.js`, `ui/tape-warren.css` |
| A script | `ui/spl/examples/tape-warren.spl` |
| Tests | `tests/s88tape.cpp`, `tests/commands/tape-warren.js`, `tests/browser/tape-warren.mjs` |

## The loop

- **Length**: by bars, and it follows the song's tempo, or free, as a length of tape. 240 seconds at most. A loop takes some
  0.6 MB a second at 48 kHz: 10 MB for 16 seconds, 150 MB for the longest. A longer one is halved until it fits.
- **Recording** starts on the next bar, or at once when the song is stopped. It takes the whole song, a track or nothing
  (`tapeWarren.from`). `tapeWarren.chord` and `tapeWarren.drone` make a held sound off line and put it on. With
  `tapeWarren.arm` the song records the loop itself, each time it passes that bar.
- **The splice**: the end runs on into what came just before the start, with weights set by how alike the two are, so a held
  chord goes over it. `tapeWarren.cut` is 5 ms to 2 s.
- The tape goes round with the song stopped (`always`), and falls back into place when the song starts or is moved.
- **Hold** plays on and wears nothing. The logs and the magnets stand still too. **Start again** puts the recording back
  unworn. **Erase** wipes the tape and leaves it as worn as it is.

An export and the live sound come from the same code. Rendered in blocks of other sizes, they differ by -90 dB.

## What wears it

Each patch of tape has its own oxide, scuffing, weakness and dirt, left and right.

- **A log** takes oxide as Archard's law has it: by its press, its bark's height there, and how weak that patch is. Bark
  scuffs before it strips, so the top goes first. A log turns by its own motor (`spin`), so its ridges fall somewhere else each lap.
- **Lifted tape** loses its top by Wallace's spacing loss, e^(-kd): measured 1.25, 6.93 and 14.13 dB at 1, 5 and 10 kHz, where
  the law says 1.43, 7.17 and 14.33. A slower tape has shorter waves and loses more.
- **A magnet** on a string takes level where it swings near, and no oxide.

`tapeWarren.size` and `tapeWarren.move` change where the tape goes, so what is further along comes later. They do not change the wear.

## The heads

| Head | What it does |
| --- | --- |
| PLAY | Hears the tape as it is where it stands. Moved by hand, it reads faster or slower on the way |
| RECORD | Writes what the tape records, and what the other heads play by `feed`, over what is there by `keep` |
| ERASE | Wipes the tape as it passes, by its level |
| LOSS | Plays only what was lost since the play head before it, 12 dB up |
| OFF | Off the tape |

## The page

180 across and 96 down, 0, 0 its middle. The tape's place on the page is its real place: the length of the ribbon is the length
of the loop, and it runs at the loop's speed. A thing is a POST, a log (PINE, BIRCH, OAK) or a MAGNET, sixteen at most. The tape
visits posts and logs in order, inside the loop or leaning on it from outside, and `S88TapePath.settle` finds its way again after each move.

Nothing is drawn that the engine does not say:

| On the page | From the status |
| --- | --- |
| The ribbon's brown edge, thin or gone | the oxide left, left and right side (`warrenMap`) |
| The yellow line | the level on that part of the tape |
| A rabbit's crank and its log | `turns` |
| The magnet on the rod | `swings` |
| The ears at a play head | that head's level |
| The basket under a loss head | the level of what it catches |
| Flakes, the sweeper's heap, the sign over it | `taking`, `left` |
| The tower's hand and its board | `pos`, `laps` |
| The white patch, and the rabbit that reaches for it | `splice` |
| Everyone asleep but those who listen | Hold |

Drag a rabbit along the tape, or a post or a log anywhere. Press one for its settings. With the keyboard, Tab goes from one to
the next, the arrows move it, `[` and `]` turn a log, and Delete takes a thing away. With less movement asked for, the cranks,
the wheels and the flakes hold still and the ribbon moves on twice a second. In a narrow window the page scrolls sideways.

## In the song

`song.tapeWarren` has the settings, and `tape` in it the recording (`media`) and the tape as worn as it was (`worn`), both kept as
takes. The worn tape is written when the song is saved or exported. A browser page that is loaded again without a save has the
recording and the wear of the last save.

The Studio's page has no commands of its own, so the lab works on a copy of the open song in a hidden page (`ui/kernel.js`). What
was done goes into the open song when the lab is left, tape and all, as one step of undo.

## Left for later

Dust that sounds where it falls, a half twist, print-through, two loops of unequal length that share a head, a page for each
season of the decay, mending with new tape, a microphone on the bark as a source for knobs, a head as a rack module, stones,
water and a candle. A thing more is a kind in `TapeWarren.h` and `tape-path.js`, and a rabbit in `tape-page.js`.

A head's `at` and a thing's `at` are places along one loop, 0 to 1. Two loops would each need their own.
