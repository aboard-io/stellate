# Where networks run

Physics makes the sound. A network may move a control, sing or speak, or play an instrument labeled neural.
Small measured tables and fitted constants in a model are not networks. NET is a signal graph. Neural 9 also runs ordinary oscillators, samples and physical models.

Files are in `ui/cards/`. Training IDs refer to [the recording inventory](../tools/playernet_train/sources.json). Voice sources are in [the credits](../ui/CREDITS.txt) and [the voice ranges](../tools/sing/engine/ranges.py).

| Use | File | Bytes | Learned from | Runtime and decision |
| --- | --- | ---: | --- | --- |
| Voice | vox-ml.bin | 3594316 | bdl, slt, rms, clb, jmk | Speech.cpp, pitch, timing and spectrum |
| Voice | singer-soprano.bin | 2120802 | slt and vocalset | SingerNet.cpp, singing |
| Voice | singer-mezzo-soprano.bin | 2136202 | clb and vocalset | Singing |
| Voice | singer-contralto.bin | 2136202 | slt and vocalset | Singing |
| Voice | singer-tenor.bin | 2136202 | bdl and vocalset | Singing |
| Voice | singer-baritone.bin | 2136202 | rms and vocalset | Singing |
| Voice | singer-bass.bin | 2136202 | rms and vocalset | Singing |
| Neural instrument | neural9-morph.bin | 20992 | gm, pcm, vocalset | SynthParts.h, two moving spectra for Neural 9, the Room’s Neuron and neural hybrids |

Only a neural tone in a morph slot requests the morph card. The three neural starting tones, Neural strings to choir, Neural Glass Choir Pluck, Neural Reed Synth and Neural 9 Morph use it. Grains use oscillators or an excitation signal. The phase core scans eight harmonic frames. GM uses 96 models and 32 synths.

The worklet holds note events and playback until the requested cards arrive. The page fetches the cards for the song being rendered, even if the live engine has never played it. Previews and renders share downloads. Use a sound online before taking it offline.

The recording picker compares measurements directly. Its removed classifier (`ui/fit-guess-net.js`, 12835 bytes) learned from study recordings and model renders. Songs, genres, racks, Machine Builder and plug-ins have no separate learned renderer.
