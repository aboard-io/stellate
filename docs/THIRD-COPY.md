# Third Copy

An office copier with a bar of a track on the glass. The dark marks on the
sheet are its spectrum, on even axes: beats along the bottom, kHz up the
side. The rulers on the edge of the glass are the axes.

| At the copier | In the sound |
| --- | --- |
| Press the button | The marks are read, changed and played again. The next copy starts from this one. |
| Quiet goes white, loud goes solid | A curve on the loudness of each mark, held to the loudest places on the sheet. |
| A dirty drum | A line across the paper is a held tone. It is on every later copy too, clean drum or not. |
| A4 to A3, 141% | Every time and every frequency times the square root of two: a tritone up and 1.41 times as long. |
| Laid crooked | Time is sheared by frequency. High notes leave first. |
| Low toner | Patches of the marks are worn away, the same patches for all of a partial. |
| A jam | Time is pleated. A moment goes round again, then the paper catches up. |
| Three sizes under one lamp | 71, 100 and 141% begin together, a canon at root two. |

Open `#lab:third-copy/in`. Commands: `copier.glass track=0 bar=1`,
`copier.copy size=141 times=3`, `copier.lamp`, `copier.keep`. Every setting
is `copier.set key= value=`, and lanes on `copier` settings are read when a copy is made.
A sheet is a recording. `copier.keep` puts it on an audio track as a clip.

## How it works

`ui/third-copy-dsp.js`, off line, in a worker (`ui/sheets-worker.js`). It is
not SPL: an SPL frame lasts 43 ms at most, and a copy has to look at the whole sheet.

A copier for sound turns to water when it forgets phase. So:

- **Hits are carried over as they are.** The first moments of each hit are
  taken from the original by the sample, at any size, and the picture takes over after it.
- **A size is a stretch and then a change of speed.** The sheet is made
  twice as long (the square of 1.41) at its own pitch, then played 1.41 times faster.
  So the pitch is exact and only the stretch is made from the picture.
- **Partials hold together.** The phase of a peak is carried from frame to
  frame, and the marks round it keep their places beside it. Noise goes its own way.
- **Marks are changed by a real number.** A copy at 100% multiplies the
  marks and leaves their phase alone. Later copies wear in patches that a partial shares.
- With everything at nothing, a copy is the original.

## What was measured

`node tests/third-copy.test.mjs`, on sounds made in `tests/copy-room.mjs`, and by
hand on bars of five of the songs that come with the machine.

| | Original | Copy 1 | Copy 3 | Copy 5 |
| --- | --- | --- | --- | --- |
| Rise across a drum hit, 5 ms before and after (dB), contrast alone | 34 to 79 | 32 to 44 | 28 to 35 | 25 to 31 |
| Likeness to the original, contrast 30 and toner 25 | 1 | .93 | .89 | .85 |
| Loudest over average (dB) | 15.7 | | 15.1 | 14.0 |

- A copy with nothing wrong, taken from the original, leaves nothing (the null test).
- At 141% the rise is 27 to 46 dB, and hits come about half a millisecond early.
- At 141%, partials at 110 and 220 Hz are level to 0.4 dB and at 1386 Hz to 3 dB.
  Their pitch is right to the resolution of the test.
- How much a held chord's level wavers: 0.2 to 1.4 dB. A version made badly on purpose wavers 5 to 9.
- One copy of two seconds takes about half a second in node, and a new size a second and a half.
  Nothing is worked out while a sheet plays.

The machine comes set to contrast 30 and toner 25, where these were taken. A
stronger setting of 42 and 32 was tried and fell under the likeness the test asks for, so it was not kept.

## What is weak

- **71% loses punch.** There is less room for a hit to be carried over. In one bass line
  the rise at each note fell from 5.3 to 2.8 dB.
- Two partials a few Hz apart, above 550 Hz, beat at the wrong speed when the size changes (by 7 to 10 dB).
- With low toner a hit can move by one or two milliseconds after several copies.
- A sheet holds four bars, and the desk sixteen sheets. They are gone when the page is closed, unless kept.
- The bar is printed before it is copied, which takes a few seconds for a heavy track.

## What was not tested

Nobody has listened to it. The sound was judged by the numbers above and by
looking at spectrograms. Nor was it tried on a real phone or in Safari or Firefox: the browser
tests (`tests/browser/third-copy.mjs`) are Chromium at 390 and 1280 pixels.
