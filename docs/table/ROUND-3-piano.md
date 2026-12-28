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
- **Dull.** A string plucked under its damper was short, but as bright as an open one. Mended in the third part.
- **Dampers in the bass** are still quicker than the recordings, by a third at mf. At ff they come near (0.355 s at 24).
- **Velocity 5 and under** is silent now. A part that has such notes loses them.
- **The tuner's first stroke**, if it falls on the song's first moment, finds no time for its key.
- **On two legs** the picture turns the whole piano, and the engine only lowers it, so the pins and keys are drawn up to 20 cm from where the machines reach for them. It was so before; the finger makes it easier to see. The engine's pins would have to move, and with them what the vindictive piano does.
- *Silent keys* has its words in English only.
- `axe.test.mjs` has a price that fails when the machine is busy, and passes alone.

## Lines in files that others share

`Thing.h` (`MOST_MORE`, `Blow::press`), in a commit of its own. `Clavinet.h` and `Snare.h` leave such a blow alone. `Tabletop.cpp`, `World.h`, `PianoRoll.h`, `Played.h`, `page.js` and `grip-hand.js` were not touched.

# Second part: the piano answers

Asked: play a trombone into an open piano and hear the resonance; every model takes in the sound that comes to it. So it does, with no string led to it.

To listen, dry: `S88_ENGINE_DIR=build/mine node tools/listen/piano-air.mjs [folder]`. Test: `tests/table/piano-air.test.mjs`, five of whose six fail on the engine before (the sixth asks that nothing runs away, which nothing did). In a
browser: `tests/browser/table-piano-air.mjs`. Pictures: `piano-air-desk.jpg`, `piano-air-phone.jpg`. The start is **Trombone into the piano**.

## How it hears

`PreparedPiano.h`, `EARS`. It listens with `World::heard`, as every thing does, at three places over the board, and takes the middle of the three. That is a pressure. It becomes a push on the bridges, and goes to
the strings the way the knock of a chain or the jolt of a leg does. Which strings answer is not decided anywhere: those whose dampers are up do, by the pedal, by a key that is held, by the sostenuto, and at the top where there
are none. Nothing is played back that is not a string of the piano.

**The level, and why.** What a board gives out for a push at the bridge and what push the bridge has from a pressure at the board are one number, by reciprocity. So it was not chosen but worked out from how loud our own strings are:
their mf C4 is taken as 85 dB at a metre. Then one unit of our sound is 25 Pa at 30 cm, and 24 N on the bridge at 233 Hz, and less above in proportion to the pitch. That is what a pressure on half a square metre
of board would do, of the 1.7 it has. The lid keeps out what it keeps in: the same filter both ways. There is no dial for it.

## What it does, measured

A trombone in the bend of the piano, its bell over the strings, B flat, F and B flat, loud. The horn's own string to the way out is at 5 %, the piano's at 100, so the piano is heard as with a microphone inside it.

| Take | While the last note sounds | 0.25 to 0.75 s after | 2 to 3 s after |
| --- | --- | --- | --- |
| pedal down | -25.6 dB | **-47.0** | -64.8 |
| pedal up | -26.6 | -87.3 | nothing |
| B flat, F, B flat, D, F held without a sound | -25.8 | **-47.9** | -72.1 |
| C, E, G, B, E held without a sound | -26.7 | -79.2 | -91.2 |
| pedal down, lid shut | -26.6 | -56.1 | -74.0 |
| pedal down, from 2.6 m off | -26.7 | -60.3 | -75.9 |
| a clarinet, pedal down | -20.6 | -48.2 | -60.6 |
| a snare, pedal down | -30.8 | -48.8 | -70.3 |

- With both strings to the way out full up, the ring is 45 to 50 dB under the horn: there, and small. In the start the piano is miked closer, so that one hears it in every rest.
- What the track plays through the way in does it too: a speaker beside the piano.
- **Nothing runs away.** Two pianos, two harps, a cello, a guitar and a speaker that all hear each other, everything open and as loud as it goes, at three lids: they fall silent.
- **Price:** none that could be measured, with the ears and without.
- **The older starts** (the waltz, the vindictive piano) are within 0.3 dB of what they were, in the bars that were measured: the waltz 16 to 47, the vindictive piano 0 to 31.

## By hand

- A piano on the Table used to take the keys on the page for itself, whatever was chosen. Now another instrument that has been chosen gets its eight notes there, and the piano its keyboard again when it is chosen or played. Without that
  nobody could have played the trombone on a telephone.
- A foot on the pedal in the picture leaves the keys to whoever has them.
- A thing may bring more than one table to start from: `start.json` may be a list.

## Its parts

