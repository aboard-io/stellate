# Rebuilding the learned instruments

Use Node and Python with NumPy and SoundFile. The measured build used Node 24.22.1, NumPy 2.5.5 and SoundFile 0.14.0. Set `PYTHON` to the interpreter if it isn't `python3`. Run from the checkout root with the study folder at `../stellate-ref`. The recordings stay there.

```sh
node tools/playernet_train/train_cards.mjs --seed 8801 --out build/cards
python3 tools/model_lab/fit_gestures.py > build/GestureFit.h
```

The default output directory is `ui/cards`. The trainer writes 20 S88PNET1 cards and their JSON records. It leaves the newer speech engine's `vox-ml.bin` alone. Each effective seed is the base seed plus the role number, plus 500 for the string-family restart. The default recipe fits 12 epochs, 36 for reeds and 24 for pipes, pads, synth effects and sound effects. The retained checkpoint minimizes quantized training RMSE, including the initial ridge readout and final readout polish.

## Inventory

[The manifest](sources.json) is the complete allowlist. It includes the exact file names, byte lengths and SHA-256 digests. List hashes cover the ordered array of triples encoded as compact ASCII JSON. The digest in [notes.py](notes.py) pins the reviewed manifest, including the instrument assignments and licence statements. Review the recording rights, credit and partitions again before changing that digest. Both entry points check the inventory before fitting. Files beside the listed files are ignored. Neither script accepts an audio directory.

* The FluidR3 GM card supplies program and zone metadata. Only the listed FluidR3 groups in the mixed PCM library are eligible. We omit matching held roots there. A shared GM offset is always assigned to the same split. For groups with three or more zones, the top zone tests register extrapolation. The two-zone timpani and single-zone reverse cymbal have no separate score. Program 86 also holds a middle zone shared with another program’s high zone. For the eight single-zone effects, the same recording is tested at ±3 semitones. Only the effect specialist also trains at ±2 and ±4. Pipes and pads use +7, +12 and +17 semitone variants of training zones, synth effects +5 and +10. Exact GM roots are skipped in augmentation.
* Choir programs 52 and 53 mix in up to 25% of the nearest VocalSet AA and UW spectra averaged over efforts. The cycles supply no attack measurements. The general model uses the original training zones. Specialists handle eight consecutive zero-based programs each.
* For the players, take up to ten evenly spaced notes per source and dynamic. Reject weakly periodic or out-of-range estimates. Pitch comes from autocorrelation, vibrato from 4–8 Hz modulation of a tracked partial. The three dynamics set drive. The 100 Hz targets follow normalized amplitude and the oscillator mix estimated from the evolving band energies. Bow, wind and brass reserve all viola, oboe and horn recordings respectively. The gesture table has its own split described in [PLAYER.md](../../docs/PLAYER.md).

## Comparing revisions

Before replacing the old cards and header, save the original twenty binaries and `GestureFit.h` in `build/before`. Build the old engine with `JOBS=4 S88_ENGINE_DIR=build/engine sh wasm/build.sh` and copy its two s88engine files there too. Add `--compare` to the commands above for baseline errors. The trainer checks each card's size and rejects any increase in the three aggregate errors. Use a staging directory for comparisons. After installing the new cards and header, repeat the private build and run `node tools/playernet_train/listen.mjs`. The paired WAVs use the same MIDI and gain. The flute and clarinet use the jet and reed graphs from gm-bank-ext.spl so the engine reads those specific onset rows.

[Scoring](score.mjs) runs the packed weights with the engine activation approximation in double precision. Band MAE is averaged over frames and bands. DDSP predicts 16 harmonic and eight noise bands at the frequencies in [rom_extractor.mjs](rom_extractor.mjs). The players have no spectral outputs. Their three-band estimate uses the sine, saw and noise mix before the envelope and filters. Level MAE compares predicted amplitude against peak-normalized RMS for the first 100 ms and for the full measured curve (800 ms for players, up to 320 ms for DDSP). These are control errors. The listening pairs check the separate end-to-end signal path.
