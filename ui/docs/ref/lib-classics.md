# The classics library

<!-- reference -->

The classics library holds whole instruments, each a single module in a rack: a silver bass machine, three keyboards, a semi-modular synthesizer and a cube of waves. It also has two short ways to write their notes.

```text
use "classics"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

Each function makes the module and puts the rack on the selected track. It also sets how the keys play: one voice or five, which key wins, and what is kept from one note to the next. The first knobs of each are the ones that lanes, LFOs and MIDI knobs move, as **RACK 1** and on.

Table: Functions of classics

| Function | What it does |
| --- | --- |
| [`classic`](#classic) | Makes one of the instruments alone in a rack. |
| [`keys_play`](#keys-play) | Sets how the keys of the selected track play. |
| [`silverfish`](#silverfish) | Makes SILVERFISH, a bass machine of one oscillator and one filter. |
| [`walnut`](#walnut) | Makes WALNUT, a synthesizer of three oscillators for one note at a time. |
| [`quintet`](#quintet) | Makes QUINTET, a synthesizer of five voices. |
| [`sided`](#sided) | An instrument with two sides, played POLY by VOICES in turn, or by all of them on one key with unison: WORD is its unit and its title. |
| [`chandelier`](#chandelier) | Six arms of three oscillators; with unison all eighteen are on the one key. |
| [`promenade`](#promenade) | Six voices of one oscillator, and up to three who walk beside them. |
| [`turnstile`](#turnstile) | Four oscillators through one filter: it stands once for its track, and hears which keys are down. |
| [`vespers`](#vespers) | Every key at once from one clock, and ten shutters; MIC takes whatever is to speak. |
| [`fieldcase`](#fieldcase) | Makes FIELD CASE, a synthesizer in two cases that is wired as it stands and can be wired again with cords. |
| [`wave_cube`](#wave-cube) | Makes WAVE CUBE, an instrument that plays one point in a set of waves. |
| [`orrery_movers`](#orrery-movers) | Gives the names of what can move a setting in ORRERY, such as an LFO, an envelope or the wheel. |
| [`orrery_moved`](#orrery-moved) | Gives the names of the settings that can be moved in ORRERY, such as the cutoff. |
| [`orrery`](#orrery) | Makes ORRERY, a synthesizer of twelve voices whose settings can move one another. |
| [`chords`](#chords) | Writes chords in a short form. |
| [`acid`](#acid) | Writes a line of notes from a string, one word for each step. |
| [`drone_lab`](#drone-lab) | Makes the whole Drone Lab in a rack. |
| [`fourth_hand`](#fourth-hand) | Makes the whole Fourth Hand in a rack. |
| [`sextant`](#sextant) | The Sextant, whole: six operators that bend one another, a voice for each key. |
| [`eighty_five`](#eighty-five) | Makes the whole STELLATE 85 in a rack. |

## classic

```text
classic(r, kind, title, at, rides, hold)
```

Makes one of the instruments alone in a rack. The four functions here with its name are made with it.

Table: Parameters of classic

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `kind` | string | The model: "silverfish", "walnut", "quintet" or "fieldcase". |
| `title` | string | The name on the faceplate. |
| `at` | map | The settings to start from, by name, such as `{cutoff: 400}`. |
| `rides` | list of strings | Up to 12 settings that lanes, LFOs and MIDI knobs can move, in order. |
| `hold` | number | How long the voice runs on after the key lifts, in milliseconds. |

Returns: (map) `r`, the rack, and `m`, the module.

> **Note:** It does not join the output of "fieldcase", which `fieldcase` does.

```spl alone
use "classics"
track.select track=2
let c = classic(rack("PLAIN"), "silverfish", "SILVERFISH", {cutoff: 700}, ["cutoff"], 1500)
say c.m.name
```

```result
SILVERFISH
```

See also: [`design.model`](cmd-design.md#design-model), [`design.ride`](cmd-design.md#design-ride), [`silverfish`](lib-classics.md#silverfish).

## keys_play

```text
keys_play(values)
```

Sets how the keys of the selected track play.

Table: Parameters of keys_play

| Parameter | Type | Description |
| --- | --- | --- |
| `values` | map | The settings: `glide`, `glideMode`, `keep`, `priority`, `again` and `voices`. [The song format](../song-format.md#patch) says what each does. |

```spl alone
use "classics"
track.select track=2
keys_play({keep: 1, priority: 1, glide: 80})
```

```result
song.tracks[2].patch.glide: was 0, now 80
song.tracks[2].patch.keep: was 0, now 1
song.tracks[2].patch.priority: was 0, now 1
```

See also: [`patch.value`](cmd-view.md#patch-value), [`track.mode`](cmd-track.md#track-mode).

## silverfish

```text
silverfish(r, at)
```

Makes SILVERFISH, a bass machine of one oscillator and one filter. It plays one note at a time and slides only into the notes that are marked so.

Table: Parameters of silverfish

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` | map | The settings to start from, by name, such as `{cutoff: 400}`. The names are in the table, without `i_`. An empty map leaves every knob as it is. |

