# Words in an effect block

<!-- reference -->

Table: words in an effect block

| Name | Takes | Description |
| --- | --- | --- |
| `slideKnob` | `knob` |  |
| `glide` | `target`, `amount` |  |
| `fastSinTurns` | `turns` |  |
| `cubicSat` | `signal` |  |
| `bands` | `count`, `lowHz`, `highHz`, `Q`, `stages` |  |
| `keyBands` | `bank`, `fallback` |  |
| `rotateBands` | `bank`, `shift` |  |
| `bandLevels` | `bank`, `attackMs`, `releaseMs` |  |
| `multiplyBands` | `first`, `second` |  |
| `mixBands` | `bank`, `mix`, `gain`, `highpassHz?`, `level?` |  |
| `levelled` | `timeMs`, `floor`, `gain` |  |
| `sawPair` | `fallbackNote`, `detuneRatio`, `noise`, `gain` |  |
| `bandState` | `initial` |  |
| `syncPhase` | `beats`, `freeHz` |  |
| `phaseHz` | `rateHz` |  |
| `phaseFrom` | `rateHz`, `initialTurns` |  |
| `phaseStep` | `turnsPerSample` |  |
| `blockPhaseHz` | `rateHz` |  |
| `stepMask` | `pattern`, `step` |  |
| `noiseBlock` | `seed` |  |
| `noise` | `seed` |  |
| `noiseHz` | `seed`, `rateHz` |  |
| `lag` | `signal`, `amount` |  |
| `sampleHold` | `signal`, `trigger` |  |
| `roundAway` | `signal` |  |
| `softLimit` | `signal` |  |
| `beatCycle` | `beats` |  |
| `beatPhase` | `beats` |  |
| `songPhase` | `beats` |  |
| `blockPhase` | `beats` |  |
| `tickHz` | `rate` |  |
| `saturate` | `signal` |  |
| `prewarp` | `cutoffHz` |  |
| `scaled` | `knob` |  |
| `softClip` | `gain`, `bias`, `rate` |  |
| `waveFold` | `gain`, `bias`, `rate` |  |
| `sinTurns` | `turns` |  |
| `cosTurns` | `turns` |  |
| `exp2` | `exponent` |  |
| `nextSeed` | `seed` |  |
| `seedNoise` | `seed` |  |
| `toDb` | `amplitude` |  |
| `fromDb` | `decibels` |  |
| `peakHold` | `signal`, `releaseMs` |  |
| `follow` | `signal`, `attackMs`, `releaseMs` |  |
| `mono` |  |  |
| `tap` | `line`, `seconds` |  |
| `delaySamples` | `line`, `signal`, `samples` |  |
| `feedbackDelay` | `line`, `signal`, `samples`, `feedback`, `damping` |  |
| `tapSamples` | `line`, `samples` |  |
| `cubicTap` | `line`, `samples` |  |
| `blockTap` | `line`, `samples` |  |
| `write` | `line`, `signal` |  |
| `svfLow` | `signal`, `cutoffHz`, `resonance` |  |
| `svfBand` | `signal`, `cutoffHz`, `resonance` |  |
| `svfHigh` | `signal`, `cutoffHz`, `resonance` |  |
| `svfNotch` | `signal`, `cutoffHz`, `resonance` |  |
| `lowpassWhen` | `gate`, `signal`, `frequency`, `Q` |  |
| `highpassWhen` | `gate`, `signal`, `frequency`, `Q` |  |
| `allpassWhen` | `gate`, `signal`, `frequency`, `Q` |  |
| `bandpassWhen` | `gate`, `signal`, `frequency`, `Q` |  |
| `lowpass` | `frequency`, `Q` |  |
| `highpass` | `frequency`, `Q` |  |
| `allpass` | `frequency`, `Q` |  |
| `bandpass` | `frequency`, `Q` |  |
| `min` | 2 to 8 values |  |
| `max` | 2 to 8 values |  |
| `floor` | 1 values |  |
| `round` | 1 values |  |
| `ceil` | 1 values |  |
| `abs` | 1 values |  |
| `sign` | 1 values |  |
| `sqrt` | 1 values |  |
| `float32` | 1 values |  |
| `sin` | 1 values |  |
| `cos` | 1 values |  |
| `tan` | 1 values |  |
| `exp` | 1 values |  |
| `log` | 1 values |  |
| `log2` | 1 values |  |
| `pow` | 2 values |  |
| `clamp` | 3 values |  |
