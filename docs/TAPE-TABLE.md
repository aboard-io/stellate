# The Tape Table

A loop of tape that runs over bark and past a magnet, with four heads on it. It wears a little every lap. The WebGL room shows the same path, head positions and tape wear the engine uses.

It is a lab in the Studio (`#/open/lab/tape-table`) and **Tape** among the whole song's tabs on the DAW page.

| Part | File |
| --- | --- |
| The tape, the heads, the wear | `src/stellate88/TapeTable.*` |
| The tape kept with the song | `src/stellate88/StudioTape.cpp` |
| The commands, the starting tables, the chords and drones to put on it | `ui/os/app/tape-table.js` |
| Where the tape goes | `ui/os/core/tape-path.js` |
| The picture | `ui/tape-room.js` and `ui/videotape.js` |
| The hand, and the settings under the picture | `ui/tape-table.js`, `ui/tape-table.css` |
| A script | `ui/spl/examples/tape-table.spl` |
| Tests | `tests/s88tape.cpp`, `tests/commands/tape-table.js`, `tests/browser/tape-table.mjs` |

## The loop

- **Length**: by bars, and it follows the song's tempo, or free, as a length of tape. The limit is an hour. The engine allocates tape in pages as needed.
- **Recording** starts on the next bar, or at once when the song is stopped. It takes the whole song, a track or nothing
  (`tapeTable.from`). `tapeTable.chord` and `tapeTable.drone` make a held sound off line and put it on. With
  `tapeTable.arm` the song records the loop itself, each time it passes that bar.
- **The splice**: the end runs on into what came just before the start, with weights set by how alike the two are, so a held
  chord goes over it. `tapeTable.cut` is 5 ms to 2 s.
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

`tapeTable.size` and `tapeTable.move` change where the tape goes, so what is further along comes later. They do not change the wear.

## The heads

| Head | What it does |
| --- | --- |
| PLAY | Hears the tape as it is where it stands. Moved by hand, it reads faster or slower on the way |
| RECORD | Writes what the tape records, and what the other heads play by `feed`, over what is there by `keep` |
| ERASE | Wipes the tape as it passes, by its level |
| LOSS | Plays only what was lost since the play head before it, 12 dB up |
| OFF | Off the tape |

## The room

Drag a head along the tape. Move a post to reroute the loop, or turn the ring around a selected log to present fresh bark. Drag the floor to pan, Alt-drag to turn and scroll to zoom. Press 0 to see the whole loop. When placing a magnet, the path solver tests its swing against posts and logs.

## Videotape Lab

Open `#/open/lab/videotape` or press **Videotape** on the table. Choose a starting table, then record a chord or the song. Pick a source scene. Each monitor reads the source at the reel position minus its selected head position, wrapping at one lap. A and B are video taps at those positions regardless of the head's audio mode.

The optional fourth argument to `tableMap` requests magnetic strength in place of audio peak. Both formats return five bytes per bin. Oxide, roughness and dirt occupy the first four bytes. The picture uses the map to vary brightness, displace scan lines and draw dropouts. Hold stops further damage. Start again restores the clean recording.

**Keep clip** samples one lap of the mix at 64 points with the current wear map, head positions and mix setting. It places an 8 by 8 JPEG frame sheet in a CLIP object on the source scene. It plays over that scene's duration. This is a picture print. The audio still comes from the song. A later print is a separate object.

## In the song

`song.tapeTable` has the settings, and `tape` in it the recording (`media`) and the tape as worn as it was (`worn`), both kept as
takes. The worn tape is written when the song is saved or exported. A browser page that is loaded again without a save has the
recording and the wear of the last save.

The Studio's page has no commands of its own, so the lab works on a copy of the open song in a hidden page (`ui/kernel.js`). What
was done goes into the open song when the lab is left, tape and all, as one step of undo.

## Left for later

Dust that sounds where it falls, a half twist, print-through, two loops of unequal length that share a head, a page for each
season of the decay, mending with new tape, a microphone on the bark as a source for knobs, a head as a rack module, stones,
water and a candle. A thing more is a kind in `TapeTable.h` and `tape-path.js`, and a mesh in `tape-room.js`.

A head's `at` and a thing's `at` are places along one loop, 0 to 1. Two loops would each need their own.
