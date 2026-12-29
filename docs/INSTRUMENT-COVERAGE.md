# Instrument coverage

**77 instruments have a dedicated SPL declaration, factory patch and Model Lab panel.**
Of these, 73 use the model family and four use drums.
Together they cover 75 GM programs, the 47-note channel 10 kit, Cornett and Flugelhorn.
Jazz and clean guitar (26 and 27) use the same electric guitar with separate GM level trims.

All 128 programs and 47 kit notes are playable.
Program numbers start at zero. Add one for keyboards numbered from 1.
Drum note numbers stay unchanged.

## Instruments you can edit

Open the named model patch, adjust its controls and save a copy. To work from code, start with [the InstrumentKit example](../kits/instrument-kit/SKILL.md). Each ID below names a file in `ui/spl/instruments/`. For example, [concert-grand.spl](../ui/spl/instruments/concert-grand.spl) declares the hammer, strings and soundboard controls for Grand piano.

The body column names the panel model and the [GM Room object](../ui/table/gm-room.json). Where they differ, the panel comes first. Automatic placement also checks the sounding layers of the selected patch.

| GM | SPL ID | Panel body and Room object | Preview note |
|---|---|---|---|
| 0 | `concert-grand` | `piano` | 60 |
| 1 | `upright-piano` | `upright-piano` | 60 |
| 2 | `electric-grand` | `electric-grand` | 60 |
| 3 | `honky-tonk-piano` | `upright-piano` | 60 |
| 4 | `tine-piano` | `tine-piano` | 60 |
| 6 | `harpsichord` | `harpsichord` | 65 |
| 7 | `clav-keys` | `clav` | 60 |
| 8 | `celesta` | `celesta` | 72 |
| 9 | `glockenspiel` | `glockenspiel` | 84 |
| 10 | `music-box` | `music-box` | 77 |
| 11 | `vibraphone` | `concert-vibraphone` | 60 |
| 12 | `marimba` | `marimba` | 60 |
| 13 | `xylophone` | `xylophone` | 72 |
| 14 | `tubular-bells` | `tubular-bells` | 60 |
| 15 | `dulcimer` | `dulcimer` | 64 |
| 16 | `drawbar-organ` | `tonewheel-organ` | 60 |
| 17 | `percussion-organ` | `tonewheel-organ` | 60 |
| 18 | `rock-organ` | `tonewheel-organ` | 60 |
| 19 | `pipe-organ` | `pipe-organ` | 60 |
| 20 | `harmonium` | `harmonium` | 60 |
| 21 | `accordion` | `accordion` | 60 |
| 22 | `harmonica` | `harmonica` | 67 |
| 23 | `bandoneon` | `bandoneon` | 60 |
| 24 | `nylon-guitar` | `nylon-guitar` | 60 |
| 25 | `steel-guitar` | `steel-guitar` | 60 |
| 26, 27 | `electric-guitar` | `electric-guitar` | 60 |
| 28 | `muted-guitar` | `electric-guitar` | 60 |
| 29 | `overdriven-guitar` | `overdriven-guitar` | 60 |
| 30 | `distortion-guitar` | `overdriven-guitar` | 60 |
| 31 | `guitar-harmonics` | `electric-guitar` | 60 |
| 32 | `upright-bass` | `upright-bass` | 43 |
| 33 | `finger-bass` | `finger-bass` | 43 |
| 34 | `picked-bass` | `finger-bass` | 43 |
| 35 | `fretless-bass` | `fretless-bass` | 43 |
| 36 | `slap-bass` | `finger-bass` | 43 |
| 37 | `popped-bass` | `finger-bass` | 43 |
| 40 | `violin` | `violin` | 69 |
| 42 | `cello` | `cello` | 48 |
| 47 | `kettle-drum` | `kettle` with the timpani body | 48 |
| 56 | `trumpet` | `trumpet` | 60 |
| 57 | `trombone` | `trombone` | 60 |
| 58 | `tuba` | `tuba` | 40 |
| 59 | `muted-trumpet` | `muted-trumpet` | 64 |
| 60 | `french-horn` | `horn` | 53 |
| 61 | `brass-section` | `trumpet`, `trombone` and `saxophone` (alto) in the panel, `trumpet` in the Room | 55 |
| 64 | `soprano-sax` | `soprano-sax` | 67 |
| 65 | `alto-sax` | `saxophone` | 60 |
| 66 | `tenor-sax` | `tenor-sax` | 55 |
| 67 | `baritone-sax` | `baritone-sax` | 48 |
| 68 | `oboe` | `oboe` | 60 |
| 69 | `english-horn` | `english-horn` | 55 |
| 70 | `bassoon` | `bassoon` | 48 |
| 71 | `clarinet` | `clarinet` | 60 |
| 72 | `piccolo` | `piccolo` | 79 |
| 73 | `flute` | `flute` | 72 |
| 74 | `recorder` | `recorder` | 72 |
| 75 | `pan-pipes` | `pan-pipes` | 72 |
| 76 | `blown-bottle` | `blown-bottle` | 60 |
| 77 | `shakuhachi` | `shakuhachi` | 65 |
| 78 | `whistle` | Six-hole tin whistle in the panel, `whistle` (bellows) in the Room | 79 |
| 79 | `ocarina` | Transverse clay flute in the panel, `ocarina` in the Room | 72 |
| 104 | `sitar` | `sitar` | 60 |
| 105 | `banjo` | `banjo` | 60 |
| 106 | `shamisen` | `shamisen` | 60 |
| 107 | `koto` | `koto` | 60 |
| 108 | `kalimba` | `kalimba` | 67 |
| 109 | `bagpipe` | `bagpipe` with the drones spread for the panel | 72 |
| 111 | `shehnai` | `shehnai` | 65 |
| 112 | `crotales` | `crotales` | 79 |
| 113 | `agogo` | `agogo` | 65 |
| 114 | `steel-pan` | `steel-pan` | 60 |
| 115 | `woodblock` | `woodblock` | 72 |
| 116 | `taiko` | `taiko` | 43 |
| 117 | `melodic-tom` | `melodic-tom` | 50 |
| — | `cornett` | `cornett` | 60 |
| — | `flugelhorn` | `flugelhorn` | 60 |
| Channel 10 | `gm-kit` | `kick`, `snare`, `floor-tom`, `closed-hat`, `crash` | 38 |

