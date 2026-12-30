# Where networks run

Physics makes the sound. A network may sing or speak, or play an instrument labeled neural.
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
| Neural instrument | neural9-morph.bin | 20992 | gm, pcm, vocalset | SynthParts.h, read-only legacy playback for saved Neural 9 / `ddsp` patches |

Only a legacy neural tone in a morph slot requests the morph card. Neural 9 authoring (including `neural-morph.spl`, `neural-reed-synth.spl`, `glass-choir-pluck.spl`, `programs.spl`, `recipes.spl`, and the `room-neuron.js` authoring room) is retired in favor of the six standardized families; the card remains solely for read-only playback of saved songs and legacy fixtures. Grains use oscillators or an excitation signal. The phase core scans eight harmonic frames. GM uses 96 models and 32 synths.

The worklet holds note events and playback until the requested cards arrive. Changing songs releases abandoned card requests. A short tap that finished while loading gets a sounding interval when the card arrives. The page fetches the cards for the song being rendered, even if the live engine has never played it. Previews and renders share downloads. Use a sound online before taking it offline.

Native hosts read each card, the small morph card included, the first time a sound needs it.

The [recording picker](FIT.md) compares measured factory and study profiles directly. Its removed classifier (`ui/fit-guess-net.js`, 12835 bytes) learned from study recordings and model renders. Songs, genres, racks, Machine Builder and plug-ins have no separate learned renderer.
