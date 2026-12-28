# RIVETER

A rhythm of up to sixteen echoes. Find it under Effects, Echo. Press on the line to add one. Drag it across for time, up for level or out to remove it. The other two lanes set pan and pitch. The number stays with the tap, even when it crosses another. Choose a number to reach a hidden or silent tap.

Length stretches the drawing from one beat to four bars. Straight divides it into sixteen, Triplet into twenty-four and Dotted takes a step and a half. Free puts the echo anywhere, down to one sample. Swing follows the song and the track's shuffle, except on triplets. Mirror turns the line round. Thin keeps the louder half. Fill adds quieter taps in the widest spaces. Undo takes the whole edit back.

## Sound

The insert takes the song's tempo and SongGrid. The ordinary forward head rounds to the nearest sample. Fade crosses between fixed times over 24 ms. Further moves wait for the join. Tape lets the pitch bend instead.

Shifted heads run at the speed of the note and match the wave at each join. Back reads overlapping pieces in reverse. The time marks the start of the read window for these sounds. A transient can move within it. Each tap passes through its own low-pass filter and level. From tap returns just that one, before pan. At zero level it sends nothing. Tone darkens each pass and Drive rounds its peaks. Feedback tops out at 95%, allowing for the upward shift's filter gain. The line holds at most ±2 per side.

Diffusion blends in four all-pass stages. Duck follows the dry peak, releasing in 100 ms. Width narrows the wet sound. Mix starts at 10%. The lamps show tap peaks before diffusion and ducking. The insert adds no latency.

## Cost

One stereo float buffer per insert, made in prepare. It holds 16 seconds, enough for four bars of four beats at 60 BPM, plus 210 ms for splices, 16 guard frames and about 63 ms for diffusion. If the line would be longer, the **whole pattern** halves until it fits. The face shows the divisor. Reset forgets the written length without wiping the buffer.

| Rate | Buffer bytes | MiB |
| --- | ---: | ---: |
| 44.1 kHz | 5,741,168 | 5.48 |
| 48 kHz | 6,248,872 | 5.96 |
| 96 kHz | 12,497,640 | 11.92 |

Calculated from Riveter.cpp. Reckon allows a further 16 KiB for state, besides the shared insert machinery. The provisional price is 960 cycles per stereo sample. The worst case to measure is sixteen octave shifts joining at once.

## Files

- [Sound](../src/stellate88/Riveter.cpp) and [parameter order](../src/stellate88/Riveter.h)
- [108 settings and 14 presets](../ui/spl/effects/delay/riveter.spl) and [the face](../ui/kit/fx-riveter.js)
- [Sound and ruler tests](../tests/riveter.test.mjs) and [desk and phone tests](../tests/browser/riveter.mjs)
