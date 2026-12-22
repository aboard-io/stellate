# Training VOX-ML

VOX-ML is the voice engine that sings and speaks from a learned card, `ui/cards/vox-ml.bin` (3.6 MB, version 5). This folder
trains that card. What was wrong with the first one, and the measurements, are in
[VOICE.md, section 10](../../docs/VOICE.md#10-vox-ml-v4-and-its-card-mended); version 5 is section 11.

## Train it again

On the Mac, from the repository:

```bash
tools/vox2_train/retrain.sh
```

It does three things:

1. Downloads five CMU Arctic speakers (bdl, slt, rms, clb, jmk) from `http://festvox.org/cmu_arctic/` into
   `build/vox-corpus`. A speaker already there is not fetched again.
2. Makes a Python environment in `build/vox-venv` with `torch` and `numpy`.
3. Trains for 60 rounds, on the Mac's GPU, and writes `build/vox-ml-new.bin`.

The shipped voice is not touched. git ignores everything in `build/`.

Run on 2026-12-21: the downloads worked and training took 48 minutes for version 4, 85 for version 5. The archives held `wav/` only. If a download fails, get the five
archives by hand and unpack them so that `build/vox-corpus/cmu_us_bdl_arctic/lab` and its four neighbours exist. Then run
the script again. Each speaker needs `lab/` and either `wav/` (16 kHz) or `orig/` (32 kHz). With `orig/` for all five the
voice reaches 12 kHz, not 7.6.

To try more rounds, once the script has made its environment:

```bash
build/vox-venv/bin/python tools/vox2_train/train_vox_v5.py --corpus-root build/vox-corpus --cache build/vox-corpus/v6_cache.pt --out-card build/vox-ml-new.bin --epochs 90
```

## Is it better?

These steps need the engine and three Python packages:

```bash
cmake -S . -B build/engine -G Ninja -DCMAKE_BUILD_TYPE=Release -DS88_PLUGINS=OFF && cmake --build build/engine --target s88_engine
```

```bash
build/vox-venv/bin/pip install scipy pocketsphinx
```

Then mend the new card and score it. This prints how many of 76 sentences a recogniser picks out, before the mending
(`was`) and after (`now`):

```bash
PATH="$PWD/build/vox-venv/bin:$PATH" tools/vox2_train/refit/run.sh build/vox-ml-new.bin build/vox-ml-mended.bin
```

That mending (`refit/`) reads version 4 cards only. A version 5 card has its corrections in its header (`CAL` in
`train_vox_v5.py`) and needs none. To beat: 70 for the card shipped now, 65 for the last version 4 one, 67 for KLATT, 74 for SUNG. The mending was made for the first card's faults, so a
well-trained card may be better without it. Keep whichever scores and sounds better.

To hear it, copy it over the shipped one, open the Studio and press LAB on a voice track:

```bash
cp build/vox-ml-new.bin ui/cards/vox-ml.bin
```

To go back:

```bash
git checkout ui/cards/vox-ml.bin
```

## What is here

| | |
|---|---|
| `retrain.sh` | the whole training, in one command |
| `train_vox_v4.py` | the trainer in use |
| `extract_and_train.py` | the first trainer; `train_vox_v4.py` still reads its phoneme table and label reader |
| `train_vox_v3.py` | the second trainer, kept for reference |
| `refit/run.sh` | mends a trained card without its recordings, and scores it |
| `refit/tap.sh` | builds the engine with a window onto the voice's decoder, for the others |
| `refit/pick.py` | the recogniser: which sentence was that |
| `check/run.sh` | the trainer checked without the recordings, on sentences SUNG says |
| `check/balance.py` | how bright the renders are, beside speech |

`check/run.sh` shows that the trainer runs and that what it is told to learn can be understood. It cannot show that a
card is good: a few hundred made-up sentences teach it no words.
