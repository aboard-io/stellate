# Round 3: the piano's action

Asked: should a string plucked by hand ring on for 5 seconds, or stop at once? Answered: follow the actual physics of the piano. So it does what its damper does.

To listen, dry: `S88_ENGINE_DIR=build/mine node tools/listen/piano-action.mjs [folder] [plucks|pedals|waltz|vindictive|prepared]`. Build an engine from the commit before for the other half of each pair.
Tests: `tests/table/piano-action.test.mjs`, `tuner.test.mjs`, `piano-blows.test.mjs`; in a browser `tests/browser/table-piano.mjs`.
Pictures: `piano-action-desk.jpg` and `-phone.jpg` (a key put down without a sound: its hammer waits lower, its damper is up), `-near.jpg` (above: the pedal up; below: down).

## The action, point by point

Lines are in `src/stellate88/PreparedStrings.cpp` unless said.

| Point | | How |
| --- | --- | --- |
| a plucked string | mended | the 5 seconds are gone. It rings when its key, the pedal, the middle pedal or a lost damper leaves it open, and always from note 90 up |
| mallets, throws, a finger across, a falling tool, a loose end | right already | they never opened a string. What they set going under a damper now settles slower in the bass |
| the tuner | mended | a finger of its own puts the key down, seen, at most 0.32 s before the stroke, and holds it while the string rings |
| the damper leaves half way down; a slow key is silent | mended | it stirs at 45 % and is clear at 55 % (`control`). MIDI velocity 5 and under puts a key down without a hammer. *Silent keys* on the page does that by hand |
| half pedal | mended | the felt's weight falls smoothly between 20 and 75 % of the pedal's way, and the bass is let go sooner |
| a pedal after the note | right already | tested; it passes on the old engine too |
| a pedal let go under a chord, longer in the bass | mended | the damper settles at the speed fitted in docs/PIANO.md, slower on a wide swing, with a short buzz |
| the sostenuto takes only the dampers that are up | mended | it goes by the damper's height at that moment, and not by which key is held (line 632) |
| the soft pedal | right already | `strike`, line 301. The string left out sounds with the others. Keys and hammers are seen to go over (`look.js`, `over_`) |
| let-off | right already | the hammer is a mass that is thrown and leaves (`meet`): on the string for 3.3, 2.3 and 1.1 ms at 36, 60 and 84, with the key held |
| struck again before the key is up | mended | the damper needs time to come back, so the string is never stopped |
| a key let go under the pedal | right already | nothing changes in the string; only the key is heard, softly |
| strings of open keys answer | mended for silent keys | the coupling was there. There was no way to open a string without a hammer |
| one, two, three strings; copper; unisons; two decays | right already | one to 28, two to 33, then three: 243. Copper to 40. Table below |
| the key's knock | left | it is inside the hammer's knock, which was fitted to recordings that have both (docs/PIANO.md 1.3, 3.3). A second one would count twice |
| the damper landing | right already | `control`; now softer for a key that was put down softly |
| the pedal's rush | mended | there was none. Down, up, and by how fast the foot is |
| the lid | right already | `PreparedPiano.h`, `LID`, four places. Table below |
| a damper on something that lies there | mended | it stops on that, 0.2 N on top of it, and the string below stays partly open. The song keeps objects clear of the dampers, so it happens with a chain or a loose end |
| what is drawn | mended | how far each key is down and each damper up comes from the engine, a byte a key |

## What readers said

| | | |
| --- | --- | --- |
| a throw at z = -0.65 is taken as the case | true, mended | `face()` follows the slanted way down to lid, strings, keys or case. `piano-blows.cpp` fails with the old `face()` |
| at stroke 4096 the tuner turns -4095 turns | true, mended | measured -4094.88 turns. Now as much as at any other stroke, tested |

Found on the way, and mended: the keys and strings of a piano on two legs were looked for at the height they had on three (`spot()`), so the tuner's finger came down 8 cm off.

## Measured

Plucked, seconds until it is 20 dB down, no pedal:

| key | 24 | 36 | 48 | 60 | 72 | 84 | 89 | 90 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| before | 5.01 | 5.0 | 4.55 | 3.35 | 1.97 | 0.93 | 0.32 | 0.565 |
| now | 0.21 | 0.155 | 0.125 | 0.14 | 0.11 | 0.115 | 0.095 | 0.565 |

