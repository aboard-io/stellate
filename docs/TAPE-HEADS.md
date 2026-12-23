# Broken heads and bias

What can be wrong with a head of the [Tape Table](TAPE-TABLE.md), and the bias a record or an erase head runs on. Each is its
mechanism, with a number to it, so they mix. A head with nothing wrong is left out of it all: its samples are what they were.

| Part | File |
| --- | --- |
| One head | `src/stellate88/TapeHeads.*` (how to call it is at the top of the header) |
| How it looks | `ui/os/core/tape-heads.js` |
| Tests | `tests/s88tapeheads.cpp` (`speed` times it), `tests/tape-heads.test.mjs` |

## The settings

| Setting | Range, when good | What it is |
| --- | --- | --- |
| `worn` | 0 to 1, 0 | A groove and a gap to 24 microns: dull, deaf to waves as long as the gap (7 kHz at 19 cm/s), a low bump |
| `dirt` | 0 to 1, 0 | Oxide caked on, to 24 microns. It holds the tape off: 54.6 dB x distance / wavelength |
| `cakes` | 0 to 1, 0 | How readily more sticks, of what the tape sheds. It falls off in lumps. `clean()` takes it off |
| `tilt` | -2 to 2 degrees, 0 | Out of line. At 1 degree the sides are 362 microseconds apart, and 5 kHz is 26 dB down in each |
| `magnet` | 0 to 1, 0 | Noise, a second harmonic, and a little of the top gone from the tape at each pass |
| `loose` | 0 to 1, 0 | Thrown off the tape and back by its motion, with a knock and scrape flutter |
| `crack` | 0 to 1, 0 | The contact opens and chatters; less bottom |
| `left`, `right` | 0 to 1, 1 | The strength of each side. The left is the upper one |
| `hum`, `mains` | 0 to 1, 0; 50 or 60 | A bad earth. It hums with the tape standing still |
| `cross` | 0 to 1, 0 | Each side in the other, long waves most |
| `bias` | 0 to 2, 1 | Record and erase heads. 1 is as the deck is lined up |
| `dc` | 0 to 1, 0 | How much of the bias is a constant field. On an erase head, a permanent magnet |
| `unsteady` | 0 to 1, 0 | The oscillator comes and goes |
| `drive` | 0 to 24 dB, 0 | More into the tape |

## Bias, measured

One curve gives all four columns (Preisach's particles, as Schwantke put them to tape). At 19 cm/s:

| Bias | 1 kHz | 10 kHz | Third harmonic of a sound at half of full |
| --- | --- | --- | --- |
| 0 | -46 dB | -35 dB | -12 dB |
| 0.2 | -17 | -11 | -23 |
| 0.4 | -4.7 | -0.8 | -42 |
| 1 | 0 | 0 | -46 |
| 1.5 | -1.0 | -2.6 | -47 |
| 2 | -2.2 | -5.1 | -49 |

With no bias only loud sound is recorded at all, so the NO BIAS starting point has 12 dB of drive.

A weak erase head leaves the bottom of the coating, so its ghosts are dull. A record head that is dirty, loose or has a weak side
has less field at the tape, and so is under-biased as well.

## A tilt belongs to the tape

A tape recorded on a tilted head is right again on a head with the same tilt: 6 kHz recorded at 0.7 degrees is 0.2 dB down at 0.7,
13 dB down on a straight head. The tape keeps one number a patch for it, and each side is written where its gap stood.

## What is simple

- The coating is four sheets, and each loss in writing is one pole.
- The particles do not remember what was there before. The host's `keep` says how much of it stays.
- A constant magnetism is not kept on the tape: only the noise and the bend it gives.
- A patch written over at another tilt has only the last tilt.
- On very slow tape the longest gap and slant are held to 104 frames.
- The picture tilts a head eight times as far as it is.
