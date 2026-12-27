# The monos library

<!-- reference -->

The monosynths library holds six whole instruments for one key or two at a time, each a single module in a rack.

```text
use "monos"
```

It brings in [`racks`](lib-racks.md), [`classics`](lib-classics.md), and their functions work too.

Each function makes the module and puts the rack on the selected track. It also sets how the keys play. The first knobs of each are the ones that lanes, LFOs and MIDI knobs move, as **RACK 1** and on. The short ways to write their notes, `acid` and `chords`, are in the classics library, which this one brings with it.

Table: Functions of monos

| Function | What it does |
| --- | --- |
| [`mono`](#mono) | Makes one of the monosynths from its model and puts its rack on the selected track. |
| [`snapper`](#snapper) | Makes SNAPPER, a synthesizer of two oscillators for one note at a time, with a high-pass filter and a low-pass filter in a row. |
| [`basement`](#basement) | Makes BASEMENT, a synthesizer of one oscillator, with a square one or two octaves under it. |
| [`cricket`](#cricket) | Makes CRICKET, a synthesizer of two oscillators that count, for one note at a time. |
| [`tandem`](#tandem) | Makes TANDEM, a synthesizer of two oscillators for two keys. |
| [`taproot`](#taproot) | Makes TAPROOT, a synthesizer of two oscillators, each with two more under it at its pitch divided by a whole number. |
| [`triphammer`](#triphammer) | Makes TRIPHAMMER, a synthesizer that is struck. |

## mono

```text
mono(r, kind, title, at, rides, hold, how)
```

Makes one of the monosynths from its model and puts its rack on the selected track. The functions after it each make one, with its own knobs first.

Table: Parameters of mono

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `kind` | string | The model: "snapper", "basement", "cricket", "tandem", "taproot" or "triphammer". |
| `title` | string | What it is called in the rack. |
| `at` | map | The settings to start from, by name, such as `{cutoff: 400}`. The names are in the table, without `i_`. An empty map leaves every knob as it is. |
| `rides` | list | The knobs that lanes, LFOs and MIDI knobs move, by name, twelve at most. |
| `hold` | number | How long it rings after a key is let go, in milliseconds. |
| `how` | map | How the keys play where it is not as the others, such as `{again: 1}`. The names are those of `keys_play`. |

Returns: (map) `r`, the rack, and `m`, the module.

```spl alone
use "monos"
track.select track=2
let c = mono(rack("PLAIN"), "snapper", "SNAPPER", {drive: 0.4}, ["drive"], 1500, {})
say c.m.name
```

```result
SNAPPER
```

See also: [`classic`](lib-classics.md#classic), [`keys_play`](lib-classics.md#keys-play).

## snapper

```text
snapper(r, at)
```

Makes SNAPPER, a synthesizer of two oscillators for one note at a time, with a high-pass filter and a low-pass filter in a row. Each has a peak of its own that can sing.

Table: Parameters of snapper

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` | map | The settings to start from, by name, such as `{cutoff: 400}`. The names are in the table, without `i_`. An empty map leaves every knob as it is. |

Returns: (map) `r`, the rack, and `m`, the module.

Table: Knobs of snapper

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -2 to 2 | 0 | -2 to 2 st |
| BEND | `i_bend` `v` | -7 to 7 | 0 | -7 to 7 st |
| GLIDE | `i_glide` `v` | 0 to 1 | 0 | 0 to 100 % |
| WAVE1 | `i_wave1` `v` | 0 to 3 | 1 | 0 to 3 |
| FOOT1 | `i_foot1` `v` | 0 to 3 | 2 | 0 to 3 |
| WIDTH | `i_width` `v` | 0 to 1 | 0 | 0 to 100 % |
| VOL1 | `i_vol1` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| WAVE2 | `i_wave2` `v` | 0 to 3 | 0 | 0 to 3 |
| FOOT2 | `i_foot2` `v` | 0 to 3 | 1 | 0 to 3 |
| FREQ2 | `i_freq2` `v` | -12 to 12 | 0.07 | -12 to 12 st |
| VOL2 | `i_vol2` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| RING | `i_ring` `v` | 0 to 1 | 0 | 0 to 100 % |
| HP_CUTOFF | `i_hp_cutoff` `v` | 20 to 16000 | 40 | 20 to 16000 Hz |
| HP_PEAK | `i_hp_peak` `v` | 0 to 1 | 0.2 | 0 to 100 % |
| LP_CUTOFF | `i_lp_cutoff` `v` | 20 to 16000 | 1800 | 20 to 16000 Hz |
| LP_PEAK | `i_lp_peak` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| KEYS | `i_keys` `v` | 0 to 1 | 0.3 | 0 to 100 % |
| HP_ENV | `i_hp_env` `v` | -1 to 1 | 0 | -100 to 100 % |
| LP_ENV | `i_lp_env` `v` | -1 to 1 | 0.3 | -100 to 100 % |
| HP_LFO | `i_hp_lfo` `v` | 0 to 1 | 0 | 0 to 100 % |
| LP_LFO | `i_lp_lfo` `v` | 0 to 1 | 0 | 0 to 100 % |
| HOLD | `i_hold` `v` | 0 to 2 | 0 | 0 to 2 s |
| ATTACK | `i_attack` `v` | 0.001 to 10 | 0.002 | 0.001 to 10 s |
| DECAY | `i_decay` `v` | 0.005 to 10 | 0.6 | 0.005 to 10 s |
| SUSTAIN | `i_sustain` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| RELEASE | `i_release` `v` | 0.005 to 10 | 0.15 | 0.005 to 10 s |
| WAIT | `i_wait` `v` | 0 to 4 | 0 | 0 to 4 s |
| RISE | `i_rise` `v` | 0.001 to 10 | 0.01 | 0.001 to 10 s |
| FALL | `i_fall` `v` | 0.005 to 10 | 0.1 | 0.005 to 10 s |
| PITCH_ENV | `i_pitch_env` `v` | -24 to 24 | 0 | -24 to 24 st |
| RATE | `i_rate` `v` | 0.1 to 30 | 5 | 0.1 to 30 Hz |
| SHAPE | `i_shape` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| PITCH_LFO | `i_pitch_lfo` `v` | 0 to 1 | 0 | 0 to 100 % |
| DRIVE | `i_drive` `v` | 0 to 1 | 0.3 | 0 to 100 % |
| CHIP | `i_chip` `v` | 0 to 1 | 0 | 0 to 100 % |
| VOLUME | `i_volume` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| EXTERNAL | `i_external` `v` | 0 to 1 | 0 | 0 to 100 % |

```spl alone
use "monos"
track.select track=2
snapper(rack("LINE"), {lp_cutoff: 900, hp_cutoff: 120, lp_peak: 0.6})
note.add notes=acid(36, "0 . 0 12 . 0 . 3")
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 5
```

See also: [`basement`](lib-monos.md#basement), [`acid`](lib-classics.md#acid).

## basement

```text
basement(r, at)
```

Makes BASEMENT, a synthesizer of one oscillator, with a square one or two octaves under it. It plays one note at a time, and its panel has a line of sixteen steps.

Table: Parameters of basement

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` | map | The settings to start from, by name, such as `{cutoff: 400}`. The names are in the table, without `i_`. An empty map leaves every knob as it is. |

Returns: (map) `r`, the rack, and `m`, the module.

Table: Knobs of basement

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -2 to 2 | 0 | -2 to 2 st |
| BEND | `i_bend` `v` | -12 to 12 | 0 | -12 to 12 st |
| GLIDE | `i_glide` `v` | 0 to 1 | 0 | 0 to 100 % |
| RANGE | `i_range` `v` | 0 to 3 | 1 | 0 to 3 |
| SAW | `i_saw` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| PULSE | `i_pulse` `v` | 0 to 1 | 0 | 0 to 100 % |
| SUB | `i_sub` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| SUB_SHAPE | `i_sub_shape` `v` | 0 to 2 | 0 | 0 to 2 |
| NOISE | `i_noise` `v` | 0 to 1 | 0 | 0 to 100 % |
| WIDTH | `i_width` `v` | 0 to 1 | 0.3 | 0 to 100 % |
| WIDTH_BY | `i_width_by` `v` | 0 to 2 | 0 | 0 to 2 |
| CUTOFF | `i_cutoff` `v` | 10 to 20000 | 900 | 10 to 20000 Hz |
| RESONANCE | `i_resonance` `v` | 0 to 1 | 0.3 | 0 to 100 % |
| ENV | `i_env` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| LFO | `i_lfo` `v` | 0 to 1 | 0 | 0 to 100 % |
| KEYS | `i_keys` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| ATTACK | `i_attack` `v` | 0.0015 to 4 | 0.002 | 0.0015 to 4 s |
| DECAY | `i_decay` `v` | 0.002 to 10 | 0.4 | 0.002 to 10 s |
| SUSTAIN | `i_sustain` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| RELEASE | `i_release` `v` | 0.002 to 10 | 0.1 | 0.002 to 10 s |
| START | `i_start` `v` | 0 to 2 | 0 | 0 to 2 |
| AMP_GATE | `i_amp_gate` `v` | 0 to 1 | 0 | 0 to 100 % |
| RATE | `i_rate` `v` | 0.1 to 30 | 5 | 0.1 to 30 Hz |
| LFO_WAVE | `i_lfo_wave` `v` | 0 to 3 | 0 | 0 to 3 |
| PITCH_LFO | `i_pitch_lfo` `v` | 0 to 1 | 0 | 0 to 100 % |
| VOLUME | `i_volume` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| EXTERNAL | `i_external` `v` | 0 to 1 | 0 | 0 to 100 % |

> **Note:** `start` says what strikes the envelope: every key, the first key of a run, or the slow oscillator.

```spl alone
use "monos"
track.select track=2
basement(rack("LINE"), {sub: 0.9, cutoff: 400})
note.add notes=acid(36, "0 0 12 0 . 3 0 .")
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 6
```

See also: [`snapper`](lib-monos.md#snapper), [`silverfish`](lib-classics.md#silverfish).

## cricket

```text
cricket(r, at)
```

Makes CRICKET, a synthesizer of two oscillators that count, for one note at a time. Its filter is low, band, high or both, and it bends more as its battery runs down.

Table: Parameters of cricket

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` | map | The settings to start from, by name, such as `{cutoff: 400}`. The names are in the table, without `i_`. An empty map leaves every knob as it is. |

Returns: (map) `r`, the rack, and `m`, the module.

Table: Knobs of cricket

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -2 to 2 | 0 | -2 to 2 st |
| BEND | `i_bend` `v` | -7 to 7 | 0 | -7 to 7 st |
| GLIDE | `i_glide` `v` | 0 to 1 | 0 | 0 to 100 % |
| FOOT1 | `i_foot1` `v` | 0 to 4 | 2 | 0 to 4 |
| WAVE1 | `i_wave1` `v` | 0 to 1 | 0 | 0 to 100 % |
| WIDTH | `i_width` `v` | 0 to 1 | 0 | 0 to 100 % |
| VOL1 | `i_vol1` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| FOOT2 | `i_foot2` `v` | 0 to 4 | 1 | 0 to 4 |
| WAVE2 | `i_wave2` `v` | 0 to 1 | 1 | 0 to 100 % |
| FREQ2 | `i_freq2` `v` | -7 to 7 | 0.08 | -7 to 7 st |
| VOL2 | `i_vol2` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| NOISE | `i_noise` `v` | 0 to 1 | 0 | 0 to 100 % |
| CUTOFF | `i_cutoff` `v` | 20 to 16000 | 1200 | 20 to 16000 Hz |
| PEAK | `i_peak` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| MODE | `i_mode` `v` | 0 to 3 | 0 | 0 to 3 |
| ENV | `i_env` `v` | -1 to 1 | 0.3 | -100 to 100 % |
| LFO | `i_lfo` `v` | 0 to 1 | 0 | 0 to 100 % |
| KEYS | `i_keys` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| ATTACK1 | `i_attack1` `v` | 0.001 to 5 | 0.002 | 0.001 to 5 s |
| DECAY1 | `i_decay1` `v` | 0.005 to 10 | 0.4 | 0.005 to 10 s |
| SUSTAIN1 | `i_sustain1` `v` | 0 to 1 | 0.2 | 0 to 100 % |
| AGAIN1 | `i_again1` `v` | 0 to 1 | 0 | 0 to 100 % |
| ATTACK2 | `i_attack2` `v` | 0.001 to 5 | 0.002 | 0.001 to 5 s |
| DECAY2 | `i_decay2` `v` | 0.005 to 10 | 0.5 | 0.005 to 10 s |
| SUSTAIN2 | `i_sustain2` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| RELEASE2 | `i_release2` `v` | 0.005 to 10 | 0.08 | 0.005 to 10 s |
| AGAIN2 | `i_again2` `v` | 0 to 1 | 0 | 0 to 100 % |
| RATE | `i_rate` `v` | 0.1 to 30 | 5 | 0.1 to 30 Hz |
| LFO_WAVE | `i_lfo_wave` `v` | 0 to 5 | 0 | 0 to 5 |
| PITCH_LFO | `i_pitch_lfo` `v` | 0 to 1 | 0 | 0 to 100 % |
| BATTERY | `i_battery` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| VOLUME | `i_volume` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| EXTERNAL | `i_external` `v` | 0 to 1 | 0 | 0 to 100 % |

```spl alone
use "monos"
track.select track=2
cricket(rack("LINE"), {battery: 0.3, peak: 0.8})
note.add notes=acid(48, "0 . 0 7 . 3 . 0")
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 5
```

See also: [`snapper`](lib-monos.md#snapper), [`tandem`](lib-monos.md#tandem).

## tandem

```text
tandem(r, at)
```

Makes TANDEM, a synthesizer of two oscillators for two keys. The first oscillator takes the lowest key held and the second the highest, and both go through one filter of three.

Table: Parameters of tandem

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` | map | The settings to start from, by name, such as `{cutoff: 400}`. The names are in the table, without `i_`. An empty map leaves every knob as it is. |

Returns: (map) `r`, the rack, and `m`, the module.

Table: Knobs of tandem

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -2 to 2 | 0 | -2 to 2 st |
| BEND | `i_bend` `v` | -12 to 12 | 0 | -12 to 12 st |
| GLIDE | `i_glide` `v` | 0 to 1 | 0 | 0 to 100 % |
| FREQ1 | `i_freq1` `v` | -24 to 24 | 0 | -24 to 24 st |
| FREQ2 | `i_freq2` `v` | -24 to 24 | 0.06 | -24 to 24 st |
| LOCK | `i_lock` `v` | 0 to 1 | 0 | 0 to 100 % |
| WIDTH | `i_width` `v` | 0 to 1 | 0 | 0 to 100 % |
| WAVE1 | `i_wave1` `v` | 0 to 1 | 0 | 0 to 100 % |
| VOL1 | `i_vol1` `v` | 0 to 1 | 0.75 | 0 to 100 % |
| WAVE2 | `i_wave2` `v` | 0 to 1 | 0 | 0 to 100 % |
| VOL2 | `i_vol2` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| THIRD | `i_third` `v` | 0 to 1 | 0 | 0 to 100 % |
| THIRD_IS | `i_third_is` `v` | 0 to 1 | 0 | 0 to 100 % |
| LOW_CUT | `i_low_cut` `v` | 16 to 8000 | 16 | 16 to 8000 Hz |
| VERSION | `i_version` `v` | 0 to 2 | 1 | 0 to 2 |
| CUTOFF | `i_cutoff` `v` | 16 to 16000 | 1400 | 16 to 16000 Hz |
| RESONANCE | `i_resonance` `v` | 0 to 1 | 0.35 | 0 to 100 % |
| ENV | `i_env` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| LFO | `i_lfo` `v` | 0 to 1 | 0 | 0 to 100 % |
| STEPS | `i_steps` `v` | 0 to 1 | 0 | 0 to 100 % |
| KEYS | `i_keys` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| ATTACK | `i_attack` `v` | 0.002 to 5 | 0.005 | 0.002 to 5 s |
| DECAY | `i_decay` `v` | 0.01 to 8 | 0.5 | 0.01 to 8 s |
| SUSTAIN | `i_sustain` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| RELEASE | `i_release` `v` | 0.015 to 10 | 0.2 | 0.015 to 10 s |
| SWELL | `i_swell` `v` | 0.002 to 5 | 0.005 | 0.002 to 5 s |
| FADE | `i_fade` `v` | 0.01 to 8 | 0.1 | 0.01 to 8 s |
| LOUD_BY | `i_loud_by` `v` | 0 to 1 | 0 | 0 to 100 % |
| RATE | `i_rate` `v` | 0.2 to 20 | 5 | 0.2 to 20 Hz |
| PITCH_LFO | `i_pitch_lfo` `v` | 0 to 1 | 0 | 0 to 100 % |
| PITCH_STEP | `i_pitch_steps` `v` | 0 to 1 | 0 | 0 to 100 % |
| SYNC_ENV | `i_sync_env` `v` | 0 to 1 | 0 | 0 to 100 % |
| WIDTH_LFO | `i_width_lfo` `v` | 0 to 1 | 0 | 0 to 100 % |
| LAG | `i_lag` `v` | 0 to 1 | 0 | 0 to 100 % |
| VOLUME | `i_volume` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| TWO_KEYS | `i_two_keys` `v` | 0 to 1 | 1 | 0 to 100 % |

> **Note:** One key alone plays both oscillators.

```spl alone
use "monos"
track.select track=2
tandem(rack("LINE"), {version: 2, cutoff: 900})
note.add notes=chords(48, [[0, 4, [0, 7]], [4, 4, [0, 10]]])
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 4
```

See also: [`chords`](lib-classics.md#chords), [`snapper`](lib-monos.md#snapper).

## taproot

```text
taproot(r, at)
```

Makes TAPROOT, a synthesizer of two oscillators, each with two more under it at its pitch divided by a whole number. Four rings count beats and move two rows of four steps while a key is held.

Table: Parameters of taproot

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` | map | The settings to start from, by name, such as `{cutoff: 400}`. The names are in the table, without `i_`. An empty map leaves every knob as it is. |

Returns: (map) `r`, the rack, and `m`, the module.

Table: Knobs of taproot

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -2 to 2 | 0 | -2 to 2 st |
| BEND | `i_bend` `v` | -12 to 12 | 0 | -12 to 12 st |
| GLIDE | `i_glide` `v` | 0 to 1 | 0 | 0 to 100 % |
| FREQ2 | `i_freq2` `v` | -24 to 24 | 7 | -24 to 24 st |
| WAVE1 | `i_wave1` `v` | 0 to 2 | 0 | 0 to 2 |
| WAVE2 | `i_wave2` `v` | 0 to 2 | 1 | 0 to 2 |
| VOL1 | `i_vol1` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| VOL2 | `i_vol2` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| ROOT1 | `i_root1` `v` | 0 to 15 | 1 | 0 to 15 |
| ROOT2 | `i_root2` `v` | 0 to 15 | 2 | 0 to 15 |
| ROOT3 | `i_root3` `v` | 0 to 15 | 1 | 0 to 15 |
| ROOT4 | `i_root4` `v` | 0 to 15 | 3 | 0 to 15 |
| ROOT1_VOL | `i_root1_vol` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| ROOT2_VOL | `i_root2_vol` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| ROOT3_VOL | `i_root3_vol` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| ROOT4_VOL | `i_root4_vol` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| CUTOFF | `i_cutoff` `v` | 20 to 20000 | 700 | 20 to 20000 Hz |
| RESONANCE | `i_resonance` `v` | 0 to 1 | 0.3 | 0 to 100 % |
| ENV | `i_env` `v` | 0 to 1 | 0.45 | 0 to 100 % |
| KEYS | `i_keys` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| FILTER_ATT | `i_filter_attack` `v` | 0.001 to 10 | 0.002 | 0.001 to 10 s |
| FILTER_DEC | `i_filter_decay` `v` | 0.02 to 10 | 0.5 | 0.02 to 10 s |
| LOUD_ATTAC | `i_loud_attack` `v` | 0.001 to 10 | 0.002 | 0.001 to 10 s |
| LOUD_DECAY | `i_loud_decay` `v` | 0.02 to 10 | 0.9 | 0.02 to 10 s |
| RUN | `i_run` `v` | 0 to 1 | 1 | 0 to 100 % |
| CLOCK | `i_clock` `v` | 0 to 4 | 3 | 0 to 4 |
| RING1 | `i_ring1` `v` | 0 to 15 | 2 | 0 to 15 |
| RING2 | `i_ring2` `v` | 0 to 15 | 4 | 0 to 15 |
| RING3 | `i_ring3` `v` | 0 to 15 | 3 | 0 to 15 |
| RING4 | `i_ring4` `v` | 0 to 15 | 7 | 0 to 15 |
| TO1 | `i_to1` `v` | 0 to 3 | 1 | 0 to 3 |
| TO2 | `i_to2` `v` | 0 to 3 | 2 | 0 to 3 |
| TO3 | `i_to3` `v` | 0 to 3 | 0 | 0 to 3 |
| TO4 | `i_to4` `v` | 0 to 3 | 0 | 0 to 3 |
| A1 | `i_a1` `v` | -1 to 1 | 0 | -100 to 100 % |
| A2 | `i_a2` `v` | -1 to 1 | 0.5833 | -100 to 100 % |
| A3 | `i_a3` `v` | -1 to 1 | 1 | -100 to 100 % |
| A4 | `i_a4` `v` | -1 to 1 | 0.25 | -100 to 100 % |
| B1 | `i_b1` `v` | -1 to 1 | 0 | -100 to 100 % |
| B2 | `i_b2` `v` | -1 to 1 | -0.4167 | -100 to 100 % |
| B3 | `i_b3` `v` | -1 to 1 | 0.5833 | -100 to 100 % |
| B4 | `i_b4` `v` | -1 to 1 | 0.1667 | -100 to 100 % |
| RANGE | `i_range` `v` | 0 to 5 | 1 | 0 to 5 |
| ROW1_INTO | `i_row1_into` `v` | 0 to 2 | 0 | 0 to 2 |
| ROW2_INTO | `i_row2_into` `v` | 0 to 2 | 0 | 0 to 2 |
| SCALE | `i_scale` `v` | 0 to 4 | 1 | 0 to 4 |
| VOLUME | `i_volume` `v` | 0 to 1 | 0.7 | 0 to 100 % |

> **Note:** The first step of every count is 0: `root1: 0` is the oscillator's own pitch and `ring1: 2` is once in three.

```spl alone
use "monos"
track.select track=2
taproot(rack("LINE"), {ring1: 2, ring2: 4})
note.add notes=acid(48, "0 - - - - - - -")
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 1
```

See also: [`triphammer`](lib-monos.md#triphammer), [`acid`](lib-classics.md#acid).

## triphammer

```text
triphammer(r, at)
```

Makes TRIPHAMMER, a synthesizer that is struck. A wheel of eight cams turns while a key is held, and each cam has its own pitch and force.

Table: Parameters of triphammer

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `at` | map | The settings to start from, by name, such as `{cutoff: 400}`. The names are in the table, without `i_`. An empty map leaves every knob as it is. |

Returns: (map) `r`, the rack, and `m`, the module.

Table: Knobs of triphammer

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -2 to 2 | 0 | -2 to 2 st |
| BEND | `i_bend` `v` | -12 to 12 | 0 | -12 to 12 st |
| PITCH1 | `i_pitch1` `v` | -24 to 24 | 0 | -24 to 24 st |
| PITCH2 | `i_pitch2` `v` | -24 to 24 | 0 | -24 to 24 st |
| PITCH3 | `i_pitch3` `v` | -24 to 24 | 12 | -24 to 24 st |
| PITCH4 | `i_pitch4` `v` | -24 to 24 | 0 | -24 to 24 st |
| PITCH5 | `i_pitch5` `v` | -24 to 24 | 0 | -24 to 24 st |
| PITCH6 | `i_pitch6` `v` | -24 to 24 | 3 | -24 to 24 st |
| PITCH7 | `i_pitch7` `v` | -24 to 24 | 12 | -24 to 24 st |
| PITCH8 | `i_pitch8` `v` | -24 to 24 | -5 | -24 to 24 st |
| FORCE1 | `i_force1` `v` | 0 to 1 | 1 | 0 to 100 % |
| FORCE2 | `i_force2` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| FORCE3 | `i_force3` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| FORCE4 | `i_force4` `v` | 0 to 1 | 0 | 0 to 100 % |
| FORCE5 | `i_force5` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| FORCE6 | `i_force6` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| FORCE7 | `i_force7` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| FORCE8 | `i_force8` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| RUN | `i_run` `v` | 0 to 1 | 1 | 0 to 100 % |
| CLOCK | `i_clock` `v` | 0 to 4 | 3 | 0 to 4 |
| CAMS | `i_cams` `v` | 0 to 7 | 7 | 0 to 7 |
| FREQ1 | `i_freq1` `v` | -36 to 36 | 0 | -36 to 36 st |
| WAVE1 | `i_wave1` `v` | 0 to 1 | 0 | 0 to 100 % |
| VOL1 | `i_vol1` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| FREQ2 | `i_freq2` `v` | -36 to 36 | 7 | -36 to 36 st |
| WAVE2 | `i_wave2` `v` | 0 to 1 | 0 | 0 to 100 % |
| VOL2 | `i_vol2` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| FM | `i_fm` `v` | 0 to 1 | 0 | 0 to 100 % |
| LOCK | `i_lock` `v` | 0 to 1 | 0 | 0 to 100 % |
| NOISE | `i_noise` `v` | 0 to 1 | 0.1 | 0 to 100 % |
| PITCH_DECA | `i_pitch_decay` `v` | 0.005 to 10 | 0.08 | 0.005 to 10 s |
| ENV1 | `i_env1` `v` | -1 to 1 | 0.18 | -100 to 100 % |
| ENV2 | `i_env2` `v` | -1 to 1 | 0.18 | -100 to 100 % |
| CUTOFF | `i_cutoff` `v` | 20 to 20000 | 700 | 20 to 20000 Hz |
| RESONANCE | `i_resonance` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| HIGH | `i_high` `v` | 0 to 1 | 0 | 0 to 100 % |
| FILTER_DEC | `i_filter_decay` `v` | 0.005 to 10 | 0.15 | 0.005 to 10 s |
| FILTER_ENV | `i_filter_env` `v` | -1 to 1 | 0.4 | -100 to 100 % |
| NOISE_MOD | `i_noise_mod` `v` | 0 to 1 | 0 | 0 to 100 % |
| FORCE_MOD | `i_force_mod` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| SLOWLY | `i_slowly` `v` | 0 to 1 | 0 | 0 to 100 % |
| DECAY | `i_decay` `v` | 0.01 to 10 | 0.5 | 0.01 to 10 s |
| VOLUME | `i_volume` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| KEYS | `i_keys` `v` | 0 to 1 | 0.3 | 0 to 100 % |

> **Note:** With `run: 0` the wheel stands, and every key trips the next cam.

```spl alone
use "monos"
track.select track=2
triphammer(rack("LINE"), {fm: 0.4, decay: 0.5})
note.add notes=acid(48, "0 - - - - - - -")
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 1
```

See also: [`taproot`](lib-monos.md#taproot), [`acid`](lib-classics.md#acid).

## Related topics

- [Modular racks](../racks.md)
- [The sound of a track](../sound.md)
- [Modulation](../modulation.md)
