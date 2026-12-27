# Voice commands

<!-- reference -->

A VOICE operator sings the words of a pattern, with one to four singers. These commands choose who sings and how: the voice, the engine that makes it, the style, the vowels, the vibrato and the way the pitch moves.

The commands act on one VOICE operator of the selected sound. It is the selected operator, or else the first VOICE operator. `op.kind` makes one.

The commands that start with `voice.own` change the voice itself: the length of its throat, its range, its character. The first change copies the values of the voice type into the sound. `voice.type` puts the values of a type back, and `voice.keep` saves yours.

The words come from the notes: see [Words commands](cmd-words.md).

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`voice.aim`](#voice-aim) | Starts to aim a path in the vowel square, where each click adds a point. |
| [`voice.aimPoint`](#voice-aimpoint) | Adds a point to the path of the vowel, and turns the path on. |
| [`voice.blend`](#voice-blend) | Sets how alike the singers sound. |
| [`voice.breath`](#voice-breath) | Sets how much breath is in the voice. |
| [`voice.coarse`](#voice-coarse) | Transposes the singers in semitones. |
| [`voice.cons`](#voice-cons) | Sets how loud the consonants are. |
| [`voice.diction`](#voice-diction) | Sets how clearly the consonants are formed. |
| [`voice.effort`](#voice-effort) | Sets how hard the singers sing. |
| [`voice.engine`](#voice-engine) | Chooses how the voices are made. |
| [`voice.fine`](#voice-fine) | Tunes the singers in cents. |
| [`voice.fry`](#voice-fry) | Adds the slow creak that a voice has on its lowest notes. |
| [`voice.glottis`](#voice-glottis) | Chooses what sounds in the throat before the mouth shapes it. |
| [`voice.growl`](#voice-growl) | Adds a rough growl an octave below the note. |
| [`voice.harmony`](#voice-harmony) | Sets what the singers sing together. |
| [`voice.inhale`](#voice-inhale) | Makes the singers breathe in together before each phrase. |
| [`voice.just`](#voice-just) | Tunes the singers of a chord pure against its root, so that the chord does not beat. |
| [`voice.keep`](#voice-keep) | Saves the values of the voice in the library as a voice preset of your own. |
| [`voice.leg`](#voice-leg) | Makes one leg of the path longer or shorter, in steps. |
| [`voice.legato`](#voice-legato) | Sets how slowly the pitch moves from one note to the next. |
| [`voice.length`](#voice-length) | Sets the length of the singer's throat. |
| [`voice.mixed`](#voice-mixed) | Puts men and women in a group of the engine SINGER. |
| [`voice.nasal`](#voice-nasal) | Sets how much of the voice goes through the nose. |
| [`voice.open`](#voice-open) | Opens or closes the jaw on every vowel. |
| [`voice.overshoot`](#voice-overshoot) | Sets how far the pitch goes past a new note before it settles. |
| [`voice.own.apart`](#voice-own-apart) | Makes the singers drift away from each other in pitch while a note is held. |
| [`voice.own.bounce`](#voice-own-bounce) | Makes the pitch bounce within each note, as in sing-song speech. |
| [`voice.own.breath`](#voice-own-breath) | Sets how much air this voice lets through, before `voice.breath` adds its own. |
| [`voice.own.buzz`](#voice-own-buzz) | Gives the voice a steady buzz with no vibrato and no drift, as the ROBOT has. |
| [`voice.own.cackle`](#voice-own-cackle) | Adds a cackle to the voice. |
| [`voice.own.cubeReg`](#voice-own-cubereg) | Makes the CUBE engine take its vowels from a higher or a lower singer. |
| [`voice.own.fewest`](#voice-own-fewest) | Sets the smallest number of singers that this voice has. |
| [`voice.own.flip`](#voice-own-flip) | Turns the pitch up and back twice, fast, at the start of each note. |
| [`voice.own.gain`](#voice-own-gain) | Sets how loud this voice is against the other voice types. |
| [`voice.own.growl`](#voice-own-growl) | Gives the voice a growl of its own, which adds to `voice.growl`. |
| [`voice.own.hi`](#voice-own-hi) | Sets the highest note of the voice's range. |
| [`voice.own.jitter`](#voice-own-jitter) | Sets how much the pitch shakes from one vibration to the next, as in a rough or tired voice. |
| [`voice.own.keep`](#voice-own-keep) | Chooses what happens to a note outside the voice's range. |
| [`voice.own.length`](#voice-own-length) | Sets the length of the voice's own throat. |
| [`voice.own.lo`](#voice-own-lo) | Sets the lowest note of the voice's range. |
| [`voice.own.nasal`](#voice-own-nasal) | Gives the voice a nasal sound of its own, which adds to `voice.nasal`. |
| [`voice.own.press`](#voice-own-press) | Pushes the voice as in a belt, a shout or a scream. |
| [`voice.own.round`](#voice-own-round) | Rounds every vowel of the voice toward OO. |
| [`voice.own.scat`](#voice-own-scat) | Chooses what a note with no word sings. |
| [`voice.own.sharp`](#voice-own-sharp) | Makes the voice sing a little sharp or flat all the time. |
| [`voice.own.shimmer`](#voice-own-shimmer) | Sets how much the loudness shakes from one vibration to the next. |
| [`voice.own.snap`](#voice-own-snap) | Holds the pitch exactly on each semitone, with no vibrato and no scoop. |
| [`voice.own.speed`](#voice-own-speed) | Multiplies the speed of the words for this voice. |
| [`voice.own.swoop`](#voice-own-swoop) | Makes each note rise into its pitch from below. |
| [`voice.own.tail`](#voice-own-tail) | Lets the held vowel fade on after the key goes up. |
| [`voice.own.unvoiced`](#voice-own-unvoiced) | Makes the voice whisper: breath, with no pitch from the vocal folds. |
| [`voice.own.vibDepth`](#voice-own-vibdepth) | Multiplies the width of the vibrato for this voice. |
| [`voice.own.vibRate`](#voice-own-vibrate) | Multiplies the speed of the vibrato for this voice. |
| [`voice.own.whistle`](#voice-own-whistle) | Gives the voice an overtone whistle of its own, which adds to `voice.whistle`. |
| [`voice.own.wobble`](#voice-own-wobble) | Makes the voice unsteady, as an old voice is: the vibrato wanders and the pitch drifts. |
| [`voice.pathClear`](#voice-pathclear) | Removes every point of the path and turns it off. |
| [`voice.pathLoop`](#voice-pathloop) | Sets what happens at the end of the path of the vowel. |
| [`voice.pathOn`](#voice-pathon) | Turns the path of the vowel on or off. |
| [`voice.phrasing`](#voice-phrasing) | Sets how much the engine SINGER phrases as a person does. |
| [`voice.pull`](#voice-pull) | Sets how far every vowel moves toward the point in the vowel square. |
| [`voice.rate`](#voice-rate) | Sets how fast the words go by. |
| [`voice.rd`](#voice-rd) | Sets how the vocal folds close, from pressed to breathy. |
| [`voice.ring`](#voice-ring) | Adds the bright ring that a trained voice has around 3 kHz. |
| [`voice.say`](#voice-say) | Speaks the words of the selected track's pattern once, aloud. |
| [`voice.scatter`](#voice-scatter) | Sets how far apart in time the singers start a note. |
| [`voice.scoop`](#voice-scoop) | Sets how far off its pitch a note starts before the singer finds it. |
| [`voice.shape`](#voice-shape) | Moves the effort, the jaw and the vibrato together, for one gesture that you can draw as a lane. |
| [`voice.singerEngine`](#voice-singerengine) | Gives one singer an engine of its own. |
| [`voice.singers`](#voice-singers) | Sets how many sing: up to eight with the engine SINGER, up to four with the others. |
| [`voice.spread`](#voice-spread) | Sets how far from the pitch each singer starts before it finds the note. |
| [`voice.square`](#voice-square) | Chooses a point in the vowel square. |
| [`voice.stage`](#voice-stage) | Sets how wide the singers stand from left to right. |
| [`voice.style`](#voice-style) | Chooses the way of singing, or speech. |
| [`voice.sung`](#voice-sung) | Gives the words of a track to the singer that STELLATE uses for SUNG. |
| [`voice.tongue`](#voice-tongue) | Moves the tongue on every vowel. |
| [`voice.type`](#voice-type) | Chooses who sings. |
| [`voice.vib`](#voice-vib) | Sets how wide the vibrato swings. |
| [`voice.vibDelay`](#voice-vibdelay) | Sets how long a note takes to reach its full vibrato. |
| [`voice.vibRate`](#voice-vibrate) | Sets how fast the vibrato swings. |
| [`voice.vibReg`](#voice-vibreg) | Sets how steady the vibrato is. |
| [`voice.vowel`](#voice-vowel) | Moves every vowel along a line from EE to OO. |
| [`voice.wave`](#voice-wave) | Chooses the wavetable set that the voice uses in place of its own pulse. |
| [`voice.wavePos`](#voice-wavepos) | Sets the place in the wavetable set that the voice reads. |
| [`voice.wharm`](#voice-wharm) | Chooses the harmonic that the whistle is on. |
| [`voice.whistle`](#voice-whistle) | Adds a whistle on one harmonic above the note, as overtone singers do. |

## voice.aim

```text
voice.aim
```

Starts to aim a path in the vowel square, where each click adds a point. Used again, it ends.

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.aim
```

The song does not change.

See also: [`voice.aimPoint`](cmd-voice.md#voice-aimpoint), [`voice.pathOn`](cmd-voice.md#voice-pathon).

## voice.aimPoint

```text
voice.aimPoint x=WHOLE y=WHOLE
```

Adds a point to the path of the vowel, and turns the path on. Each note moves through the points, 400 ms for each.

Table: Arguments of voice.aimPoint

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | whole number | Yes |  |  | The place from the left of the square, 0 to 127. |
| `y` | whole number | Yes |  |  | The place from the bottom of the square, 0 to 127. |

Needs: a VOICE operator.

> **Note:** A path has up to 8 points.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.aimPoint x=30 y=100
voice.aimPoint x=110 y=40
```

```result
song.tracks[6].patch.ops[0].morph.stages length: was 1, now 2
```

See also: [`voice.leg`](cmd-voice.md#voice-leg), [`voice.pathLoop`](cmd-voice.md#voice-pathloop), [`voice.square`](cmd-voice.md#voice-square).

## voice.blend

```text
voice.blend value=NUMBER
```

Sets how alike the singers sound.

Table: Arguments of voice.blend

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 50 | The likeness. 100 makes them one voice. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.singers value=4
voice.blend value=20
```

```result
song.tracks[6].patch.ops[0].blend: was 50, now 20
```

See also: [`voice.spread`](cmd-voice.md#voice-spread), [`voice.singers`](cmd-voice.md#voice-singers).

## voice.breath

```text
voice.breath value=NUMBER
```

Sets how much breath is in the voice.

Table: Arguments of voice.breath

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 10 | The amount. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.breath value=40
```

```result
song.tracks[6].patch.ops[0].breath: was 50, now 40
```

See also: [`voice.rd`](cmd-voice.md#voice-rd), [`voice.own.breath`](cmd-voice.md#voice-own-breath).

## voice.coarse

```text
voice.coarse value=NUMBER
```

Transposes the singers in semitones. The notes of the pattern stay.

Table: Arguments of voice.coarse

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -48 to 48 semitones | 0 | The distance. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.coarse value=-12
```

```result
song.tracks[6].patch.ops[0].singCoarse: added -12
```

See also: [`voice.fine`](cmd-voice.md#voice-fine), [`voice.own.keep`](cmd-voice.md#voice-own-keep).

## voice.cons

```text
voice.cons value=NUMBER
```

Sets how loud the consonants are.

Table: Arguments of voice.cons

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 127 % | 100 | The level. 100 is as the voice has them, and 0 leaves only vowels. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.cons value=60
```

```result
song.tracks[6].patch.ops[0].cons: was 50, now 60
```

See also: [`voice.diction`](cmd-voice.md#voice-diction), [`voice.breath`](cmd-voice.md#voice-breath).

## voice.diction

```text
voice.diction value=NUMBER
```

Sets how clearly the consonants are formed.

Table: Arguments of voice.diction

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 50 | The clarity. A low value runs the words together. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.diction value=80
```

```result
song.tracks[6].patch.ops[0].diction: was 50, now 80
```

See also: [`voice.cons`](cmd-voice.md#voice-cons), [`voice.rate`](cmd-voice.md#voice-rate).

## voice.effort

```text
voice.effort value=NUMBER
```

Sets how hard the singers sing. A high effort is bright, and a low one is dark.

Table: Arguments of voice.effort

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 50 | The effort. The velocity of each note adds to it. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.effort value=75
```

```result
song.tracks[6].patch.ops[0].effort: was 50, now 75
```

See also: [`voice.shape`](cmd-voice.md#voice-shape), [`voice.ring`](cmd-voice.md#voice-ring), [`voice.style`](cmd-voice.md#voice-style).

## voice.engine

```text
voice.engine [operator=WHOLE] value=NUMBER
```

Chooses how the voices are made.

Table: Arguments of voice.engine

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `operator` | whole number | No |  |  | The operator: 0 for A to 3 for D. Without it, the VOICE operator that the page shows. |
| `value` | number | Yes | 0 to 6 |  | 0 RESON, a chip of filters. 1 TUBE, a model of the throat. 2 FOF, small grains of sound. 3 CUBE, a cube of vowels. 4 VOX-ML, a neural voice. 5 SUNG, fitted to recorded singers. 6 SINGER, one woman or one man, learned from recordings. The voice type says which. |

Needs: a VOICE operator.

> **Note:** It clears the engines that `voice.singerEngine` gave to single singers.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.engine value=1
```

```result
song.tracks[6].patch.ops[0].engine: was 6, now 1
```

See also: [`voice.singerEngine`](cmd-voice.md#voice-singerengine), [`voice.style`](cmd-voice.md#voice-style), [Voices and lyrics](../voices.md).

## voice.fine

```text
voice.fine value=NUMBER
```

Tunes the singers in cents.

Table: Arguments of voice.fine

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -50 to 50 cents | 0 | The distance. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.fine value=-10
```

```result
song.tracks[6].patch.ops[0].singFine: added -10
```

See also: [`voice.coarse`](cmd-voice.md#voice-coarse), [`voice.own.sharp`](cmd-voice.md#voice-own-sharp).

## voice.fry

```text
voice.fry value=NUMBER
```

Adds the slow creak that a voice has on its lowest notes.

Table: Arguments of voice.fry

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 0 | The amount. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.fry value=40
```

```result
song.tracks[6].patch.ops[0].fry: was 0, now 40
```

See also: [`voice.growl`](cmd-voice.md#voice-growl), [`voice.own.jitter`](cmd-voice.md#voice-own-jitter).

## voice.glottis

```text
voice.glottis value=NUMBER
```

Chooses what sounds in the throat before the mouth shapes it.

Table: Arguments of voice.glottis

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 | 0 PULSE, the pulse of a real voice, or 1 WAVE, a wavetable. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.glottis value=1
```

```result
song.tracks[6].patch.ops[0].glottis: was 0, now 1
```

See also: [`voice.wave`](cmd-voice.md#voice-wave), [`voice.wavePos`](cmd-voice.md#voice-wavepos), [`voice.rd`](cmd-voice.md#voice-rd).

## voice.growl

```text
voice.growl value=NUMBER
```

Adds a rough growl an octave below the note.

Table: Arguments of voice.growl

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 0 | The amount. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.growl value=40
```

```result
song.tracks[6].patch.ops[0].growl: was 0, now 40
```

See also: [`voice.fry`](cmd-voice.md#voice-fry), [`voice.own.growl`](cmd-voice.md#voice-own-growl).

## voice.harmony

```text
voice.harmony value=NUMBER
```

Sets what the singers sing together.

Table: Arguments of voice.harmony

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 4 | 0 | 0 UNISON, 1 OCTAVES, 2 FIFTHS, 3 TRIAD, 4 SPREAD. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.singers value=3
voice.harmony value=3
```

```result
song.tracks[6].patch.ops[0].harmony: was 0, now 3
```

See also: [`voice.singers`](cmd-voice.md#voice-singers), [`voice.just`](cmd-voice.md#voice-just).

## voice.inhale

```text
voice.inhale value=NUMBER
```

Makes the singers breathe in together before each phrase.

Table: Arguments of voice.inhale

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 0 | How loud the breath is. 0 is off. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.inhale value=50
```

```result
song.tracks[6].patch.ops[0].inhale: was 0, now 50
```

See also: [`voice.scatter`](cmd-voice.md#voice-scatter), [`voice.breath`](cmd-voice.md#voice-breath).

## voice.just

```text
voice.just value=NUMBER
```

Tunes the singers of a chord pure against its root, so that the chord does not beat.

Table: Arguments of voice.just

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 0 | The amount. 0 is equal temperament. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.singers value=3
voice.harmony value=3
voice.just value=100
```

```result
song.tracks[6].patch.ops[0].just: was 0, now 100
```

See also: [`voice.harmony`](cmd-voice.md#voice-harmony), [Tunings and scales](../tunings.md).

## voice.keep

```text
voice.keep value=TEXT
```

Saves the values of the voice in the library as a voice preset of your own.

Table: Arguments of voice.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name, up to 14 characters. Without it, the page asks for a name. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.length value=13
voice.keep value="SMALL TENOR"
```

The song does not change.

See also: [`preset.load`](cmd-sound.md#preset-load), [`voice.type`](cmd-voice.md#voice-type), [`sound.keep`](cmd-sound.md#sound-keep).

## voice.leg

```text
voice.leg leg=WHOLE steps=WHOLE
```

Makes one leg of the path longer or shorter, in steps.

Table: Arguments of voice.leg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `leg` | whole number | Yes |  |  | The leg, counted from 0. |
| `steps` | whole number | Yes |  |  | The number of steps, each 6 percent of the time. Less than 0 makes the leg shorter. |

Needs: a VOICE operator with a path.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.aimPoint x=30 y=100
voice.leg leg=0 steps=6
```

```result
song.tracks[6].patch.ops[0].morph.stages[0].time: was 400, now 570
```

See also: [`voice.pathLoop`](cmd-voice.md#voice-pathloop), [`voice.aimPoint`](cmd-voice.md#voice-aimpoint).

## voice.legato

```text
voice.legato value=NUMBER
```

Sets how slowly the pitch moves from one note to the next.

Table: Arguments of voice.legato

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 50 | The slowness. 0 moves at once. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.legato value=80
```

```result
song.tracks[6].patch.ops[0].legato: was 50, now 80
```

See also: [`voice.scoop`](cmd-voice.md#voice-scoop), [`voice.overshoot`](cmd-voice.md#voice-overshoot).

## voice.length

```text
voice.length value=NUMBER
```

Sets the length of the singer's throat. A short one sounds small and young, a long one large.

Table: Arguments of voice.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 13 to 19, or 0 | 0 | The length. 0 is the length that the voice has. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.length value=14.5
```

```result
song.tracks[6].patch.ops[0].len: was 0, now 14.5
```

See also: [`voice.own.length`](cmd-voice.md#voice-own-length), [`voice.type`](cmd-voice.md#voice-type).

## voice.mixed

```text
voice.mixed value=NUMBER
```

Puts men and women in a group of the engine SINGER. The men sing an octave under the women.

Table: Arguments of voice.mixed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 | 0 all alike, 1 men and women. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.engine value=6
voice.singers value=8
voice.mixed value=1
```

```result
song.tracks[6].patch.ops[0].mixed: added 1
```

See also: [`voice.singers`](cmd-voice.md#voice-singers), [`voice.engine`](cmd-voice.md#voice-engine).

## voice.nasal

```text
voice.nasal value=NUMBER
```

Sets how much of the voice goes through the nose.

Table: Arguments of voice.nasal

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 0 | The amount. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.nasal value=40
```

```result
song.tracks[6].patch.ops[0].nasal: was 0, now 40
```

See also: [`voice.own.nasal`](cmd-voice.md#voice-own-nasal), [`voice.open`](cmd-voice.md#voice-open).

## voice.open

```text
voice.open value=NUMBER
```

Opens or closes the jaw on every vowel.

Table: Arguments of voice.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -100 to 100 | 0 | 0 is as the vowel has it. More than 0 opens the jaw. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.open value=30
```

```result
song.tracks[6].patch.ops[0].open: was 0, now 30
```

See also: [`voice.tongue`](cmd-voice.md#voice-tongue), [`voice.vowel`](cmd-voice.md#voice-vowel), [`voice.shape`](cmd-voice.md#voice-shape).

## voice.overshoot

```text
voice.overshoot value=NUMBER
```

Sets how far the pitch goes past a new note before it settles.

Table: Arguments of voice.overshoot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 40 | The amount. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.overshoot value=10
```

```result
song.tracks[6].patch.ops[0].overshoot: was 40, now 10
```

See also: [`voice.scoop`](cmd-voice.md#voice-scoop), [`voice.legato`](cmd-voice.md#voice-legato).

## voice.own.apart

```text
voice.own.apart value=NUMBER
```

Makes the singers drift away from each other in pitch while a note is held.

Table: Arguments of voice.own.apart

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 cents a second | 0 | The speed of the drift. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.singers value=4
voice.own.apart value=20
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.spread`](cmd-voice.md#voice-spread), [`voice.own.wobble`](cmd-voice.md#voice-own-wobble).

## voice.own.bounce

```text
voice.own.bounce value=NUMBER
```

Makes the pitch bounce within each note, as in sing-song speech.

Table: Arguments of voice.own.bounce

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 12 semitones | 0 | The height of the bounce. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.bounce value=3
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.own.flip`](cmd-voice.md#voice-own-flip), [`voice.own.swoop`](cmd-voice.md#voice-own-swoop).

## voice.own.breath

```text
voice.own.breath value=NUMBER
```

Sets how much air this voice lets through, before `voice.breath` adds its own.

Table: Arguments of voice.own.breath

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0.035 | The amount, where 1 is the most. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.breath value=0.2
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.breath`](cmd-voice.md#voice-breath), [`voice.own.unvoiced`](cmd-voice.md#voice-own-unvoiced).

## voice.own.buzz

```text
voice.own.buzz value=NUMBER
```

Gives the voice a steady buzz with no vibrato and no drift, as the ROBOT has.

Table: Arguments of voice.own.buzz

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 | 1 is on, 0 is off. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.buzz value=1
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.own.snap`](cmd-voice.md#voice-own-snap), [`voice.type`](cmd-voice.md#voice-type).

## voice.own.cackle

```text
voice.own.cackle value=NUMBER
```

Adds a cackle to the voice.

Table: Arguments of voice.own.cackle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 | The amount, where 1 is the most. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.cackle value=0.6
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.growl`](cmd-voice.md#voice-growl).

## voice.own.cubeReg

```text
voice.own.cubeReg value=NUMBER
```

Makes the CUBE engine take its vowels from a higher or a lower singer.

Table: Arguments of voice.own.cubeReg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -24 to 24 semitones | 0 | The distance to that singer. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.engine value=3
voice.own.cubeReg value=7
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.engine`](cmd-voice.md#voice-engine), [`voice.own.length`](cmd-voice.md#voice-own-length).

## voice.own.fewest

```text
voice.own.fewest value=NUMBER
```

Sets the smallest number of singers that this voice has.

Table: Arguments of voice.own.fewest

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 1 to 4 | 1 | The number. It wins when `voice.singers` is lower. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.fewest value=3
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.singers`](cmd-voice.md#voice-singers).

## voice.own.flip

```text
voice.own.flip value=NUMBER
```

Turns the pitch up and back twice, fast, at the start of each note.

Table: Arguments of voice.own.flip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 7 semitones | 0 | The height of the turn. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.flip value=2
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.own.bounce`](cmd-voice.md#voice-own-bounce), [`voice.own.swoop`](cmd-voice.md#voice-own-swoop).

## voice.own.gain

```text
voice.own.gain value=NUMBER
```

Sets how loud this voice is against the other voice types.

Table: Arguments of voice.own.gain

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0.1 to 2 | 1 | The factor. 1 changes nothing. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.gain value=1.3
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.effort`](cmd-voice.md#voice-effort).

## voice.own.growl

```text
voice.own.growl value=NUMBER
```

Gives the voice a growl of its own, which adds to `voice.growl`.

Table: Arguments of voice.own.growl

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 0 | The amount. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.growl value=50
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.growl`](cmd-voice.md#voice-growl), [`voice.own.press`](cmd-voice.md#voice-own-press).

## voice.own.hi

```text
voice.own.hi value=NUMBER
```

Sets the highest note of the voice's range.

Table: Arguments of voice.own.hi

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 127 | 72 | The key, where 60 is middle C. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.hi value=79
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.own.lo`](cmd-voice.md#voice-own-lo), [`voice.own.keep`](cmd-voice.md#voice-own-keep).

## voice.own.jitter

```text
voice.own.jitter value=NUMBER
```

Sets how much the pitch shakes from one vibration to the next, as in a rough or tired voice.

Table: Arguments of voice.own.jitter

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 0.1 | 0.0085 | The amount, as a part of the pitch. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.jitter value=0.03
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.own.shimmer`](cmd-voice.md#voice-own-shimmer), [`voice.own.wobble`](cmd-voice.md#voice-own-wobble).

## voice.own.keep

```text
voice.own.keep value=NUMBER
```

Chooses what happens to a note outside the voice's range.

Table: Arguments of voice.own.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 | 1 moves the note by octaves until it is inside the range. 0 sings it as written. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.keep value=1
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.own.lo`](cmd-voice.md#voice-own-lo), [`voice.own.hi`](cmd-voice.md#voice-own-hi).

## voice.own.length

```text
voice.own.length value=NUMBER
```

Sets the length of the voice's own throat. It reaches further than `voice.length`, down to a small animal and up to a giant.

Table: Arguments of voice.own.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 8 to 30 cm | 17.5 | The length. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.length value=13
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.length`](cmd-voice.md#voice-length), [`voice.type`](cmd-voice.md#voice-type).

## voice.own.lo

```text
voice.own.lo value=NUMBER
```

Sets the lowest note of the voice's range.

Table: Arguments of voice.own.lo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 127 | 48 | The key, where 60 is middle C. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.lo value=55
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.own.hi`](cmd-voice.md#voice-own-hi), [`voice.own.keep`](cmd-voice.md#voice-own-keep).

## voice.own.nasal

```text
voice.own.nasal value=NUMBER
```

Gives the voice a nasal sound of its own, which adds to `voice.nasal`.

Table: Arguments of voice.own.nasal

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 0 | The amount. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.nasal value=50
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.nasal`](cmd-voice.md#voice-nasal).

## voice.own.press

```text
voice.own.press value=NUMBER
```

Pushes the voice as in a belt, a shout or a scream.

Table: Arguments of voice.own.press

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 | The amount, where 1 is the most. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.press value=0.6
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.rd`](cmd-voice.md#voice-rd), [`voice.effort`](cmd-voice.md#voice-effort), [`voice.own.growl`](cmd-voice.md#voice-own-growl).

## voice.own.round

```text
voice.own.round value=NUMBER
```

Rounds every vowel of the voice toward OO.

Table: Arguments of voice.own.round

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 | The amount, where 1 is the most. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.round value=0.5
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.vowel`](cmd-voice.md#voice-vowel).

## voice.own.scat

```text
voice.own.scat value=NUMBER
```

Chooses what a note with no word sings.

Table: Arguments of voice.own.scat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 | 1 sings scat syllables, such as doo, bah and bop. 0 sings an open vowel. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.scat value=1
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`words.set`](cmd-words.md#words-set), [`words.open`](cmd-words.md#words-open).

## voice.own.sharp

```text
voice.own.sharp value=NUMBER
```

Makes the voice sing a little sharp or flat all the time.

Table: Arguments of voice.own.sharp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -100 to 100 cents | 0 | The distance. Less than 0 is flat. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.sharp value=15
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.fine`](cmd-voice.md#voice-fine).

## voice.own.shimmer

```text
voice.own.shimmer value=NUMBER
```

Sets how much the loudness shakes from one vibration to the next.

Table: Arguments of voice.own.shimmer

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 0.5 | 0.03 | The amount, as a part of the level. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.shimmer value=0.2
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.own.jitter`](cmd-voice.md#voice-own-jitter).

## voice.own.snap

```text
voice.own.snap value=NUMBER
```

Holds the pitch exactly on each semitone, with no vibrato and no scoop.

Table: Arguments of voice.own.snap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 | 1 is on, 0 is off. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.snap value=1
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.own.buzz`](cmd-voice.md#voice-own-buzz), [`voice.style`](cmd-voice.md#voice-style).

## voice.own.speed

```text
voice.own.speed value=NUMBER
```

Multiplies the speed of the words for this voice.

Table: Arguments of voice.own.speed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0.25 to 4 | 1 | The factor. 1 leaves the speed of `voice.rate` as it is. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.speed value=0.7
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.rate`](cmd-voice.md#voice-rate).

## voice.own.swoop

```text
voice.own.swoop value=NUMBER
```

Makes each note rise into its pitch from below. It adds to `voice.scoop`.

Table: Arguments of voice.own.swoop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 12 semitones | 0 | How far below the note starts. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.swoop value=5
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.scoop`](cmd-voice.md#voice-scoop), [`voice.own.bounce`](cmd-voice.md#voice-own-bounce).

## voice.own.tail

```text
voice.own.tail value=NUMBER
```

Lets the held vowel fade on after the key goes up.

Table: Arguments of voice.own.tail

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 4000 ms | 0 | How long the vowel takes to fade. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.tail value=1500
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.breath`](cmd-voice.md#voice-breath).

## voice.own.unvoiced

```text
voice.own.unvoiced value=NUMBER
```

Makes the voice whisper: breath, with no pitch from the vocal folds.

Table: Arguments of voice.own.unvoiced

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 | 1 is on, 0 is off. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.unvoiced value=1
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.breath`](cmd-voice.md#voice-breath), [`voice.own.breath`](cmd-voice.md#voice-own-breath).

## voice.own.vibDepth

```text
voice.own.vibDepth value=NUMBER
```

Multiplies the width of the vibrato for this voice.

Table: Arguments of voice.own.vibDepth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 4 | 1.62 | The factor. 1 leaves the width of `voice.vib` as it is. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.vibDepth value=2.5
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.vib`](cmd-voice.md#voice-vib), [`voice.own.vibRate`](cmd-voice.md#voice-own-vibrate).

## voice.own.vibRate

```text
voice.own.vibRate value=NUMBER
```

Multiplies the speed of the vibrato for this voice.

Table: Arguments of voice.own.vibRate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0.2 to 3 | 0.885 | The factor. 1 leaves the speed of `voice.vibRate` as it is. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.vibRate value=1.2
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.vibRate`](cmd-voice.md#voice-vibrate), [`voice.own.vibDepth`](cmd-voice.md#voice-own-vibdepth).

## voice.own.whistle

```text
voice.own.whistle value=NUMBER
```

Gives the voice an overtone whistle of its own, which adds to `voice.whistle`.

Table: Arguments of voice.own.whistle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 0 | The amount. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.whistle value=60
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.whistle`](cmd-voice.md#voice-whistle), [`voice.wharm`](cmd-voice.md#voice-wharm).

## voice.own.wobble

```text
voice.own.wobble value=NUMBER
```

Makes the voice unsteady, as an old voice is: the vibrato wanders and the pitch drifts.

Table: Arguments of voice.own.wobble

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 | The amount, where 1 is the most. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.own.wobble value=0.5
```

```result
song.tracks[6].patch.ops[0].voice: added a map
```

See also: [`voice.own.jitter`](cmd-voice.md#voice-own-jitter), [`voice.vibReg`](cmd-voice.md#voice-vibreg).

## voice.pathClear

```text
voice.pathClear
```

Removes every point of the path and turns it off.

Needs: a VOICE operator with a path.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.aimPoint x=30 y=100
voice.pathClear
```

```result
song.tracks[6].patch.ops[0].morph.on: was 1, now 0
song.tracks[6].patch.ops[0].morph.stages length: was 1, now 0
```

See also: [`voice.pathOn`](cmd-voice.md#voice-pathon), [`voice.aimPoint`](cmd-voice.md#voice-aimpoint).

## voice.pathLoop

```text
voice.pathLoop value=WHOLE
```

Sets what happens at the end of the path of the vowel.

Table: Arguments of voice.pathLoop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 2 |  | 0 stops there. 1 starts again. 2 goes back and forth. |

Needs: a VOICE operator with a path.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.aimPoint x=30 y=100
voice.pathLoop value=2
```

```result
song.tracks[6].patch.ops[0].morph.loop: was 0, now 2
```

See also: [`voice.leg`](cmd-voice.md#voice-leg), [`voice.aimPoint`](cmd-voice.md#voice-aimpoint).

## voice.pathOn

```text
voice.pathOn
```

Turns the path of the vowel on or off.

Needs: a VOICE operator with a path.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.aimPoint x=30 y=100
voice.pathOn
```

```result
song.tracks[6].patch.ops[0].morph.on: was 1, now 0
```

See also: [`voice.aimPoint`](cmd-voice.md#voice-aimpoint), [`voice.pathClear`](cmd-voice.md#voice-pathclear).

## voice.phrasing

```text
voice.phrasing value=NUMBER
```

Sets how much the engine SINGER phrases as a person does. She comes early and late, slides, swells, and breathes. The genre of the song says in which way.

Table: Arguments of voice.phrasing

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 80 | The amount. At 0 she keeps to the notes. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.engine value=6
voice.phrasing value=50
```

```result
song.tracks[6].patch.ops[0].phrasing: was 80, now 50
```

See also: [`voice.engine`](cmd-voice.md#voice-engine), [`voice.vib`](cmd-voice.md#voice-vib).

## voice.pull

```text
voice.pull value=NUMBER
```

Sets how far every vowel moves toward the point in the vowel square.

Table: Arguments of voice.pull

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 0 | The amount. 0 sings the vowels of the words, and 100 sings only the point. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.square x=100 y=30
voice.pull value=50
```

```result
song.tracks[6].patch.ops[0].vsq: was 100, now 50
```

See also: [`voice.square`](cmd-voice.md#voice-square), [`voice.aimPoint`](cmd-voice.md#voice-aimpoint).

## voice.rate

```text
voice.rate value=NUMBER
```

Sets how fast the words go by.

Table: Arguments of voice.rate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 25 to 300 % | 100 | The speed. 100 is normal, and 200 is twice as fast. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.rate value=80
```

```result
song.tracks[6].patch.speech.rate: was 100, now 80
```

See also: [`voice.own.speed`](cmd-voice.md#voice-own-speed), [`voice.diction`](cmd-voice.md#voice-diction).

## voice.rd

```text
voice.rd value=NUMBER
```

Sets how the vocal folds close, from pressed to breathy.

Table: Arguments of voice.rd

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0.3 to 2.7 | 0.8 | 0.3 is pressed and bright, and 2.7 is loose and breathy. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.rd value=1.8
```

```result
song.tracks[6].patch.ops[0].rd: was 0.8, now 1.8
```

See also: [`voice.breath`](cmd-voice.md#voice-breath), [`voice.effort`](cmd-voice.md#voice-effort), [`voice.own.press`](cmd-voice.md#voice-own-press).

## voice.ring

```text
voice.ring value=NUMBER
```

Adds the bright ring that a trained voice has around 3 kHz.

Table: Arguments of voice.ring

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 15 | The amount. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.ring value=50
```

```result
song.tracks[6].patch.ops[0].singRing: was 100, now 50
```

See also: [`voice.effort`](cmd-voice.md#voice-effort), [`voice.style`](cmd-voice.md#voice-style).

## voice.say

```text
voice.say
```

Speaks the words of the selected track's pattern once, aloud.

```spl alone
track.select track=6
note.add notes=[[0, "C4", 4], [4, "D4", 4]]
words.set notes=[0, 1] syllables=[{w: "hel-"}, {w: "lo"}]
voice.say
```

The song does not change.

See also: [`words.set`](cmd-words.md#words-set), [`voice.style`](cmd-voice.md#voice-style), [Voices and lyrics](../voices.md#speech).

## voice.scatter

```text
voice.scatter value=NUMBER
```

Sets how far apart in time the singers start a note.

Table: Arguments of voice.scatter

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 40 | The amount. 0 starts them together. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.singers value=4
voice.scatter value=10
```

```result
song.tracks[6].patch.ops[0].scatter: was 40, now 10
```

See also: [`voice.spread`](cmd-voice.md#voice-spread), [`voice.inhale`](cmd-voice.md#voice-inhale), [`voice.singers`](cmd-voice.md#voice-singers).

## voice.scoop

```text
voice.scoop value=NUMBER
```

Sets how far off its pitch a note starts before the singer finds it.

Table: Arguments of voice.scoop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 15 | The amount. 0 starts on the pitch. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.scoop value=40
```

```result
song.tracks[6].patch.ops[0].scoop: was 15, now 40
```

See also: [`voice.overshoot`](cmd-voice.md#voice-overshoot), [`voice.legato`](cmd-voice.md#voice-legato), [`voice.own.swoop`](cmd-voice.md#voice-own-swoop).

## voice.shape

```text
voice.shape value=NUMBER
```

Moves the effort, the jaw and the vibrato together, for one gesture that you can draw as a lane.

Table: Arguments of voice.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 50 | The gesture. 50 changes nothing, less is smaller and more is larger. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.shape value=70
```

```result
song.tracks[6].patch.ops[0].shape: was 50, now 70
```

See also: [`voice.effort`](cmd-voice.md#voice-effort), [`voice.open`](cmd-voice.md#voice-open), [`voice.vib`](cmd-voice.md#voice-vib).

## voice.singerEngine

```text
voice.singerEngine singer=WHOLE value=WHOLE
```

Gives one singer an engine of its own.

Table: Arguments of voice.singerEngine

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `singer` | whole number | Yes | 0 to 3 |  | The singer, counted from 0. |
| `value` | whole number | Yes | 0 to 5 |  | The engine, 0 to 5, as in `voice.engine`. The number of the whole choir's engine makes the singer follow it again. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.singers value=2
voice.singerEngine singer=1 value=1
```

```result
song.tracks[6].patch.ops[0].seng: added [-1,1,-1,-1]
```

See also: [`voice.engine`](cmd-voice.md#voice-engine), [`voice.singers`](cmd-voice.md#voice-singers).

## voice.singers

```text
voice.singers [operator=WHOLE] value=NUMBER
```

Sets how many sing: up to eight with the engine SINGER, up to four with the others.

Table: Arguments of voice.singers

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `operator` | whole number | No |  |  | The operator: 0 for A to 3 for D. Without it, the VOICE operator that the page shows. |
| `value` | number | Yes | 1 to 8 |  | The number of singers. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.singers value=3
```

```result
song.tracks[6].patch.width: was 30, now 70
song.tracks[6].patch.ops[0].choir: was 1, now 3
```

See also: [`voice.harmony`](cmd-voice.md#voice-harmony), [`voice.spread`](cmd-voice.md#voice-spread), [`voice.stage`](cmd-voice.md#voice-stage), [Voices and lyrics](../voices.md#a-choir).

## voice.spread

```text
voice.spread value=NUMBER
```

Sets how far from the pitch each singer starts before it finds the note.

Table: Arguments of voice.spread

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 20 | The amount. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.singers value=4
voice.spread value=40
```

```result
song.tracks[6].patch.ops[0].spread: was 20, now 40
```

See also: [`voice.scatter`](cmd-voice.md#voice-scatter), [`voice.blend`](cmd-voice.md#voice-blend).

## voice.square

```text
voice.square x=WHOLE y=WHOLE
```

Chooses a point in the vowel square. Every vowel is pulled toward it.

Table: Arguments of voice.square

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | whole number | Yes |  |  | The place from the left of the square, 0 to 127. |
| `y` | whole number | Yes |  |  | The place from the bottom of the square, 0 to 127. |

Needs: a VOICE operator.

> **Note:** When the pull is 0, the command sets it to 100.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.square x=100 y=30
```

```result
song.tracks[6].patch.ops[0].pos: was 85, now 100
song.tracks[6].patch.ops[0].posY: was 64, now 30
song.tracks[6].patch.ops[0].vsq: was 0, now 100
```

See also: [`voice.pull`](cmd-voice.md#voice-pull), [`voice.aimPoint`](cmd-voice.md#voice-aimpoint), [`voice.vowel`](cmd-voice.md#voice-vowel).

## voice.stage

```text
voice.stage value=NUMBER
```

Sets how wide the singers stand from left to right.

Table: Arguments of voice.stage

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 40 | The width. 0 puts them all in the center. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.singers value=4
voice.stage value=80
```

```result
song.tracks[6].patch.ops[0].stage: was 40, now 80
```

See also: [`voice.singers`](cmd-voice.md#voice-singers), [`voice.blend`](cmd-voice.md#voice-blend).

## voice.style

```text
voice.style [operator=WHOLE] value=NUMBER
```

Chooses the way of singing, or speech.

Table: Arguments of voice.style

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `operator` | whole number | No |  |  | The operator: 0 for A to 3 for D. Without it, the VOICE operator that the page shows. |
| `value` | number | Yes | 0 to 9 |  | 0 CLASSICAL, 1 POP, 2 INTIMATE, 3 BELT, 4 SOUL, 5 ROCK, 6 TUNED, 7 COUNTRY, 8 FLAT, 9 SPOKEN. FLAT and SPOKEN speak the words. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.style value=3
```

```result
song.tracks[6].patch.ops[0].style: was 0, now 3
```

See also: [`voice.type`](cmd-voice.md#voice-type), [`voice.effort`](cmd-voice.md#voice-effort), [Voices and lyrics](../voices.md#speech).

## voice.sung

```text
voice.sung track=WHOLE [as=TEXT] [most=WHOLE]
```

Gives the words of a track to the singer that STELLATE uses for SUNG. If that singer is SUNG itself, the command changes nothing.

Table: Arguments of voice.sung

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, from 0. |
| `as` | string | No |  |  | The way she phrases: SONG, FOLK, PATTER or POPULAR. Without it, FOLK. |
| `most` | whole number | No |  |  | The highest note that she sings. The notes over it go down an octave. Without it, every note stays. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.sung track=6 as="FOLK"
```

```result
song.tracks[6].patch.filter: was 1, now 0
song.tracks[6].patch.speech.vib: was 30, now 0
song.tracks[6].patch.speech.glide: was 35, now 0
song.tracks[6].patch.ops[0].phraseAs: added 1
```

See also: [`voice.engine`](cmd-voice.md#voice-engine), [`voice.phrasing`](cmd-voice.md#voice-phrasing).

## voice.tongue

```text
voice.tongue value=NUMBER
```

Moves the tongue on every vowel.

Table: Arguments of voice.tongue

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -100 to 100 | 0 | 0 is as the vowel has it. More than 0 moves the tongue forward, toward EE, and less than 0 moves it back. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.tongue value=-20
```

```result
song.tracks[6].patch.ops[0].tongue: was 0, now -20
```

See also: [`voice.open`](cmd-voice.md#voice-open), [`voice.vowel`](cmd-voice.md#voice-vowel).

## voice.type

```text
voice.type [operator=WHOLE] value=NUMBER
```

Chooses who sings. [Singing voices](ref-voices.md) lists them.

Table: Arguments of voice.type

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `operator` | whole number | No |  |  | The operator: 0 for A to 3 for D. Without it, the VOICE operator that the page shows. |
| `value` | number | Yes | 0 to 38 |  | The voice, by its number, counted from 0: 0 BASS, 1 TENOR, 2 ALTO, 3 SOPRANO, 4 ROBOT, 5 WHISPER, and so on. |

Needs: a VOICE operator. Changes: the voice type, the length of the throat, and every value that the `voice.own` commands set.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.type value=2
```

The song does not change.

See also: [`voice.engine`](cmd-voice.md#voice-engine), [`voice.style`](cmd-voice.md#voice-style), [`voice.own.length`](cmd-voice.md#voice-own-length), [`preset.load`](cmd-sound.md#preset-load).

## voice.vib

```text
voice.vib value=NUMBER
```

Sets how wide the vibrato swings.

Table: Arguments of voice.vib

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 30 | The width. 0 is a straight tone. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.vib value=50
```

```result
song.tracks[6].patch.speech.vib: was 30, now 50
```

See also: [`voice.vibRate`](cmd-voice.md#voice-vibrate), [`voice.vibDelay`](cmd-voice.md#voice-vibdelay), [`voice.vibReg`](cmd-voice.md#voice-vibreg).

## voice.vibDelay

```text
voice.vibDelay value=NUMBER
```

Sets how long a note takes to reach its full vibrato.

Table: Arguments of voice.vibDelay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 2000 ms | 250 | The time. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.vibDelay value=600
```

```result
song.tracks[6].patch.ops[0].vibDelay: was 500, now 600
```

See also: [`voice.vib`](cmd-voice.md#voice-vib), [`voice.vibRate`](cmd-voice.md#voice-vibrate).

## voice.vibRate

```text
voice.vibRate value=NUMBER
```

Sets how fast the vibrato swings.

Table: Arguments of voice.vibRate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 3 to 9 Hz | 5.5 | The number of swings in a second. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.vibRate value=6.2
```

```result
song.tracks[6].patch.ops[0].vibRate: was 5.5, now 6.2
```

See also: [`voice.vib`](cmd-voice.md#voice-vib), [`voice.vibDelay`](cmd-voice.md#voice-vibdelay).

## voice.vibReg

```text
voice.vibReg value=NUMBER
```

Sets how steady the vibrato is.

Table: Arguments of voice.vibReg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 60 | The steadiness. A low value wanders, as a person does. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.vibReg value=30
```

```result
song.tracks[6].patch.ops[0].vibReg: was 60, now 30
```

See also: [`voice.vib`](cmd-voice.md#voice-vib), [`voice.own.wobble`](cmd-voice.md#voice-own-wobble).

## voice.vowel

```text
voice.vowel value=NUMBER
```

Moves every vowel along a line from EE to OO.

Table: Arguments of voice.vowel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -100 to 100 | 0 | The distance. Less than 0 moves toward EE, and more than 0 toward OO. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.vowel value=-20
```

```result
song.tracks[6].patch.ops[0].vowel: was 0, now -20
```

See also: [`voice.square`](cmd-voice.md#voice-square), [`voice.open`](cmd-voice.md#voice-open), [`voice.tongue`](cmd-voice.md#voice-tongue).

## voice.wave

```text
voice.wave value=WHOLE
```

Chooses the wavetable set that the voice uses in place of its own pulse.

Table: Arguments of voice.wave

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The place in the list of [wavetable sets](ref-wavetables.md), counted from 0. |

Needs: a VOICE operator with `voice.glottis` at 1.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.glottis value=1
voice.wave value=13
```

```result
song.tracks[6].patch.ops[0].table: was "BASICS", now "DRAWBARS"
```

See also: [`voice.wavePos`](cmd-voice.md#voice-wavepos), [`voice.glottis`](cmd-voice.md#voice-glottis).

## voice.wavePos

```text
voice.wavePos value=NUMBER
```

Sets the place in the wavetable set that the voice reads.

Table: Arguments of voice.wavePos

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 127 | 0 | The place, where 0 is the first frame and 127 the last. |

Needs: a VOICE operator with `voice.glottis` at 1.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.glottis value=1
voice.wavePos value=60
```

```result
song.tracks[6].patch.ops[0].posZ: was 0, now 60
```

See also: [`voice.wave`](cmd-voice.md#voice-wave), [`voice.glottis`](cmd-voice.md#voice-glottis).

## voice.wharm

```text
voice.wharm value=NUMBER
```

Chooses the harmonic that the whistle is on.

Table: Arguments of voice.wharm

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 2 to 16 | 8 | The harmonic, where 2 is an octave above the note. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.whistle value=70
voice.wharm value=10
```

```result
song.tracks[6].patch.ops[0].wharm: was 8, now 10
```

See also: [`voice.whistle`](cmd-voice.md#voice-whistle).

## voice.whistle

```text
voice.whistle value=NUMBER
```

Adds a whistle on one harmonic above the note, as overtone singers do.

Table: Arguments of voice.whistle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 % | 0 | The amount. |

Needs: a VOICE operator.

```spl alone
track.select track=6
op.kind operator=0 type="VOICE"
voice.whistle value=70
```

```result
song.tracks[6].patch.ops[0].whistle: was 0, now 70
```

See also: [`voice.wharm`](cmd-voice.md#voice-wharm), [`voice.own.whistle`](cmd-voice.md#voice-own-whistle).

## Related topics

- [Voices and lyrics](../voices.md)
