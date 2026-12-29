# The universal-gm library

<!-- reference -->

Neural 9 blends two sounds. Choose from twelve cores, including physical models, learned tones and grains.

```text
use "universal-gm"
```

It brings in [`instrument`](lib-instrument.md), [`gm-table`](lib-gm-table.md), and their functions work too.

Use `neural9_instrument` to pick a core and a tone for each side. Turn MORPH from A to B. MATTER and DRIVE depend on the core. Each knob runs from 0 to 127.

Use `universal_gm_entry` to look up a General MIDI program.

Table: Functions of universal-gm

| Function | What it does |
| --- | --- |
| [`universal_gm_families`](#universal-gm-families) | Lists the names of the 16 families of programs, eight programs to each. |
| [`universal_gm_names`](#universal-gm-names) | Lists the names of the 128 programs in order, from the single GM table. |
| [`universal_gm_entry`](#universal-gm-entry) | Returns what the General MIDI table has for a program. |
| [`_ugm_profile`](#ugm-profile) | Gives the envelope, vibrato and space that suit a program. |
| [`neural9_cores`](#neural9-cores) | Lists the twelve cores, each a way of making sound. |
| [`physical_model_presets`](#physical-model-presets) | Lists the modeled instruments of core 0, such as a grand piano, guitars, brass, saxophones and organs. |
| [`acoustic_drum_presets`](#acoustic-drum-presets) | Lists the twelve modeled acoustic drums and cymbals of core 0, programs 159 to 170. |
| [`drum_circuit_presets`](#drum-circuit-presets) | Lists the twelve drum machine sounds of core 0, programs 147 to 158. |
| [`_n9_circuit`](#n9-circuit) | Turns an entry of `drum_circuit_presets` into a recipe, with the same sound as A and B. |
| [`neural9_drum_kit_defaults`](#neural9-drum-kit-defaults) | Lists the eight pads of the usual kit: kick, snare, two hats, conga, tom, rim and cymbal. |
| [`neural9_core_voices`](#neural9-core-voices) | Lists the starting sounds of a core. |
| [`physical_program`](#physical-program) | Finds a modeled instrument by its program number. |
| [`neural9_recipes`](#neural9-recipes) | Lists the ready sounds of the instrument, each a pair of sounds with every knob set. |
| [`neural9_instrument`](#neural9-instrument) | Builds an instrument that blends from sound A to sound B with its MORPH knob. |
| [`neural9_chip`](#neural9-chip) | Builds an instrument with both sounds on the same core. |
| [`neural9_sound_presets`](#neural9-sound-presets) | Lists complete sounds of up to four voices, with filter, envelopes and patch routes. |

## universal_gm_families

```text
universal_gm_families()
```

Lists the names of the 16 families of programs, eight programs to each.

Returns: (list of strings) 16 names, from "Piano" to "Sound FX".

```spl alone
use "universal-gm"
let program = 73
say universal_gm_families()[floor(program / 8)]
```

```result
Pipe
```

See also: [`universal_gm_names`](lib-universal-gm.md#universal-gm-names).

## universal_gm_names

```text
universal_gm_names()
```

Lists the names of the 128 programs in order, from the single GM table.

Returns: (list of strings) 128 names.

```spl alone
use "universal-gm"
let names = universal_gm_names()
say names[40] + " and " + names[42]
```

```result
Violin and Cello
```

See also: [`universal_gm_families`](lib-universal-gm.md#universal-gm-families), [`universal_gm_entry`](lib-universal-gm.md#universal-gm-entry), [`gm_table`](lib-gm-table.md#gm-table), [`gm_names`](lib-gm-bank.md#gm-names).

## universal_gm_entry

```text
universal_gm_entry(prog)
```

Returns what the General MIDI table has for a program. Each entry gives the model or synth patch and its level adjustment.

Table: Parameters of universal_gm_entry

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` | number | The program, 0 to 127. A number outside goes to the nearest end. |

Returns: (map) `prog`, `name`, `label`, `family`, `cat`, `group`, `source`, `preset`, `trim`, `reason`, `needs_hearing` and `refit`.

```spl alone
use "universal-gm"
let e = universal_gm_entry(12)
say f"{e.name}: {e.source} ({e.preset})"
```

```result
Marimba: model (Marimba, model)
```

See also: [`gm_entry`](lib-gm-table.md#gm-entry), [`gm_table`](lib-gm-table.md#gm-table).

## _ugm_profile

```text
_ugm_profile(prog)
```

Gives the envelope, vibrato and space that suit a program.

Table: Parameters of _ugm_profile

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` | number | The program, 0 to 127. A number outside goes to the nearest end. |

Returns: (map) `atk`, `dec` and `rel` in seconds, and `sus`, `vib`, `breath` and `space` from 0 to 1.

```spl alone
use "universal-gm"
say _ugm_profile(73)
```

```result
{atk: 0.032, dec: 0.22, sus: 0.88, rel: 0.22, vib: 0.28, breath: 0.36, space: 0.2}
```

See also: [`neural9_instrument`](lib-universal-gm.md#neural9-instrument).

## neural9_cores

```text
neural9_cores()
```

Lists the twelve cores, each a way of making sound.

Returns: (list of maps) For each core `id`, 0 to 11, and `tag`, `name`, `cat` and `sub`, a line about it.

> **Note:** They are 0 acoustic, 1 analog, 2 FM, 3 wave cube, 4 granular, 5 plucked and bowed, and 6 bells. Then come 7 voice, 8 West Coast, 9 samples, 10 additive and organ, and 11 wave cubes.

```spl alone
use "universal-gm"
for c in neural9_cores()
  say f"{c.id} {c.name}"
end
```

```result
0 Acoustic ROM
1 VA Analog
2 6-Op FM
3 Wave cube / PD
4 Granular Cloud
5 Pluck / Bow
6 Modal / Bell
7 Vocal Tract
8 West Coast
9 PCM Sampler
10 Additive & Organ
11 Wave cubes
```

See also: [`neural9_core_voices`](lib-universal-gm.md#neural9-core-voices), [`neural9_instrument`](lib-universal-gm.md#neural9-instrument).

## physical_model_presets

```text
physical_model_presets()
```

Lists the modeled instruments of core 0, such as a grand piano, guitars, brass, saxophones and organs.

Returns: (list of maps) For each one `prog`, the program number for core 0, with its `name` and `sub`, a line about it, and its settings.

> **Note:** The programs are 131 to 146 and 171 to 182.

```spl alone
use "universal-gm"
for m in physical_model_presets()
  say f"{m.prog} {m.name}"
end
```

```result
131 Model Grand Piano 3
132 Model Nylon Guitar
133 Model Steel Guitar
134 Model Electric Guitar
135 Model Electric Bass
136 Model Picked Bass
137 Model Upright Bass
138 Model Trumpet
139 Model Flugelhorn
140 Model Trombone
141 Model French Horn
142 Model Tuba
```

See also: [`physical_program`](lib-universal-gm.md#physical-program), [`neural9_instrument`](lib-universal-gm.md#neural9-instrument).

## acoustic_drum_presets

```text
acoustic_drum_presets()
```

Lists the twelve modeled acoustic drums and cymbals of core 0, programs 159 to 170.

Returns: (list of maps) For each one `name`, `sub`, `prog` and the settings of its knobs, 0 to 127.

```spl alone
use "universal-gm"
let kick = acoustic_drum_presets()[0]
say kick.name
design.instrument instrument=neural9_instrument(0, 0, kick.prog, kick.prog)
```

```result
Jazz Kick (Modeled)
```

See also: [`drum_circuit_presets`](lib-universal-gm.md#drum-circuit-presets), [`neural9_instrument`](lib-universal-gm.md#neural9-instrument).

## drum_circuit_presets

```text
drum_circuit_presets()
```

Lists the twelve drum machine sounds of core 0, programs 147 to 158.

Returns: (list of maps) For each one `name`, `sub`, `prog` and the settings of its knobs, 0 to 127.

```spl alone
use "universal-gm"
for d in drum_circuit_presets()
  say f"{d.prog} {d.name}"
end
```

```result
147 Boom Kick
148 Club Kick
149 Boom Snare
150 Club Snare
151 Analog Tom
152 Analog Conga
153 Rimshot
154 Hand Clap
155 Closed Hat
156 Open Hat
157 Crash Cymbal
158 Cowbell
```

See also: [`acoustic_drum_presets`](lib-universal-gm.md#acoustic-drum-presets), [`neural9_drum_kit_defaults`](lib-universal-gm.md#neural9-drum-kit-defaults).

## _n9_circuit

```text
_n9_circuit(d)
```

Turns an entry of `drum_circuit_presets` into a recipe, with the same sound as A and B.

Table: Parameters of _n9_circuit

| Parameter | Type | Description |
| --- | --- | --- |
| `d` | map | The entry. |

Returns: (map) The recipe, in the form that `neural9_recipes` lists.

```spl alone
use "universal-gm"
say _n9_circuit(drum_circuit_presets()[7])
```

```result
{name: "Hand Clap", cat: "★ Drum Circuits", sub: "Four-burst BP noise hand clap + tail", ca: 0, cb: 0, pa: 154, pb: 154, morph: 0, matter: 66, drive: 70, uni: 44, strike: 76, bright: 50, space: 22}
```

See also: [`neural9_recipes`](lib-universal-gm.md#neural9-recipes), [`drum_circuit_presets`](lib-universal-gm.md#drum-circuit-presets).

## neural9_drum_kit_defaults

```text
neural9_drum_kit_defaults()
```

Lists the eight pads of the usual kit: kick, snare, two hats, conga, tom, rim and cymbal.

Returns: (list of maps) For each pad its `name`, its programs `pa` and `pb`, and the settings of its knobs.

```spl alone
use "universal-gm"
for pad in neural9_drum_kit_defaults()
  say f"{pad.name} {pad.pa}"
end
```

```result
KICK 148
SNARE 150
HAT 155
OPEN 156
CONGA 152
TOM 151
RIM 153
CYMBAL 157
```

See also: [`drum_circuit_presets`](lib-universal-gm.md#drum-circuit-presets).

## neural9_core_voices

```text
neural9_core_voices(core_idx)
```

Lists the starting sounds of a core.

Table: Parameters of neural9_core_voices

| Parameter | Type | Description |
| --- | --- | --- |
| `core_idx` | number | The core, 0 to 11. |

Returns: (list of maps) For each one `name`, `sub`, `matter`, `drive` and `prog`.

```spl alone
use "universal-gm"
let v = neural9_core_voices(2)[0]
say v.name
design.instrument instrument=neural9_instrument(2, 2, v.prog, v.prog)
```

```result
Alg-5 Tine E.Piano
```

See also: [`neural9_cores`](lib-universal-gm.md#neural9-cores), [`physical_model_presets`](lib-universal-gm.md#physical-model-presets).

## physical_program

```text
physical_program(models, prog)
```

Finds a modeled instrument by its program number.

Table: Parameters of physical_program

| Parameter | Type | Description |
| --- | --- | --- |
| `models` | list of maps | The list that `physical_model_presets` returned. |
| `prog` | number | The program. |

Returns: (map) The entry. A number that is not in the list gives the first one, the grand piano.

```spl alone
use "universal-gm"
say physical_program(physical_model_presets(), 144).name
```

```result
Model Alto Sax
```

See also: [`physical_model_presets`](lib-universal-gm.md#physical-model-presets).

## neural9_recipes

```text
neural9_recipes()
```

Lists the ready sounds of the instrument, each a pair of sounds with every knob set.

Returns: (list of maps) For each one `name`, `cat` and `sub`, the cores `ca` and `cb`, the programs `pa` and `pb`, and the knobs from 0 to 127.

> **Note:** Set the knobs from the recipe and add its optional `trim` in dB to the instrument gain.

```spl alone
use "universal-gm"
let r = neural9_recipes()[4]
say r.name
design.instrument instrument=neural9_instrument(r.ca, r.cb, r.pa, r.pb)
```

```result
Model Electric Bass
```

See also: [`neural9_instrument`](lib-universal-gm.md#neural9-instrument), [`neural9_sound_presets`](lib-universal-gm.md#neural9-sound-presets).

## neural9_instrument

```text
neural9_instrument(core_a, core_b, prog_a, prog_b)
```

Builds an instrument that blends from sound A to sound B with its MORPH knob.

Table: Parameters of neural9_instrument

| Parameter | Type | Description |
| --- | --- | --- |
| `core_a` | number | The core of sound A, 0 to 11. |
| `core_b` | number | The core of sound B, 0 to 11. |
| `prog_a` | number | The tone for A, 0 to 182. In core 0, learned tones run from 0 to 127 and models from 128 to 182. |
| `prog_b` | number | The program of sound B, 0 to 182. |

Returns: (map) The instrument, ready for `design.instrument`. A number out of range goes to the nearest end.

> **Note:** The envelope comes from sound A.

```spl alone
use "universal-gm"
track.select track=2
design.instrument instrument=neural9_instrument(1, 6, 81, 14)
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "BUILT"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].cons: was 100, now 50
song.tracks[2].patch.ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`neural9_cores`](lib-universal-gm.md#neural9-cores), [`design.instrument`](cmd-design.md#design-instrument).

## neural9_chip

```text
neural9_chip(prog_a, prog_b, chip_mode)
```

Builds an instrument with both sounds on the same core.

Table: Parameters of neural9_chip

| Parameter | Type | Description |
| --- | --- | --- |
| `prog_a` | number | The program of sound A, 0 to 182. |
| `prog_b` | number | The program of sound B, 0 to 182. |
| `chip_mode` | number | The core for both, 0 to 11. |

Returns: (map) The instrument, ready for `design.instrument`.

```spl alone
use "universal-gm"
track.select track=2
design.instrument instrument=neural9_chip(4, 16, 2)
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "BUILT"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].cons: was 100, now 50
song.tracks[2].patch.ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`neural9_instrument`](lib-universal-gm.md#neural9-instrument), [`neural9_cores`](lib-universal-gm.md#neural9-cores).

## neural9_sound_presets

```text
neural9_sound_presets()
```

Lists complete sounds of up to four voices, with filter, envelopes and patch routes.

Returns: (list of maps) For each one `name`, `cat` and `sub`, the settings of the filter and the envelopes, and `voices`, a map for each voice.

```spl alone
use "universal-gm"
for p in neural9_sound_presets()
  say f"{p.name}, {len(p.voices)} voices"
end
```

```result
Single saw, 1 voices
Four choir voices, 1 voices
Warm nylon strings, 1 voices
Warm brass, 3 voices
Reedy tenor sax, 1 voices
Strings to choir, 4 voices
Ladder sub, 2 voices
Twin saw brass, 2 voices
Octave chorus pad, 3 voices
Squelch bass, 1 voices
Crystal piano, 2 voices
Three-voice FM bell, 3 voices
```

See also: [`neural9_recipes`](lib-universal-gm.md#neural9-recipes).

## Related topics

- [Models of instruments](../models.md)
- [The sound of a track](../sound.md)
