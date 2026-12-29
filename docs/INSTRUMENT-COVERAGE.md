# Instrument coverage

**20 instruments have a dedicated SPL declaration, a factory patch and a Model Lab face.** Nineteen use the `model` family and Melodic Tom uses `drums`. Eighteen correspond to General MIDI programs. Cornett and Flugelhorn are additional sounds.

Pending means the existing sound still needs an InstrumentKit port. You can already play all 128 GM programs and all 47 notes of the channel 10 drum kit. Program numbers below start at zero. If a keyboard starts at 1, add one to the program number. Drum note numbers stay unchanged.

## Instruments you can edit

Open the named model patch, adjust its controls and save a copy. To work from code, start with [the InstrumentKit example](../kits/instrument-kit/SKILL.md). Each ID below names a file in `ui/spl/instruments/`. For example, [concert-grand.spl](../ui/spl/instruments/concert-grand.spl) declares the hammer, strings and soundboard controls for Grand piano.

| GM | SPL ID | Table object | Preview note |
|---|---|---|---|
| 0 | `concert-grand` | `piano` | 60 |
| 8 | `celesta` | `celesta` | 72 |
| 11 | `vibraphone` | `vibraphone` | 60 |
| 12 | `marimba` | `marimba` | 60 |
| 24 | `nylon-guitar` | `guitar` | 60 |
| 25 | `steel-guitar` | `steel-guitar` | 60 |
| 40 | `violin` | `violin` | 69 |
| 42 | `cello` | `cello` | 48 |
| 56 | `trumpet` | `trumpet` | 60 |
| 57 | `trombone` | `trombone` | 60 |
| 58 | `tuba` | `tuba` | 40 |
| 60 | `french-horn` | `horn` | 53 |
| 65 | `alto-sax` | `saxophone` | 60 |
| 68 | `oboe` | `oboe` | 60 |
| 70 | `bassoon` | `bassoon` | 48 |
| 71 | `clarinet` | `clarinet` | 60 |
| 73 | `flute` | `flute` | 72 |
| 117 | `melodic-tom` | `melodic-tom` | 50 |
| — | `cornett` | `cornett` | 60 |
| — | `flugelhorn` | `flugelhorn` | 60 |

The [allowlist](../kits/instrument-kit/instruments.json) limits this set to approved instruments with completed Table artwork at `175661c78`. [Voice bindings](../tools/model-lab-voices.json) connect each control to a specific sound parameter. [The artwork tool](../tools/model-lab-art.mjs) projects those meshes into paths for the panel. The piano uses Grab3D’s CC0 Grand piano case and Stellate’s action and keyboard.

## General MIDI tracker

The [program table](../ui/os/doc/gm-table.js) selects 96 model-bank entries and 32 synthesizer patches. It selects zero Neural-DDSP presets. The model bank includes composite patches and synthesized effects. Count a port only when the [factory patch](../ui/presets/patches.json) carries a matching `instrument.family` and `instrument.id`.

| Family | Ported programs | Pending programs |
|---|---|---|
| Piano | 0 | 1–7 |
| Chromatic percussion | 8, 11, 12 | 9, 10, 13–15 |
| Organ | — | 16–23 |
| Guitar | 24, 25 | 26–31 |
| Bass | — | 32–39 |
| Strings | 40, 42 | 41, 43–47 |
| Ensemble | — | 48–55 |
| Brass | 56–58, 60 | 59, 61–63 |
| Reed | 65, 68, 70, 71 | 64, 66, 67, 69 |
| Pipe | 73 | 72, 74–79 |
| Synth lead | — | 80–87 |
| Synth pad | — | 88–95 |
| Synth FX | — | 96–103 |
| Ethnic | — | 104–111 |
| Percussive | 117 | 112–116, 118, 119 |
| Sound FX | — | 120–127 |
| **Total** | **18** | **110** |

The [channel 10 kit](../ui/spl/instruments/gm-drums.spl) is a separate set of 47 zones, notes 35–81. All 47 still need a port. Melodic Tom is a pitched instrument on program 117. It does not replace those zones.

## What remains

- **Recording fits.** Model a Recording can fit 18 of the 20 instruments above. Cornett and Melodic Tom play in Model Lab but still need support in the recording fitter.
- **39 multi-operator patches.** All 32 synth programs and seven model-bank patches use more than one active operator. The seven are bandoneon (23), tremolo and pizzicato strings (44, 45), both string ensembles (48, 49), brass section (61) and bagpipe (109). Preserve how the parts mix and respond to playing together.
- **Three connected instruments.** Rock organ (18) connects a tonewheel to gain and an effect. Overdriven and distortion guitars (29, 30) feed an electric guitar into Fuzz Lab. These are `NET` signal graphs. Their parts and connections need to survive recall.
- **68 other single-operator patches.** Some share a sound source with a ported instrument, including muted trumpet (59) and fiddle (110). Check the articulation, defaults and artwork for each variant. Several sounds lack a matching Table object, including accordion, harmonica, recorder, banjo and multiple sound effects. A related mesh alone does not qualify a sound for this set.
- **Remaining SDK families.** Dedicated declarations for `rack`, `analog`, `cubic`, `fm`, `sampler` and `voice` are pending. The `model` and `drums` families are partially covered. Keep a distinct control set for each instrument.
- **Neural-DDSP and hybrids.** [Universal GM](../ui/spl/instruments/universal-gm.spl), [Neural reed synth](../ui/spl/instruments/hybrids/neural-reed-synth.spl) and [Glass choir pluck](../ui/spl/instruments/hybrids/glass-choir-pluck.spl) remain separate instruments. Their ports are pending outside the 128 selected GM presets.
- **Granular synthesis remains available.** Grain piano, Grain choir and Bell dust use the `SPECTRA` grain mode. Preserve the source material and grain controls when these sounds move. Beat Lab and Delay Lab also have granular effects. An insert preset is separate from a generator port.

## Verify a change

Run these checks from the repository root after changing a declaration, a binding or a factory preset.

```sh
node tools/instrument-lab.mjs --check
node tools/model-lab-catalog.mjs --check
node tools/compile-model-voices.mjs --check
node tools/model-lab-art.mjs --check
node tests/instrument-kit.test.mjs
node tests/model-lab-scores.test.mjs
```

For a GM change, compare the program table with the generated factory presets and the SPL mirror at `ui/spl/libraries/gm-table.spl`. Play the original and the port across the key range at soft and hard velocities, then save and reopen the edited sound. Keep listening status separate from port status. The GM table still flags 58 programs for listening, including Melodic Tom. See the [GM audit](GM-MODELS.md) for earlier measurements.
