# The universal-gm library

<!-- reference -->

UNIVERSAL-GM: One trained Neural-DDSP Universal Instrument covering all 128 GM programs (0..127).

```text
use "universal-gm"
```

It brings in [`instrument`](lib-instrument.md), and their functions work too.

Table: Functions of universal-gm

| Function | What it does |
| --- | --- |
| [`universal_gm_families`](#universal-gm-families) |  |
| [`universal_gm_names`](#universal-gm-names) |  |
| [`_ugm_profile`](#ugm-profile) |  |
| [`neural9_cores`](#neural9-cores) | NEURAL9 COPROCESSOR: 12 unified synthesis cores (including PCM Sampler, Additive & Organ, and All 93 Wavecubes!). |
| [`physical_model_presets`](#physical-model-presets) | Explicit program IDs keep the non-piano voices stable. |
| [`acoustic_drum_presets`](#acoustic-drum-presets) | All 12 fitted C++ acoustic drum & B20 bronze cymbal models (program 159..170 on Core 0 ACU). |
| [`drum_circuit_presets`](#drum-circuit-presets) | All 12 real C++ analog drum circuits embedded inside Neural9 (program 147..158 on Core 0 ACU). |
| [`_n9_circuit`](#n9-circuit) | The kit and the recipe menu refer to the same twelve circuit programs. |
| [`neural9_drum_kit_defaults`](#neural9-drum-kit-defaults) |  |
| [`neural9_core_voices`](#neural9-core-voices) | Core-specific voice archetypes for Neural9 cores 1..11 (Core 0 ACU uses physical_model_presets + drum_circuit_presets + acoustic_drum_presets + 128 GM ROM). |
| [`physical_program`](#physical-program) |  |
| [`neural9_recipes`](#neural9-recipes) |  |
| [`neural9_instrument`](#neural9-instrument) | Build ONE Neural9 CoProcessor instrument morphing continuously between CORE_A/PROG_A and CORE_B/PROG_B. |
| [`universal_gm_chip`](#universal-gm-chip) |  |
| [`universal_gm_continuum`](#universal-gm-continuum) |  |
| [`universal_gm_instrument`](#universal-gm-instrument) |  |
| [`neural9_sound_presets`](#neural9-sound-presets) | Curated Whole-Sound Presets (reset all 4 voices, XY pad, 12-point patch matrix, filter & envelopes at once!) Patch modes: 1=FM, 2=RING, 3=SUB, 4=EXCITE, 5=FOLD, 6=MASK. |

## universal_gm_families

```text
universal_gm_families()
```

## universal_gm_names

```text
universal_gm_names()
```

## _ugm_profile

```text
_ugm_profile(prog)
```

Table: Parameters of _ugm_profile

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` |  |  |

## neural9_cores

```text
neural9_cores()
```

NEURAL9 COPROCESSOR: 12 unified synthesis cores (including PCM Sampler, Additive & Organ, and All 93 Wavecubes!).

## physical_model_presets

```text
physical_model_presets()
```

Explicit program IDs keep the non-piano voices stable. Programs 128–130 are legacy grand aliases.

## acoustic_drum_presets

```text
acoustic_drum_presets()
```

All 12 fitted C++ acoustic drum & B20 bronze cymbal models (program 159..170 on Core 0 ACU).

## drum_circuit_presets

```text
drum_circuit_presets()
```

All 12 real C++ analog drum circuits embedded inside Neural9 (program 147..158 on Core 0 ACU).

## _n9_circuit

```text
_n9_circuit(d)
```

The kit and the recipe menu refer to the same twelve circuit programs.

Table: Parameters of _n9_circuit

| Parameter | Type | Description |
| --- | --- | --- |
| `d` |  |  |

## neural9_drum_kit_defaults

```text
neural9_drum_kit_defaults()
```

## neural9_core_voices

```text
neural9_core_voices(core_idx)
```

Core-specific voice archetypes for Neural9 cores 1..11 (Core 0 ACU uses physical_model_presets + drum_circuit_presets + acoustic_drum_presets + 128 GM ROM).

Table: Parameters of neural9_core_voices

| Parameter | Type | Description |
| --- | --- | --- |
| `core_idx` |  |  |

## physical_program

```text
physical_program(models, prog)
```

Table: Parameters of physical_program

| Parameter | Type | Description |
| --- | --- | --- |
| `models` |  |  |
| `prog` |  |  |

## neural9_recipes

```text
neural9_recipes()
```

## neural9_instrument

```text
neural9_instrument(core_a, core_b, prog_a, prog_b)
```

Build ONE Neural9 CoProcessor instrument morphing continuously between CORE_A/PROG_A and CORE_B/PROG_B.

Table: Parameters of neural9_instrument

| Parameter | Type | Description |
| --- | --- | --- |
| `core_a` |  |  |
| `core_b` |  |  |
| `prog_a` |  |  |
| `prog_b` |  |  |

## universal_gm_chip

```text
universal_gm_chip(prog_a, prog_b, chip_mode)
```

Table: Parameters of universal_gm_chip

| Parameter | Type | Description |
| --- | --- | --- |
| `prog_a` |  |  |
| `prog_b` |  |  |
| `chip_mode` |  |  |

## universal_gm_continuum

```text
universal_gm_continuum(prog_a, prog_b)
```

Table: Parameters of universal_gm_continuum

| Parameter | Type | Description |
| --- | --- | --- |
| `prog_a` |  |  |
| `prog_b` |  |  |

## universal_gm_instrument

```text
universal_gm_instrument(prog)
```

Table: Parameters of universal_gm_instrument

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` |  |  |

## neural9_sound_presets

```text
neural9_sound_presets()
```

Curated Whole-Sound Presets (reset all 4 voices, XY pad, 12-point patch matrix, filter & envelopes at once!) Patch modes: 1=FM, 2=RING, 3=SUB, 4=EXCITE, 5=FOLD, 6=MASK.