What moves as a body or breaks is for the physics engine. Its sizes, weights, how it is held and what that stands: [PIANO.md, The parts of the piano on the Table](../PIANO.md#the-parts-of-the-piano-on-the-table). Nothing was written here for it.

## Left, and in doubt

- **Nobody here can hear.** Whether the ring is as strong as in a room is for an ear. One number moves it: `PUSH`. It hangs on the 85 dB, which is an estimate.
- **Slack notes ring less.** Our trombone is up to 6 cents under the piano, and a string takes little from a note beside its own. A player would go to where it rings.
- **The snare's own rattle** from the piano is as the snare has it; nothing was added.
- **The three ears** are fixed places. A bell right over the top strings is heard no more by those than by the bass.
- **The machines** no longer have to be tied to be heard by open strings: a mallet's knock in the air reaches them, very softly.
- **While the trombone has the keys** the page's three pedals are not shown. The pedal in the picture works, and *Sustain* is the piano's first dial.

# Third part: the piano touched by several at once

Twelve claims about the action, each looked for in the code and measured first. Seven were true, or partly, and are mended. Test: `tests/table/piano-touch.test.mjs` (with `piano-touch.cpp`, the strings alone); the old engine
fails in every row marked mended. The page's three pedals on a phone: `tests/browser/table-piano.mjs`. To listen: `tools/listen/piano-action.mjs plucks`, as above.

| Claim | | Before, and now |
| --- | --- | --- |
| a string plucked under its damper is too bright | true, mended | 334 Hz to 271 at 60, where an open one has 325; 318 to 257 at 36, 693 to 540 at 72. As short as before (0.09 to 0.15 s to -20 dB) |
| all dampers act alike | not so | a mf note is 20 dB down after 0.34 s at 24, 0.245 at 36, 0.145 at 48, 0.125 at 66; from 90 up there is none |
| half a pedal must leave some ring, more in the bass | right already | the table "Half pedal" above |
| two on one key: it comes up with the second | true, mended in two places | two machines: up after 0.6 s where one held it until 1.6, now after 1.6. The song and a hand: up as the hand left, now when both have |
| a fast trill loses strokes | not so | 12 of 12 sound at 8, 14, 20 and 28 a second, at 30, 60 and 84; none is more than 3 dB under the loudest |
| velocity 1 to 5 is silent on the lowest keys | so on all keys, and left | our hammer would have 0.1 m/s there (0.18 at the top). Let go 2 mm under the string it needs 0.2 to get there: a real key would not sound. *Silent keys* is built on it |
| the middle pedal takes what it should not | true, mended | a key 10 ms after it was let go, its damper a third up, was caught. Now it has to be 40 % up, whether its key or the pedal lifts it |
| the thump of a key or a pedal is too loud, or always the same | not so | a key let go is 52 to 68 dB under its note, and 17 to 47 dB louder after a hard blow than after a soft one; the pedal's goes with the square of its speed |
| soft pedal: two of three struck, the third in sympathy | right already | at 60: 18 um and 530 as the hammer leaves; a tenth of a second later the one left out has 97 |
| quiet ringing is cut off | at the top, mended | a key was let alone at up to -86 dB there, and now never over -98. The strings behind the bridge are not in this model, so nothing of them is cut |
| the roll is too loud after a jump | not so | the same within 0.6 dB, at 25 and at 100 |
| many plucks at once | true, mended | all 88 keys at once: 48 of 243 strings sounded, now 243 |
| a number that is none | true, mended | seven ways in left the piano broken for good (a pluck's place and strength, a finger, a weight, a jolt, the hammers' felt, a sound far too loud). Now it plays on after each |
| a coin on two keys | partly, mended | struck, it did stir the key beside (three times as far as without it). But it held up only one of the two dampers |
| the tuner turns one pin of three | right already | one stroke, one string |
| pictures in step, a pedal for a finger | right already | each pedal under the picture is 48 px high; a tap puts it down and the next lets it up, on a phone too |

**The dull pluck.** A wave passes the felt twice in each period of its string and leaves some of itself there: more, the faster the felt has to give, and the more that partial moves where the felt lies. That comes on
top of the fitted damper, and only the first partial is spared, which has that one's rate. So a pluck keeps its note and loses the rest. It begins a quarter of a second after the felt has come down: the recorded releases end without it, and every release is to the
last digit what it was, to 40 dB down.

**What else is heard of it.** What falls on damped strings is duller too: a steel ball at 60, 758 Hz to 372; a rubber one, 196 to 190. The waltz and the prepared start measure the same, the vindictive piano 0.1 dB
less. The price is the same: 31 % of a core for a chord under the pedal, 9 for staccato.

**Left.** No key says how fast it was let go: the Table is told which keys are down, and no more, so a key let go slowly knocks as one let go fast. How much a felt takes at which pitch is reckoned, not fitted (`bed()`): no recording of such a
pluck was at hand. Of three that hold one key, the first is not waited for. And nobody here can hear.

**Lines in files that others share**: `World.h` (`Limbs::twice`) and `FxPack.h` (`StruckNotes`), each in the second commit.