Returns: (map) `r`, the rack, and `m`, the module.

Table: Knobs of silverfish

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -12 to 12 | 0 | -12 to 12 st |
| WAVE | `i_wave` `v` | 0 to 1 | 0 | 0 to 100 % |
| CUTOFF | `i_cutoff` `v` | 150 to 2600 | 500 | 150 to 2600 Hz |
| RESONANCE | `i_resonance` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| ENV | `i_env` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| DECAY | `i_decay` `v` | 0.2 to 2.5 | 0.5 | 0.2 to 2.5 s |
| ACCENT | `i_accent` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| VOLUME | `i_volume` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| DRIVE | `i_drive` `v` | 0 to 1 | 0 | 0 to 100 % |
| WILD | `i_wild` `v` | 0 to 1 | 0 | 0 to 100 % |
| SWEEP | `i_sweep` `v` | 0 to 2 | 1 | 0 to 2 |

```spl alone
use "classics"
track.select track=2
silverfish(rack("BASS"), {cutoff: 520, resonance: 0.78})
note.add notes=acid(36, "0 0/ 12! . 3 - 0 10!")
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 6
```

See also: [`acid`](lib-classics.md#acid), [`walnut`](lib-classics.md#walnut).

## walnut

```text
walnut(r, at)
```

Makes WALNUT, a synthesizer of three oscillators for one note at a time. The lowest key wins, and the envelopes start again only when every key has been let go.

Table: Parameters of walnut

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` | map | The settings to start from, by name, such as `{cutoff: 400}`. The names are in the table, without `i_`. An empty map leaves every knob as it is. |

Returns: (map) `r`, the rack, and `m`, the module.

Table: Knobs of walnut

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -2 to 2 | 0 | -2 to 2 st |
| GLIDE | `i_glide` `v` | 0 to 1 | 0 | 0 to 100 % |
| MOD_MIX | `i_mod_mix` `v` | 0 to 1 | 0 | 0 to 100 % |
| WHEEL | `i_wheel` `v` | 0 to 1 | 0 | 0 to 100 % |
| OSC_MOD | `i_osc_mod` `v` | 0 to 1 | 0 | 0 to 100 % |
| RANGE1 | `i_range1` `v` | 0 to 5 | 2 | 0 to 5 |
| WAVE1 | `i_wave1` `v` | 0 to 5 | 2 | 0 to 5 |
| RANGE2 | `i_range2` `v` | 0 to 5 | 2 | 0 to 5 |
| FREQ2 | `i_freq2` `v` | -7.5 to 7.5 | 0.06 | -7.5 to 7.5 st |
| WAVE2 | `i_wave2` `v` | 0 to 5 | 2 | 0 to 5 |
| RANGE3 | `i_range3` `v` | 0 to 5 | 1 | 0 to 5 |
| FREQ3 | `i_freq3` `v` | -7.5 to 7.5 | -0.05 | -7.5 to 7.5 st |
| WAVE3 | `i_wave3` `v` | 0 to 5 | 3 | 0 to 5 |
| FREE3 | `i_free3` `v` | 0 to 1 | 0 | 0 to 100 % |
| VOL1 | `i_vol1` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| VOL2 | `i_vol2` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| VOL3 | `i_vol3` `v` | 0 to 1 | 0 | 0 to 100 % |
| NOISE | `i_noise` `v` | 0 to 1 | 0 | 0 to 100 % |
| PINK | `i_pink` `v` | 0 to 1 | 0 | 0 to 100 % |
| FEEDBACK | `i_feedback` `v` | 0 to 1 | 0 | 0 to 100 % |
| CUTOFF | `i_cutoff` `v` | 27.5 to 28160 | 440 | 27.5 to 28160 Hz |
| EMPHASIS | `i_emphasis` `v` | 0 to 1 | 0.2 | 0 to 100 % |
| CONTOUR | `i_contour` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| FILTER_MOD | `i_filter_mod` `v` | 0 to 1 | 0 | 0 to 100 % |
| KEYS | `i_keys` `v` | 0 to 3 | 1 | 0 to 3 |
| ATTACK | `i_attack` `v` | 0.001 to 9 | 0.002 | 0.001 to 9 s |
| DECAY | `i_decay` `v` | 0.004 to 30 | 0.6 | 0.004 to 30 s |
| SUSTAIN | `i_sustain` `v` | 0 to 1 | 0.2 | 0 to 100 % |
| LOUD_ATTAC | `i_loud_attack` `v` | 0.001 to 14 | 0.002 | 0.001 to 14 s |
| LOUD_DECAY | `i_loud_decay` `v` | 0.004 to 30 | 0.8 | 0.004 to 30 s |
| LOUD_SUSTA | `i_loud_sustain` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| LET_GO | `i_let_go` `v` | 0 to 1 | 0 | 0 to 100 % |
| VOLUME | `i_volume` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| EXTERNAL | `i_external` `v` | 0 to 1 | 0 | 0 to 100 % |
| BEND | `i_bend` `v` | -7 to 7 | 0 | -7 to 7 st |
| ON1 to ON3 | `i_on1` `v` to `i_on3` `v` | 0 to 1 | 1 | 0 to 100 % |
| NOISE_ON | `i_noise_on` `v` | 0 to 1 | 1 | 0 to 100 % |
| FEEDBACK_O | `i_feedback_on` `v` | 0 to 1 | 1 | 0 to 100 % |

> **Note:** It has a GLIDE knob of its own, so the glide of the track is set to 0.

```spl alone
use "classics"
track.select track=2
walnut(rack("LEAD"), {cutoff: 900, emphasis: 0.4})
note.add notes=acid(48, "0 . 7 . 3 - 12 .")
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 4
```

See also: [`quintet`](lib-classics.md#quintet), [`patch.value`](cmd-view.md#patch-value).

## quintet

```text
quintet(r, at)
```

Makes QUINTET, a synthesizer of five voices. The voices are taken in turn, and each goes on from where it was.

Table: Parameters of quintet

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` | map | The settings to start from, by name, such as `{cutoff: 400}`. The names are in the table, without `i_`. An empty map leaves every knob as it is. With `unison` in the map, all five voices play one key. |

Returns: (map) `r`, the rack, and `m`, the module.

Table: Knobs of quintet

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -2 to 2 | 0 | -2 to 2 st |
| BEND | `i_bend` `v` | -7 to 7 | 0 | -7 to 7 st |
| FREQ_A | `i_freq_a` `v` | 0 to 48 | 24 | 0 to 48 st |
| SAW_A | `i_saw_a` `v` | 0 to 1 | 1 | 0 to 100 % |
| PULSE_A | `i_pulse_a` `v` | 0 to 1 | 0 | 0 to 100 % |
| WIDTH_A | `i_width_a` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| SYNC_A | `i_sync_a` `v` | 0 to 1 | 0 | 0 to 100 % |
| FREQ_B | `i_freq_b` `v` | 0 to 48 | 24 | 0 to 48 st |
| FINE | `i_fine` `v` | 0 to 1 | 0.05 | 0 to 1 st |
| SAW_B | `i_saw_b` `v` | 0 to 1 | 1 | 0 to 100 % |
| TRI_B | `i_tri_b` `v` | 0 to 1 | 0 | 0 to 100 % |
| PULSE_B | `i_pulse_b` `v` | 0 to 1 | 0 | 0 to 100 % |
| WIDTH_B | `i_width_b` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| LOW_B | `i_low_b` `v` | 0 to 1 | 0 | 0 to 100 % |
| KEYED_B | `i_keyed_b` `v` | 0 to 1 | 1 | 0 to 100 % |
| MIX_A | `i_mix_a` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| MIX_B | `i_mix_b` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| NOISE | `i_noise` `v` | 0 to 1 | 0 | 0 to 100 % |
| CUTOFF | `i_cutoff` `v` | 16 to 24000 | 800 | 16 to 24000 Hz |
| RESONANCE | `i_resonance` `v` | 0 to 1 | 0.1 | 0 to 100 % |
| ENV_AMOUNT | `i_env_amount` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| FOLLOW | `i_follow` `v` | 0 to 2 | 2 | 0 to 2 |
| CHIP | `i_chip` `v` | 0 to 3 | 0 | 0 to 3 |
| SHAPE | `i_shape` `v` | 0 to 1 | 0 | 0 to 100 % |
| ATTACK | `i_attack` `v` | 0.001 to 30 | 0.004 | 0.001 to 30 s |
| DECAY | `i_decay` `v` | 0.004 to 30 | 0.6 | 0.004 to 30 s |
| SUSTAIN | `i_sustain` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| LET_GO | `i_let_go` `v` | 0.004 to 30 | 0.5 | 0.004 to 30 s |
| LOUD_ATTAC | `i_loud_attack` `v` | 0.001 to 30 | 0.003 | 0.001 to 30 s |
| LOUD_DECAY | `i_loud_decay` `v` | 0.004 to 30 | 1 | 0.004 to 30 s |
| LOUD_SUSTA | `i_loud_sustain` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| LOUD_LET_G | `i_loud_let_go` `v` | 0.004 to 30 | 0.5 | 0.004 to 30 s |
| RELEASE | `i_release` `v` | 0 to 1 | 1 | 0 to 100 % |
| POLY_ENV | `i_poly_env` `v` | 0 to 1 | 0 | 0 to 100 % |
| POLY_B | `i_poly_b` `v` | 0 to 1 | 0 | 0 to 100 % |
| POLY_FREQ_ | `i_poly_freq_a` `v` | 0 to 1 | 0 | 0 to 100 % |
| POLY_WIDTH | `i_poly_width_a` `v` | 0 to 1 | 0 | 0 to 100 % |
| POLY_FILTE | `i_poly_filter` `v` | 0 to 1 | 0 | 0 to 100 % |
| LFO | `i_lfo` `v` | 0.04 to 40 | 5 | 0.04 to 40 Hz |
| LFO_SAW | `i_lfo_saw` `v` | 0 to 1 | 0 | 0 to 100 % |
| LFO_TRI | `i_lfo_tri` `v` | 0 to 1 | 1 | 0 to 100 % |
| LFO_SQUARE | `i_lfo_square` `v` | 0 to 1 | 0 | 0 to 100 % |
| WHEEL | `i_wheel` `v` | 0 to 1 | 0 | 0 to 100 % |
| WHEEL_MIX | `i_wheel_mix` `v` | 0 to 1 | 0 | 0 to 100 % |
| WHEEL_FREQ | `i_wheel_freq_a` `v` | 0 to 1 | 1 | 0 to 100 % |
| WHEEL_FREQ | `i_wheel_freq_b` `v` | 0 to 1 | 1 | 0 to 100 % |
| WHEEL_WIDT | `i_wheel_width_a` `v` | 0 to 1 | 0 | 0 to 100 % |
| WHEEL_WIDT | `i_wheel_width_b` `v` | 0 to 1 | 0 | 0 to 100 % |
| WHEEL_FILT | `i_wheel_filter` `v` | 0 to 1 | 0 | 0 to 100 % |
| GLIDE | `i_glide` `v` | 0 to 1 | 0 | 0 to 100 % |
| UNISON | `i_unison` `v` | 0 to 1 | 0 | 0 to 100 % |
| SPREAD | `i_spread` `v` | 0 to 1 | 0.3 | 0 to 100 % |
| VOLUME | `i_volume` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| WIDE | `i_wide` `v` | 0 to 1 | 0.35 | 0 to 100 % |

```spl alone
use "classics"
track.select track=2
quintet(rack("BRASS"), {attack: 0.05})
note.add notes=chords(48, [[0, 6, [0, 7, 12, 16]], [8, 6, [-3, 4, 9, 12]]])
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 8
```

See also: [`chords`](lib-classics.md#chords), [`walnut`](lib-classics.md#walnut).

## sided

```text
sided(r, word, title, at, rides, hold, voices)
```

An instrument with two sides, played POLY by VOICES in turn, or by all of them on one key with unison: WORD is its unit and its title.

Table: Parameters of sided

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `word` |  |  |
| `title` |  |  |
| `at` |  |  |
| `rides` |  |  |
| `hold` |  |  |
| `voices` |  |  |

## chandelier

```text
chandelier(r, at)
```

Six arms of three oscillators; with unison all eighteen are on the one key.

Table: Parameters of chandelier

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` |  |  |

## promenade

```text
promenade(r, at)
```

Six voices of one oscillator, and up to three who walk beside them.

Table: Parameters of promenade

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` |  |  |

## turnstile

```text
turnstile(r, at)
```

Four oscillators through one filter: it stands once for its track, and hears which keys are down.

Table: Parameters of turnstile

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` |  |  |

## vespers

```text
vespers(r, at)
```

Every key at once from one clock, and ten shutters; MIC takes whatever is to speak.

Table: Parameters of vespers

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` |  |  |

## fieldcase

```text
fieldcase(r, at, cords)
```

Makes FIELD CASE, a synthesizer in two cases that is wired as it stands and can be wired again with cords.

Table: Parameters of fieldcase

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` | map | The settings to start from, by name, such as `{cutoff: 400}`. The names are in the table, without `i_`. An empty map leaves every knob as it is. |
| `cords` | list | The cords, each a list of an output and a jack, such as `["held", "fm3_noise"]`. An empty list leaves it as it is wired. |

Returns: (map) `r`, the rack, and `m`, the module.

Table: Knobs of fieldcase

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -6 to 6 | 0 | -6 to 6 st |
| BEND | `i_bend` `v` | -12 to 12 | 0 | -12 to 12 st |
| GLIDE | `i_glide` `v` | 0 to 1 | 0 | 0 to 100 % |
| INTERVAL | `i_interval` `v` | 0 to 2 | 1 | 0 to 2 V |
| GAIN | `i_gain` `v` | 1 to 1000 | 10 | 1 to 1000 x |
| FOLLOW | `i_follow` `v` | 0 to 1 | 1 | 0 to 100 % |
| RING_A | `i_ring_a` `v` | 0 to 1 | 1 | 0 to 100 % |
| RING_B | `i_ring_b` `v` | 0 to 1 | 1 | 0 to 100 % |
| RING_DC | `i_ring_dc` `v` | 0 to 1 | 0 | 0 to 100 % |
| FREQ1 | `i_freq1` `v` | 10 to 10000 | 261.6 | 10 to 10000 Hz |
| FINE1 | `i_fine1` `v` | -3 to 3 | 0 | -3 to 3 st |
| LOW1 | `i_low1` `v` | 0 to 1 | 0 | 0 to 100 % |
| FM1_SH | `i_fm1_sh` `v` | 0 to 1 | 0 | 0 to 100 % |
| FM1_ENV | `i_fm1_env` `v` | 0 to 1 | 0 | 0 to 100 % |
| FM1_SINE | `i_fm1_sine` `v` | 0 to 1 | 0 | 0 to 100 % |
| FREQ2 | `i_freq2` `v` | 10 to 10000 | 261.6 | 10 to 10000 Hz |
| FINE2 | `i_fine2` `v` | -3 to 3 | 0.05 | -3 to 3 st |
| WIDTH2 | `i_width2` `v` | 0.05 to 0.95 | 0.5 | 5 to 95 % |
| LOW2 | `i_low2` `v` | 0 to 1 | 0 | 0 to 100 % |
| FM2_SH | `i_fm2_sh` `v` | 0 to 1 | 0 | 0 to 100 % |
| FM2_ENV | `i_fm2_env` `v` | 0 to 1 | 0 | 0 to 100 % |
| FM2_SQUARE | `i_fm2_square` `v` | 0 to 1 | 0 | 0 to 100 % |
| FREQ3 | `i_freq3` `v` | 10 to 10000 | 261.6 | 10 to 10000 Hz |
| FINE3 | `i_fine3` `v` | -3 to 3 | -0.04 | -3 to 3 st |
| WIDTH3 | `i_width3` `v` | 0.05 to 0.95 | 0.5 | 5 to 95 % |
| LOW3 | `i_low3` `v` | 0 to 1 | 0 | 0 to 100 % |
| FM3_NOISE | `i_fm3_noise` `v` | 0 to 1 | 0 | 0 to 100 % |
| FM3_ENV | `i_fm3_env` `v` | 0 to 1 | 0 | 0 to 100 % |
| FM3_SINE | `i_fm3_sine` `v` | 0 to 1 | 0 | 0 to 100 % |
| PWM2 | `i_pwm2` `v` | 0 to 1 | 0 | 0 to 100 % |
| CUTOFF | `i_cutoff` `v` | 10 to 16000 | 1000 | 10 to 16000 Hz |
| FINE_CUTOF | `i_fine_cutoff` `v` | -3 to 3 | 0 | -3 to 3 st |
| RESONANCE | `i_resonance` `v` | 0 to 1 | 0 | 0 to 100 % |
| EARLY | `i_early` `v` | 0 to 1 | 0 | 0 to 100 % |
| VCF_RING | `i_vcf_ring` `v` | 0 to 1 | 0 | 0 to 100 % |
| VCF_SQUARE | `i_vcf_square` `v` | 0 to 1 | 0 | 0 to 100 % |
| VCF_PULSE | `i_vcf_pulse` `v` | 0 to 1 | 0 | 0 to 100 % |
| VCF_SAW | `i_vcf_saw` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| VCF_NOISE | `i_vcf_noise` `v` | 0 to 1 | 0 | 0 to 100 % |
| VCF_ENV | `i_vcf_env` `v` | 0 to 1 | 0.3 | 0 to 100 % |
| VCF_SINE | `i_vcf_sine` `v` | 0 to 1 | 0 | 0 to 100 % |
| ATTACK | `i_attack` `v` | 0.001 to 2.2 | 0.003 | 0.001 to 2.2 s |
| DECAY | `i_decay` `v` | 0.003 to 12 | 0.6 | 0.003 to 12 s |
| SUSTAIN | `i_sustain` `v` | 0 to 1 | 0.3 | 0 to 100 % |
| LET_GO | `i_let_go` `v` | 0.003 to 12 | 0.3 | 0.003 to 12 s |
| RISE | `i_rise` `v` | 0.001 to 2.2 | 0.002 | 0.001 to 2.2 s |
| FALL | `i_fall` `v` | 0.003 to 12 | 0.25 | 0.003 to 12 s |
| CLOCKED | `i_clocked` `v` | 0 to 1 | 0 | 0 to 100 % |
| START | `i_start` `v` | 0 to 1 | 0 | 0 to 100 % |
| INITIAL | `i_initial` `v` | 0 to 1 | 0 | 0 to 100 % |
| VCA_VCF | `i_vca_vcf` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| VCA_RING | `i_vca_ring` `v` | 0 to 1 | 0 | 0 to 100 % |
| VCA_AR | `i_vca_ar` `v` | 0 to 1 | 1 | 0 to 100 % |
| VCA_ENV | `i_vca_env` `v` | 0 to 1 | 0 | 0 to 100 % |
| MIX_VCF | `i_mix_vcf` `v` | 0 to 1 | 0 | 0 to 100 % |
| MIX_VCA | `i_mix_vca` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| PAN | `i_pan` `v` | -1 to 1 | 0 | -100 to 100 % |
| SPRING_L | `i_spring_l` `v` | 0 to 1 | 0.15 | 0 to 100 % |
| SPRING_R | `i_spring_r` `v` | 0 to 1 | 0.15 | 0 to 100 % |
| COLOUR | `i_colour` `v` | 0 to 1 | 0 | 0 to 100 % |
| NOISE | `i_noise` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| INV_A | `i_inv_a` `v` | 0 to 1 | 0 | 0 to 100 % |
| INV_B | `i_inv_b` `v` | 0 to 1 | 0 | 0 to 100 % |
| INV_E | `i_inv_e` `v` | 0 to 1 | 0 | 0 to 100 % |
| LAG | `i_lag` `v` | 0.0001 to 0.5 | 0.02 | 0.0001 to 0.5 s |
| SAMPLE | `i_sample` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| RATE | `i_rate` `v` | 0.2 to 100 | 5 | 0.2 to 100 Hz |
| VOLUME | `i_volume` `v` | 0 to 1 | 0.7 | 0 to 100 % |

> **Note:** A cord takes the place of what the jack had behind it.

```spl alone
use "classics"
track.select track=2
fieldcase(rack("CASE"), {}, [["held", "fm3_noise"]])
note.add notes=acid(36, "0 - - . 7 - - .")
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 2
```

See also: [`walnut`](lib-classics.md#walnut), [`patch`](lib-racks.md#patch).

## wave_cube

```text
wave_cube(r, waves, at)
```

Makes WAVE CUBE, an instrument that plays one point in a set of waves. The point moves in three directions.

Table: Parameters of wave_cube

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `waves` | string | The name of a set of waves, such as "VOWEL CUBE". |
| `at` | map | The settings to start from, by name, such as `{x: 0.4}`. `x`, `y` and `z` go from 0 to 1. The names are in the table, without `i_`. An empty map leaves every knob as it is. |

Returns: (map) `r`, the rack, and `m`, the module.

Table: Knobs of wave_cube

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| X | `i_x` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| Y | `i_y` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| Z | `i_z` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| ATTACK | `i_attack` `v` | 0.0005 to 20 | 0.005 | 0.0005 to 20 s |
| DECAY | `i_decay` `v` | 0.001 to 30 | 0.8 | 0.001 to 30 s |
| SUSTAIN | `i_sustain` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| RELEASE | `i_release` `v` | 0.001 to 30 | 0.25 | 0.001 to 30 s |
| KEY | `i_key` `v` | -1 to 1 | 0 | -100 to 100 % |
| TOUCH | `i_touch` `v` | -1 to 1 | 0 | -100 to 100 % |
| FALL | `i_fall` `v` | -1 to 1 | 0 | -100 to 100 % |
| TIME | `i_time` `v` | 0.01 to 30 | 2 | 0.01 to 30 s |
| WANDER | `i_wander` `v` | 0 to 1 | 0 | 0 to 100 % |
| ROUND | `i_round` `v` | 1 to 64 | 16 | 1 to 64 |
| STEP | `i_step` `v` | 0 to 1 | 0 | 0 to 100 % |
| VOLUME | `i_volume` `v` | 0 to 1 | 0.7 | 0 to 100 % |

```spl alone
use "classics"
track.select track=2
wave_cube(rack("CUBE"), "VOWEL CUBE", {x: 0.3, wander: 0.5, round: 8})
note.add notes=chords(48, [[0, 14, [0, 7, 15]]])
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 3
```

See also: [`quintet`](lib-classics.md#quintet), [`cube.wander`](cmd-table.md#cube-wander).

## orrery_movers

```text
orrery_movers()
```

Gives the names of what can move a setting in ORRERY, such as an LFO, an envelope or the wheel.

Returns: (list of strings) The names, in the order of the engine.

```spl alone
use "classics"
say orrery_movers()
```

```result
["", "env1", "env2", "env3", "env4", "env5", "lfo1", "lfo2", "lfo3", "lfo4", "lfo5", "vib", "ramp1", "ramp2", "ramp3", "ramp4", "track1", "track2", "track3", "lag", "key", "velocity", "press", "wheel"
```

See also: [`orrery_moved`](lib-classics.md#orrery-moved), [`orrery`](lib-classics.md#orrery).

## orrery_moved

```text
orrery_moved()
```

Gives the names of the settings that can be moved in ORRERY, such as the cutoff.

Returns: (list of strings) The names, in the order of the engine.

```spl alone
use "classics"
say orrery_moved()
```

```result
["", "pitch", "freq1", "freq2", "width1", "width2", "vol1", "vol2", "noise", "fm", "cutoff", "resonance", "drive", "loudness", "pan", "detune", "glide", "vib", "lfo1_rate", "lfo2_rate", "lfo3_rate", "
```

See also: [`orrery_movers`](lib-classics.md#orrery-movers), [`orrery`](lib-classics.md#orrery).

## orrery

```text
orrery(r, at, routes)
```

Makes ORRERY, a synthesizer of twelve voices whose settings can move one another.

Table: Parameters of orrery

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` | map | The settings to start from, by name, such as `{cutoff: 400}`. |
| `routes` | list | What moves what, up to 20 of them. Each is a mover, a setting and an amount, such as `["lfo1", "cutoff", 0.3]`. |

Returns: (map) `r`, the rack, and `m`, the module.

```spl alone
use "classics"
track.select track=2
orrery(rack("ORRERY"), {cutoff: 900}, [["lfo1", "cutoff", 0.3]])
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.keep: was 0, now 1
song.tracks[2].patch.priority: was 0, now 1
song.tracks[2].patch.voices: was 0, now 12
and 9 more changes
```

See also: [`orrery_movers`](lib-classics.md#orrery-movers), [`orrery_moved`](lib-classics.md#orrery-moved).

## chords

```text
chords(root, rows)
```

Writes chords in a short form.

Table: Parameters of chords

| Parameter | Type | Description |
| --- | --- | --- |
| `root` | whole number | The key that 0 stands for. |
| `rows` | list | The chords, each a list of its step, its length in steps, and a list of semitones over the root. |

Returns: (list of maps) The notes, for `note.add`.

```spl alone
use "classics"
say chords(48, [[0, 4, [0, 7, 12]]])
```

```result
[{s: 0, n: 48, l: 4, v: 96}, {s: 0, n: 55, l: 4, v: 96}, {s: 0, n: 60, l: 4, v: 96}]
```

See also: [`note.add`](cmd-pattern.md#note-add), [`acid`](lib-classics.md#acid).

## acid

```text
acid(root, text)
```

Writes a line of notes from a string, one word for each step.

Table: Parameters of acid

| Parameter | Type | Description |
| --- | --- | --- |
| `root` | whole number | The key that 0 stands for. |
| `text` | string | The steps, with a space between them. A number is a note in semitones over the root, `.` is a rest and `-` holds the last note. `!` after a number accents it, and `/` slides into it. |

Returns: (list of maps) The notes, for `note.add`.

> **Note:** A plain note lasts 58% of its step. A note that is slid from lasts until the next one.

```spl alone
use "classics"
say acid(36, "0 0/ 12! . 3 -")
```

```result
[{s: 0, n: 36, l: 1, v: 96}, {s: 1, n: 36, l: 0.58, v: 96, g: 1}, {s: 2, n: 48, l: 0.58, v: 96, a: 1}, {s: 4, n: 39, l: 1.58, v: 96}]
```

See also: [`silverfish`](lib-classics.md#silverfish), [`note.add`](cmd-pattern.md#note-add).

## drone_lab

```text
drone_lab(r, program, at)
```

Makes the whole Drone Lab in a rack. It sounds as long as a key is down, and its tail comes after.

Table: Parameters of drone_lab

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `program` | string | The program that it starts with, by its short name, such as `"cab55"`, `"tanpura"` or `"bowls"`. |
| `at` | map | What is added to the settings of the program: `x`, `y`, `z`, `feedback`, `drive`, `space` and `level`, each from -1 to 1. An empty map leaves them as they are. |

Returns: (map) `r`, the rack, and `m`, the module.

```spl alone
use "classics"
track.select track=2
drone_lab(rack("DRONE LAB"), "cab55", {space: 0.4})
```

```result
song.tracks[2].mode: was 0, now 1
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 7 more changes
```

See also: [`fourth_hand`](lib-classics.md#fourth-hand), [`eighty_five`](lib-classics.md#eighty-five).

## fourth_hand

```text
fourth_hand(r, start, at)
```

Makes the whole Fourth Hand in a rack. It plays with the song, with no note held, and a key plucks a tongue.

Table: Parameters of fourth_hand

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `start` | string | The mechanism that it starts with: `"tune"`, `"beat"` or `"three"`. |
| `at` | map | What is added to the settings: `crank`, `wood` and `level`, each from -1 to 1. An empty map leaves them as they are. |

Returns: (map) `r`, the rack, and `m`, the module.

```spl alone
use "classics"
track.select track=2
fourth_hand(rack("FOURTH HAND"), "beat", {wood: 0.5})
```

```result
song.tracks[2].mode: was 0, now 1
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 7 more changes
```

See also: [`drone_lab`](lib-classics.md#drone-lab), [`eighty_five`](lib-classics.md#eighty-five).

## sextant

```text
sextant(r, sound, at)
```

The Sextant, whole: six operators that bend one another, a voice for each key. SOUND is one of its own: "glass-tines", "harbour-bell", "ring-road" and twenty-nine more (docs/SEXTANT.md). AT: {bright, feedback, metal, time, wheel, level}, each from -1 to 1.

Table: Parameters of sextant

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `sound` |  |  |
| `at` |  |  |

## eighty_five

```text
eighty_five(r, piece, part, at)
```

Makes the whole STELLATE 85 in a rack. It plays its piece with the song, at the tempo of the song.

Table: Parameters of eighty_five

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `piece` | map | The piece to play, made with `piece85` of the library s85. |
| `part` | string | What the keys play: `"CHIP"`, `"FM"`, `"SPEECH"`, `"DRUMS"`, or `"ALL"` for the three that have notes. |
| `at` | map | What is added to the settings: `level`, from -1 to 1. An empty map leaves it as it is. |

Returns: (map) `r`, the rack, and `m`, the module.

```spl alone
use "classics"
use "s85"
let sounds = [sound85("LEAD", 11), sound85("BASS", 14), sound85("ROBOT", 13), sound85("PLAIN KIT", 13)]
let bar = pattern85(16, notes85(2, "a4 c5 e5@2"), notes85(2, "a2 a3 a2 a3"), [], hits85(16, "K.h.S.h."))
track.select track=1
eighty_five(rack("STELLATE 85"), piece85("ONE BAR", 120, sounds, [bar], [0]), "CHIP", {})
```

```result
song.tracks[1].mode: was 1, now 0
song.tracks[1].patch.filter: was 1, now 0
song.tracks[1].patch.ops[0].env.a: was 2, now 1
song.tracks[1].patch.ops[0].env.s: was 80, now 100
and 7 more changes
```

See also: [`piece85`](lib-s85.md#piece85), [`drone_lab`](lib-classics.md#drone-lab).

## Related topics

- [Modular racks](../racks.md)
- [The sound of a track](../sound.md)
- [Modulation](../modulation.md)
