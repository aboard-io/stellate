# Where networks run

Physics makes the sound. A network may move a control, sing or speak, or play an instrument labeled neural.
Small measured tables and fitted constants in a model are not networks. NET is a signal graph. Neural 9 also runs ordinary oscillators, samples and physical models.

Files are in `ui/cards/`. Training IDs refer to [the recording inventory](../tools/playernet_train/sources.json). Voice sources are in [the credits](../ui/CREDITS.txt) and [the voice ranges](../tools/sing/engine/ranges.py).

| Use | File | Bytes | Learned from | Runtime and decision |
| --- | --- | ---: | --- | --- |
| Performance | player-bow.bin | 2856 | iowa and tinysol 40, 42, 43 | Bow motion, opt-in |
| Performance | player-brass.bin | 2856 | iowa 56, 57, 58 | Breath for Sub Organ Brass |
| Performance | player-wind.bin | 2856 | iowa 65, 73, 71 | Breath for Neural Reed Synth |
| Voice | vox-ml.bin | 3594316 | bdl, slt, rms, clb, jmk | Speech.cpp, pitch, timing and spectrum |
| Voice | singer-soprano.bin | 2120802 | slt and vocalset | SingerNet.cpp, singing |
| Voice | singer-mezzo-soprano.bin | 2136202 | clb and vocalset | Singing |
| Voice | singer-contralto.bin | 2136202 | slt and vocalset | Singing |
| Voice | singer-tenor.bin | 2136202 | bdl and vocalset | Singing |
| Voice | singer-baritone.bin | 2136202 | rms and vocalset | Singing |
| Voice | singer-bass.bin | 2136202 | rms and vocalset | Singing |
| Neural instrument | neural9-morph.bin | 20992 | gm, pcm, vocalset | SynthParts.h, two moving spectra for Neural 9, the Room’s Neuron and neural hybrids |

One card covers both ends of a morph. The Neuron offers three learned starting tones. The same card supplies the spectra for the wave and grain cores, Glass Choir Pluck and Neural Reed Synth. The Jazz and Room kits use physical slots on both sides and skip inference.

`StudioPieces.cpp` requests cards with the sound, including the singers in River. The page and offline cache skip 209272 bytes of startup requests for players and morphing. Use a sound online once before playing it offline.

The 16 removed files were `ddsp-fam-0.bin` through `ddsp-fam-15.bin`, 11232 bytes each (179712 total), trained on groups of eight programs from the morph sources. The shared `ddsp-gm.bin` weights now belong only to Neural 9. GM uses 96 models and 32 synths. The 24 changed Neuron recipes matched their previous stereo RMS within 0.025 dB at 48 kHz on notes 48, 60 and 72 with velocities 88, 100 and 112.

The recording picker compares measurements directly. Its removed classifier (`ui/fit-guess-net.js`, 12835 bytes) learned from study recordings and model renders. Songs, genres, racks, Machine Builder and plug-ins have no separate learned renderer.

## Trying a player

`BuiltKind.cpp` plays the graph in `Instrument.h`. The 100 Hz player in `SynthParts.h` moves one named control through `play.gesture`. It has no audio port. Leave the standard strings, brass and winds alone. To try one, bind the measured gesture to bow speed or breath pressure on a copy. Limit its range, let drawn lanes win and check attacks, slurs, rests and release. Match loudness. Play identical phrases blind in both orders, solo and in a mix. Keep a change only if listeners prefer it in both orders without losing pitch or dynamics.