With the pedal down it is the same as before (28, 55, 84 and 96).

A key let go, mf, 20 dB down: 0.26 s at 24 (0.21 before), 0.225 at 36 (0.185), 0.145 at 48 (0.15). The recordings say 0.37, 0.34 and 0.18 at C1, C2 and C3.

Half pedal, dB about a second after the key is up:

| pedal | 0 | 30 % | 40 % | 50 % | 60 % | 100 % |
| --- | --- | --- | --- | --- | --- | --- |
| 28, before | -162 | -111 | -103 | -95 | -88 | -48 |
| 28, now | -119 | -85 | -62 | -52 | -49 | -48 |
| 48, now | -109 | -105 | -69 | -51 | -45 | -43 |
| 72, now | -90 | -91 | -89 | -72 | -57 | -50 |

- C2 held without a sound and C3 struck short: C3's partial stays at -62 dB in it, C4's at -69. Not held, -181.
- Pedal: down -29.8 dB, up -39.8, beside a mf C4 (the recordings: -30 and -41). Over half a second: -64 and -73.
- Soft pedal at 60: 1.5 dB softer, brightness 294 to 280 Hz. A tenth of a second later the string left out has 153 um, after half a second more than the two that were struck.
- Decay, dB a second, first and later: 28 9.7 and 2.0; 48 9.6 and 1.5; 60 12.2 and 5.9; 72 22.4 and 7.3; 84 20.1 and 13.7.
- Lid shut, short prop, long prop, off, at 96: -37.1, -31.5, -29.8, -30.7 dB. At 36: -31.2, -28.5, -27.1, -27.8. So shut takes 7 dB from the top and 4 from the bass.
- The price: a still piano 1.9 and 2.0 % of a core in two runs (1.7 and 1.9 before). The waltz from bar 24, 42 and 46 % in two runs (36 and 46 before): no difference that this machine can show.

## The starts, before and after

Every bar of the waltz and of the vindictive piano, level, quietest fifth and brightness. **None turned dull**, so none was written again. The silence near the waltz's end, which is meant, is now a silence:

| | bars | level | quietest fifth |
| --- | --- | --- | --- |
| A waltz, for a while | all but the next two rows | within 0.4 dB | within 0.7 dB |
| the same | 23, where something hits the bass hard | +1.6 dB | +1.8 dB: the felt needs a third of a second longer to stop that |
| the same | 58 and 59, after the roll tears | the same, then -2.9 dB | -34 and -15 dB: strings at -55 dB rang on there under their dampers, and now stop |
| The vindictive piano | 0 to 28 | within 0.5 dB | within 0.7 dB |
| the same | 29, after the end | -67.9 to -69.8 | silence, as before |
| Prepared Piano | its riff | the same | |

The waltz's mallets begin at its bar 12 and play over a roll that holds the pedal in 61 % of all bars, to bar 47: there they ring, and the pedal is seen down. From bar 48 there is no pedal in it, and there was none:
the mallets were short there before, and shorter than now in the bass. The vindictive piano has no pedal at all, and only the tuner plucks in it, which now opens its string.

## Left, and in doubt

- **Nobody here can hear.** Every number above is a measurement.
- **Dull.** A string plucked under its damper is short, but its brightness while it sounds is nearly that of an open one (303 and 290 Hz at 60). The fitted damper takes all partials at much the same rate. No recording of such a pluck was at hand to fit it to.
- **Dampers in the bass** are still quicker than the recordings, by a third at mf. At ff they come near (0.355 s at 24).
- **Velocity 5 and under** is silent now. A part that has such notes loses them.
- **The tuner's first stroke**, if it falls on the song's first moment, finds no time for its key.
- **On two legs** the picture turns the whole piano, and the engine only lowers it, so the pins and keys are drawn up to 20 cm from where the machines reach for them. It was so before; the finger makes it easier to see. The engine's pins would have to move, and with them what the vindictive piano does.
- *Silent keys* has its words in English only.
- `axe.test.mjs` has a price that fails when the machine is busy, and passes alone.

## Lines in files that others share

`Thing.h` (`MOST_MORE`, `Blow::press`), in a commit of its own. `Clavinet.h` and `Snare.h` leave such a blow alone. `Tabletop.cpp`, `World.h`, `PianoRoll.h`, `Played.h`, `page.js` and `grip-hand.js` were not touched.
