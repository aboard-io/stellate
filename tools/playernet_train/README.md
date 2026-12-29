# Rebuilding the learned instruments

Use Node and Python with NumPy and SoundFile. The measured build used Node 24.22.1, NumPy 2.5.5 and SoundFile 0.14.0. Set `PYTHON` to the interpreter if it isn't `python3`. Run from the checkout root with the study folder at `../stellate-ref`. The recordings stay there.

```sh
node tools/playernet_train/train_cards.mjs --seed 8801 --out build/cards
python3 tools/model_lab/fit_gestures.py > build/GestureFit.h
```

The trainer writes three gesture cards and one Neural 9 morph card, with JSON records. It uses the base seed plus the role number, 12 epochs and the checkpoint with the lowest quantized training error. The default output directory is `ui/cards`.

## Inventory

[The manifest](sources.json) is the complete allowlist. It includes the exact file names, byte lengths and SHA-256 digests. List hashes cover the ordered array of triples encoded as compact ASCII JSON. The digest in [notes.py](notes.py) pins the reviewed manifest, including the instrument assignments and license statements. Review the recording rights, credit and partitions again before changing that digest. Both entry points check the inventory before fitting. Files beside the listed files are ignored. Neither script accepts an audio directory.

* The FluidR3 GM card supplies program and zone metadata. Only the listed FluidR3 groups in the mixed PCM library are eligible. We omit matching held roots there. A shared GM offset is always assigned to the same split. For groups with three or more zones, the top zone tests register extrapolation. The two-zone timpani and single-zone reverse cymbal have no separate score. Program 86 also holds a middle zone shared with another program’s high zone. For the eight single-zone effects, the same recording is tested at ±3 semitones.
* Choir programs 52 and 53 mix in up to 25% of the nearest VocalSet AA and UW spectra averaged over efforts. The cycles supply no attack measurements.
* For the players, take up to ten evenly spaced notes per source and dynamic. Reject weakly periodic or out-of-range estimates. Pitch comes from autocorrelation, vibrato from 4–8 Hz modulation of a tracked partial. The three dynamics set drive. The 100 Hz targets follow normalized amplitude and the oscillator mix estimated from the evolving band energies. Bow, wind and brass reserve all viola, oboe and horn recordings respectively. The gesture table has its own split described in [PLAYER.md](../../docs/PLAYER.md).

## Comparing revisions

For a comparison, put the four reference cards, the gesture header and the private engine in `build/before`. Add `--compare` to the commands above. The trainer checks the card size and all three errors. Listen to level-matched pairs in both orders.

[Scoring](score.mjs) runs the packed weights with the engine activation approximation in double precision. Band MAE is averaged over frames and bands. DDSP predicts 16 harmonic and eight noise bands at the frequencies in [rom_extractor.mjs](rom_extractor.mjs). The players have no spectral outputs. Their three-band estimate uses the sine, saw and noise mix before the envelope and filters. Level MAE compares predicted amplitude against peak-normalized RMS for the first 100 ms and for the full measured curve (800 ms for players, up to 320 ms for DDSP). These are control errors. The listening pairs check the separate end-to-end signal path.
