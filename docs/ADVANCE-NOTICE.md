# Advance Notice

A drummer in a yard, with the sun low behind him. His shadow lies to the
left, and time goes to the right, so the shadow plays first.

A lossy codec cuts sound into frames and writes each one down in coarse
steps. What the steps get wrong is spread evenly over the frame. When a hit
lands late in a frame, some of that comes before the hit, where there is
nothing to hide it. Engineers call it pre-echo and spend their lives getting rid of it. Here it is the instrument.

| In the yard | In the sound |
| --- | --- |
| Drag the shadow's end | **Early**, how many beats before the hit it begins, 1/16 to 4. The frame gets longer. |
| | **Damage**, the size of the steps. At zero nothing is wrong and nothing is heard. |
| | **Water**, the shadow written down badly again, in frames of 12 ms. |
| | **Tone**, **Soft hits** (which hits have one) and **Loud**. |

Open `#lab:advance-notice/in`. Commands: `notice.listen track=0 bar=1`,
`notice.hear what="shadow"`, `notice.print track=0 from=1 to=8`, `notice.live track=0`,
`notice.set key="early" value=1`. Printing puts the shadow on a track of its own and leaves the drums alone.
A lane on a setting is read at each hit.

## How it works

`ui/advance-notice-dsp.js`, off line. It is not SPL, whose frames last 43 ms
at most: this one is as long as a beat. For each hit there is one frame, laid with the hit exactly at its middle.
An overlapped transform folds each half of such a frame on itself and never on the other half, so what comes back in the
first half is what was there already, and the error. Only the error is kept, and it is shut
before the hit. A shadow stops at the hit before.

Live it is the insert ADVANCE NOTICE (`src/stellate88/AdvanceNotice.cpp`),
in C++ for the length of the frame and because it tells the mixer how late it is.
It waits for half as long again as the shadow, and `insertLatency` reports that, so Pdc.h holds
the other tracks back. Where that would be more than the mixer can wait (1.3 s), **Early** is halved.
The transform is worked out in short steps between blocks.

## What was measured

`node tests/advance-notice.test.mjs` and `tests/s88notice.cpp` (target `s88notice`, built natively).

- With no damage, the round trip leaves less than 1e-13. The shadow is then exact silence.
- From the first sample of a hit on, the shadow is exactly zero.
- Nothing of the hit is in it: against a hit of noise its likeness is under .25 at every offset.
- It swells: 6 dB or more from its first quarter to its last. At the first setting it is 6 to 30 dB under the hit.
- The insert gives the page's shadow: eight samples of two shadows agree to a millionth.
- Live, the sound after the hit is the input sample for sample, late by what the mixer was told.
  It is the same in blocks of 37, 128 and 1024, and works at 44.1, 88.2 and 96 kHz.
- In a whole engine, a track through the insert with no damage and its opposite beside it cancel to
  -200 dB at the Main strip, so the mixer waits exactly as long. With the mixer's waiting switched off they do not.
- It asks for no memory while it plays, through changes of tempo and of Early.
- It takes under 1% of the time, natively. The worst block of 128 took 0.43 ms of its 2.67.
- A shadow of one beat takes about 40 ms in node.

## What is weak

- Where hits are close together the shadows are short. The room says so when a shadow is stopped by the hit before.
- Two equal tones that beat down to silence and up again are taken for hits.
- Live, a hit is judged beside the loudest so far. The first soft hit of a song may get a shadow that a print would not give it.
- Live, a shadow cut short by the hit before may be up to a fifth shorter than a printed one.
- Live, a lane can make Early shorter than the song's setting and not longer: the mixer waits for one length.
- Printing a whole song takes as long as rendering the track: about two minutes for 96 bars on the machine
  this was written on. The room offers the part of the song first.

## What was not tested

- **The browser's engine has not been built with the insert**, because the compiler for it could not be installed
  where this was written. Until `ui/s88engine.*` is rebuilt the insert passes the sound through dry and undelayed. The C++ was built and
  tested natively. After the build, run `node tools/make_fx_pictures.mjs`: the small picture of the insert in
  `ui/kit/fx-start.json` was measured without the shadow.
- Nobody has listened to it. Nor was it tried on a real phone, or in Safari or Firefox.
