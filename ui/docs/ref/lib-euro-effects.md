# The euro-effects library

<!-- reference -->

The euro-effects library makes a module of any effect: the effects of the machine, the microcode effects that come with it, and your own.

```text
use "euro-effects"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

`use "euro-systems"` brings this library with the others, and the examples here do that.

An effect runs once for the track, and not once for each note, so an echo rings on from note to note. A rack holds four heavy effects. The table at the end says which are heavy.

A cord with a sound goes to IN L and IN R. IN R is the same as IN L until a cord is in it. A setting with a jack can be moved by a voltage, and a voltage of 1 is the whole reach of the knob.

Table: Functions of euro-effects

| Function | What it does |
| --- | --- |
| [`effect`](#effect) | Makes a module that is an effect. |
| [`turned`](#turned) | Sets a knob of an effect. |
| [`cv`](#cv) | Returns the jack of a setting, for a cord with a voltage. |
| [`mode`](#mode) | Chooses a mode of an effect that has modes, by number. |

## effect

```text
effect(r, name, kind)
```

Makes a module that is an effect. Its knobs, their ranges and where they start are those of the effect.

Table: Parameters of effect

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `kind` | string | The name of the effect, such as "CHOPPER", "NOISE GATE" or "BAND SHUFFLE", or of an effect of your own in the song. |

Returns: (map) The jacks `in_l`, `in_r`, `key`, `out_l` and `out_r`. `key` is there for an effect that listens to a second sound.

Errors: Refused when the rack has four heavy effects and this is a fifth, and when there is no effect of that name.

See also: [`turned`](lib-euro-effects.md#turned), [`cv`](lib-euro-effects.md#cv), [`rack.module`](cmd-sound.md#rack-module).

## turned

```text
turned(e, setting, value)
```

Sets a knob of an effect.

Table: Parameters of turned

| Parameter | Type | Description |
| --- | --- | --- |
| `e` | map | The effect, as `effect` returned it. |
| `setting` | string | The name on the panel in small letters, with an underscore for a space or a hyphen, such as "pre_delay". |
| `value` | number | 0 to 100, or for a list the number of the choice, counted from 0. |

See also: [`effect`](lib-euro-effects.md#effect), [`mode`](lib-euro-effects.md#mode).

## cv

```text
cv(e, setting)
```

Returns the jack of a setting, for a cord with a voltage.

Table: Parameters of cv

| Parameter | Type | Description |
| --- | --- | --- |
| `e` | map | The effect, as `effect` returned it. |
| `setting` | string | The name on the panel, as `turned` takes it. |

Returns: (map) The jack.

See also: [`turned`](lib-euro-effects.md#turned), [`patch`](lib-racks.md#patch).

## mode

```text
mode(e, number)
```

Chooses a mode of an effect that has modes, by number. Leave it at zero for the standard setting.

Table: Parameters of mode

| Parameter | Type | Description |
| --- | --- | --- |
| `e` | map | The effect, as `effect` returned it. |
| `number` | whole number | The mode, counted from 0. |

See also: [`effect`](lib-euro-effects.md#effect), [`turned`](lib-euro-effects.md#turned).

## The effects

### Space

Table: Space effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `WEATHER` | Wind, Rain, Fog, Thunder, Distance, Drops, MIX | Yes |
| `VERBLAB` | Decay, Size, Pre-delay, Tone, Space, Low decay, High decay, Wait, Tail, Part 1, Amount, Corner, Time, Blend, Part 2, Amount, Corner, Time, Blend, Part 3, Amount, Corner, Time, Blend, Part 4, Amount, Corner, Time, Blend, Part 5, Amount, Corner, Time, Blend, Part 6, Amount, Corner, Time, Blend, Part 7, Amount, Corner, Time, Blend, Part 8, Amount, Corner, Time, Blend, Diffusion, Drift, Width, Low cut, Impulse, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, MIX | Yes |

### Echo

Table: Echo effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `DELAYLAB` | Time, Feedback, Tone, Duck, Time change, Color 1, Color 2, Color 3, Color 4, Tap 1, Pan, Position, Level, Pitch, Tap 2, Pan, Position, Level, Pitch, Tap 3, Pan, Position, Level, Pitch, Tap 4, Pan, Position, Level, Pitch, Tap 5, Pan, Position, Level, Pitch, Tap 6, Pan, Position, Level, Pitch, Tap 7, Pan, Position, Level, Pitch, Tap 8, Pan, Position, Level, Pitch, Tap 9, Pan, Position, Level, Pitch, Tap 10, Pan, Position, Level, Pitch, Tap 11, Pan, Position, Level, Pitch, Tap 12, Pan, Position, Level, Pitch, Tap 13, Pan, Position, Level, Pitch, Tap 14, Pan, Position, Level, Pitch, Tap 15, Pan, Position, Level, Pitch, Tap 16, Pan, Position, Level, Pitch, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, Feedback tap, MIX | Yes |
| `LOOPLAB` | 1 mode, 1 steps, 1 medium, 1 wear, 1 feedback, 1 level, 1 reverse, 1 freeze, 1 restore, 1 dip, 1 period, 1 undo, 2 mode, 2 steps, 2 medium, 2 wear, 2 feedback, 2 level, 2 reverse, 2 freeze, 2 restore, 2 dip, 2 period, 2 undo, 3 mode, 3 steps, 3 medium, 3 wear, 3 feedback, 3 level, 3 reverse, 3 freeze, 3 restore, 3 dip, 3 period, 3 undo, 4 mode, 4 steps, 4 medium, 4 wear, 4 feedback, 4 level, 4 reverse, 4 freeze, 4 restore, 4 dip, 4 period, 4 undo, MIX | Yes |

### Modulation

Table: Modulation effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `MODLAB` | Rate, Depth, Width, Phase, High cut, Low cut, Left, Right, Stereo, Part 1, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Part 2, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Part 3, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Part 4, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Part 5, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Part 6, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Part 7, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Part 8, Band, Delay, Travel, Feedback, Voices, Corner, Channel, Line, Blend, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, Sync, MIX | Yes |

### Drive

Table: Drive effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `FUZZLAB` | Drive, Tone, Bite, Touch, Path, Split, Balance, Middle, Top, Part 1, Band, Amount, Lean, Drive weight, Blend, Level, Part 2, Band, Amount, Lean, Drive weight, Blend, Level, Part 3, Band, Amount, Lean, Drive weight, Blend, Level, Part 4, Band, Amount, Lean, Drive weight, Blend, Level, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, Return, Tune, Polarity, MIX | Yes |

### Dynamics

Table: Dynamics effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `LIMITLAB` | Threshold, Ratio, Attack, Release, Path, Split, Balance, Middle, Top, Part 1, Band, Threshold offset, Ratio factor, Time factor, Blend, Level, Part 2, Band, Threshold offset, Ratio factor, Time factor, Blend, Level, Part 3, Band, Threshold offset, Ratio factor, Time factor, Blend, Level, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, Wet ceiling, Ceiling, MIX | Yes |

### Filter

Table: Filter effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `FILTERLAB` | Cutoff, Resonance, Drive, Follow, Path, Split, Balance, Middle, Top, Filter 1, Band, Offset, Res offset, Shape, Blend, Level, Filter 2, Band, Offset, Res offset, Shape, Blend, Level, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, MIX | Yes |
| `FREQLAB` | Shift, Amount, Width, Range, Isolator, Low, Middle, High, Split, Section 1, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Section 2, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Section 3, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Section 4, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Section 5, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Section 6, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Section 7, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Section 8, Channel, Frequency, Gain, Width, Threshold, Dynamic range, Attack, Release, Detector, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, MIX | Yes |

### Pitch

Table: Pitch effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `PITCHLAB` | Pitch, Strength, Speed, Formant, Notes, Keep slides, Timing, Spread, Breath, Part 1, Interval 1, Throat 1, Fine 1, Source 1, Release 1, Air 1, Pan 1, Blend 1, Part 2, Interval 2, Throat 2, Fine 2, Source 2, Release 2, Air 2, Pan 2, Blend 2, Part 3, Interval 3, Throat 3, Fine 3, Source 3, Release 3, Air 3, Pan 3, Blend 3, Part 4, Interval 4, Throat 4, Fine 4, Source 4, Release 4, Air 4, Pan 4, Blend 4, Part 5, Interval 5, Throat 5, Fine 5, Source 5, Release 5, Air 5, Pan 5, Blend 5, Part 6, Interval 6, Throat 6, Fine 6, Source 6, Release 6, Air 6, Pan 6, Blend 6, Part 7, Interval 7, Throat 7, Fine 7, Source 7, Release 7, Air 7, Pan 7, Blend 7, Part 8, Interval 8, Throat 8, Fine 8, Source 8, Release 8, Air 8, Pan 8, Blend 8, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, Note 1, Note 2, Note 3, Note 4, Note 5, Note 6, Note 7, Note 8, Note 9, Note 10, Note 11, Note 12, Selected note, Tune this note, Correction, Strength, MIX | Yes |

### Rhythm

Table: Rhythm effects

| Name | Settings | Heavy |
| --- | --- | --- |
| `LAUGH TRACK` | ON, CROWD, CHANCE, LEVEL, MIX | No |
| `BEATLAB` | Grid, Length, Chance, Fade, Play, Slices, Repeat now, Seed, Freeze, Part, Amount, Size, Shape, Offset, Spread, Return, Part, Amount, Size, Shape, Offset, Spread, Return, Part, Amount, Size, Shape, Offset, Spread, Return, Part, Amount, Size, Shape, Offset, Spread, Return, Part, Amount, Size, Shape, Offset, Spread, Return, Part, Amount, Size, Shape, Offset, Spread, Return, Part, Amount, Size, Shape, Offset, Spread, Return, Part, Amount, Size, Shape, Offset, Spread, Return, Rate 1, Wave 1, Phase 1, Rate 2, Wave 2, Phase 2, Rate 3, Wave 3, Phase 3, Rate 4, Wave 4, Phase 4, Rise 1, Fall 1, Rise 2, Fall 2, Rise, Fall, Input, Output, Safe clip, Even, Order, Source 1, Target 1, Depth 1, Source 2, Target 2, Depth 2, Source 3, Target 3, Depth 3, Source 4, Target 4, Depth 4, Source 5, Target 5, Depth 5, Source 6, Target 6, Depth 6, Source 7, Target 7, Depth 7, Source 8, Target 8, Depth 8, Source 9, Target 9, Depth 9, Source 10, Target 10, Depth 10, Source 11, Target 11, Depth 11, Source 12, Target 12, Depth 12, Source 13, Target 13, Depth 13, Source 14, Target 14, Depth 14, Source 15, Target 15, Depth 15, Source 16, Target 16, Depth 16, Source 17, Target 17, Depth 17, Source 18, Target 18, Depth 18, Source 19, Target 19, Depth 19, Source 20, Target 20, Depth 20, Source 21, Target 21, Depth 21, Source 22, Target 22, Depth 22, Source 23, Target 23, Depth 23, Source 24, Target 24, Depth 24, Source 25, Target 25, Depth 25, Source 26, Target 26, Depth 26, Source 27, Target 27, Depth 27, Source 28, Target 28, Depth 28, Source 29, Target 29, Depth 29, Source 30, Target 30, Depth 30, Source 31, Target 31, Depth 31, Source 32, Target 32, Depth 32, Channel, Seam 1, Seam 2, Seam 3, Seam 4, Seam 5, Seam 6, Seam 7, Seam 8, Seam 9, Seam 10, Seam 11, Seam 12, Seam 13, Seam 14, Seam 15, Seam 16, Seam 17, Seam 18, Seam 19, Seam 20, Seam 21, Seam 22, Seam 23, Seam 24, Seam 25, Seam 26, Seam 27, Seam 28, Seam 29, Seam 30, Seam 31, Seam 32, Steps, Steps, Steps, Steps, Steps, Steps, Steps, MIX | Yes |

## Related topics

- [Modular racks](../racks.md)
- [The effect block](../effects.md)
