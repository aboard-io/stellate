# Words in an effect block

<!-- reference -->

Lists the functions of an effect, the program that runs for every sample of the sound of a track.

These functions work inside an `effect` block and nowhere else in SPL. Inside the block, `left` and `right` hold the sound, `sr` is the number of samples in a second, and a knob reads from 0 to 1.

A function that keeps a memory, such as `follow`, `lag`, `noise` or `phaseHz`, needs a `let` line of its own outside any `if`. A *phase* goes from 0 up to 1 and starts again. A *block* is 64 samples.

```spl alone
effect "SLOW SWEEP"
  knob WIDTH = 60
  let hz = 700 * exp2(2 * WIDTH * sinTurns(beatPhase(8)))
  let l = svfLow(left, hz, 0.5)
  let r = svfLow(right, hz, 0.5)
  left = l
  right = r
end
```

```result
song.micro: added a list of 1
```

Table: words in an effect block

| Name | Takes | Description |
| --- | --- | --- |
| `slideKnob` | `knob` | Returns the knob, moved evenly across each block. It goes with the line `automation step`. |
| `glide` | `target`, `amount` | Returns a value that moves part of the way to `target` on each sample. `amount` is that part, and the result is never below 0. |
| `fastSinTurns` | `turns` | Returns the sine of a phase, less exactly than `sinTurns` and at a lower cost. |
| `cubicSat` | `signal` | Returns the signal rounded by a cubic curve, inside -1 to 1. |
| `bands` | `count`, `lowHz`, `highHz`, `Q`, `stages` | Splits the sound into `count` filters between `lowHz` and `highHz`, 32 at most. `Q` sets how narrow they are, and a second stage makes them narrower. |
| `keyBands` | `bank`, `fallback` | Splits the second input of the effect in the same way as `bank`. `fallback` plays when no input is chosen. |
| `rotateBands` | `bank`, `shift` | Moves the bands round by `shift` places, so the top ones come back at the bottom. |
| `bandLevels` | `bank`, `attackMs`, `releaseMs` | Returns how loud each band is, with its rise and fall in milliseconds. |
| `multiplyBands` | `first`, `second` | Multiplies two sets of bands one by one. The levels of one set on the sound of another make a vocoder. |
| `mixBands` | `bank`, `mix`, `gain`, `highpassHz?`, `level?` | Joins the bands into the sound again, at the level `gain`. `highpassHz` and `level` add the highs of the original. |
| `levelled` | `timeMs`, `floor`, `gain` | Gives the track itself, with its level evened out, as the fallback of `keyBands`. |
| `sawPair` | `fallbackNote`, `detuneRatio`, `noise`, `gain` | Gives two saw waves at the note of the track, with some noise, as the fallback of `keyBands`. |
| `bandState` | `initial` | Keeps one number for each band inside a loop over the bands, starting from `initial`. |
| `syncPhase` | `beats`, `freeHz` | Returns a phase that the song sets every block. With `beats` at 0 it runs at `freeHz`. |
| `phaseHz` | `rateHz` | Returns a phase that goes round `rateHz` times a second. |
| `phaseFrom` | `rateHz`, `initialTurns` | Returns a phase that goes round `rateHz` times a second and starts at `initialTurns`. |
| `phaseStep` | `turnsPerSample` | Returns a phase that moves by `turnsPerSample` on each sample. |
| `blockPhaseHz` | `rateHz` | Returns a slow phase that moves once a block, at a lower cost than `phaseHz`. |
| `stepMask` | `pattern`, `step` | Returns 1 when `step` falls on an "x" of the pattern and 0 on a dot. A pattern has up to 32 marks. |
| `noiseBlock` | `seed` | Returns a new random number from -1 to 1 each block. |
| `noise` | `seed` | Returns a new random number from -1 to 1 each sample. The same seed gives the same noise. |
| `noiseHz` | `seed`, `rateHz` | Returns a new random number from -1 to 1 `rateHz` times a second, and holds it between. |
| `lag` | `signal`, `amount` | Returns the signal slowed down, as a value that moves part of the way to it on each sample. It starts from 0. |
| `sampleHold` | `signal`, `trigger` | Returns the signal as it was when `trigger` last rose. |
| `roundAway` | `signal` | Returns the nearest whole number. A half goes away from 0. |
| `softLimit` | `signal` | Returns the signal with its peaks rounded. An input of 3 gives full scale. |
| `beatCycle` | `beats` | Returns how many times the phase of `beats` has gone round, as a whole number. |
| `beatPhase` | `beats` | Returns a phase that goes round once every `beats` beats, in time with the song. It goes on when the song stops. |
| `songPhase` | `beats` | Returns the same phase as `beatPhase` while the song plays, and -1 when it does not. |
| `blockPhase` | `beats` | Returns the phase of `beats` at the end of each block, for moving bands. |
| `tickHz` | `rate` | Returns 1 in a block where a tick falls and 0 in the others. `rate` is the number of ticks a second. |
| `saturate` | `signal` | Returns the signal with its peaks rounded smoothly toward -1 and 1. |
| `prewarp` | `cutoffHz` | Returns the number that a filter of your own needs for a cutoff in hertz. |
| `scaled` | `knob` | Returns the knob in the range that its `control` line gives, such as 60 to 900 ms. |
| `softClip` | `gain`, `bias`, `rate` | Clips both sides softly, on a line of its own. `bias` moves the wave off center, and `rate` is 1, 2, 4 or 8 times the sample rate. |
| `waveFold` | `gain`, `bias`, `rate` | Folds both sides back on themselves, on a line of its own, with the arguments of `softClip`. |
| `sinTurns` | `turns` | Returns the sine of a phase, from -1 to 1. One turn is a full wave. |
| `cosTurns` | `turns` | Returns the cosine of a phase, a quarter of a turn ahead of `sinTurns`. |
| `exp2` | `exponent` | Returns the number to multiply a frequency by to move it by `exponent` octaves. |
| `nextSeed` | `seed` | Returns the seed that follows this one, for random numbers you make yourself. |
| `seedNoise` | `seed` | Returns the random number from -1 to 1 that a seed gives. |
| `toDb` | `amplitude` | Returns the decibels of a level. A level of 1 is 0 dB, and silence is -600. |
| `fromDb` | `decibels` | Returns the level of a number of decibels, to multiply a sound by. |
| `peakHold` | `signal`, `releaseMs` | Returns the last peak of the signal, which falls away over `releaseMs`. |
| `follow` | `signal`, `attackMs`, `releaseMs` | Returns the level of the signal, smoothed. It rises over `attackMs` and falls over `releaseMs`. |
| `mono` |  | Replaces both sides with their average, on a line of its own before anything else. |
| `tap` | `line`, `seconds` | Returns what was written on the line `seconds` ago. |
| `delaySamples` | `line`, `signal`, `samples` | Returns the signal `samples` late. The line has no other use. |
| `feedbackDelay` | `line`, `signal`, `samples`, `feedback`, `damping` | Returns the delayed sound with `feedback` from -1 to 1. `damping` from 0 to 1 darkens each repeat. |
| `tapSamples` | `line`, `samples` | Returns what was written on the line `samples` ago, read on a straight line between two samples. |
| `cubicTap` | `line`, `samples` | Returns the same as `tapSamples`, read on a curve. It is smoother for a line that moves or rings. |
| `blockTap` | `line`, `samples` | Returns the line as it was before this block, at a lower cost, for a long delay. |
| `write` | `line`, `signal` | Puts the signal on the line. Write each line once a sample, and never inside an `if`. |
| `drawn` | `drawing`, `line`, `turns` | Returns the height of a line drawn by hand, `turns` of the way along it, 0 to 1. The drawing comes from `drawing NAME = LINES`. |
| `svfLow` | `signal`, `cutoffHz`, `resonance` | Returns the signal below the cutoff. The cutoff can move on every sample, and `resonance` goes from 0 to 1. |
| `svfBand` | `signal`, `cutoffHz`, `resonance` | Returns the signal around the cutoff, with the arguments of `svfLow`. |
| `svfHigh` | `signal`, `cutoffHz`, `resonance` | Returns the signal above the cutoff, with the arguments of `svfLow`. |
| `svfNotch` | `signal`, `cutoffHz`, `resonance` | Returns the signal without the band around the cutoff, with the arguments of `svfLow`. |
| `lowpassWhen` | `gate`, `signal`, `frequency`, `Q` | Filters as `lowpass` does while `gate` is not 0, and holds still while it is 0. |
| `highpassWhen` | `gate`, `signal`, `frequency`, `Q` | Filters as `highpass` does while `gate` is not 0, and holds still while it is 0. |
| `allpassWhen` | `gate`, `signal`, `frequency`, `Q` | Filters as `allpass` does while `gate` is not 0, and holds still while it is 0. |
| `bandpassWhen` | `gate`, `signal`, `frequency`, `Q` | Filters as `bandpass` does while `gate` is not 0, and holds still while it is 0. |
| `lowpass` | `frequency`, `Q` | Removes the sound above the frequency. On a line of its own it works on both sides, and with a signal in front it returns that signal filtered. `Q` goes from 0.1 to 128. |
| `highpass` | `frequency`, `Q` | Removes the sound below the frequency, and is written as `lowpass` is. |
| `allpass` | `frequency`, `Q` | Shifts the phase around the frequency and keeps the level, and is written as `lowpass` is. |
| `bandpass` | `frequency`, `Q` | Keeps the sound around the frequency, and is written as `lowpass` is. |
| `min` | 2 to 8 values | Returns the smallest of 2 to 8 numbers. |
| `max` | 2 to 8 values | Returns the largest of 2 to 8 numbers. |
| `floor` | 1 values | Returns the whole number at or below the number. |
| `round` | 1 values | Returns the nearest whole number. |
| `ceil` | 1 values | Returns the whole number at or above the number. |
| `abs` | 1 values | Returns the number without its sign. |
| `sign` | 1 values | Returns -1, 0 or 1 for a number below, at or above 0. |
| `sqrt` | 1 values | Returns the square root. |
| `float32` | 1 values | Returns the number rounded to 32-bit precision, as the engine keeps a sample. |
| `sin` | 1 values | Returns the sine of an angle in radians. |
| `cos` | 1 values | Returns the cosine of an angle in radians. |
| `tan` | 1 values | Returns the tangent of an angle in radians. |
| `exp` | 1 values | Returns the constant e raised to the number. |
| `log` | 1 values | Returns the natural logarithm. |
| `log2` | 1 values | Returns the logarithm to the base 2, which counts octaves between a frequency and 1. |
| `pow` | 2 values | Returns the first number raised to the second. |
| `clamp` | 3 values | Returns the first number, kept between the second and the third. |

## Related topics

- [The effect block](../effects.md)
- [The effects rack](../effects-rack.md)
- [SPL, a tour](../spl.md)
