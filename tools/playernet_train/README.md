# Rebuilding the learned instruments

Use Node and Python 3 from the checkout root.

```sh
node tools/playernet_train/train_cards.mjs --seed 8801 --out build/cards
```

The trainer writes one binary and a JSON record. By default the binary goes in `ui/cards` and the record in [records](records/neural9-morph.card.json). It uses the base seed plus four, 12 epochs and the checkpoint with the lowest quantized training error.

## Inventory

[The manifest](sources.json) is the complete allowlist. It includes the exact file names, byte lengths and SHA-256 digests. List hashes cover the ordered array of triples encoded as compact ASCII JSON. The digest in [inventory.py](inventory.py) pins the reviewed manifest, including the instrument assignments and license statements. Review the recording rights, credit and partitions again before changing that digest. The trainer checks the inventory before fitting. Files beside the listed files are ignored. Neither script accepts an audio directory.

* The FluidR3 GM card supplies program and zone metadata. Only the listed FluidR3 groups in the mixed PCM library are eligible. We omit matching held roots there. A shared GM offset is always assigned to the same split. For groups with three or more zones, the top zone tests register extrapolation. The two-zone timpani and single-zone reverse cymbal have no separate score. Program 86 also holds a middle zone shared with another program’s high zone. For the eight single-zone effects, the same recording is tested at ±3 semitones.
* Choir programs 52 and 53 mix in up to 25% of the nearest VocalSet AA and UW spectra averaged over efforts. The cycles supply no attack measurements.

For a comparison, put the reference binary in `build/before` and add `--compare`. The trainer checks the card size and all three errors.

[Scoring](score.mjs) runs the packed weights with the engine activation approximation in double precision. Band MAE is averaged over frames and bands. DDSP predicts 16 harmonic and eight noise bands at the frequencies in [rom_extractor.mjs](rom_extractor.mjs). Level MAE compares predicted amplitude against peak-normalized RMS for the first 100 ms and for the full measured curve (up to 320 ms).