The [instrument list](../kits/instrument-kit/instruments.json) names each declaration.
[Voice bindings](../tools/model-lab-voices.json) connect the controls to sound parameters.
The [artwork tool](../tools/model-lab-art.mjs) projects Table geometry and [wind instrument studies](../tools/model-lab-parts.mjs) into panel artwork. It leaves out the mechanical players and their rails.
Program 47 puts the copper bowl, stand and pedal on the Room's kettle slot. Chipmunk keeps its singing kettle when used separately.
The kit combines five Room meshes with a note selector.

## General MIDI tracker

The [program table](../ui/os/doc/gm-table.js) selects 96 model-bank entries and
32 synthesizer patches. No program selects a neural preset.
A program counts here when its [factory patch](../ui/presets/patches.json)
has a matching instrument family and ID.

| Family | Ported programs | Other programs |
|---|---|---|
| Piano | 0–4, 6, 7 | 5 |
| Chromatic percussion | 8–15 | — |
| Organ | 16–23 | — |
| Guitar | 24–31 | — |
| Bass | 32–37 | 38, 39 |
| Strings | 40, 42, 47 | 41, 43–46 |
| Ensemble | — | 48–55 |
| Brass | 56–61 | 62, 63 |
| Reed | 64–71 | — |
| Pipe | 72–79 | — |
| Synth lead | — | 80–87 |
| Synth pad | — | 88–95 |
| Synth FX | — | 96–103 |
| Ethnic | 104–109, 111 | 110 |
| Percussive | 112–117 | 118, 119 |
| Sound FX | — | 120–127 |
| **Total** | **75** | **53** |

The [kit panel](../ui/spl/instruments/gm-kit.spl) keeps all 47
[drum zones](../ui/spl/instruments/gm-drums.spl) on notes 35–81.
The four pairs set level and pitch for drums, metal, hand percussion and small percussion.
Each hit takes the current settings when it starts. Melodic Tom remains a separate pitched sound.

## What remains

| Destination | Programs outside this panel set |
|---|---|
| Deferred strings | 41, 43–46, 48, 49, 110 |
| Deferred voices | 52, 53 |
| Analog | 38, 50, 51, 62, 63, 80–82, 84, 86, 87, 89, 90, 94, 95, 97, 102, 118 |
| FM | 5, 39, 83, 88, 92, 93, 96, 98–100, 103 |
| Rack | 54 (deferred synth choir), 85, 91, 101 |
| Rack effects and hits | 55, 119–127 |

These are proposed destinations. The six-operator piano (5) is in the model bank.
The synth drum (118) uses oscillators. Programs 40 and 42 already had panels.

The recording fitter supports 55 of the 77 instruments.
Bandoneon, brass section and bagpipe retain their second voice.
Rock organ and the two amplified guitars keep their signal graphs.
The recording fitter requires a supported single sound source.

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
S88_ENGINE_DIR=build/next node tests/model-panel.test.mjs 1
S88_ENGINE_DIR=build/next node tests/model-panel-automation.test.mjs upright-piano
S88_ENGINE_DIR=build/next node tests/model-kit-zones.test.mjs
```

For a GM change, compare the program table with the generated factory presets and the SPL mirror at `ui/spl/libraries/gm-table.spl`. Play the original and the port across the key range at soft and hard velocities, then save and reopen the edited sound. Keep listening status separate from port status. The GM table still flags 58 programs for listening, including Melodic Tom. See the [GM audit](GM-MODELS.md) for earlier measurements.
