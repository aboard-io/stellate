# General MIDI sounds

[The program table](../ui/os/doc/gm-table.js) picks a physical model for 96 programs and a synth patch for 32. Channel 10 uses a kit with 47 zones. The library, file import and SPL use the same assignments. If a preset is missing, the lookup returns no patch.

[Instrument coverage](INSTRUMENT-COVERAGE.md) lists the bodies, controls and preview notes. [The player](PLAYER.md) describes how a note moves the controls. [Networks](NETWORKS.md) lists the learned gestures, voices and Neural 9 tones.

## Checking a program

1. Change the program table and run `node tools/spl_gm_table.mjs` to refresh the SPL copy.
2. Check the preset and its light setting. Play soft, medium and loud notes across the range. Match levels before comparing recordings.
3. Run `tests/gm-models.test.mjs` and `tests/networks.test.mjs` with the private engine. They check tuning, loudness, note release, pedal, bend, modulation, voice stealing, CPU cost and card requests.
4. Listen blind in both orders, solo and with the rest of the song. Check the attack, the held note and how it ends.
