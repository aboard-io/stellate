# Voice commands

<!-- reference -->

Voice commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`voice.aim`](#voice-aim) | Aim a path. Each click in the square adds a point to sing through. |
| [`voice.aimPoint`](#voice-aimpoint) | Add a point to the path the vowel moves along. |
| [`voice.blend`](#voice-blend) | How alike the singers sound. At 100 they are one voice. |
| [`voice.breath`](#voice-breath) | How much breath is in the voice. |
| [`voice.coarse`](#voice-coarse) | Transposes the singers, in semitones. |
| [`voice.cons`](#voice-cons) | How loud the consonants are. |
| [`voice.diction`](#voice-diction) | How crisp the consonants are. |
| [`voice.effort`](#voice-effort) | How hard they sing. Loud rings and soft is dark (velocity moves it). |
| [`voice.engine`](#voice-engine) | How singers are made: chip, throat, glass, cube, neural, or SUNG (the default). |
| [`voice.fine`](#voice-fine) | Tunes the singers, in cents. |
| [`voice.fry`](#voice-fry) | The slow creak of the lowest notes. |
| [`voice.glottis`](#voice-glottis) | The voice itself. PULSE a real glottis, WAVE a wavetable from the ROM. |
| [`voice.growl`](#voice-growl) | A rough growl an octave down. |
| [`voice.harmony`](#voice-harmony) | What the choir sings: unison, octaves, fifths, a triad or spread. |
| [`voice.inhale`](#voice-inhale) | The singers breathe in together before each phrase. |
| [`voice.just`](#voice-just) | Tunes the chord pure against its root so it stops beating. |
| [`voice.keep`](#voice-keep) | Keep this voice's values as a voice preset of your own. |
| [`voice.leg`](#voice-leg) | Drag across to make this leg of the path longer or shorter. |
| [`voice.legato`](#voice-legato) | How slowly the pitch moves from note to note. |
| [`voice.len`](#voice-len) | How long the throat is, in cm. Shorter sounds higher and younger. |
| [`voice.nasal`](#voice-nasal) | How much of the voice goes through the nose. |
| [`voice.open`](#voice-open) | How wide the jaw opens. |
| [`voice.overshoot`](#voice-overshoot) | How far the pitch passes a new note before it settles. |
| [`voice.own.apart`](#voice-own-apart) | The singers drifting apart, in cents a second. |
| [`voice.own.bounce`](#voice-own-bounce) | A sing-song bounce, in semitones. |
| [`voice.own.breath`](#voice-own-breath) | How much breath the glottis lets through. |
| [`voice.own.buzz`](#voice-own-buzz) | ON: a steady buzz, no vibrato and no drift (the ROBOT's). |
| [`voice.own.cackle`](#voice-own-cackle) | A cackle in the voice. |
| [`voice.own.cubeReg`](#voice-own-cubereg) | On CUBE: the vowels of a singer this many semitones up or down. |
| [`voice.own.fewest`](#voice-own-fewest) | The fewest singers the voice has, whatever SINGERS says. |
| [`voice.own.flip`](#voice-own-flip) | Two quick turns up and back as each note starts, in semitones. |
| [`voice.own.gain`](#voice-own-gain) | How loud the voice is against the others. |
| [`voice.own.growl`](#voice-own-growl) | A growl of the voice's own, under the singer's GROWL. |
| [`voice.own.hi`](#voice-own-hi) | The highest note of the voice's range. |
| [`voice.own.jitter`](#voice-own-jitter) | How unsteady the pitch is, period to period. |
| [`voice.own.keep`](#voice-own-keep) | ON: a note outside the range is sung an octave or more inside it. |
| [`voice.own.len`](#voice-own-len) | The voice's own throat, in cm. Shorter sounds smaller and higher. |
| [`voice.own.lo`](#voice-own-lo) | The lowest note of the voice's range. |
| [`voice.own.nasal`](#voice-own-nasal) | A nose of the voice's own, on top of NASAL. |
| [`voice.own.press`](#voice-own-press) | Pushed: the glottis pressed, the effort up. A belt, a shout, a scream. |
| [`voice.own.round`](#voice-own-round) | Every vowel rounded toward OO. |
| [`voice.own.scat`](#voice-own-scat) | ON: a note with no word sings scat (doo, bah, bi, da, bop). |
| [`voice.own.sharp`](#voice-own-sharp) | Pushed sharp (or flat), in cents. |
| [`voice.own.shimmer`](#voice-own-shimmer) | How unsteady the loudness is, period to period. |
| [`voice.own.snap`](#voice-own-snap) | ON: each pitch snapped to the semitone, no vibrato, no scoop. |
| [`voice.own.speed`](#voice-own-speed) | The words faster or slower, times SPEED. |
| [`voice.own.swoop`](#voice-own-swoop) | A swoop up into each note, in semitones, on top of SCOOP. |
| [`voice.own.tail`](#voice-own-tail) | The held vowel fading on after the key is let go. |
| [`voice.own.unvoiced`](#voice-own-unvoiced) | ON: breath without voicing (the WHISPER's). |
| [`voice.own.vibDepth`](#voice-own-vibdepth) | The vibrato's depth, times VIB DEPTH. |
| [`voice.own.vibRate`](#voice-own-vibrate) | The vibrato's rate, times VIB RATE. |
| [`voice.own.whistle`](#voice-own-whistle) | An overtone whistle of the voice's own, under the singer's WHISTLE. |
| [`voice.own.wobble`](#voice-own-wobble) | An old voice's unsteadiness: the vibrato wanders, the pitch drifts. |
| [`voice.pathClear`](#voice-pathclear) | Remove every point of the path. |
| [`voice.pathLoop`](#voice-pathloop) | At the end of the path stop, start again, or go back and forth. |
| [`voice.pathOn`](#voice-pathon) | The path on or off. It starts again at each note. |
| [`voice.pull`](#voice-pull) | How far every vowel goes to the point in the square. |
| [`voice.rate`](#voice-rate) | How fast the words go by. |
| [`voice.rd`](#voice-rd) | The glottis, pressed at 0.3 to breathy at 2.7. |
| [`voice.ring`](#voice-ring) | The bright ring of a trained voice. |
| [`voice.say`](#voice-say) | Speak the words of this pattern once. |
| [`voice.scatter`](#voice-scatter) | How far apart the singers come in. |
| [`voice.scoop`](#voice-scoop) | Each note starts a little off the pitch and settles into it. |
| [`voice.shape`](#voice-shape) | Effort, jaw and vibrato in one gesture. Draw it as a lane. |
| [`voice.show`](#voice-show) | The vowel square: click or drag to the vowel to sing toward. |
| [`voice.singerEngine`](#voice-singerengine) | How singer 1 is made, apart from the rest. |
| [`voice.singers`](#voice-singers) | One to four singers in each voice. |
| [`voice.spread`](#voice-spread) | How far off each singer starts before finding the note. |
| [`voice.square`](#voice-square) | Click or drag to the vowel to sing toward. |
| [`voice.stage`](#voice-stage) | How wide the singers stand, left to right. |
| [`voice.style`](#voice-style) | How they sing, or FLAT and SPOKEN to speak the words. |
| [`voice.tongue`](#voice-tongue) | The tongue forward or back. |
| [`voice.type`](#voice-type) | Who sings: bass to soprano, robot, whisper, or a character with its own range. |
| [`voice.values`](#voice-values) | The voice's own values, or THE SINGER. |
| [`voice.vib`](#voice-vib) | How wide the vibrato swings. |
| [`voice.vibDelay`](#voice-vibdelay) | How long a note takes to grow its full vibrato. |
| [`voice.vibRate`](#voice-vibrate) | How fast the vibrato swings. |
| [`voice.vibReg`](#voice-vibreg) | How steady the vibrato is. Lower and it wanders as a person does. |
| [`voice.vowel`](#voice-vowel) | Moves every vowel along the line from EE to OO. |
| [`voice.wave`](#voice-wave) | The wavetable the glottis plays. |
| [`voice.wavePos`](#voice-wavepos) | Where in the wavetable the glottis reads. |
| [`voice.wharm`](#voice-wharm) | Which harmonic the whistle sings. |
| [`voice.whistle`](#voice-whistle) | Overtone singing. A whistle on one harmonic over the note. |
| [`voice.wide`](#voice-wide) | The choir across the whole width: singers, throats and vowels. |

## voice.aim

```text
voice.aim
```

Aim a path. Each click in the square adds a point to sing through.

See also: [`voice.aimPoint`](cmd-voice.md#voice-aimpoint), [`voice.blend`](cmd-voice.md#voice-blend).

## voice.aimPoint

```text
voice.aimPoint x=WHOLE y=WHOLE
```

Add a point to the path the vowel moves along.

Table: Arguments of voice.aimPoint

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | whole number | Yes |  |  |  |
| `y` | whole number | Yes |  |  |  |

See also: [`voice.aim`](cmd-voice.md#voice-aim), [`voice.blend`](cmd-voice.md#voice-blend), [`voice.breath`](cmd-voice.md#voice-breath).

## voice.blend

```text
voice.blend value=NUMBER
```

How alike the singers sound. At 100 they are one voice.

Table: Arguments of voice.blend

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 50 |  |

See also: [`voice.aim`](cmd-voice.md#voice-aim), [`voice.aimPoint`](cmd-voice.md#voice-aimpoint), [`voice.breath`](cmd-voice.md#voice-breath), [`voice.coarse`](cmd-voice.md#voice-coarse).

## voice.breath

```text
voice.breath value=NUMBER
```

How much breath is in the voice.

Table: Arguments of voice.breath

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 10 |  |

See also: [`voice.aimPoint`](cmd-voice.md#voice-aimpoint), [`voice.blend`](cmd-voice.md#voice-blend), [`voice.coarse`](cmd-voice.md#voice-coarse), [`voice.cons`](cmd-voice.md#voice-cons).

## voice.coarse

```text
voice.coarse value=NUMBER
```

Transposes the singers, in semitones.

Table: Arguments of voice.coarse

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -48 to 48 | 0 |  |

See also: [`voice.blend`](cmd-voice.md#voice-blend), [`voice.breath`](cmd-voice.md#voice-breath), [`voice.cons`](cmd-voice.md#voice-cons), [`voice.diction`](cmd-voice.md#voice-diction).

## voice.cons

```text
voice.cons value=NUMBER
```

How loud the consonants are.

Table: Arguments of voice.cons

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 100 |  |

See also: [`voice.breath`](cmd-voice.md#voice-breath), [`voice.coarse`](cmd-voice.md#voice-coarse), [`voice.diction`](cmd-voice.md#voice-diction), [`voice.effort`](cmd-voice.md#voice-effort).

## voice.diction

```text
voice.diction value=NUMBER
```

How crisp the consonants are.

Table: Arguments of voice.diction

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 50 |  |

See also: [`voice.coarse`](cmd-voice.md#voice-coarse), [`voice.cons`](cmd-voice.md#voice-cons), [`voice.effort`](cmd-voice.md#voice-effort), [`voice.engine`](cmd-voice.md#voice-engine).

## voice.effort

```text
voice.effort value=NUMBER
```

How hard they sing. Loud rings and soft is dark (velocity moves it).

Table: Arguments of voice.effort

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 50 |  |

See also: [`voice.cons`](cmd-voice.md#voice-cons), [`voice.diction`](cmd-voice.md#voice-diction), [`voice.engine`](cmd-voice.md#voice-engine), [`voice.fine`](cmd-voice.md#voice-fine).

## voice.engine

```text
voice.engine [k=WHOLE] value=NUMBER
```

How singers are made: chip, throat, glass, cube, neural, or SUNG (the default).

Table: Arguments of voice.engine

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |
| `value` | number | Yes | 0 to 5 |  |  |

See also: [`voice.diction`](cmd-voice.md#voice-diction), [`voice.effort`](cmd-voice.md#voice-effort), [`voice.fine`](cmd-voice.md#voice-fine), [`voice.fry`](cmd-voice.md#voice-fry).

## voice.fine

```text
voice.fine value=NUMBER
```

Tunes the singers, in cents.

Table: Arguments of voice.fine

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -50 to 50 | 0 |  |

See also: [`voice.effort`](cmd-voice.md#voice-effort), [`voice.engine`](cmd-voice.md#voice-engine), [`voice.fry`](cmd-voice.md#voice-fry), [`voice.glottis`](cmd-voice.md#voice-glottis).

## voice.fry

```text
voice.fry value=NUMBER
```

The slow creak of the lowest notes.

Table: Arguments of voice.fry

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 |  |

See also: [`voice.engine`](cmd-voice.md#voice-engine), [`voice.fine`](cmd-voice.md#voice-fine), [`voice.glottis`](cmd-voice.md#voice-glottis), [`voice.growl`](cmd-voice.md#voice-growl).

## voice.glottis

```text
voice.glottis value=NUMBER
```

The voice itself. PULSE a real glottis, WAVE a wavetable from the ROM.

Table: Arguments of voice.glottis

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 |  |

See also: [`voice.fine`](cmd-voice.md#voice-fine), [`voice.fry`](cmd-voice.md#voice-fry), [`voice.growl`](cmd-voice.md#voice-growl), [`voice.harmony`](cmd-voice.md#voice-harmony).

## voice.growl

```text
voice.growl value=NUMBER
```

A rough growl an octave down.

Table: Arguments of voice.growl

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 |  |

See also: [`voice.fry`](cmd-voice.md#voice-fry), [`voice.glottis`](cmd-voice.md#voice-glottis), [`voice.harmony`](cmd-voice.md#voice-harmony), [`voice.inhale`](cmd-voice.md#voice-inhale).

## voice.harmony

```text
voice.harmony value=NUMBER
```

What the choir sings: unison, octaves, fifths, a triad or spread.

Table: Arguments of voice.harmony

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 4 | 0 |  |

See also: [`voice.glottis`](cmd-voice.md#voice-glottis), [`voice.growl`](cmd-voice.md#voice-growl), [`voice.inhale`](cmd-voice.md#voice-inhale), [`voice.just`](cmd-voice.md#voice-just).

## voice.inhale

```text
voice.inhale value=NUMBER
```

The singers breathe in together before each phrase.

Table: Arguments of voice.inhale

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 |  |

See also: [`voice.growl`](cmd-voice.md#voice-growl), [`voice.harmony`](cmd-voice.md#voice-harmony), [`voice.just`](cmd-voice.md#voice-just), [`voice.keep`](cmd-voice.md#voice-keep).

## voice.just

```text
voice.just value=NUMBER
```

Tunes the chord pure against its root so it stops beating.

Table: Arguments of voice.just

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 |  |

See also: [`voice.harmony`](cmd-voice.md#voice-harmony), [`voice.inhale`](cmd-voice.md#voice-inhale), [`voice.keep`](cmd-voice.md#voice-keep), [`voice.leg`](cmd-voice.md#voice-leg).

## voice.keep

```text
voice.keep value=TEXT
```

Keep this voice's values as a voice preset of your own.

Table: Arguments of voice.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`voice.inhale`](cmd-voice.md#voice-inhale), [`voice.just`](cmd-voice.md#voice-just), [`voice.leg`](cmd-voice.md#voice-leg), [`voice.legato`](cmd-voice.md#voice-legato).

## voice.leg

```text
voice.leg k=WHOLE steps=WHOLE
```

Drag across to make this leg of the path longer or shorter.

Table: Arguments of voice.leg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `steps` | whole number | Yes |  |  |  |

See also: [`voice.just`](cmd-voice.md#voice-just), [`voice.keep`](cmd-voice.md#voice-keep), [`voice.legato`](cmd-voice.md#voice-legato), [`voice.len`](cmd-voice.md#voice-len).

## voice.legato

```text
voice.legato value=NUMBER
```

How slowly the pitch moves from note to note.

Table: Arguments of voice.legato

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 50 |  |

See also: [`voice.keep`](cmd-voice.md#voice-keep), [`voice.leg`](cmd-voice.md#voice-leg), [`voice.len`](cmd-voice.md#voice-len), [`voice.nasal`](cmd-voice.md#voice-nasal).

## voice.len

```text
voice.len value=NUMBER
```

How long the throat is, in cm. Shorter sounds higher and younger.

Table: Arguments of voice.len

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 19 | 0 |  |

See also: [`voice.leg`](cmd-voice.md#voice-leg), [`voice.legato`](cmd-voice.md#voice-legato), [`voice.nasal`](cmd-voice.md#voice-nasal), [`voice.open`](cmd-voice.md#voice-open).

## voice.nasal

```text
voice.nasal value=NUMBER
```

How much of the voice goes through the nose.

Table: Arguments of voice.nasal

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 |  |

See also: [`voice.legato`](cmd-voice.md#voice-legato), [`voice.len`](cmd-voice.md#voice-len), [`voice.open`](cmd-voice.md#voice-open), [`voice.overshoot`](cmd-voice.md#voice-overshoot).

## voice.open

```text
voice.open value=NUMBER
```

How wide the jaw opens.

Table: Arguments of voice.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -100 to 100 | 0 |  |

See also: [`voice.len`](cmd-voice.md#voice-len), [`voice.nasal`](cmd-voice.md#voice-nasal), [`voice.overshoot`](cmd-voice.md#voice-overshoot), [`voice.own.apart`](cmd-voice.md#voice-own-apart).

## voice.overshoot

```text
voice.overshoot value=NUMBER
```

How far the pitch passes a new note before it settles.

Table: Arguments of voice.overshoot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 40 |  |

See also: [`voice.nasal`](cmd-voice.md#voice-nasal), [`voice.open`](cmd-voice.md#voice-open), [`voice.own.apart`](cmd-voice.md#voice-own-apart), [`voice.own.bounce`](cmd-voice.md#voice-own-bounce).

## voice.own.apart

```text
voice.own.apart value=NUMBER
```

The singers drifting apart, in cents a second.

Table: Arguments of voice.own.apart

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 |  |

See also: [`voice.own.bounce`](cmd-voice.md#voice-own-bounce), [`voice.own.breath`](cmd-voice.md#voice-own-breath).

## voice.own.bounce

```text
voice.own.bounce value=NUMBER
```

A sing-song bounce, in semitones.

Table: Arguments of voice.own.bounce

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 12 | 0 |  |

See also: [`voice.own.apart`](cmd-voice.md#voice-own-apart), [`voice.own.breath`](cmd-voice.md#voice-own-breath), [`voice.own.buzz`](cmd-voice.md#voice-own-buzz).

## voice.own.breath

```text
voice.own.breath value=NUMBER
```

How much breath the glottis lets through.

Table: Arguments of voice.own.breath

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0.035 |  |

See also: [`voice.own.apart`](cmd-voice.md#voice-own-apart), [`voice.own.bounce`](cmd-voice.md#voice-own-bounce), [`voice.own.buzz`](cmd-voice.md#voice-own-buzz), [`voice.own.cackle`](cmd-voice.md#voice-own-cackle).

## voice.own.buzz

```text
voice.own.buzz value=NUMBER
```

ON: a steady buzz, no vibrato and no drift (the ROBOT's).

Table: Arguments of voice.own.buzz

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 |  |

See also: [`voice.own.bounce`](cmd-voice.md#voice-own-bounce), [`voice.own.breath`](cmd-voice.md#voice-own-breath), [`voice.own.cackle`](cmd-voice.md#voice-own-cackle), [`voice.own.cubeReg`](cmd-voice.md#voice-own-cubereg).

## voice.own.cackle

```text
voice.own.cackle value=NUMBER
```

A cackle in the voice.

Table: Arguments of voice.own.cackle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 |  |

See also: [`voice.own.breath`](cmd-voice.md#voice-own-breath), [`voice.own.buzz`](cmd-voice.md#voice-own-buzz), [`voice.own.cubeReg`](cmd-voice.md#voice-own-cubereg), [`voice.own.fewest`](cmd-voice.md#voice-own-fewest).

## voice.own.cubeReg

```text
voice.own.cubeReg value=NUMBER
```

On CUBE: the vowels of a singer this many semitones up or down.

Table: Arguments of voice.own.cubeReg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -24 to 24 | 0 |  |

See also: [`voice.own.buzz`](cmd-voice.md#voice-own-buzz), [`voice.own.cackle`](cmd-voice.md#voice-own-cackle), [`voice.own.fewest`](cmd-voice.md#voice-own-fewest), [`voice.own.flip`](cmd-voice.md#voice-own-flip).

## voice.own.fewest

```text
voice.own.fewest value=NUMBER
```

The fewest singers the voice has, whatever SINGERS says.

Table: Arguments of voice.own.fewest

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 1 to 4 | 1 |  |

See also: [`voice.own.cackle`](cmd-voice.md#voice-own-cackle), [`voice.own.cubeReg`](cmd-voice.md#voice-own-cubereg), [`voice.own.flip`](cmd-voice.md#voice-own-flip), [`voice.own.gain`](cmd-voice.md#voice-own-gain).

## voice.own.flip

```text
voice.own.flip value=NUMBER
```

Two quick turns up and back as each note starts, in semitones.

Table: Arguments of voice.own.flip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 7 | 0 |  |

See also: [`voice.own.cubeReg`](cmd-voice.md#voice-own-cubereg), [`voice.own.fewest`](cmd-voice.md#voice-own-fewest), [`voice.own.gain`](cmd-voice.md#voice-own-gain), [`voice.own.growl`](cmd-voice.md#voice-own-growl).

## voice.own.gain

```text
voice.own.gain value=NUMBER
```

How loud the voice is against the others.

Table: Arguments of voice.own.gain

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0.1 to 2 | 1 |  |

See also: [`voice.own.fewest`](cmd-voice.md#voice-own-fewest), [`voice.own.flip`](cmd-voice.md#voice-own-flip), [`voice.own.growl`](cmd-voice.md#voice-own-growl), [`voice.own.hi`](cmd-voice.md#voice-own-hi).

## voice.own.growl

```text
voice.own.growl value=NUMBER
```

A growl of the voice's own, under the singer's GROWL.

Table: Arguments of voice.own.growl

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 |  |

See also: [`voice.own.flip`](cmd-voice.md#voice-own-flip), [`voice.own.gain`](cmd-voice.md#voice-own-gain), [`voice.own.hi`](cmd-voice.md#voice-own-hi), [`voice.own.jitter`](cmd-voice.md#voice-own-jitter).

## voice.own.hi

```text
voice.own.hi value=NUMBER
```

The highest note of the voice's range.

Table: Arguments of voice.own.hi

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 127 | 72 |  |

See also: [`voice.own.gain`](cmd-voice.md#voice-own-gain), [`voice.own.growl`](cmd-voice.md#voice-own-growl), [`voice.own.jitter`](cmd-voice.md#voice-own-jitter), [`voice.own.keep`](cmd-voice.md#voice-own-keep).

## voice.own.jitter

```text
voice.own.jitter value=NUMBER
```

How unsteady the pitch is, period to period.

Table: Arguments of voice.own.jitter

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 0.1 | 0.0085 |  |

See also: [`voice.own.growl`](cmd-voice.md#voice-own-growl), [`voice.own.hi`](cmd-voice.md#voice-own-hi), [`voice.own.keep`](cmd-voice.md#voice-own-keep), [`voice.own.len`](cmd-voice.md#voice-own-len).

## voice.own.keep

```text
voice.own.keep value=NUMBER
```

ON: a note outside the range is sung an octave or more inside it.

Table: Arguments of voice.own.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 |  |

See also: [`voice.own.hi`](cmd-voice.md#voice-own-hi), [`voice.own.jitter`](cmd-voice.md#voice-own-jitter), [`voice.own.len`](cmd-voice.md#voice-own-len), [`voice.own.lo`](cmd-voice.md#voice-own-lo).

## voice.own.len

```text
voice.own.len value=NUMBER
```

The voice's own throat, in cm. Shorter sounds smaller and higher.

Table: Arguments of voice.own.len

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 8 to 30 | 17.5 |  |

See also: [`voice.own.jitter`](cmd-voice.md#voice-own-jitter), [`voice.own.keep`](cmd-voice.md#voice-own-keep), [`voice.own.lo`](cmd-voice.md#voice-own-lo), [`voice.own.nasal`](cmd-voice.md#voice-own-nasal).

## voice.own.lo

```text
voice.own.lo value=NUMBER
```

The lowest note of the voice's range.

Table: Arguments of voice.own.lo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 127 | 48 |  |

See also: [`voice.own.keep`](cmd-voice.md#voice-own-keep), [`voice.own.len`](cmd-voice.md#voice-own-len), [`voice.own.nasal`](cmd-voice.md#voice-own-nasal), [`voice.own.press`](cmd-voice.md#voice-own-press).

## voice.own.nasal

```text
voice.own.nasal value=NUMBER
```

A nose of the voice's own, on top of NASAL.

Table: Arguments of voice.own.nasal

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 |  |

See also: [`voice.own.len`](cmd-voice.md#voice-own-len), [`voice.own.lo`](cmd-voice.md#voice-own-lo), [`voice.own.press`](cmd-voice.md#voice-own-press), [`voice.own.round`](cmd-voice.md#voice-own-round).

## voice.own.press

```text
voice.own.press value=NUMBER
```

Pushed: the glottis pressed, the effort up. A belt, a shout, a scream.

Table: Arguments of voice.own.press

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 |  |

See also: [`voice.own.lo`](cmd-voice.md#voice-own-lo), [`voice.own.nasal`](cmd-voice.md#voice-own-nasal), [`voice.own.round`](cmd-voice.md#voice-own-round), [`voice.own.scat`](cmd-voice.md#voice-own-scat).

## voice.own.round

```text
voice.own.round value=NUMBER
```

Every vowel rounded toward OO.

Table: Arguments of voice.own.round

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 |  |

See also: [`voice.own.nasal`](cmd-voice.md#voice-own-nasal), [`voice.own.press`](cmd-voice.md#voice-own-press), [`voice.own.scat`](cmd-voice.md#voice-own-scat), [`voice.own.sharp`](cmd-voice.md#voice-own-sharp).

## voice.own.scat

```text
voice.own.scat value=NUMBER
```

ON: a note with no word sings scat (doo, bah, bi, da, bop).

Table: Arguments of voice.own.scat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 |  |

See also: [`voice.own.press`](cmd-voice.md#voice-own-press), [`voice.own.round`](cmd-voice.md#voice-own-round), [`voice.own.sharp`](cmd-voice.md#voice-own-sharp), [`voice.own.shimmer`](cmd-voice.md#voice-own-shimmer).

## voice.own.sharp

```text
voice.own.sharp value=NUMBER
```

Pushed sharp (or flat), in cents.

Table: Arguments of voice.own.sharp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -100 to 100 | 0 |  |

See also: [`voice.own.round`](cmd-voice.md#voice-own-round), [`voice.own.scat`](cmd-voice.md#voice-own-scat), [`voice.own.shimmer`](cmd-voice.md#voice-own-shimmer), [`voice.own.snap`](cmd-voice.md#voice-own-snap).

## voice.own.shimmer

```text
voice.own.shimmer value=NUMBER
```

How unsteady the loudness is, period to period.

Table: Arguments of voice.own.shimmer

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 0.5 | 0.03 |  |

See also: [`voice.own.scat`](cmd-voice.md#voice-own-scat), [`voice.own.sharp`](cmd-voice.md#voice-own-sharp), [`voice.own.snap`](cmd-voice.md#voice-own-snap), [`voice.own.speed`](cmd-voice.md#voice-own-speed).

## voice.own.snap

```text
voice.own.snap value=NUMBER
```

ON: each pitch snapped to the semitone, no vibrato, no scoop.

Table: Arguments of voice.own.snap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 |  |

See also: [`voice.own.sharp`](cmd-voice.md#voice-own-sharp), [`voice.own.shimmer`](cmd-voice.md#voice-own-shimmer), [`voice.own.speed`](cmd-voice.md#voice-own-speed), [`voice.own.swoop`](cmd-voice.md#voice-own-swoop).

## voice.own.speed

```text
voice.own.speed value=NUMBER
```

The words faster or slower, times SPEED.

Table: Arguments of voice.own.speed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0.25 to 4 | 1 |  |

See also: [`voice.own.shimmer`](cmd-voice.md#voice-own-shimmer), [`voice.own.snap`](cmd-voice.md#voice-own-snap), [`voice.own.swoop`](cmd-voice.md#voice-own-swoop), [`voice.own.tail`](cmd-voice.md#voice-own-tail).

## voice.own.swoop

```text
voice.own.swoop value=NUMBER
```

A swoop up into each note, in semitones, on top of SCOOP.

Table: Arguments of voice.own.swoop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 12 | 0 |  |

See also: [`voice.own.snap`](cmd-voice.md#voice-own-snap), [`voice.own.speed`](cmd-voice.md#voice-own-speed), [`voice.own.tail`](cmd-voice.md#voice-own-tail), [`voice.own.unvoiced`](cmd-voice.md#voice-own-unvoiced).

## voice.own.tail

```text
voice.own.tail value=NUMBER
```

The held vowel fading on after the key is let go.

Table: Arguments of voice.own.tail

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 4000 | 0 |  |

See also: [`voice.own.speed`](cmd-voice.md#voice-own-speed), [`voice.own.swoop`](cmd-voice.md#voice-own-swoop), [`voice.own.unvoiced`](cmd-voice.md#voice-own-unvoiced), [`voice.own.vibDepth`](cmd-voice.md#voice-own-vibdepth).

## voice.own.unvoiced

```text
voice.own.unvoiced value=NUMBER
```

ON: breath without voicing (the WHISPER's).

Table: Arguments of voice.own.unvoiced

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 |  |

See also: [`voice.own.swoop`](cmd-voice.md#voice-own-swoop), [`voice.own.tail`](cmd-voice.md#voice-own-tail), [`voice.own.vibDepth`](cmd-voice.md#voice-own-vibdepth), [`voice.own.vibRate`](cmd-voice.md#voice-own-vibrate).

## voice.own.vibDepth

```text
voice.own.vibDepth value=NUMBER
```

The vibrato's depth, times VIB DEPTH.

Table: Arguments of voice.own.vibDepth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 4 | 1.62 |  |

See also: [`voice.own.tail`](cmd-voice.md#voice-own-tail), [`voice.own.unvoiced`](cmd-voice.md#voice-own-unvoiced), [`voice.own.vibRate`](cmd-voice.md#voice-own-vibrate), [`voice.own.whistle`](cmd-voice.md#voice-own-whistle).

## voice.own.vibRate

```text
voice.own.vibRate value=NUMBER
```

The vibrato's rate, times VIB RATE.

Table: Arguments of voice.own.vibRate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0.2 to 3 | 0.885 |  |

See also: [`voice.own.unvoiced`](cmd-voice.md#voice-own-unvoiced), [`voice.own.vibDepth`](cmd-voice.md#voice-own-vibdepth), [`voice.own.whistle`](cmd-voice.md#voice-own-whistle), [`voice.own.wobble`](cmd-voice.md#voice-own-wobble).

## voice.own.whistle

```text
voice.own.whistle value=NUMBER
```

An overtone whistle of the voice's own, under the singer's WHISTLE.

Table: Arguments of voice.own.whistle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 |  |

See also: [`voice.own.vibDepth`](cmd-voice.md#voice-own-vibdepth), [`voice.own.vibRate`](cmd-voice.md#voice-own-vibrate), [`voice.own.wobble`](cmd-voice.md#voice-own-wobble).

## voice.own.wobble

```text
voice.own.wobble value=NUMBER
```

An old voice's unsteadiness: the vibrato wanders, the pitch drifts.

Table: Arguments of voice.own.wobble

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 | 0 |  |

See also: [`voice.own.vibRate`](cmd-voice.md#voice-own-vibrate), [`voice.own.whistle`](cmd-voice.md#voice-own-whistle).

## voice.pathClear

```text
voice.pathClear
```

Remove every point of the path.

See also: [`voice.own.whistle`](cmd-voice.md#voice-own-whistle), [`voice.own.wobble`](cmd-voice.md#voice-own-wobble), [`voice.pathLoop`](cmd-voice.md#voice-pathloop), [`voice.pathOn`](cmd-voice.md#voice-pathon).

## voice.pathLoop

```text
voice.pathLoop value=WHOLE
```

At the end of the path stop, start again, or go back and forth.

Table: Arguments of voice.pathLoop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`voice.own.wobble`](cmd-voice.md#voice-own-wobble), [`voice.pathClear`](cmd-voice.md#voice-pathclear), [`voice.pathOn`](cmd-voice.md#voice-pathon), [`voice.pull`](cmd-voice.md#voice-pull).

## voice.pathOn

```text
voice.pathOn
```

The path on or off. It starts again at each note.

See also: [`voice.pathClear`](cmd-voice.md#voice-pathclear), [`voice.pathLoop`](cmd-voice.md#voice-pathloop), [`voice.pull`](cmd-voice.md#voice-pull), [`voice.rate`](cmd-voice.md#voice-rate).

## voice.pull

```text
voice.pull value=NUMBER
```

How far every vowel goes to the point in the square.

Table: Arguments of voice.pull

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 |  |

See also: [`voice.pathLoop`](cmd-voice.md#voice-pathloop), [`voice.pathOn`](cmd-voice.md#voice-pathon), [`voice.rate`](cmd-voice.md#voice-rate), [`voice.rd`](cmd-voice.md#voice-rd).

## voice.rate

```text
voice.rate value=NUMBER
```

How fast the words go by.

Table: Arguments of voice.rate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 25 to 300 | 100 |  |

See also: [`voice.pathOn`](cmd-voice.md#voice-pathon), [`voice.pull`](cmd-voice.md#voice-pull), [`voice.rd`](cmd-voice.md#voice-rd), [`voice.ring`](cmd-voice.md#voice-ring).

## voice.rd

```text
voice.rd value=NUMBER
```

The glottis, pressed at 0.3 to breathy at 2.7.

Table: Arguments of voice.rd

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0.3 to 2.7 | 0.8 |  |

See also: [`voice.pull`](cmd-voice.md#voice-pull), [`voice.rate`](cmd-voice.md#voice-rate), [`voice.ring`](cmd-voice.md#voice-ring), [`voice.say`](cmd-voice.md#voice-say).

## voice.ring

```text
voice.ring value=NUMBER
```

The bright ring of a trained voice.

Table: Arguments of voice.ring

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 15 |  |

See also: [`voice.rate`](cmd-voice.md#voice-rate), [`voice.rd`](cmd-voice.md#voice-rd), [`voice.say`](cmd-voice.md#voice-say), [`voice.scatter`](cmd-voice.md#voice-scatter).

## voice.say

```text
voice.say
```

Speak the words of this pattern once.

See also: [`voice.rd`](cmd-voice.md#voice-rd), [`voice.ring`](cmd-voice.md#voice-ring), [`voice.scatter`](cmd-voice.md#voice-scatter), [`voice.scoop`](cmd-voice.md#voice-scoop).

## voice.scatter

```text
voice.scatter value=NUMBER
```

How far apart the singers come in.

Table: Arguments of voice.scatter

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 40 |  |

See also: [`voice.ring`](cmd-voice.md#voice-ring), [`voice.say`](cmd-voice.md#voice-say), [`voice.scoop`](cmd-voice.md#voice-scoop), [`voice.shape`](cmd-voice.md#voice-shape).

## voice.scoop

```text
voice.scoop value=NUMBER
```

Each note starts a little off the pitch and settles into it.

Table: Arguments of voice.scoop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 15 |  |

See also: [`voice.say`](cmd-voice.md#voice-say), [`voice.scatter`](cmd-voice.md#voice-scatter), [`voice.shape`](cmd-voice.md#voice-shape), [`voice.show`](cmd-voice.md#voice-show).

## voice.shape

```text
voice.shape value=NUMBER
```

Effort, jaw and vibrato in one gesture. Draw it as a lane.

Table: Arguments of voice.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 50 |  |

See also: [`voice.scatter`](cmd-voice.md#voice-scatter), [`voice.scoop`](cmd-voice.md#voice-scoop), [`voice.show`](cmd-voice.md#voice-show), [`voice.singerEngine`](cmd-voice.md#voice-singerengine).

## voice.show

```text
voice.show v=WHOLE
```

The vowel square: click or drag to the vowel to sing toward.

Table: Arguments of voice.show

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`voice.scoop`](cmd-voice.md#voice-scoop), [`voice.shape`](cmd-voice.md#voice-shape), [`voice.singerEngine`](cmd-voice.md#voice-singerengine), [`voice.singers`](cmd-voice.md#voice-singers).

## voice.singerEngine

```text
voice.singerEngine s=WHOLE value=WHOLE
```

How singer 1 is made, apart from the rest.

Table: Arguments of voice.singerEngine

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`voice.shape`](cmd-voice.md#voice-shape), [`voice.show`](cmd-voice.md#voice-show), [`voice.singers`](cmd-voice.md#voice-singers), [`voice.spread`](cmd-voice.md#voice-spread).

## voice.singers

```text
voice.singers value=NUMBER
```

One to four singers in each voice.

Table: Arguments of voice.singers

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 1 to 4 | 1 |  |

See also: [`voice.show`](cmd-voice.md#voice-show), [`voice.singerEngine`](cmd-voice.md#voice-singerengine), [`voice.spread`](cmd-voice.md#voice-spread), [`voice.square`](cmd-voice.md#voice-square).

## voice.spread

```text
voice.spread value=NUMBER
```

How far off each singer starts before finding the note.

Table: Arguments of voice.spread

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 20 |  |

See also: [`voice.singerEngine`](cmd-voice.md#voice-singerengine), [`voice.singers`](cmd-voice.md#voice-singers), [`voice.square`](cmd-voice.md#voice-square), [`voice.stage`](cmd-voice.md#voice-stage).

## voice.square

```text
voice.square x=WHOLE y=WHOLE
```

Click or drag to the vowel to sing toward.

Table: Arguments of voice.square

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | whole number | Yes |  |  |  |
| `y` | whole number | Yes |  |  |  |

See also: [`voice.singers`](cmd-voice.md#voice-singers), [`voice.spread`](cmd-voice.md#voice-spread), [`voice.stage`](cmd-voice.md#voice-stage), [`voice.style`](cmd-voice.md#voice-style).

## voice.stage

```text
voice.stage value=NUMBER
```

How wide the singers stand, left to right.

Table: Arguments of voice.stage

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 40 |  |

See also: [`voice.spread`](cmd-voice.md#voice-spread), [`voice.square`](cmd-voice.md#voice-square), [`voice.style`](cmd-voice.md#voice-style), [`voice.tongue`](cmd-voice.md#voice-tongue).

## voice.style

```text
voice.style [k=WHOLE] value=NUMBER
```

How they sing, or FLAT and SPOKEN to speak the words.

Table: Arguments of voice.style

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |
| `value` | number | Yes | 0 to 9 |  |  |

See also: [`voice.square`](cmd-voice.md#voice-square), [`voice.stage`](cmd-voice.md#voice-stage), [`voice.tongue`](cmd-voice.md#voice-tongue), [`voice.type`](cmd-voice.md#voice-type).

## voice.tongue

```text
voice.tongue value=NUMBER
```

The tongue forward or back.

Table: Arguments of voice.tongue

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -100 to 100 | 0 |  |

See also: [`voice.stage`](cmd-voice.md#voice-stage), [`voice.style`](cmd-voice.md#voice-style), [`voice.type`](cmd-voice.md#voice-type), [`voice.values`](cmd-voice.md#voice-values).

## voice.type

```text
voice.type [k=WHOLE] value=NUMBER
```

Who sings: bass to soprano, robot, whisper, or a character with its own range.

Table: Arguments of voice.type

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |
| `value` | number | Yes | 0 to 38 |  |  |

See also: [`voice.style`](cmd-voice.md#voice-style), [`voice.tongue`](cmd-voice.md#voice-tongue), [`voice.values`](cmd-voice.md#voice-values), [`voice.vib`](cmd-voice.md#voice-vib).

## voice.values

```text
voice.values
```

The voice's own values, or THE SINGER.

See also: [`voice.tongue`](cmd-voice.md#voice-tongue), [`voice.type`](cmd-voice.md#voice-type), [`voice.vib`](cmd-voice.md#voice-vib), [`voice.vibDelay`](cmd-voice.md#voice-vibdelay).

## voice.vib

```text
voice.vib value=NUMBER
```

How wide the vibrato swings.

Table: Arguments of voice.vib

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 30 |  |

See also: [`voice.type`](cmd-voice.md#voice-type), [`voice.values`](cmd-voice.md#voice-values), [`voice.vibDelay`](cmd-voice.md#voice-vibdelay), [`voice.vibRate`](cmd-voice.md#voice-vibrate).

## voice.vibDelay

```text
voice.vibDelay value=NUMBER
```

How long a note takes to grow its full vibrato.

Table: Arguments of voice.vibDelay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 2000 | 250 |  |

See also: [`voice.values`](cmd-voice.md#voice-values), [`voice.vib`](cmd-voice.md#voice-vib), [`voice.vibRate`](cmd-voice.md#voice-vibrate), [`voice.vibReg`](cmd-voice.md#voice-vibreg).

## voice.vibRate

```text
voice.vibRate value=NUMBER
```

How fast the vibrato swings.

Table: Arguments of voice.vibRate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 3 to 9 | 5.5 |  |

See also: [`voice.vib`](cmd-voice.md#voice-vib), [`voice.vibDelay`](cmd-voice.md#voice-vibdelay), [`voice.vibReg`](cmd-voice.md#voice-vibreg), [`voice.vowel`](cmd-voice.md#voice-vowel).

## voice.vibReg

```text
voice.vibReg value=NUMBER
```

How steady the vibrato is. Lower and it wanders as a person does.

Table: Arguments of voice.vibReg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 60 |  |

See also: [`voice.vibDelay`](cmd-voice.md#voice-vibdelay), [`voice.vibRate`](cmd-voice.md#voice-vibrate), [`voice.vowel`](cmd-voice.md#voice-vowel), [`voice.wave`](cmd-voice.md#voice-wave).

## voice.vowel

```text
voice.vowel value=NUMBER
```

Moves every vowel along the line from EE to OO.

Table: Arguments of voice.vowel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -100 to 100 | 0 |  |

See also: [`voice.vibRate`](cmd-voice.md#voice-vibrate), [`voice.vibReg`](cmd-voice.md#voice-vibreg), [`voice.wave`](cmd-voice.md#voice-wave), [`voice.wavePos`](cmd-voice.md#voice-wavepos).

## voice.wave

```text
voice.wave value=WHOLE
```

The wavetable the glottis plays.

Table: Arguments of voice.wave

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`voice.vibReg`](cmd-voice.md#voice-vibreg), [`voice.vowel`](cmd-voice.md#voice-vowel), [`voice.wavePos`](cmd-voice.md#voice-wavepos), [`voice.wharm`](cmd-voice.md#voice-wharm).

## voice.wavePos

```text
voice.wavePos value=NUMBER
```

Where in the wavetable the glottis reads.

Table: Arguments of voice.wavePos

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 127 | 0 |  |

See also: [`voice.vowel`](cmd-voice.md#voice-vowel), [`voice.wave`](cmd-voice.md#voice-wave), [`voice.wharm`](cmd-voice.md#voice-wharm), [`voice.whistle`](cmd-voice.md#voice-whistle).

## voice.wharm

```text
voice.wharm value=NUMBER
```

Which harmonic the whistle sings.

Table: Arguments of voice.wharm

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 2 to 16 | 8 |  |

See also: [`voice.wave`](cmd-voice.md#voice-wave), [`voice.wavePos`](cmd-voice.md#voice-wavepos), [`voice.whistle`](cmd-voice.md#voice-whistle), [`voice.wide`](cmd-voice.md#voice-wide).

## voice.whistle

```text
voice.whistle value=NUMBER
```

Overtone singing. A whistle on one harmonic over the note.

Table: Arguments of voice.whistle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 |  |

See also: [`voice.wavePos`](cmd-voice.md#voice-wavepos), [`voice.wharm`](cmd-voice.md#voice-wharm), [`voice.wide`](cmd-voice.md#voice-wide).

## voice.wide

```text
voice.wide k=WHOLE
```

The choir across the whole width: singers, throats and vowels.

Table: Arguments of voice.wide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`voice.wharm`](cmd-voice.md#voice-wharm), [`voice.whistle`](cmd-voice.md#voice-whistle).
